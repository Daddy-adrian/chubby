const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;

function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns the logical YYYY-MM-DD key using a 4:00 AM day cutoff.
 * Any time between 00:00 and 03:59 belongs to the previous calendar day.
 */
export function getLogicalDayKey(date: Date | string = new Date()): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const shifted = new Date(d.getTime() - FOUR_HOURS_MS);
  return toLocalDateKey(shifted);
}

/**
 * Compares whether `date` falls in the same logical 4:00 AM day as `now`.
 */
export function isDateInTodayWith4AMCutoff(
  date: Date | string,
  now: Date = new Date()
): boolean {
  return getLogicalDayKey(date) === getLogicalDayKey(now);
}

/**
 * Formats the 4:00 AM-adjusted date as "EEEE, MMMM d" (e.g., "Friday, December 4").
 */
export function getFormattedLogicalDate(now: Date = new Date()): string {
  const shifted = new Date(now.getTime() - FOUR_HOURS_MS);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(shifted);
}

/**
 * Formats a timestamp for Progress History display.
 */
export function formatShortDate(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}
