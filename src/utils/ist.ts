const IST_TIMEZONE = 'Asia/Kolkata';

/**
 * Returns today's date as YYYY-MM-DD in India Standard Time (IST).
 */
export function getTodayIstDate(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

/**
 * Adds days to a YYYY-MM-DD date string safely without local TZ drift.
 */
export function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return getTodayIstDate();
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  const yy = utc.getUTCFullYear();
  const mm = String(utc.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(utc.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Returns formatted IST timestamp string (e.g. "06 Dec 2026, 01:35:12 AM IST").
 */
export function formatNowIstTimestamp(): string {
  const formatter = new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  return `${formatter.format(new Date())} IST`;
}

/**
 * Formats YYYY-MM-DD nicely for Indian display (e.g. "06 Dec 2026").
 */
export function formatDisplayDate(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(utc);
}

/**
 * Calculates billable rental days between two YYYY-MM-DD dates in IST.
 * Same-day pickup/return counts as 1 day; next-day counts as 1 day (24h window);
 * 2 days apart counts as 2 days, etc.
 */
export function calculateRentalDays(pickupDate: string, returnDate: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(pickupDate) || !/^\d{4}-\d{2}-\d{2}$/.test(returnDate)) {
    return 1;
  }
  const [py, pm, pd] = pickupDate.split('-').map(Number);
  const [ry, rm, rd] = returnDate.split('-').map(Number);
  const startUtc = Date.UTC(py, pm - 1, pd);
  const endUtc = Date.UTC(ry, rm - 1, rd);
  const diffDays = Math.round((endUtc - startUtc) / 86400000);
  if (diffDays < 0) return 0;
  return Math.max(1, diffDays);
}

/**
 * Returns true if two inclusive YYYY-MM-DD ranges overlap.
 */
export function datesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string,
): boolean {
  return startA <= endB && endA >= startB;
}

/**
 * Formats Indian Rupees cleanly (e.g. "₹1,400").
 */
export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}
