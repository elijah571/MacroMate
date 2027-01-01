import { afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/shared/infrastructure/prisma.js';

const app = createApp();
const API = '/api/v1';
const stamp = `${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
const emails = ['a', 'b', 'race'].map((n) => `blockers_${n}_${stamp}@example.com`);
const password = 'Passw0rd!x';

const register = (email: string) =>
  request(app).post(`${API}/auth/register`).send({ name: 'Test', email, password });

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { in: emails } } });
  await prisma.$disconnect();
});

describe('client errors are not reported as server errors', () => {
  it('returns 409 when two sign-ups race for one email', async () => {
    const results = await Promise.all([register(emails[2]!), register(emails[2]!)]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it('returns 409 for a barcode that is already taken', async () => {
    const meal = { name: 'Jollof', category: 'Lunch', calories: 500, barcode: stamp };
    const statuses: number[] = [];
    for (const email of emails.slice(0, 2)) {
      const token = (await register(email)).body.data.accessToken as string;
      const res = await request(app).post(`${API}/meals`).set('Authorization', `Bearer ${token}`).send(meal);
      statuses.push(res.status);
    }
    expect(statuses).toEqual([201, 409]);
  });

  it('returns 413 for an oversized body', async () => {
    const res = await request(app).post(`${API}/auth/login`).send({ email: 'x'.repeat(1_200_000) });
    expect(res.status).toBe(413);
  });
});

describe('date of birth format', () => {
  it('refuses day/month dates instead of reading them as month/day', async () => {
    const login = await request(app).post(`${API}/auth/login`).send({ email: emails[0], password });
    const auth = { Authorization: `Bearer ${login.body.data.accessToken as string}` };
    const wrong = await request(app).patch(`${API}/users/me`).set(auth).send({ dateOfBirth: '10/03/1998' });
    expect(wrong.status).toBe(400);
    const right = await request(app).patch(`${API}/users/me`).set(auth).send({ dateOfBirth: '1998-03-10' });
    expect(right.body.data.profile.dateOfBirth).toBe('1998-03-10');
  });
});
