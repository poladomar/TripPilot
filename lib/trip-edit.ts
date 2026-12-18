import type { Expense } from "@prisma/client";
import { convertMinor, rateStamp } from "./money";
import { exchange } from "./services";

export async function conversionQuote(
  currency: string,
  target: string,
  expenses: Pick<
    Expense,
    "amount" | "id" | "originalAmount" | "originalCurrency" | "title"
  >[],
) {
  const sources = [
    ...new Set([
      currency,
      ...expenses.map((expense) => expense.originalCurrency ?? currency),
    ]),
  ].sort();
  const rates = new Map(
    await Promise.all(
      sources.map(
        async (from) => [from, await exchange(from, target)] as const,
      ),
    ),
  );
  const primary = rates.get(currency)!;
  return {
    rate: primary.rate,
    date: primary.date,
    stamp: sources
      .map((from) => from + ":" + rateStamp(rates.get(from)!))
      .join("|"),
    expenses: expenses.map((item) => {
      const originalCurrency = item.originalCurrency ?? currency;
      const originalAmount = item.originalAmount ?? item.amount;
      const quote = rates.get(originalCurrency)!;
      return {
        id: item.id,
        title: item.title,
        before: item.amount,
        amount: convertMinor(
          originalAmount,
          originalCurrency,
          target,
          quote.rate,
        ),
        originalAmount,
        originalCurrency,
        exchangeRate: String(quote.rate),
        exchangeDate: quote.date,
      };
    }),
  };
}
