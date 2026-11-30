const wholeNumber = /^(?:\d+|\d{1,3}(?:\.\d{3})+)$/u;
const decimalNumber = /^\d+(?:[.,]\d+)?$/u;

export function parseWholeNumber(typed: string): number | null {
  const text = typed.trim();
  if (text === "") {
    return null;
  }
  return wholeNumber.test(text) ? Number(text.replaceAll(".", "")) : Number.NaN;
}

export function parseDecimalNumber(typed: string): number | null {
  const text = typed.trim();
  if (text === "") {
    return null;
  }
  return decimalNumber.test(text) ? Number(text.replace(",", ".")) : Number.NaN;
}

const german = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 });

export function formatNumber(value: number): string {
  return german.format(value);
}
