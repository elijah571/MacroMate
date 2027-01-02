interface ApiFailure { status?: number | string; data?: { message?: string; errors?: { field?: string; message: string }[] } }

/** What went wrong, in words the user can act on. */
export function errorMessage(error: unknown): string {
  const { status, data } = (error ?? {}) as ApiFailure;
  if (data?.message === 'Validation failed' && data.errors?.[0]) return data.errors[0].message;
  if (data?.message && typeof status === 'number' && status < 500) return data.message;
  if (typeof status === 'number') return 'The server had a problem. Try again in a moment.';
  return 'Could not reach the server. Check your connection and try again.';
}

/** The password rule, checked before the server does. */
export function passwordProblem(password: string, again: string): string | null {
  if (password.length < 8) return 'Use at least 8 characters for the password.';
  if (password.length > 128) return 'Use 128 characters or fewer for the password.';
  return password === again ? null : 'The two passwords are different.';
}
