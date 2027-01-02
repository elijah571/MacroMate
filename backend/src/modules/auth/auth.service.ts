import type { Prisma, User } from '@prisma/client';
import { prisma } from '../../shared/infrastructure/prisma.js';
import { writeAudit } from '../../shared/infrastructure/audit.js';
import { AppError } from '../../shared/errors/AppError.js';
import { env } from '../../config/env.js';
import { hashPassword, verifyPassword, getDummyHash } from '../../shared/security/password.js';
import {
  signAccessToken,
  generateRefreshToken,
  hashRefreshToken,
  refreshTokenExpiry,
} from '../../shared/security/tokens.js';
import { emailEnabled, sendCode } from '../../shared/email/mailer.js';
import { checkCode, issueCode, rejectCode, consumeCode } from './emailCodes.js';
import { serializeUser, type Session, type DeviceContext } from './auth.types.js';
import type {
  RegisterInput,
  LoginInput,
  ChangePasswordInput,
  ResetPasswordInput,
} from './auth.schemas.js';

/**
 * How long a token that was just replaced can still be exchanged. A phone on a
 * weak network, or a browser tab that reloads mid-refresh, can lose the reply
 * and try again with the old token. Without this, that looks like theft and ends
 * every session the user has.
 */
const ROTATION_GRACE_MS = 30_000;

/** Ends every session of a user, including tokens still inside the grace window. */
export async function revokeAllSessions(userId: string, tx: Prisma.TransactionClient = prisma): Promise<number> {
  const { count } = await tx.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  await tx.refreshToken.updateMany({ where: { userId, rotatedAt: { not: null } }, data: { rotatedAt: null } });
  return count;
}

/**
 * Issues a new session: persists a hashed refresh token (one row per device/
 * login) and returns the access + refresh tokens with the serialized user.
 */
async function issueSession(
  user: User,
  device: DeviceContext,
  tx: Prisma.TransactionClient = prisma,
): Promise<Session> {
  const { token: refreshToken, tokenHash } = generateRefreshToken();
  await tx.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      deviceName: device.deviceName ?? 'Unknown device',
      userAgent: device.userAgent ?? null,
      expiresAt: refreshTokenExpiry(),
    },
  });
  return {
    user: serializeUser(user),
    accessToken: signAccessToken(user.id, user.role),
    refreshToken,
  };
}

