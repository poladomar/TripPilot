export const MAX_STORED_MONEY = 2_147_483_647;
export const currencyScale = (currency: string) =>
  currency === "JPY" ? 1 : 100;

function fraction(value: number | string) {
  const [whole, exponent = "0"] = String(value).toLowerCase().split("e");
  if (!/^\d+(\.\d+)?$/.test(whole) || !/^[+-]?\d{1,2}$/.test(exponent))
    throw new Error("Invalid amount or rate");
  const [digits, decimal = ""] = whole.split(".");
  const power = Number(exponent) - decimal.length;
  const numerator = BigInt(digits + decimal);
  return power >= 0
    ? ([numerator * 10n ** BigInt(power), 1n] as const)
    : ([numerator, 10n ** BigInt(-power)] as const);
}

function rounded(numerator: bigint, denominator: bigint) {
  const value = Number((numerator * 2n + denominator) / (denominator * 2n));
  if (!Number.isSafeInteger(value) || value > MAX_STORED_MONEY)
    throw new Error("Amount exceeds the supported range");
  return value;
}

export function toMinor(value: number | string, currency: string) {
  const [numerator, denominator] = fraction(value);
  return rounded(numerator * BigInt(currencyScale(currency)), denominator);
}

export function convertMinor(
  value: number,
  from: string,
  to: string,
  rate: number | string,
) {
  if (
    !Number.isSafeInteger(value) ||
    value < 0 ||
    !Number.isFinite(Number(rate)) ||
    Number(rate) <= 0
  )
    throw new Error("Invalid conversion");
  const [numerator, denominator] = fraction(rate);
  return rounded(
    BigInt(value) * numerator * BigInt(currencyScale(to)),
    denominator * BigInt(currencyScale(from)),
  );
}

export const rateStamp = (quote: { rate: number; date: string | null }) =>
  `${quote.rate}@${quote.date ?? ""}`;

export const allocationCategories = [
  "Flights",
  "Accommodation",
  "Food",
  "Transportation",
  "Attractions",
  "Shopping",
  "Entertainment",
  "Other",
  "Emergency reserve",
] as const;
export const budgetPresets = {
  Budget: [20, 32, 18, 12, 8, 2, 2, 1, 5],
  Standard: [18, 32, 20, 10, 10, 3, 2, 0, 5],
  Luxury: [16, 36, 20, 8, 8, 4, 3, 0, 5],
  Family: [22, 30, 18, 8, 10, 2, 3, 0, 7],
  Backpacker: [20, 25, 20, 15, 8, 2, 3, 0, 7],
} as const;

export function allocatedAmount(total: number, percent: number) {
  return Math.round((total * percent) / 100);
}

export function partitionBudget(total: number, percentages: readonly number[]) {
  const raw = percentages.map((value) => (total * value) / 100);
  const amounts = raw.map(Math.floor);
  const remainder = total - amounts.reduce((sum, value) => sum + value, 0);
  const order = raw
    .map((value, index) => ({ index, fraction: value - amounts[index] }))
    .sort((a, b) => b.fraction - a.fraction);
  for (const { index } of order.slice(0, remainder)) amounts[index]++;
  return amounts;
}
