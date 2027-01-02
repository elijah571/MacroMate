import type { FetchBaseQueryError } from '@reduxjs/toolkit/query/react';
import type { SerializedError } from '@reduxjs/toolkit';

export type ApiError = FetchBaseQueryError | SerializedError | undefined;
interface Body { message?: string; errors?: { field?: string; message: string }[] }

/** Turns the validator's number messages into plain words. */
function plain(message: string): string {
  const [, sign, limit] = /expected number to be ([<>]=?)([\d.]+)/.exec(message) ?? [];
  if (!sign) return message;
  if (sign === '>') return `Enter a number above ${limit}.`;
  return `Enter ${limit} or ${sign.startsWith('<') ? 'less' : 'more'}.`;
}

const bodyOf = (error: unknown): Body | undefined => {
  const data = (error as { data?: unknown } | undefined)?.data;
  return data && typeof data === 'object' ? (data as Body) : undefined;
};

/** What went wrong, in words the user can act on. */
export function errorMessage(error: unknown): string {
  const status = (error as { status?: unknown } | undefined)?.status;
  if (status === 'FETCH_ERROR') return 'Could not reach the server. Check your connection and try again.';
  const body = bodyOf(error);
  // The rate limiter's reply carries an error code. Other 429s say how long to wait.
  if (status === 429 && (!body?.message || body.errors?.length)) return 'Too many tries. Wait a few minutes, then try again.';
  if (body?.errors?.length && body.message === 'Validation failed') return plain(body.errors[0]!.message);
  if (body?.message && typeof status === 'number' && status < 500) return body.message;
  return 'The server had a problem. Try again in a moment.';
}

/** Messages for single form fields, by field name. */
export function fieldErrors(error: unknown): Record<string, string> {
  return Object.fromEntries((bodyOf(error)?.errors ?? []).filter((e) => e.field).map((e) => [e.field!, plain(e.message)]));
}
export const statusOf = (error: unknown): unknown => (error as { status?: unknown } | undefined)?.status;
