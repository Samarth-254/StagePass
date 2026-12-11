/**
 * Converts a non-negative monetary amount (number or numeric string with at most 2 decimals)
 * into integer cents to avoid floating-point arithmetic errors.
 */
export function toCents(amount: number | string): number {
  const num = typeof amount === 'string' ? Number(amount) : amount;
  if (!Number.isFinite(num) || num < 0) {
    throw new Error('Price must be a non-negative finite number');
  }

  const roundedToTwoDecimals = Math.round(num * 100) / 100;
  if (Math.abs(num - roundedToTwoDecimals) > 1e-9) {
    throw new Error('Price must have at most 2 decimal places');
  }

  return Math.round(num * 100);
}

/**
 * Multiplies unit price in integer cents by an integer quantity.
 */
export function multiplyCents(unitCents: number, quantity: number): number {
  return unitCents * quantity;
}

/**
 * Converts integer cents into a 2-decimal number for JSON API responses.
 */
export function centsToNumber(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

/**
 * Formats integer cents as a fixed-point string suitable for PostgreSQL NUMERIC(10,2).
 */
export function centsToDbString(cents: number): string {
  return (cents / 100).toFixed(2);
}
