import 'dotenv/config';
import { z } from 'zod';

/**
 * Centralized, validated environment configuration.
 *
 * Every environment variable the app reads passes through this schema, so a
 * misconfigured deployment fails loudly at boot instead of producing
 * `undefined`-driven bugs deep inside a request. Secrets are validated here but
 * never logged (see `logger.ts` redaction).
 *
 * NOTE: database / redis / auth secrets are optional in Phase 1 and become
 * required in the phases that introduce them (Phase 2 DB, Phase 3 auth).
 */
const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),

  // Local dev default is 4001 to match the frontend's EXPO_PUBLIC_API_URL.
  // In Docker, compose maps host 4001 -> container 4000 and overrides PORT.
  PORT: z.coerce.number().int().positive().default(4001),

  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),

  // Comma-separated list of allowed origins, or "*" for any (dev only).
  CLIENT_ORIGIN: z.string().default('*'),

  // Global rate limit (requests per window per IP).
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),

  // Number of proxies in front of the API. Needed to read the real client IP for
  // rate limiting. Render has three (Cloudflare plus its own); see app.ts.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(process.env.RENDER ? 3 : 1),

  // Max JSON body size accepted by the API.
  BODY_LIMIT: z.string().default('1mb'),

  // Phase 2 — required.
  DATABASE_URL: z.string().url(),

  // Phase 3 — auth. JWT_SECRET is the root secret; purpose-specific secrets
  // (email verification, password reset) are derived from it via HMAC.
  JWT_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().positive().default(30),
  EMAIL_VERIFICATION_TTL: z.string().default('24h'),
  PASSWORD_RESET_TTL: z.string().default('1h'),

  // Brute-force protection / account lockout.
  MAX_FAILED_LOGINS: z.coerce.number().int().positive().default(5),
  LOCKOUT_MINUTES: z.coerce.number().int().positive().default(15),

  // Email delivery provider. 'smtp' (default) uses nodemailer — good for local
  // development. 'brevo' uses the Brevo HTTPS REST API, which works on hosts
  // (e.g. Render free tier) that block outbound SMTP ports. See mailer.ts.
  EMAIL_PROVIDER: z.enum(['smtp', 'brevo']).default('smtp'),
  BREVO_API_KEY: z.string().default(''),

  // Email (SMTP). When SMTP_HOST is empty, emails are logged instead of sent
  // (local dev) — see shared/email/mailer.ts.
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  SMTP_USER: z.string().default(''),
  SMTP_PASSWORD: z.string().default(''),
  SMTP_FROM: z.string().default('Macro <no-reply@macro.app>'),
  // Alternate EMAIL_* names (also accepted); resolved in the mailer.
  EMAIL_USER: z.string().default(''),
  EMAIL_PASS: z.string().default(''),
  EMAIL_FROM: z.string().default(''),
  APP_DEEP_LINK_URL: z.string().default('macro://'),

  // Phase 12 — Redis / BullMQ. Optional: when absent, the notification worker
  // is disabled and reminder scheduling degrades gracefully.
  REDIS_URL: z.string().url().optional(),
  // Enable the in-process BullMQ worker (disable to run workers separately).
  ENABLE_WORKER: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  // Expo push endpoint (used by the notification sender when devices exist).
  EXPO_PUSH_URL: z.string().url().default('https://exp.host/--/api/v2/push/send'),

  CLOUDINARY_CLOUD_NAME: z.string().default(''),
  CLOUDINARY_API_KEY: z.string().default(''),
  CLOUDINARY_API_SECRET: z.string().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // Flatten to field-level messages; never print the raw values (may be secrets).
  const issues = parsed.error.issues
    .map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`)
    .join('\n');
  // eslint-disable-next-line no-console
  console.error(`Invalid environment configuration:\n${issues}`);
  process.exit(1);
}

export const env = parsed.data;

export type Env = typeof env;

export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';

/**
 * Heuristic: does a secret look like an un-replaced placeholder rather than a
 * real, high-entropy value? Exported so it can be unit-tested without importing
 * the whole (process.exit-on-failure) config module. The min-32-char Zod check
 * alone happily accepts `REPLACE_WITH_A_REAL_SECRET_................` — this
 * catches that class of footgun, but only fatally in production.
 */
export function looksLikePlaceholder(secret: string): boolean {
  const placeholderPatterns = [
    /replace/i,
    /change[-_ ]?me/i,
    // The public development value in .env.example.
    /change[-_ ]?before[-_ ]?deploy/i,
    /local[-_ ]?dev/i,
    /placeholder/i,
    /\byour[-_ ]/i,
    /example/i,
    /secret[-_ ]?here/i,
    /\btodo\b/i,
    /dummy/i,
    /x{4,}/i,
  ];
  if (placeholderPatterns.some((re) => re.test(secret))) return true;
  // A single character repeated (e.g. "aaaa…", "0000…") has no real entropy.
  if (/^(.)\1+$/.test(secret)) return true;
  return false;
}

// In production a placeholder JWT_SECRET would forge/validate every token with a
// publicly-guessable key, so refuse to boot with one.
if (isProduction && looksLikePlaceholder(env.JWT_SECRET)) {
  console.error(
    'Invalid environment configuration: JWT_SECRET looks like a placeholder. ' +
      'Set a real, high-entropy secret (at least 32 characters) in production.',
  );
  process.exit(1);
}

const cloudinaryValues = [env.CLOUDINARY_CLOUD_NAME, env.CLOUDINARY_API_KEY, env.CLOUDINARY_API_SECRET];
if (cloudinaryValues.some(Boolean) && cloudinaryValues.some((value) => !value)) {
  console.error('Invalid environment configuration: set all CLOUDINARY_* values together.');
  process.exit(1);
}
