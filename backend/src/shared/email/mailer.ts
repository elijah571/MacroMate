import { env, isProduction, isTest } from '../../config/env.js';
import { logger } from '../../config/logger.js';

/**
 * Account emails for the web app: verify your address, reset your password.
 *
 * Mail goes out through Brevo's HTTPS API, because some hosts (Render's free
 * plan) block SMTP ports. Outside production, when Brevo is not set up, the
 * message is written to the log so the links can be followed by hand.
 */
const SEND_TIMEOUT_MS = 10_000;

const canSend = Boolean(env.BREVO_API_KEY && env.EMAIL_FROM && env.WEB_APP_URL);

/** Whether the web app should offer features that depend on email. */
export const emailEnabled = canSend || !isProduction;

/** Parses `Name <email@host>` or a bare address. Tolerates wrapping quotes. */
export function parseSender(from: string): { email: string; name?: string } {
  const value = from.trim().replace(/^(["'])(.*)\1$/, '$2');
  const match = value.match(/^(.*?)\s*<([^>]+)>$/);
  if (!match) return { email: value };
  const name = match[1]?.trim();
  return name ? { email: match[2]!.trim(), name } : { email: match[2]!.trim() };
}

interface MailMessage {
  to: string;
  subject: string;
  greeting: string;
  intro: string;
  action: string;
  link: string;
  footer: string;
}

const escapeHtml = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function toHtml(m: MailMessage): string {
  return `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#1C3028;max-width:480px">
<p>${escapeHtml(m.greeting)}</p><p>${escapeHtml(m.intro)}</p>
<p><a href="${escapeHtml(m.link)}" style="display:inline-block;background:#326B4B;color:#fff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold">${escapeHtml(m.action)}</a></p>
<p style="font-size:14px;color:#555">If the button does not work, open this link:<br>${escapeHtml(m.link)}</p>
<p style="font-size:14px;color:#555">${escapeHtml(m.footer)}</p></div>`;
}

/** Sends in the background. Never throws and never delays the request. */
function dispatch(message: MailMessage): void {
  void send(message).catch((err: unknown) => {
    // The cause only. The message holds a token, so it is never logged here.
    logger.error({ err, subject: message.subject }, 'Failed to send email');
  });
}

async function send(message: MailMessage): Promise<void> {
  const text = `${message.greeting}\n\n${message.intro}\n${message.link}\n\n${message.footer}`;
  if (isTest || !canSend) {
    if (isProduction) logger.error({ subject: message.subject }, 'Email not sent: set BREVO_API_KEY, EMAIL_FROM and WEB_APP_URL');
    else logger.info({ to: message.to, subject: message.subject, body: text }, 'Email (not sent, email is not set up)');
    return;
  }
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: parseSender(env.EMAIL_FROM),
      to: [{ email: message.to }],
      subject: message.subject,
      textContent: text,
      htmlContent: toHtml(message),
    }),
    signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
  });
  if (!res.ok) {
    // Brevo says why, for example an unverified sender or a blocked server address.
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(`Brevo API responded ${res.status}: ${body?.message ?? 'no reason given'}`);
  }
  logger.info({ subject: message.subject }, 'Email sent');
}

function webLink(path: string, token: string): string {
  const base = (env.WEB_APP_URL ?? 'http://localhost:5173').replace(/\/+$/, '');
  return `${base}/${path}?token=${encodeURIComponent(token)}`;
}

export function sendVerificationEmail(to: string, name: string, token: string): void {
  dispatch({
    to,
    subject: 'Verify your Macro email address',
    greeting: `Hi ${name},`,
    intro: 'Confirm this is your email address. You need it to reset your password if you ever forget it.',
    action: 'Verify email address',
    link: webLink('verify-email', token),
    footer: `This link works for ${env.EMAIL_VERIFICATION_TTL}. If you did not create a Macro account, ignore this email.`,
  });
}

export function sendPasswordResetEmail(to: string, name: string, token: string): void {
  dispatch({
    to,
    subject: 'Reset your Macro password',
    greeting: `Hi ${name},`,
    intro: 'Choose a new password for your Macro account.',
    action: 'Choose a new password',
    link: webLink('reset-password', token),
    footer: `This link works once, for ${env.PASSWORD_RESET_TTL}. If you did not ask for it, ignore this email and your password stays the same.`,
  });
}
