/**
 * Timezone-aware date helpers (§10, §12).
 *
 * The database stores instants (timestamptz) and calendar dates (date). Diary
 * and hydration operate on the USER's local calendar day, so these helpers
 * translate between a user's IANA timezone and UTC instants.
 */

// Formatters are expensive to create, so keep one per timezone.
const dateFormatters = new Map<string, Intl.DateTimeFormat>();

/** Returns the local calendar date (YYYY-MM-DD) for an instant in a timezone. */
export function localDateString(tz: string, at: Date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  let formatter = dateFormatters.get(tz);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    dateFormatters.set(tz, formatter);
  }
  return formatter.format(at);
}

/** The UTC instant corresponding to local midnight of `dateStr` in `tz`. */
export function startOfLocalDayUtc(tz: string, dateStr: string): Date {
  // Interpret the date as UTC midnight, then correct by the zone's offset at
  // that moment (handles DST via the formatted local/UTC difference).
  const asUtc = new Date(`${dateStr}T00:00:00Z`);
  const localeInTz = new Date(asUtc.toLocaleString('en-US', { timeZone: tz }));
  const localeInUtc = new Date(asUtc.toLocaleString('en-US', { timeZone: 'UTC' }));
  const offsetMs = localeInUtc.getTime() - localeInTz.getTime();
  return new Date(asUtc.getTime() + offsetMs);
}

/** [start, end) UTC instants bounding the given local calendar day. */
export function localDayRangeUtc(tz: string, dateStr: string): { start: Date; end: Date } {
  const start = startOfLocalDayUtc(tz, dateStr);
  // Add 24h then re-derive to stay correct across DST transitions.
  const nextDay = localDateString(tz, new Date(start.getTime() + 36 * 3600 * 1000));
  const end = startOfLocalDayUtc(tz, nextDay);
  return { start, end };
}

/** Validates a YYYY-MM-DD string and that it is a real date. */
export function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/**
 * Clock-skew tolerance (ms) allowed when rejecting "future" timestamps. Clients
 * set their own measuredAt/eatenAt from the device clock, which can run a few
 * minutes ahead of the server, so a small amount of future is accepted.
 */
export const FUTURE_SKEW_MS = 5 * 60 * 1000;

/**
 * True if `at` is not in the future beyond the allowed clock-skew tolerance.
 * Used to reject future-dated logs, which would otherwise corrupt "today"
 * totals, latest-weight/BMI, and range analytics.
 */
export function isNotFuture(at: Date, now: Date = new Date(), skewMs: number = FUTURE_SKEW_MS): boolean {
  return at.getTime() <= now.getTime() + skewMs;
}
