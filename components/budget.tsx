"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Wallet } from "lucide-react";
import type { Expense } from "@prisma/client";
import {
  budgetSummary,
  currencies,
  expenseCategories,
  major,
  money,
} from "@/lib/planning";
import {
  allocationCategories,
  budgetPresets,
  convertMinor,
  partitionBudget,
  toMinor,
} from "@/lib/money";
import { Form, Field, Select, type Action } from "./form";
import { travel } from "./travel-data";
const ExpenseChart = dynamic(
  () => import("./chart").then((module) => module.ExpenseChart),
  {
    ssr: false,
    loading: () => <div className="skeleton" aria-label="Loading chart" />,
  },
);
export function TripButton({
  action,
  operation,
  id,
  label,
  confirm,
}: {
  action: Action;
  operation: string;
  id?: string;
  label: string;
  confirm?: string;
}) {
  return (
    <Form
      action={action}
      label={label}
      compact
      className="inline"
      confirm={confirm}
    >
      <input type="hidden" name="operation" value={operation} />
      {id && <input type="hidden" name="id" value={id} />}
    </Form>
  );
}
function ExpenseFields({
  expense,
  currency,
}: {
  expense?: Expense;
  currency: string;
}) {
  const [from, setFrom] = useState(expense?.originalCurrency ?? currency);
  const initialAmount = expense
    ? major(
        expense.originalAmount ?? expense.amount,
        expense.originalCurrency ?? currency,
      )
    : undefined;
  const [value, setValue] = useState(
    initialAmount === undefined ? "" : String(initialAmount),
  );
  const [result, setRate] = useState<{
    currency: string;
    rate?: number;
    date?: string | null;
  }>();
  useEffect(() => {
    if (from === currency) return;
    const request = new AbortController();
    travel<{ rate: number; date: string | null }>(
      { type: "exchange", from, to: currency },
      request.signal,
    )
      .then((quote) => {
        if (!request.signal.aborted) setRate({ currency: from, ...quote });
      })
      .catch(() => {
        if (!request.signal.aborted) setRate({ currency: from });
      });
    return () => request.abort();
  }, [from, currency]);
  let converted: string | undefined;
  if (result?.currency === from && result.rate && value) {
    try {
      converted = money(
        convertMinor(toMinor(value, from), from, currency, result.rate),
        currency,
      );
    } catch {
      /* Validation also runs on save. */
    }
  }
  return (
    <>
      <input type="hidden" name="operation" value="expense" />
      {expense && <input type="hidden" name="id" value={expense.id} />}
      <Field label="Expense name">
        <input
          name="title"
          required
          maxLength={120}
          defaultValue={expense?.title}
        />
      </Field>
      <div className="two">
        <Field label="Expense category">
          <Select
            name="category"
            options={expenseCategories}
            value={expense?.category}
          />
        </Field>
        <Field label="Amount">
          <input
            name="amount"
            type="number"
            min={from === "JPY" ? 1 : 0.01}
            max="10000000"
            step={from === "JPY" ? 1 : 0.01}
            required
            defaultValue={initialAmount}
            onChange={(event) => setValue(event.target.value)}
          />
        </Field>
        <Field label="Expense type">
          <Select
            name="kind"
            options={["Planned", "Actual"]}
            value={expense?.actual ? "Actual" : "Planned"}
          />
        </Field>
        <Field label="Expense currency">
          <Select
            name="originalCurrency"
            options={currencies}
            value={from}
            onChange={(event) => setFrom(event.target.value)}
          />
        </Field>
        <Field label="Expense date">
          <input
            type="date"
            name="spentOn"
            defaultValue={expense?.spentOn ?? undefined}
          />
        </Field>
      </div>
      <Field label="Expense notes">
        <textarea name="notes" maxLength={2000} defaultValue={expense?.notes} />
      </Field>
      {from !== currency && (
        <p role="status">
          {converted
            ? `Estimated ${converted} · Frankfurter ${result?.date}`
            : result?.currency === from && !result.rate
              ? "Reference rate unavailable."
              : `The expense will be converted to ${currency}.`}
        </p>
      )}
    </>
  );
}
export function Budget({
  action,
  expenses,
  currency,
  budget,
  travelers,
  days,
  tripId,
  allocations,
}: {
  action: Action;
  expenses: Expense[];
  currency: string;
  budget: number;
  travelers: number;
  days: number;
  tripId: string;
  allocations: { category: string; percent: number }[];
}) {
  const totals = budgetSummary(budget, travelers, expenses);
  const [conversion, setConversion] = useState("");
  const [pending, setPending] = useState(false);
  const [kind, filterKind] = useState("All");
  const [category, filterCategory] = useState("");
  const [sort, sortBy] = useState("Latest");
  const [allocation, setAllocation] = useState<number[]>(() =>
    allocations.length
      ? allocationCategories.map(
          (category) =>
            allocations.find((item) => item.category === category)?.percent ??
            0,
        )
      : [...budgetPresets.Standard],
  );
  const allocationTotal = allocation.reduce((sum, item) => sum + item, 0);
  const limits =
    allocationTotal === 100
      ? partitionBudget(budget, allocation)
      : allocation.map(() => 0);
  const daily: Record<string, number> = {};
  expenses
    .filter((item) => item.actual)
    .forEach((item) => {
      const day = item.spentOn || "Undated";
      daily[day] = (daily[day] ?? 0) + item.amount;
    });
  const visible = expenses
    .filter(
      (item) =>
        (!category || category === item.category) &&
        (kind === "All" || item.actual === (kind === "Actual")),
    )
    .sort((a, b) =>
      sort === "Highest amount"
        ? b.amount - a.amount
        : (b.spentOn || b.createdAt.toISOString()).localeCompare(
            a.spentOn || a.createdAt.toISOString(),
          ),
    );
  async function convert(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setConversion("");
    const input = new FormData(event.currentTarget);
    const from = String(input.get("from")),
      to = String(input.get("to"));
    try {
      const result = await travel<{ rate: number; date: string | null }>({
        type: "exchange",
        from,
        to,
      });
      const formatted = money(
        convertMinor(
          toMinor(String(input.get("amount")), from),
          from,
          to,
          result.rate,
        ),
        to,
      );
      setConversion(
        formatted +
          (result.date ? " · Frankfurter reference rate, " + result.date : ""),
      );
    } catch {
      setConversion("Exchange rates are temporarily unavailable.");
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="panel stack" id="budget">
      <h2 className="trip-section-title">
        <Wallet size={22} aria-hidden="true" /> Travel budget
      </h2>
      <div className="two budget-metrics">
        {[
          ["Total budget", budget],
          ["Planned expenses", totals.planned],
          ["Actual expenses", totals.actual],
          ["Remaining after actual spending", totals.remaining],
          ["Actual per traveler", totals.perTraveler],
          ["Budget per traveler", Math.round(budget / travelers)],
          ["Budget per day", Math.round(budget / Math.max(days, 1))],
          [
            "Budget per traveler per day",
            Math.round(budget / (Math.max(days, 1) * travelers)),
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <p>{label}</p>
            <strong className="metric">{money(Number(value), currency)}</strong>
          </div>
        ))}
      </div>
      {(totals.remaining < 0 || totals.planned > budget) && (
        <p className="error" role="status">
          {totals.remaining < 0
            ? "Actual spending exceeds your trip budget."
            : "Planned expenses exceed your trip budget."}
        </p>
      )}
      <p>
        Budget used · {budget ? Math.round((totals.actual / budget) * 100) : 0}%
      </p>
      <progress
        aria-label="Trip budget used"
        value={Math.min(budget || 1, totals.actual)}
        max={budget || 1}
      />
      <details>
        <summary>Change total budget</summary>
        <Form action={action} label="Save budget" compact>
          <input name="operation" type="hidden" value="setBudget" />
          <Field label={`Budget amount in ${currency}`}>
            <input
              name="budget"
              type="number"
              min="0"
              max="10000000"
              step={currency === "JPY" ? 1 : 0.01}
              defaultValue={major(budget, currency)}
              required
            />
          </Field>
        </Form>
      </details>
      <details>
        <summary>Budget allocations and category limits</summary>
        <Form action={action} label="Save allocations" compact>
          <input type="hidden" name="operation" value="allocation" />
          <Field label="Allocation preset">
            <select
              defaultValue=""
              onChange={(event) => {
                const preset =
                  budgetPresets[
                    event.target.value as keyof typeof budgetPresets
                  ];
                if (preset) setAllocation([...preset]);
              }}
            >
              <option value="">Choose a preset</option>
              {Object.keys(budgetPresets).map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </Field>
          {allocationCategories.map((name, index) => (
            <div className="list-row" key={name}>
              <Field label={`${name} percentage`}>
                <input
                  name={`allocation-${index}`}
                  type="number"
                  min="0"
                  max="100"
                  value={allocation[index]}
                  onChange={(event) =>
                    setAllocation(
                      allocation.map((value, position) =>
                        position === index ? Number(event.target.value) : value,
                      ),
                    )
                  }
                  required
                />
              </Field>
              <span>{money(limits[index], currency)} limit</span>
              {(totals.categories[name] ?? 0) > limits[index] && (
                <span className="error">Over category limit</span>
              )}
            </div>
          ))}
          <p aria-live="polite">Allocated {allocationTotal}%</p>
        </Form>
      </details>
      <h3>Actual spending by category</h3>
      <ExpenseChart
        donut
        currency={currency}
        data={Object.entries(totals.categories).map(([name, value]) => ({
          name,
          value: major(value, currency),
        }))}
      />
      <details>
        <summary>Daily spending and planned comparison</summary>
        <h3>Actual spending by date</h3>
        <ExpenseChart
          currency={currency}
          data={Object.entries(daily)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([name, value]) => ({ name, value: major(value, currency) }))}
        />
        <h3>Planned and actual expenses</h3>
        <ExpenseChart
          currency={currency}
          data={[
            { name: "Planned", value: major(totals.planned, currency) },
            { name: "Actual", value: major(totals.actual, currency) },
          ]}
        />
      </details>
      <details>
        <summary>Add an expense</summary>
        <Form action={action} label="Add expense" reset>
          <ExpenseFields currency={currency} />
        </Form>
      </details>
      {expenses.length > 0 && (
        <div className="stack tight">
          <div className="two">
            <Field label="Filter by expense type">
              <select
                value={kind}
                onChange={(event) => filterKind(event.target.value)}
              >
                <option>All</option>
                <option>Actual</option>
                <option>Planned</option>
              </select>
            </Field>
            <Field label="Filter by expense category">
              <select
                value={category}
                onChange={(event) => filterCategory(event.target.value)}
              >
                <option value="">All categories</option>
                {expenseCategories.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </Field>
            <Field label="Sort expenses">
              <select
                value={sort}
                onChange={(event) => sortBy(event.target.value)}
              >
                <option>Latest</option>
                <option>Highest amount</option>
              </select>
            </Field>
          </div>
          <a className="text-link" href={`/trips/${tripId}/export?format=csv`}>
            Download expenses CSV
          </a>
        </div>
      )}
      {visible.length ? (
        visible.map((expense) => (
          <article key={expense.id} className="stack tight">
            <div className="list-row">
              <strong>{expense.title}</strong>
              <span>{money(expense.amount, currency)}</span>
            </div>
            <p>
              {expense.category} · {expense.actual ? "Actual" : "Planned"}
              {expense.spentOn ? ` · ${expense.spentOn}` : ""}
            </p>
            {expense.originalCurrency &&
              expense.originalCurrency !== currency &&
              expense.originalAmount !== null && (
                <p>
                  Original{" "}
                  {money(expense.originalAmount, expense.originalCurrency)} ·
                  Rate {expense.exchangeRate} {expense.exchangeDate ?? ""}
                </p>
              )}
            {expense.notes && <p>{expense.notes}</p>}
            <details>
              <summary>Edit {expense.title}</summary>
              <Form action={action} label="Save expense">
                <ExpenseFields expense={expense} currency={currency} />
              </Form>
              <TripButton
                action={action}
                id={expense.id}
                operation="deleteExpense"
                label="Delete expense"
                confirm="Delete this expense?"
              />
            </details>
          </article>
        ))
      ) : (
        <p>
          {expenses.length
            ? "No expenses match these filters."
            : "No expenses recorded yet."}
        </p>
      )}
      <details>
        <summary>Convert currency</summary>
        <form onSubmit={convert} className="form">
          <Field label="Amount to convert">
            <input
              name="amount"
              type="number"
              min="0"
              step="0.01"
              max="10000000"
              defaultValue="100"
              required
            />
          </Field>
          <div className="two">
            <Field label="From">
              <Select name="from" options={currencies} value={currency} />
            </Field>
            <Field label="To">
              <Select
                name="to"
                options={currencies}
                value={currency === "USD" ? "EUR" : "USD"}
              />
            </Field>
          </div>
          <button className="button outline" disabled={pending}>
            {pending ? "Converting…" : "Convert"}
          </button>
          <p role="status">{conversion}</p>
          <p>
            Frankfurter rates are estimates. Your bank may apply a different
            rate or fees.
          </p>
        </form>
      </details>
    </section>
  );
}
