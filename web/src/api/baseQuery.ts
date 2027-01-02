import { fetchBaseQuery, type BaseQueryFn, type FetchArgs, type FetchBaseQueryError } from '@reduxjs/toolkit/query/react';
import { signedOut } from '../auth/authSlice';
import { session, type Tokens } from '../auth/session';

type Query = BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError>;

const rawQuery = fetchBaseQuery({
  baseUrl: __API_URL__,
  prepareHeaders: (headers) => {
    const token = session.get()?.accessToken;
    if (token) headers.set('authorization', `Bearer ${token}`);
    headers.set('x-device-name', deviceName());
    return headers;
  },
});

/** Shown in the list of places the user is logged in. */
function deviceName(): string {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const system = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'a computer';
  return `${browser} on ${system}`;
}

/** Unwraps the API's `{ success, message, data }` envelope. */
const query: Query = async (args, api, extra) => {
  const result = await rawQuery(args, api, extra);
  const body = result.data as { success?: boolean; data?: unknown } | undefined;
  return body?.success ? { data: body.data ?? null, meta: result.meta } : result;
};

/** A 401 from these means wrong details, not an expired login. */
const NO_REFRESH = new Set([
  '/auth/login', '/auth/register', '/auth/logout', '/auth/features',
  '/auth/verify-email', '/auth/resend-verification', '/auth/forgot-password', '/auth/reset-password',
]);

/**
 * Only one refresh may run at a time, across every open tab, because a refresh
 * token works once. Browsers without Web Locks fall back to one per tab, and the
 * server allows a short overlap.
 */
let inThisTab: Promise<unknown> = Promise.resolve();
function exclusively<T>(task: () => Promise<T>): Promise<T> {
  if (navigator.locks) return navigator.locks.request('macro-refresh', task) as Promise<T>;
  const run = inThisTab.then(task, task);
  inThisTab = run.catch(() => undefined);
  return run;
}

export const baseQuery: Query = async (args, api, extra) => {
  const tokenUsed = session.get()?.accessToken;
  const result = await query(args, api, extra);
  const url = typeof args === 'string' ? args : args.url;
  if (result.error?.status !== 401 || NO_REFRESH.has(url)) return result;

  const failure = await exclusively(async (): Promise<FetchBaseQueryError | null> => {
    const current = session.get();
    if (!current) return result.error ?? null;
    // Another request or tab already refreshed while this one was waiting.
    if (current.accessToken !== tokenUsed) return null;

    const refreshed = await query(
      { url: '/auth/refresh', method: 'POST', body: { refreshToken: current.refreshToken } },
      api,
      extra,
    );
    if (refreshed.data) {
      session.update(refreshed.data as Tokens);
      return null;
    }
    // Only a clear "no" from the server ends the session. A network problem or a
    // sleeping server keeps it, and the screen offers to try again.
    if (refreshed.error?.status === 401) {
      session.clear();
      api.dispatch(signedOut({ expired: true }));
    }
    return refreshed.error ?? null;
  });

  return failure ? { error: failure } : query(args, api, extra);
};
