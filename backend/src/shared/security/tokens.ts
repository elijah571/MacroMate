import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { AppError } from '../errors/AppError.js';

/**
 * Token primitives (§5).
 *
 * - Access tokens: short-lived HS256 JWTs signed with JWT_SECRET.
 * - Refresh tokens: opaque 256-bit random strings. Only a SHA-256 hash is stored
 *   in the DB (refresh_tokens.token_hash), so a database leak never exposes a
 *   usable token.
 */

export interface AccessTokenPayload {
  sub: string;
  role: string;
  type: 'access';
}

/** Parses a duration string like "15m", "24h", "30d", "90s" into seconds. */
export function durationToSeconds(input: string): number {
  const match = /^(\d+)\s*([smhd])$/.exec(input.trim());
  if (!match) throw new Error(`Invalid duration: ${input}`);
  const value = Number(match[1]);
  const unit = match[2] as 's' | 'm' | 'h' | 'd';
  const multipliers = { s: 1, m: 60, h: 3600, d: 86400 } as const;
  return value * multipliers[unit];
}

// ---- Access tokens ---------------------------------------------------------

export function signAccessToken(userId: string, role: string): string {
  const payload: AccessTokenPayload = { sub: userId, role, type: 'access' };
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: durationToSeconds(env.ACCESS_TOKEN_TTL),
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  let decoded: unknown;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw AppError.unauthorized('Invalid or expired access token');
  }
  if (
    typeof decoded !== 'object' ||
    decoded === null ||
    (decoded as { type?: unknown }).type !== 'access'
  ) {
    throw AppError.unauthorized('Invalid access token');
  }
  return decoded as AccessTokenPayload;
}

// ---- Refresh tokens --------------------------------------------------------

export function generateRefreshToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, tokenHash: hashRefreshToken(token) };
}

export function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function refreshTokenExpiry(): Date {
  return new Date(Date.now() + env.REFRESH_TOKEN_DAYS * 86400 * 1000);
}
