"use client";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Pie,
  PieChart,
  Cell,
} from "recharts";
export function ExpenseChart({
  data,
  currency,
  donut = false,
}: {
  data: { name: string; value: number }[];
  currency: string;
  donut?: boolean;
}) {
  const format = (value: number) =>
    new Intl.NumberFormat("en", { style: "currency", currency }).format(value);
  if (!data.some((item) => item.value))
    return <p>Track spending to see your chart here.</p>;
  return (
    <>
      <div className="chart" role="group" aria-label={donut ? "Spending by category chart" : "Spending over time chart"}>
        <ResponsiveContainer width="100%" height="100%">
          {donut ? (
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius="46%"
                outerRadius="77%"
                isAnimationActive={false}
              >
                {data.map((item, index) => (
                  <Cell
                    key={item.name}
                    fill={
                      [
                        "#187862",
                        "#6e65ab",
                        "#c37a3c",
                        "#3882a0",
                        "#ac5472",
                        "#66804c",
                      ][index % 6]
                    }
                  />
                ))}
              </Pie>
              <Tooltip
                formatter={(value) => format(Number(value))}
                contentStyle={{
                  background: "var(--surface)",
                  color: "var(--text)",
                }}
              />
            </PieChart>
          ) : (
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
              <Bar
                dataKey="value"
                fill="var(--accent)"
                radius={[6, 6, 0, 0]}
                isAnimationActive={false}
              />
            </BarChart>
          )}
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