export const authService = {
  async register(input: RegisterInput, device: DeviceContext): Promise<Session> {
    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      throw AppError.conflict('An account with this email already exists');
    }

    const passwordHash = await hashPassword(input.password);
    const user = await prisma.user.create({
      data: { name: input.name, email: input.email, passwordHash, ...(input.timezone ? { timezone: input.timezone } : {}) },
    });

    const session = await issueSession(user, device);
    await writeAudit({ actorId: user.id, action: 'user.registered', targetType: 'user', targetId: user.id });
    return session;
  },

  async login(input: LoginInput, device: DeviceContext): Promise<Session> {
    const user = await prisma.user.findUnique({ where: { email: input.email } });

    // Equalize timing whether or not the user exists (anti-enumeration).
    const hash = user?.passwordHash ?? (await getDummyHash());
    const passwordOk = await verifyPassword(hash, input.password);

    if (!user || !passwordOk) {
      if (user) await this.registerFailedLogin(user);
      throw AppError.unauthorized('Invalid email or password');
    }

    if (user.deactivatedAt) {
      throw AppError.forbidden('This account has been deactivated');
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw AppError.forbidden(
        'Account temporarily locked due to too many failed attempts. Try again later.',
      );
    }

    // Successful login: clear failure counters.
    if (user.failedLoginCount > 0 || user.lockedUntil) {
      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginCount: 0, lockedUntil: null },
      });
    }

    const session = await issueSession(user, device);
    await writeAudit({ actorId: user.id, action: 'user.login', targetType: 'user', targetId: user.id });
    return session;
  },

  /** Increments the failure counter and locks the account past the threshold. */
  async registerFailedLogin(user: User): Promise<void> {
    const failedLoginCount = user.failedLoginCount + 1;
    const data: Prisma.UserUpdateInput = { failedLoginCount };
    if (failedLoginCount >= env.MAX_FAILED_LOGINS) {
      data.lockedUntil = new Date(Date.now() + env.LOCKOUT_MINUTES * 60 * 1000);
      data.failedLoginCount = 0; // reset the counter once locked
      await writeAudit({
        actorId: user.id,
        action: 'user.locked',
        targetType: 'user',
        targetId: user.id,
      });
    }
    await prisma.user.update({ where: { id: user.id }, data });
  },

  /**
   * Refresh-token rotation (§5). Revokes the presented token and issues a new
   * one atomically. Detects reuse of an already-revoked token (a theft signal)
   * and defensively revokes every session for that user.
   */
  async refresh(refreshToken: string, device: DeviceContext): Promise<Session> {
    const tokenHash = hashRefreshToken(refreshToken);
    const stored = await prisma.refreshToken.findUnique({ where: { tokenHash } });

    if (!stored) {
      throw AppError.unauthorized('Invalid refresh token');
    }

    const inGrace = (rotatedAt: Date | null | undefined): boolean =>
      Boolean(rotatedAt && Date.now() - rotatedAt.getTime() < ROTATION_GRACE_MS);

    if (stored.revokedAt && !inGrace(stored.rotatedAt)) {
      // Reuse of a revoked token → likely theft. Revoke all sessions.
      await revokeAllSessions(stored.userId);
      await writeAudit({
        actorId: stored.userId,
        action: 'auth.refresh_reuse_detected',
        targetType: 'user',
        targetId: stored.userId,
      });
      throw AppError.unauthorized('Refresh token has been revoked');
    }

    if (stored.expiresAt <= new Date()) {
      throw AppError.unauthorized('Refresh token has expired');
    }

    const user = await prisma.user.findUnique({ where: { id: stored.userId } });
    if (!user || user.deactivatedAt) {
      throw AppError.unauthorized('Account not found or deactivated');
    }

    return prisma.$transaction(async (tx) => {
      // Compare-and-swap: only one request can rotate an active token.
      const now = new Date();
      const rotation = await tx.refreshToken.updateMany({
        where: { id: stored.id, revokedAt: null, expiresAt: { gt: now } },
        data: { revokedAt: now, rotatedAt: now },
      });
      if (rotation.count !== 1) {
        // Already replaced. Allow it only as an immediate retry, and re-read so a
        // logout or password change in the meantime still wins.
        const current = await tx.refreshToken.findUnique({ where: { id: stored.id } });
        if (!inGrace(current?.rotatedAt)) throw AppError.unauthorized('Refresh token has already been used');
      }
      return issueSession(user, { userAgent: device.userAgent, deviceName: stored.deviceName }, tx);
    });
  },

  /** Revokes a single refresh token. Idempotent — unknown tokens are a no-op. */
  async logout(refreshToken?: string): Promise<void> {
    if (!refreshToken) return;
    const tokenHash = hashRefreshToken(refreshToken);
    await prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },

  /** Revokes every active session for a user (logout from all devices). */
  async logoutAll(userId: string): Promise<number> {
    const count = await revokeAllSessions(userId);
    await writeAudit({ actorId: userId, action: 'auth.logout_all', targetType: 'user', targetId: userId });
    return count;
  },

  async verifyEmail(email: string, code: string): Promise<void> {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || user.emailVerifiedAt) return rejectCode();
    await checkCode(user.id, 'verify_email', code);
    await prisma.$transaction(async (tx) => {
      await consumeCode(tx, user.id, 'verify_email', code);
      await tx.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
    });
    await writeAudit({ actorId: user.id, action: 'user.email_verified', targetType: 'user', targetId: user.id });
  },

  // These two stay silent when a code was sent a moment ago. Saying so would tell
  // a stranger that the account exists. The apps show their own countdown.
  async resendVerification(email: string): Promise<void> {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!emailEnabled || !user || user.emailVerifiedAt || user.deactivatedAt) return;
    const issued = await issueCode(user.id, 'verify_email');
    if ('code' in issued) sendCode('verify_email', user, issued.code);
  },

  async forgotPassword(email: string): Promise<void> {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!emailEnabled || !user || user.deactivatedAt) return;
    const issued = await issueCode(user.id, 'reset_password');
    if ('code' in issued) sendCode('reset_password', user, issued.code);
  },

  async resetPassword({ email, code, password }: ResetPasswordInput): Promise<void> {
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || user.deactivatedAt) return rejectCode();
    await checkCode(user.id, 'reset_password', code);
    const passwordHash = await hashPassword(password);
    await prisma.$transaction(async (tx) => {
      await consumeCode(tx, user.id, 'reset_password', code);
      await tx.user.update({
        where: { id: user.id },
        // The code proves the address is theirs, so it also verifies it.
        data: { passwordHash, failedLoginCount: 0, lockedUntil: null, emailVerifiedAt: user.emailVerifiedAt ?? new Date() },
      });
      await revokeAllSessions(user.id, tx);
    });
    await writeAudit({ actorId: user.id, action: 'user.password_reset', targetType: 'user', targetId: user.id });
  },

  /** Step one of changing a password: prove the current one, then get a code. */
  async sendChangePasswordCode(userId: string, currentPassword: string): Promise<void> {
    if (!emailEnabled) throw AppError.badRequest('This server cannot send email, so no code is needed');
    const user = await this.requirePassword(userId, currentPassword);
    const issued = await issueCode(user.id, 'change_password');
    if ('waitSeconds' in issued) {
      const wait = issued.waitSeconds > 90 ? `${Math.ceil(issued.waitSeconds / 60)} minutes` : `${issued.waitSeconds} seconds`;
      throw AppError.tooManyRequests(`You can get a new code in ${wait}`);
    }
    sendCode('change_password', user, issued.code);
  },

  async changePassword(userId: string, input: ChangePasswordInput): Promise<void> {
    const user = await this.requirePassword(userId, input.currentPassword);
    const { code } = input;
    if (emailEnabled) {
      if (!code) {
        throw AppError.badRequest('Enter the code we emailed you. If this app does not ask for one, update it.', [
          { field: 'code', message: 'Enter the code we emailed you', code: 'CODE_REQUIRED' },
        ]);
      }
      await checkCode(user.id, 'change_password', code);
    }

    const passwordHash = await hashPassword(input.newPassword);
    await prisma.$transaction(async (tx) => {
      if (emailEnabled && code) await consumeCode(tx, user.id, 'change_password', code);
      await tx.user.update({ where: { id: user.id }, data: { passwordHash } });
      await revokeAllSessions(user.id, tx);
    });
    await writeAudit({ actorId: user.id, action: 'user.password_changed', targetType: 'user', targetId: user.id });
  },

  async requirePassword(userId: string, password: string): Promise<User> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw AppError.unauthorized();
    if (!(await verifyPassword(user.passwordHash, password))) {
      throw AppError.badRequest('Current password is incorrect', [
        { field: 'currentPassword', message: 'Current password is incorrect', code: 'WRONG_PASSWORD' },
      ]);
    }
    return user;
  },

  async getSessions(userId: string): Promise<
    { id: string; deviceName: string; userAgent: string | null; createdAt: Date; expiresAt: Date }[]
  > {
    return prisma.refreshToken.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, deviceName: true, userAgent: true, createdAt: true, expiresAt: true },
      orderBy: { createdAt: 'desc' },
    });
  },

  async getMe(userId: string): Promise<User> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw AppError.unauthorized('Account not found');
    return user;
  },
};
