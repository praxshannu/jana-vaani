/**
 * Format an integer or decimal number using Indian digit grouping (e.g. 500000 -> "5,00,000").
 */
export function formatIndianNumber(value: number): string {
  const isNegative = value < 0;
  const absStr = Math.abs(value).toString();
  const [intPart, decPart] = absStr.split(".");

  let formatted = intPart;
  if (intPart.length > 3) {
    const lastThree = intPart.slice(-3);
    const rest = intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
    formatted = `${rest},${lastThree}`;
  }

  const withDec = decPart !== undefined ? `${formatted}.${decPart}` : formatted;
  return isNegative ? `-${withDec}` : withDec;
}
