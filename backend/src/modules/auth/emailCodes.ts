import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { env } from '../../config/env.js';
import { AppError } from '../../shared/errors/AppError.js';
import { prisma } from '../../shared/infrastructure/prisma.js';

/**
 * Six-digit codes sent by email.
 *
 * A code is short, so guessing is limited from every side: it lasts 10 minutes,
 * allows 5 tries, works once, and a user gets at most 5 codes an hour for each
 * purpose. Only a keyed hash is stored, because a plain hash of six digits can be
 * reversed in moments.
 */
export type CodePurpose = 'verify_email' | 'reset_password' | 'change_password';

export const CODE_TTL_MINUTES = 10;
const MAX_ATTEMPTS = 5;
const RESEND_AFTER_MS = 60_000;
const WINDOW_MS = 60 * 60_000;
const MAX_PER_WINDOW = 5;

const key = createHmac('sha256', env.JWT_SECRET).update('email-codes').digest();

function hashCode(userId: string, purpose: CodePurpose, code: string): string {
  return createHmac('sha256', key).update(`${userId}:${purpose}:${code}`).digest('hex');
}

export type IssuedCode = { code: string } | { waitSeconds: number };

/** Makes a new code, which replaces the old one. Or says how long to wait first. */
export async function issueCode(userId: string, purpose: CodePurpose): Promise<IssuedCode> {
  return prisma.$transaction(async (tx) => {
    // Two taps at once must not send two codes, where only the later one works.
    await tx.$queryRaw`SELECT 1 FROM "users" WHERE "id" = ${userId}::uuid FOR UPDATE`;
    const now = Date.now();
    const last = await tx.emailCode.findUnique({ where: { userId_purpose: { userId, purpose } } });

    const sinceSent = last ? now - last.sentAt.getTime() : Infinity;
    if (sinceSent < RESEND_AFTER_MS) return { waitSeconds: Math.ceil((RESEND_AFTER_MS - sinceSent) / 1000) };

    const sinceWindow = last ? now - last.windowStartedAt.getTime() : Infinity;
    const sameWindow = last !== null && sinceWindow < WINDOW_MS;
    if (sameWindow && last.windowCount >= MAX_PER_WINDOW) {
      return { waitSeconds: Math.ceil((WINDOW_MS - sinceWindow) / 1000) };
    }

    const code = String(randomInt(1_000_000)).padStart(6, '0');
    const data = {
      codeHash: hashCode(userId, purpose, code),
      attempts: 0,
      expiresAt: new Date(now + CODE_TTL_MINUTES * 60_000),
      sentAt: new Date(now),
      windowStartedAt: sameWindow ? last.windowStartedAt : new Date(now),
      windowCount: sameWindow ? last.windowCount + 1 : 1,
    };
    await tx.emailCode.upsert({
      where: { userId_purpose: { userId, purpose } },
      create: { userId, purpose, ...data },
      update: data,
    });
    return { code };
  });
}

const rejected = (): AppError =>
  AppError.badRequest('That code is wrong or has expired', [
    { field: 'code', message: 'That code is wrong or has expired', code: 'INVALID_CODE' },
  ]);

/** Checks a code. Counts the try first, so parallel guesses cannot pass the limit. */
export async function checkCode(userId: string, purpose: CodePurpose, code: string): Promise<void> {
  const counted = await prisma.emailCode.updateMany({
    where: { userId, purpose, codeHash: { not: null }, attempts: { lt: MAX_ATTEMPTS }, expiresAt: { gt: new Date() } },
    data: { attempts: { increment: 1 } },
  });
  if (counted.count !== 1) throw rejected();
  const row = await prisma.emailCode.findUnique({ where: { userId_purpose: { userId, purpose } } });
  const expected = Buffer.from(row?.codeHash ?? '');
  const given = Buffer.from(hashCode(userId, purpose, code));
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) throw rejected();
}

/** Uses up a checked code. Fails if another request used it first. */
export async function consumeCode(tx: Prisma.TransactionClient, userId: string, purpose: CodePurpose, code: string): Promise<void> {
  const used = await tx.emailCode.updateMany({
    where: { userId, purpose, codeHash: hashCode(userId, purpose, code) },
    data: { codeHash: null },
  });
  if (used.count !== 1) throw rejected();
}

/** Same answer as a wrong code, so a caller cannot learn which emails have accounts. */
export const rejectCode = (): never => {
  throw rejected();
};
