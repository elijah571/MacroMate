/**
 * Where the login tokens live in the browser.
 *
 * "Keep me logged in" uses localStorage, which survives closing the browser and
 * is shared by every tab. Otherwise sessionStorage, which ends with the tab.
 */
export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export const SESSION_KEY = 'macro.session';

function read(storage: Storage): Tokens | null {
  try {
    const value = JSON.parse(storage.getItem(SESSION_KEY) ?? 'null') as Partial<Tokens> | null;
    return value?.accessToken && value.refreshToken
      ? { accessToken: value.accessToken, refreshToken: value.refreshToken }
      : null;
  } catch {
    return null;
  }
}

export const session = {
  get(): Tokens | null {
    return read(sessionStorage) ?? read(localStorage);
  },
  /** True when this login should survive closing the browser. */
  isKept(): boolean {
    return !read(sessionStorage) && read(localStorage) !== null;
  },
  /** Starts a session after log-in or sign-up. */
  start(tokens: Tokens, keep: boolean): void {
    session.clear();
    (keep ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(tokens));
  },
  /** Stores refreshed tokens in the same place the session already lives. */
  update(tokens: Tokens): void {
    (read(sessionStorage) ? sessionStorage : localStorage).setItem(SESSION_KEY, JSON.stringify(tokens));
  },
  clear(): void {
    sessionStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(SESSION_KEY);
  },
};
