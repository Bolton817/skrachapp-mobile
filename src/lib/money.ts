export const DEFAULT_CURRENCY = "KES";

export function fromCents(amountCents: number): number {
  return amountCents / 100;
}

/**
 * Exact parity with webapp/src/services/shop/money.ts.
 */
export function formatMoney(amountCents: number, currency = DEFAULT_CURRENCY): string {
  const major = fromCents(amountCents);
  const label = currency === "KES" ? "Ksh" : currency;
  const formatted = Number.isInteger(major)
    ? major.toLocaleString()
    : major.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
  return `${label} ${formatted}`;
}
