"use client";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
export function ExpenseChart({
  data,
  currency,
}: {
  data: { name: string; value: number }[];
  currency: string;
}) {
  const format = (value: number) =>
    new Intl.NumberFormat("en", { style: "currency", currency }).format(value);
  if (!data.some((item) => item.value))
    return <p>Track spending to see your chart here.</p>;
  return (
    <>
      <div className="chart" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 15, bottom: 3, left: 4 }}
          >
            <CartesianGrid vertical={false} stroke="var(--line)" />
            <XAxis
              dataKey="name"
              tick={{ fill: "var(--muted)", fontSize: 12 }}
            />
            <YAxis tick={{ fill: "var(--muted)", fontSize: 12 }} />
            <Tooltip
              formatter={(value) => format(Number(value))}
              contentStyle={{
                background: "var(--surface)",
                color: "var(--text)",
                border: "1px solid var(--line)",
              }}
            />
            <Bar dataKey="value" fill="var(--accent)" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details>
        <summary>Chart data</summary>
        <ul>
          {data.map((item) => (
            <li className="list-row" key={item.name}>
              {item.name}
              <span>{format(item.value)}</span>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}
