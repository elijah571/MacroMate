import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/shared/infrastructure/prisma.js';
import { signPurposeToken, fingerprint } from '../../src/shared/security/tokens.js';

const app = createApp();

// Unique namespace per run so repeated runs never collide, and cleanup is scoped.
const RUN = randomUUID().slice(0, 8);
const emailFor = (label: string) => `test+${RUN}.${label}@example.test`;
const PASSWORD = 'CorrectHorse9!';

async function registerUser(label: string) {
  const email = emailFor(label);
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ name: `User ${label}`, email, password: PASSWORD });
  return { email, res };
}

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { startsWith: `test+${RUN}.` } } });
  await prisma.$disconnect();
});

describe('Auth — registration', () => {
  it('registers a user and returns a session (201)', async () => {
    const { res } = await registerUser('reg');
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toHaveProperty('accessToken');
    expect(res.body.data).toHaveProperty('refreshToken');
    expect(res.body.data.user).toMatchObject({
      email: emailFor('reg'),
      role: 'user',
      dailyCalorieGoal: 2000,
      waterGoalMl: 2000,
    });
    // Never leak the password hash.
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|password_hash|\$argon2/);
  });

  it('rejects duplicate email (409)', async () => {
    await registerUser('dup');
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Dup', email: emailFor('dup'), password: PASSWORD });
    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('rejects weak password / invalid email (400)', async () => {
    const weak = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'X', email: emailFor('weak'), password: 'short' });
    expect(weak.status).toBe(400);

    const badEmail = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'X', email: 'not-an-email', password: PASSWORD });
    expect(badEmail.status).toBe(400);
  });
});

describe('Auth — login', () => {
  it('logs in with correct credentials', async () => {
    await registerUser('login');
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: emailFor('login'), password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveProperty('accessToken');
  });

  it('rejects wrong password (401) and unknown user (401) identically', async () => {
    await registerUser('wrongpw');
    const wrong = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: emailFor('wrongpw'), password: 'WrongPassword9!' });
    const unknown = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: emailFor('nobody'), password: PASSWORD });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });
});

describe('Auth — protected /me', () => {
  it('rejects without a token (401)', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
  });

  it('returns the current user with a valid token', async () => {
    const { res: reg } = await registerUser('me');
    const token = reg.body.data.accessToken as string;
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(emailFor('me'));
  });

  it('rejects a garbage token (401)', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer not.a.jwt');
    expect(res.status).toBe(401);
  });
});

describe('Auth — refresh-token rotation & reuse detection', () => {
  it('rotates on refresh and detects reuse of a revoked token', async () => {
    const { res: reg } = await registerUser('rotate');
    const r1 = reg.body.data.refreshToken as string;

    // First refresh succeeds and returns a new (rotated) token.
    const first = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: r1 });
    expect(first.status).toBe(200);
    const r2 = first.body.data.refreshToken as string;
    expect(r2).not.toBe(r1);

    // Reusing the old, now-revoked token is rejected...
    // Once the grace window has passed, the old token is a theft signal.
    await prisma.refreshToken.updateMany({
      where: { user: { email: emailFor('rotate') }, rotatedAt: { not: null } },
      data: { rotatedAt: new Date(Date.now() - 60_000) },
    });
    const reuse = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: r1 });
    expect(reuse.status).toBe(401);

    // ...and defensively revokes ALL sessions, so r2 no longer works either.
    const afterReuse = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: r2 });
    expect(afterReuse.status).toBe(401);
  });

  it('logout revokes the refresh token', async () => {
    const { res: reg } = await registerUser('logout');
    const rt = reg.body.data.refreshToken as string;
    const out = await request(app).post('/api/v1/auth/logout').send({ refreshToken: rt });
    expect(out.status).toBe(200);
    const refresh = await request(app).post('/api/v1/auth/refresh').send({ refreshToken: rt });
    expect(refresh.status).toBe(401);
  });
});

describe('Auth — refresh grace window', () => {
  const refresh = (refreshToken: string) => request(app).post('/api/v1/auth/refresh').send({ refreshToken });

  it('accepts an immediate retry with the old token, and keeps other sessions', async () => {
    const { email, res } = await registerUser('grace');
    const other = await request(app).post('/api/v1/auth/login').send({ email, password: PASSWORD });
    const first = res.body.data.refreshToken as string;
    expect((await refresh(first)).status).toBe(200);
    expect((await refresh(first)).status).toBe(200);
    expect((await refresh(other.body.data.refreshToken)).status).toBe(200);
  });

  it('accepts two refreshes sent at the same moment', async () => {
    const { res } = await registerUser('grace-race');
    const token = res.body.data.refreshToken as string;
    const both = await Promise.all([refresh(token), refresh(token)]);
    expect(both.map((r) => r.status)).toEqual([200, 200]);
  });

  it('log out everywhere also ends tokens inside the grace window', async () => {
    const { res } = await registerUser('grace-logout');
    const old = res.body.data.refreshToken as string;
    await refresh(old);
    await request(app).post('/api/v1/auth/logout-all').set('Authorization', `Bearer ${res.body.data.accessToken as string}`);
    expect((await refresh(old)).status).toBe(401);
  });
});

describe('Auth — email links', () => {
  const post = (path: string, body: object) => request(app).post(`/api/v1/auth/${path}`).send(body);
  const userOf = (label: string) => prisma.user.findUniqueOrThrow({ where: { email: emailFor(label) } });

  it('sign-up itself sends no email and leaves the address unverified', async () => {
    await registerUser('noverify');
    expect((await userOf('noverify')).emailVerifiedAt).toBeNull();
  });

  it('verifies an address with a valid token', async () => {
    await registerUser('verify');
    const user = await userOf('verify');
    const res = await post('verify-email', { token: signPurposeToken('verify_email', user.id, '24h') });
    expect(res.status).toBe(200);
    expect((await userOf('verify')).emailVerifiedAt).not.toBeNull();
  });

  it('answers the same whether or not the account exists', async () => {
    await registerUser('exists');
    for (const path of ['forgot-password', 'resend-verification']) {
      const yes = await post(path, { email: emailFor('exists') });
      const no = await post(path, { email: emailFor('ghost') });
      expect([yes.status, no.status]).toEqual([200, 200]);
      expect(yes.body).toEqual(no.body);
    }
  });

  it('resets a password once, ends old sessions and verifies the address', async () => {
    const { email, res: reg } = await registerUser('reset');
    const user = await userOf('reset');
    const token = signPurposeToken('reset_password', user.id, '1h', fingerprint(user.passwordHash));
    expect((await post('reset-password', { token, password: 'BrandNewPass9!' })).status).toBe(200);
    expect((await post('login', { email, password: 'BrandNewPass9!' })).status).toBe(200);
    expect((await post('login', { email, password: PASSWORD })).status).toBe(401);
    expect((await post('refresh', { refreshToken: reg.body.data.refreshToken })).status).toBe(401);
    expect((await userOf('reset')).emailVerifiedAt).not.toBeNull();
    expect((await post('reset-password', { token, password: 'YetAnother9!' })).status).toBe(400);
  });

  it('refuses a token made for another purpose, or a fake one', async () => {
    await registerUser('purpose');
    const user = await userOf('purpose');
    for (const token of [signPurposeToken('verify_email', user.id, '1h'), 'not.a.jwt']) {
      expect((await post('reset-password', { token, password: 'WhateverPass9!' })).status).toBe(400);
    }
  });

  it('change-password requires authentication', async () => {
    expect((await post('change-password', { currentPassword: PASSWORD, newPassword: 'NewPassword9!' })).status).toBe(401);
  });
});
