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
import { serializeUser, type Session, type DeviceContext } from './auth.types.js';
import type {
  RegisterInput,
  LoginInput,
  ChangePasswordInput,
} from './auth.schemas.js';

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

    if (stored.revokedAt) {
      // Reuse of a revoked token → likely theft. Revoke all sessions.
      await prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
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
      // Compare-and-swap prevents two requests that both read the active row
      // from successfully rotating it. The mobile client coalesces requests;
      // this remains the server-side invariant for other clients and retries.
      const rotation = await tx.refreshToken.updateMany({
        where: { id: stored.id, revokedAt: null, expiresAt: { gt: new Date() } },
        data: { revokedAt: new Date() },
      });
      if (rotation.count !== 1) throw AppError.unauthorized('Refresh token has already been used');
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
    const result = await prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await writeAudit({ actorId: userId, action: 'auth.logout_all', targetType: 'user', targetId: userId });
    return result.count;
  },

  async changePassword(userId: string, input: ChangePasswordInput): Promise<void> {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw AppError.unauthorized();

    const ok = await verifyPassword(user.passwordHash, input.currentPassword);
    if (!ok) throw AppError.badRequest('Current password is incorrect');

    const passwordHash = await hashPassword(input.newPassword);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    await writeAudit({ actorId: user.id, action: 'user.password_changed', targetType: 'user', targetId: user.id });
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
