import { describe, it, expect, afterAll, vi } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';

// Force email delivery to FAIL. This proves the auth flows dispatch email
// without blocking on (or being broken by) the send: with the old
// `await sendVerificationEmail(...)` in the request path, a rejecting mailer
// made register() return 500. These endpoints must now succeed regardless.
const sendVerificationEmail = vi.hoisted(() => vi.fn());
vi.mock('../../src/shared/email/mailer.js', () => ({
  sendVerificationEmail: (...args: unknown[]) => {
    sendVerificationEmail(...args);
    return Promise.reject(new Error('email provider down'));
  },
  sendPasswordResetEmail: () => Promise.reject(new Error('email provider down')),
}));

const { createApp } = await import('../../src/app.js');
const { prisma } = await import('../../src/shared/infrastructure/prisma.js');

const app = createApp();
const RUN = randomUUID().slice(0, 8);
const emailFor = (l: string) => `test+${RUN}.${l}@example.test`;
const PASSWORD = 'CorrectHorse9!';

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: `test+${RUN}.` } } });
  await prisma.$disconnect();
});

describe('Auth — email delivery is non-blocking and fault-tolerant', () => {
  it('register returns a session and sends no verification email', async () => {
    const email = emailFor('reg-emailfail');
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Email Fail', email, password: PASSWORD });
    expect(res.status).toBe(201);
    expect(res.body.data).toHaveProperty('accessToken');
    expect(sendVerificationEmail).not.toHaveBeenCalled();
    expect(await prisma.user.findUnique({ where: { email } })).not.toBeNull();
  });

  it('resend-verification returns 200 despite an email failure', async () => {
    const email = emailFor('resend-emailfail');
    await request(app).post('/api/v1/auth/register').send({ name: 'R', email, password: PASSWORD });
    const res = await request(app).post('/api/v1/auth/resend-verification').send({ email });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('forgot-password returns 200 despite an email failure', async () => {
    const email = emailFor('forgot-emailfail');
    await request(app).post('/api/v1/auth/register').send({ name: 'F', email, password: PASSWORD });
    const res = await request(app).post('/api/v1/auth/forgot-password').send({ email });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});
