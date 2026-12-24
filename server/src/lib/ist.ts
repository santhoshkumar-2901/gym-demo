const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Converts a Date into YYYY-MM-DD in Asia/Kolkata (IST, UTC+05:30).
 */
export function toIstDateString(date: Date): string {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const year = ist.getUTCFullYear();
  const month = String(ist.getUTCMonth() + 1).padStart(2, '0');
  const day = String(ist.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parses a YYYY-MM-DD IST date string to UTC midnight of that calendar date (for day-diff math).
 */
export function parseIstDateToDayIndex(istDate: string): number {
  const [y, m, d] = istDate.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / DAY_MS);
}

/**
 * Signed day difference (b - a) in IST calendar days.
 */
export function diffIstDays(aIstDate: string, bIstDate: string): number {
  return parseIstDateToDayIndex(bIstDate) - parseIstDateToDayIndex(aIstDate);
}

/**
 * Adds N calendar days to an IST YYYY-MM-DD string.
 */
export function addIstDays(istDate: string, days: number): string {
  const [y, m, d] = istDate.split('-').map(Number);
  const shifted = new Date(Date.UTC(y, m - 1, d + days));
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats integer paise to INR string, e.g. 250000 -> "₹2,500".
 */
export function formatPaiseToInr(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(rupees);
}
