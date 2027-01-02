import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Minimal browser pieces, so the real refresh logic runs in Node. */
class MemoryStorage { private m = new Map<string, string>(); getItem(k: string) { return this.m.get(k) ?? null; } setItem(k: string, v: string) { this.m.set(k, v); } removeItem(k: string) { this.m.delete(k); } }

const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const ok = (data: unknown) => reply(200, { success: true, message: 'ok', data });
const no = (status: number) => reply(status, { success: false, message: 'no' });

async function setup(refresh: (used: string) => Response | Promise<Response>) {
  vi.resetModules();
  vi.stubGlobal('localStorage', new MemoryStorage());
  vi.stubGlobal('sessionStorage', new MemoryStorage());
  vi.stubGlobal('window', { addEventListener: () => undefined });
  vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (X11; Linux) Chrome/140.0 Safari/537', onLine: true });
  vi.stubGlobal('__API_URL__', 'http://api.test/api/v1');
  let good = 'access-2'; const refreshes: string[] = []; const names: (string | null)[] = [];
  vi.stubGlobal('fetch', async (input: Request) => {
    const url = new URL(input.url).pathname.replace('/api/v1', '');
    names.push(input.headers.get('x-device-name'));
    if (url === '/auth/refresh') { const used = ((await input.json()) as { refreshToken: string }).refreshToken; refreshes.push(used); return refresh(used); }
    if (url === '/auth/login') return no(401);
    return input.headers.get('authorization') === `Bearer ${good}` ? ok({ dailyCalorieGoal: 2000, waterGoalMl: 2000, amountMl: 0, date: 'x' }) : no(401);
  });
  const { session } = await import('../src/auth/session');
  session.start({ accessToken: 'access-1', refreshToken: 'refresh-1' }, true);
  const { store } = await import('../src/app/store');
  const { api } = await import('../src/api/api');
  return { store, api, session, refreshes, names, setGood: (v: string) => { good = v; } };
}
const pair = () => ok({ accessToken: 'access-2', refreshToken: 'refresh-2' });

describe('session refresh', () => {
  beforeEach(() => vi.unstubAllGlobals());

  it('refreshes once for several requests that fail together', async () => {
    const { store, api, session, refreshes, names } = await setup(pair);
    const results = await Promise.all([store.dispatch(api.endpoints.goals.initiate()), store.dispatch(api.endpoints.water.initiate()), store.dispatch(api.endpoints.weightStats.initiate())]);
    expect(results.every((r) => r.isSuccess)).toBe(true);
    expect(refreshes).toEqual(['refresh-1']);
    expect(session.get()).toEqual({ accessToken: 'access-2', refreshToken: 'refresh-2' });
    expect(names[0]).toBe('Chrome on Linux');
  });

  it('uses tokens another tab already refreshed', async () => {
    const { store, api, session, refreshes } = await setup(pair);
    const pending = store.dispatch(api.endpoints.goals.initiate());
    session.update({ accessToken: 'access-2', refreshToken: 'refresh-2' });
    expect((await pending).isSuccess).toBe(true);
    expect(refreshes).toEqual([]);
  });

  it('logs out and forgets cached data when the server ends the session', async () => {
    const { store, api, session, setGood } = await setup(() => no(401));
    setGood('access-1');
    await store.dispatch(api.endpoints.goals.initiate());
    expect(Object.keys(store.getState().api.queries)).toHaveLength(1);
    setGood('none');
    await store.dispatch(api.endpoints.water.initiate());
    expect(session.get()).toBeNull();
    expect(store.getState().auth).toEqual({ status: 'signedOut', expired: true });
    expect(Object.keys(store.getState().api.queries)).toHaveLength(0);
  });

  it.each([['a server problem', () => no(503)], ['too many requests', () => no(429)], ['no network', () => Promise.reject(new TypeError('offline'))]])('keeps the session through %s', async (_name, refresh) => {
    const { store, api, session } = await setup(refresh);
    expect((await store.dispatch(api.endpoints.goals.initiate())).isError).toBe(true);
    expect(session.get()?.refreshToken).toBe('refresh-1');
    expect(store.getState().auth.status).toBe('signedIn');
  });

  it('does not refresh after a wrong password', async () => {
    const { store, api, refreshes } = await setup(pair);
    await store.dispatch(api.endpoints.logIn.initiate({ email: 'a@b.co', password: 'wrong', keep: true }));
    expect(refreshes).toEqual([]);
  });
});

describe('where the session is kept', () => {
  it('uses this tab only, unless asked to keep it', async () => {
    const { session } = await setup(pair);
    session.start({ accessToken: 'a', refreshToken: 'b' }, false);
    expect(localStorage.getItem('macro.session')).toBeNull();
    session.update({ accessToken: 'c', refreshToken: 'd' });
    expect(session.isKept()).toBe(false);
    expect(localStorage.getItem('macro.session')).toBeNull();
    expect(session.get()?.accessToken).toBe('c');
  });
});
