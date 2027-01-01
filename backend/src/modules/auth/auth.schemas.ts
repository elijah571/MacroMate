import { z } from 'zod';

/**
 * Request validation schemas for the auth module (§5, §19).
 *
 * Email is normalized (trimmed + lowercased) so uniqueness and lookups are
 * case-insensitive. Password policy is enforced here at the boundary.
 */
const email = z.string().trim().toLowerCase().email().max(254);

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters');

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100),
  email,
  password,
  timezone: z.string().refine((value) => {
    try { Intl.DateTimeFormat('en-US', { timeZone: value }); return true; } catch { return false; }
  }, 'Invalid IANA timezone').optional(),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(128),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export const logoutSchema = z.object({
  refreshToken: z.string().min(1).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required').max(128),
  newPassword: password,
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshInput = z.infer<typeof refreshSchema>;
export type LogoutInput = z.infer<typeof logoutSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
