// Whole-rupee contributions. The opening pot grows at an illustrative effective
// annual rate. New deposits earn nothing. Rounding only at the decision boundary.
export function balance(amount: number, annual: number, months: number) {
  return amount * Math.pow(1 + annual / 100, months / 12);
}
export function due(
  goal: number,
  amount: number,
  annual: number,
  months: number,
) {
  return Math.max(
    0,
    Math.ceil((goal - balance(amount, annual, months)) / months - 1e-8),
  );
}
export function eta(
  goal: number,
  amount: number,
  annual: number,
  monthly: number,
) {
  for (let i = 0; i <= 600; i++)
    if (balance(amount, annual, i) + monthly * i >= goal - 1e-7) return i;
  return null;
}
export function project(
  initial: number,
  monthly: number,
  annual: number,
  years: number,
) {
  let sum = initial;
  let growth = Math.pow(1 + annual / 100, 1 / 12);
  for (let i = 0; i < years * 12; i++) sum = sum * growth + monthly;
  return Math.round(sum);
}
export function totals(rows: { amount: number; kind: string }[]) {
  const sum = (k: string) =>
    rows.reduce((a, r) => a + (r.kind === k ? r.amount : 0), 0);
  const income = sum("Income"),
    spent = sum("Expense");
  return { income, spent, net: income - spent };
}

// The income source "Other" shares a label with the expense category.
// Match both fields so a miscellaneous payment cannot inflate the spend chart.
export function categoryExpenses(
  rows: { amount: number; kind: string; category: string }[],
  category: string,
) {
  return rows.reduce(
    (total, row) =>
      total +
      (row.kind === "Expense" && row.category === category ? row.amount : 0),
    0,
  );
}

export function capacity(history: { net: number }[], buffer: number) {
  const average = history.length
    ? Math.round(history.reduce((s, t) => s + t.net, 0) / history.length)
    : 0;
  return { average, available: Math.max(0, average - buffer) };
}
