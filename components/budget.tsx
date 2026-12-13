"use client";
import { useState } from "react";
import { Wallet } from "lucide-react";
import type { Expense } from "@prisma/client";
import {
  budgetSummary,
  currencies,
  expenseCategories,
  major,
  money,
} from "@/lib/planning";
import { ExpenseChart } from "./chart";
import { Form, Field, Select, type Action } from "./form";
import { travel } from "./travel-data";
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
            min={currency === "JPY" ? 1 : 0.01}
            max="10000000"
            step={currency === "JPY" ? 1 : 0.01}
            required
            defaultValue={expense ? major(expense.amount, currency) : undefined}
          />
        </Field>
        <Field label="Expense type">
          <Select
            name="kind"
            options={["Planned", "Actual"]}
            value={expense?.actual ? "Actual" : "Planned"}
          />
        </Field>
      </div>
    </>
  );
}
export function Budget({
  action,
  expenses,
  currency,
  budget,
  travelers,
}: {
  action: Action;
  expenses: Expense[];
  currency: string;
  budget: number;
  travelers: number;
}) {
  const totals = budgetSummary(budget, travelers, expenses);
  const [conversion, setConversion] = useState("");
  const [pending, setPending] = useState(false);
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
      const formatted = new Intl.NumberFormat("en", {
        style: "currency",
        currency: to,
      }).format(Number(input.get("amount")) * result.rate);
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
      <h3>Actual spending by category</h3>
      <ExpenseChart
        currency={currency}
        data={Object.entries(totals.categories).map(([name, value]) => ({
          name,
          value: major(value, currency),
        }))}
      />
      <details>
        <summary>Add an expense</summary>
        <Form action={action} label="Add expense" reset>
          <ExpenseFields currency={currency} />
        </Form>
      </details>
      {expenses.length ? (
        expenses.map((expense) => (
          <article key={expense.id} className="stack tight">
            <div className="list-row">
              <strong>{expense.title}</strong>
              <span>{money(expense.amount, currency)}</span>
            </div>
            <p>
              {expense.category} · {expense.actual ? "Actual" : "Planned"}
            </p>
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
        <p>No expenses recorded yet.</p>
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
            Enter expenses in {currency}. Use the converter to estimate amounts
            in your trip currency.
          </p>
        </form>
      </details>
    </section>
  );
}
