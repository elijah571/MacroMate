import { env, isProduction, isTest } from '../../config/env.js';
import { logger } from '../../config/logger.js';

/**
 * Codes sent by email: verify your address, reset or change your password.
 *
 * Mail goes out through Brevo's HTTPS API, because some hosts (Render's free
 * plan) block SMTP ports. Outside production, when Brevo is not set up, the
 * message is written to the log, so the code can be read there.
 */
const SEND_TIMEOUT_MS = 10_000;

const canSend = Boolean(env.BREVO_API_KEY && env.EMAIL_FROM);

/** Whether the apps should offer features that depend on email. */
export const emailEnabled = canSend || !isProduction;

/** Parses `Name <email@host>` or a bare address. Tolerates wrapping quotes. */
export function parseSender(from: string): { email: string; name?: string } {
  const value = from.trim().replace(/^(["'])(.*)\1$/, '$2');
  const match = value.match(/^(.*?)\s*<([^>]+)>$/);
  if (!match) return { email: value };
  const name = match[1]?.trim();
  return name ? { email: match[2]!.trim(), name } : { email: match[2]!.trim() };
}

const MESSAGES = {
  verify_email: {
    title: 'Verify your email',
    intro: 'Enter this code in Macro to verify your email address.',
    footer: 'If you did not create a Macro account, ignore this email.',
  },
  reset_password: {
    title: 'Reset your password',
    intro: 'Enter this code in Macro to choose a new password.',
    footer: 'If you did not ask for this, ignore this email. Your password stays the same.',
  },
  change_password: {
    title: 'Change your password',
    intro: 'Enter this code in Macro to change your password.',
    footer: 'If this was not you, someone knows your password. Reset it now from the log-in page.',
  },
} as const;

const WARNING = 'This code works once, for 10 minutes. Macro will never ask you for it.';

const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

interface Mail { to: string; subject: string; text: string; html: string }

export function buildMail(purpose: keyof typeof MESSAGES, to: { email: string; name: string }, code: string): Mail {
  const m = MESSAGES[purpose];
  return {
    to: to.email,
    // The code comes first, so it can be read from the phone's notification.
    subject: `${code} is your Macro code`,
    text: `Hi ${to.name},\n\n${m.intro}\n\n${code}\n\n${WARNING}\n\n${m.footer}`,
    html: `<div style="background:#eef3ef;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#16281f">
<div style="max-width:440px;margin:0 auto;background:#ffffff;border-radius:16px;padding:32px">
<p style="margin:0 0 24px;font-size:20px;font-weight:bold;color:#075b35">Macro</p>
<h1 style="margin:0 0 12px;font-size:24px;line-height:1.2">${m.title}</h1>
<p style="margin:0 0 24px;font-size:16px;line-height:1.5">Hi ${escapeHtml(to.name)}, ${m.intro.charAt(0).toLowerCase()}${m.intro.slice(1)}</p>
<p style="margin:0 0 24px;padding:18px;background:#eef3ef;border-radius:12px;text-align:center;font-size:34px;font-weight:bold;letter-spacing:10px">${code}</p>
<p style="margin:0 0 12px;font-size:14px;line-height:1.5;color:#55665d">${WARNING}</p>
<p style="margin:0;font-size:14px;line-height:1.5;color:#55665d">${m.footer}</p>
</div></div>`,
  };
}

/** Sends in the background. Never throws and never delays the request. */
export function sendCode(purpose: keyof typeof MESSAGES, to: { email: string; name: string }, code: string): void {
  void send(purpose, buildMail(purpose, to, code)).catch((err: unknown) => {
    // The cause only. The message holds a code, so it is never logged here.
    logger.error({ err, purpose }, 'Failed to send email');
  });
}

async function send(purpose: string, mail: Mail): Promise<void> {
  if (isTest || !canSend) {
    if (isProduction) logger.error({ purpose }, 'Email not sent: set BREVO_API_KEY and EMAIL_FROM');
    else logger.info({ to: mail.to, subject: mail.subject }, 'Email (not sent, email is not set up)');
    return;
  }
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: parseSender(env.EMAIL_FROM),
      to: [{ email: mail.to }],
      subject: mail.subject,
      textContent: mail.text,
      htmlContent: mail.html,
    }),
    signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
  });
  if (!res.ok) {
    // Brevo says why, for example an unverified sender or a blocked server address.
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    throw new Error(`Brevo API responded ${res.status}: ${body?.message ?? 'no reason given'}`);
  }
  logger.info({ purpose }, 'Email sent');
}
