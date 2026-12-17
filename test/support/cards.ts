/** Public test card numbers only. */
export const VISA = '4111111111111111';
export const MASTERCARD = '5555555555554444';
/** 19 digits, routed to the domestic scheme host, which has no backup. */
export const VERVE = '5061000000000000007';

/** Passes length checks but fails Luhn. */
export const BAD_LUHN = '4111111111111112';

/** MMYY as keyed on the card screen, months from now. */
export function expiry(monthsFromNow = 24): string {
  const d = new Date();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + monthsFromNow);
  return String(d.getUTCMonth() + 1).padStart(2, '0') + String(d.getUTCFullYear() % 100).padStart(2, '0');
}

/** First six, stars, last four, as the switch masks it. */
export function masked(pan: string): string {
  return pan.slice(0, 6) + '*'.repeat(pan.length - 10) + pan.slice(-4);
}

/** "4111111111111111" shown as "4111 1111 1111 1111". */
export function grouped(pan: string): string {
  return pan.replace(/(\d{4})(?=\d)/g, '$1 ');
}

/** 1250 minor units shown as "NGN 12.50". */
export function naira(minor: number): string {
  const major = Math.trunc(minor / 100).toLocaleString('en-US');
  return `NGN ${major}.${String(minor % 100).padStart(2, '0')}`;
}
