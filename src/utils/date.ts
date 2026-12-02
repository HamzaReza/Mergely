/** Local calendar date as YYYY-MM-DD. */
export function localDateKey(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** UTC calendar date as YYYY-MM-DD (daily challenge seed). */
export function utcDateKey(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}
