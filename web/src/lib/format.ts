const pad = (n: number): string => String(n).padStart(2, '0');

/** A local calendar day as YYYY-MM-DD. */
export function dayKey(date = new Date()): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
export function addDays(day: string, by: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return dayKey(new Date(y, m - 1, d + by));
}
export const isDay = (value: string | null): value is string => Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && dayKey(new Date(`${value}T12:00:00`)) === value);

export function longDay(day: string): string {
  const today = dayKey();
  if (day === today) return 'Today';
  if (day === addDays(today, -1)) return 'Yesterday';
  return new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
}
export const shortDay = (day: string): string => new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
export const timeOf = (iso: string): string => new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

export const whole = (n: number): string => Math.round(n).toLocaleString();
export const oneDecimal = (n: number): string => n.toLocaleString(undefined, { maximumFractionDigits: 1 });

const HOURS: Record<string, number> = { Breakfast: 8, Lunch: 13, Dinner: 19, Snacks: 16 };
/** When a meal was eaten, for logging it on a past day. Undefined means now. */
export function eatenAt(day: string, category: string): string | undefined {
  if (day === dayKey()) return undefined;
  return new Date(`${day}T${pad(HOURS[category] ?? 12)}:00:00`).toISOString();
}
