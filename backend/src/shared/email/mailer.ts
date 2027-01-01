import nodemailer, { type Transporter } from 'nodemailer';
import { env, isProduction, isTest } from '../../config/env.js';
import { logger } from '../../config/logger.js';

/**
 * Email delivery (§5, §15).
 *
 * Provider is selected by EMAIL_PROVIDER:
 *   - 'smtp' (default): nodemailer. Good for local development. When SMTP_HOST
 *     is unset, mail is logged instead of sent so flows are testable offline.
 *   - 'brevo': the Brevo HTTPS REST API. Works on hosts that block outbound SMTP
 *     ports (e.g. Render's free tier), where an SMTP send would hang.
 *
 * Every send is bounded by a timeout and wrapped so a mail failure or a hang can
 * never block or break the request that triggered it. In production we never log
 * message bodies (they carry verification / reset tokens).
 */

// Hard ceiling on any single send so a blocked port / unreachable API fails fast
// instead of hanging the caller until an OS-level socket timeout.
const SEND_TIMEOUT_MS = 10_000;

let transporter: Transporter | null = null;

// Credentials may be provided as SMTP_* or EMAIL_* (the latter takes effect when
// the former is unset). Port 465 implies an implicit TLS connection (secure).
const smtpUser = env.SMTP_USER || env.EMAIL_USER;
const smtpPass = env.SMTP_PASSWORD || env.EMAIL_PASS;
const smtpFrom = env.EMAIL_FROM || env.SMTP_FROM;
const smtpSecure = env.SMTP_SECURE || env.SMTP_PORT === 465;

function getTransporter(): Transporter | null {
  // Never send real email during tests — log instead (keeps tests fast/offline).
  if (isTest || !env.SMTP_HOST) return null;
  transporter ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: smtpSecure,
    auth: smtpUser ? { user: smtpUser, pass: smtpPass } : undefined,
    // Fail fast instead of hanging if the port is blocked or the server stalls.
    connectionTimeout: SEND_TIMEOUT_MS,
    greetingTimeout: SEND_TIMEOUT_MS,
    socketTimeout: SEND_TIMEOUT_MS,
  });
  return transporter;
}

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

/** Parses a `Name <email@host>` (or bare `email@host`) from-address. */
function parseSender(from: string): { email: string; name?: string } {
  const match = from.match(/^\s*(.*?)\s*<([^>]+)>\s*$/);
  if (match) {
    const name = match[1]?.trim();
    return name ? { email: match[2]!.trim(), name } : { email: match[2]!.trim() };
  }
  return { email: from.trim() };
}

async function sendViaBrevo(message: MailMessage): Promise<void> {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': env.BREVO_API_KEY,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({
      sender: parseSender(smtpFrom),
      to: [{ email: message.to }],
      subject: message.subject,
      textContent: message.text,
      ...(message.html ? { htmlContent: message.html } : {}),
    }),
    signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
  });
  if (!res.ok) {
    // Report the status only; the response body can echo request content.
    throw new Error(`Brevo API responded ${res.status}`);
  }
}

export async function sendMail(message: MailMessage): Promise<void> {
  try {
    if (env.EMAIL_PROVIDER === 'brevo') {
      if (!env.BREVO_API_KEY) {
        logger.error({ to: message.to }, 'EMAIL_PROVIDER=brevo but BREVO_API_KEY is not set; email not sent');
        return;
      }
      await sendViaBrevo(message);
      logger.info({ to: message.to, subject: message.subject }, 'Email sent (brevo)');
      return;
    }

    const tx = getTransporter();
    if (!tx) {
      // No SMTP configured (local dev / tests). Log the message so flows are
      // testable — but never the body in production, as it carries tokens.
      logger.info(
        isProduction
          ? { to: message.to, subject: message.subject }
          : { to: message.to, subject: message.subject, body: message.text },
        'Email (not sent; no email provider configured)',
      );
      return;
    }

    await tx.sendMail({ from: smtpFrom, ...message });
    logger.info({ to: message.to, subject: message.subject }, 'Email sent (smtp)');
  } catch (err) {
    // Never rethrow: callers dispatch email without blocking the response, and a
    // delivery failure must not surface as a request error. Log the cause only,
    // never the body/token.
    logger.error({ err, to: message.to, subject: message.subject }, 'Failed to send email');
  }
}

export function sendVerificationEmail(to: string, name: string, token: string): Promise<void> {
  const link = `${env.APP_DEEP_LINK_URL}verify-email?token=${encodeURIComponent(token)}`;
  return sendMail({
    to,
    subject: 'Verify your Macro email address',
    text: `Hi ${name},\n\nConfirm your email address to finish setting up your Macro account:\n${link}\n\nThis link expires in ${env.EMAIL_VERIFICATION_TTL}. If you didn't create an account, you can ignore this email.`,
  });
}

export function sendPasswordResetEmail(to: string, name: string, token: string): Promise<void> {
  const link = `${env.APP_DEEP_LINK_URL}reset-password?token=${encodeURIComponent(token)}`;
  return sendMail({
    to,
    subject: 'Reset your Macro password',
    text: `Hi ${name},\n\nReset your Macro password using the link below:\n${link}\n\nThis link expires in ${env.PASSWORD_RESET_TTL}. If you didn't request a reset, you can safely ignore this email — your password will not change.`,
  });
}
