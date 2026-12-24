const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });

/** "$1,345 billion", "$2.5 billion", "−$5 billion". */
export function formatBillions(amount: number): string {
  const sign = amount < 0 ? '−' : '';
  return `${sign}$${number.format(Math.abs(amount))} billion`;
}

/** Compact form for tight spaces: "$1,345B". */
export function formatBillionsShort(amount: number): string {
  const sign = amount < 0 ? '−' : '';
  return `${sign}$${number.format(Math.abs(amount))}B`;
}

/** Whole numbers with thousands separators, for axis labels: "1,050". */
export function formatNumber(amount: number): string {
  return number.format(amount);
}
