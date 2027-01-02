import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/shared/infrastructure/prisma.js';
import { issueCode, type CodePurpose } from '../../src/modules/auth/emailCodes.js';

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

describe('Auth — email codes', () => {
  const post = (path: string, body: object, token?: string) => {
    const req = request(app).post(`/api/v1/auth/${path}`);
    return (token ? req.set('Authorization', `Bearer ${token}`) : req).send(body);
  };
  const userOf = (label: string) => prisma.user.findUniqueOrThrow({ where: { email: emailFor(label) } });
  const codeRow = async (label: string, purpose: CodePurpose) =>
    prisma.emailCode.findUnique({ where: { userId_purpose: { userId: (await userOf(label)).id, purpose } } });
  /** Skips the one-minute wait between codes. */
  const age = async (label: string, data: object) =>
    prisma.emailCode.updateMany({ where: { userId: (await userOf(label)).id }, data });
  const codeFor = async (label: string, purpose: CodePurpose): Promise<string> => {
    const issued = await issueCode((await userOf(label)).id, purpose);
    if (!('code' in issued)) throw new Error(`no code, wait ${issued.waitSeconds}`);
    return issued.code;
  };
  const other = (code: string) => (code === '000000' ? '111111' : '000000');

  it('verifies an address with the right code, once', async () => {
    const { email } = await registerUser('verify');
    expect((await userOf('verify')).emailVerifiedAt).toBeNull();
    const code = await codeFor('verify', 'verify_email');
    expect(code).toMatch(/^\d{6}$/);
    expect((await codeRow('verify', 'verify_email'))?.codeHash).not.toContain(code);
    const wrong = await post('verify-email', { email, code: other(code) });
    expect(wrong.status).toBe(400);
    expect(wrong.body.errors[0]).toMatchObject({ field: 'code', code: 'INVALID_CODE' });
    expect((await post('verify-email', { email, code })).status).toBe(200);
    expect((await userOf('verify')).emailVerifiedAt).not.toBeNull();
    expect((await post('verify-email', { email, code })).status).toBe(400);
  });

  it('answers the same whether or not the account exists', async () => {
    await registerUser('exists');
    for (const path of ['forgot-password', 'resend-verification']) {
      const yes = await post(path, { email: emailFor('exists') });
      const no = await post(path, { email: emailFor('ghost') });
      expect([yes.status, no.status]).toEqual([200, 200]);
      expect(yes.body).toEqual(no.body);
    }
    const body = { code: '123456', password: 'WhateverPass9!' };
    const yes = await post('reset-password', { email: emailFor('exists'), ...body });
    const no = await post('reset-password', { email: emailFor('ghost'), ...body });
    expect(yes.status).toBe(400);
    expect(yes.body).toEqual(no.body);
  });

  it('resets a password once, ends old sessions and verifies the address', async () => {
    const { email, res: reg } = await registerUser('reset');
    const code = await codeFor('reset', 'reset_password');
    expect((await post('reset-password', { email, code, password: 'BrandNewPass9!' })).status).toBe(200);
    expect((await post('login', { email, password: 'BrandNewPass9!' })).status).toBe(200);
    expect((await post('login', { email, password: PASSWORD })).status).toBe(401);
    expect((await post('refresh', { refreshToken: reg.body.data.refreshToken })).status).toBe(401);
    expect((await userOf('reset')).emailVerifiedAt).not.toBeNull();
    expect((await post('reset-password', { email, code, password: 'YetAnother9!' })).status).toBe(400);
  });

  it('a code works for one purpose and one user only', async () => {
    const { email } = await registerUser('purpose');
    const { email: stranger } = await registerUser('stranger');
    const code = await codeFor('purpose', 'verify_email');
    await codeFor('purpose', 'reset_password');
    await codeFor('stranger', 'verify_email');
    const reset = await post('reset-password', { email, code, password: 'WhateverPass9!' });
    const cross = await post('verify-email', { email: stranger, code });
    // One chance in a million that two random codes match.
    expect([reset.status, cross.status]).toEqual([400, 400]);
  });

  it('stops after 5 tries, even sent together and even with the right code', async () => {
    const { email } = await registerUser('guess');
    const code = await codeFor('guess', 'verify_email');
    const tries = await Promise.all(Array.from({ length: 8 }, () => post('verify-email', { email, code: other(code) })));
    expect(tries.every((r) => r.status === 400)).toBe(true);
    expect((await codeRow('guess', 'verify_email'))?.attempts).toBe(5);
    expect((await post('verify-email', { email, code })).status).toBe(400);
  });

  it('refuses an expired code', async () => {
    const { email } = await registerUser('late');
    const code = await codeFor('late', 'verify_email');
    await age('late', { expiresAt: new Date(Date.now() - 1000) });
    expect((await post('verify-email', { email, code })).status).toBe(400);
  });

  it('waits a minute between codes, allows 5 an hour, and a new code replaces the old', async () => {
    const { email } = await registerUser('resend');
    const { id } = await userOf('resend');
    const first = await codeFor('resend', 'verify_email');
    expect(await issueCode(id, 'verify_email')).toHaveProperty('waitSeconds');
    let latest = first;
    for (let i = 0; i < 4; i++) {
      await age('resend', { sentAt: new Date(Date.now() - 61_000) });
      latest = await codeFor('resend', 'verify_email');
    }
    await age('resend', { sentAt: new Date(Date.now() - 61_000) });
    expect(await issueCode(id, 'verify_email')).toHaveProperty('waitSeconds');
    if (first !== latest) expect((await post('verify-email', { email, code: first })).status).toBe(400);
    expect((await post('verify-email', { email, code: latest })).status).toBe(200);
  });

  it('two requests at once make one code', async () => {
    await registerUser('double');
    const { id } = await userOf('double');
    const both = await Promise.all([issueCode(id, 'verify_email'), issueCode(id, 'verify_email')]);
    expect(both.filter((r) => 'code' in r)).toHaveLength(1);
  });

  it('changing a password needs the current password and a code', async () => {
    const { email, res } = await registerUser('change');
    const token = res.body.data.accessToken as string;
    const body = { currentPassword: PASSWORD, newPassword: 'NewPassword9!' };
    expect((await post('change-password', body)).status).toBe(401);
    expect((await post('change-password/code', { currentPassword: 'wrong-one' }, token)).status).toBe(400);
    const missing = await post('change-password', body, token);
    expect(missing.body.errors[0].code).toBe('CODE_REQUIRED');
    expect((await post('change-password/code', { currentPassword: PASSWORD }, token)).status).toBe(200);
    expect((await post('change-password/code', { currentPassword: PASSWORD }, token)).status).toBe(429);
    await age('change', { sentAt: new Date(Date.now() - 61_000) });
    const code = await codeFor('change', 'change_password');
    expect((await post('change-password', { ...body, code: other(code) }, token)).status).toBe(400);
    expect((await post('login', { email, password: PASSWORD })).status).toBe(200);
    expect((await post('change-password', { ...body, code }, token)).status).toBe(200);
    expect((await post('login', { email, password: 'NewPassword9!' })).status).toBe(200);
  });
});
