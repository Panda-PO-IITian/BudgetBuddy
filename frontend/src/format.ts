export function money(amount: string) {
  const [whole, decimal] = amount.replace("-", "").split(".");
  return (
    (amount.startsWith("-") ? "−" : "") +
    "₹" +
    BigInt(whole).toLocaleString("en-IN") +
    (decimal && decimal !== "00" ? "." + decimal : "")
  );
}
export const displayDate = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Date(day + "T12:00:00Z").toLocaleDateString("en-IN", {
    timeZone: "Asia/Kolkata",
    ...options,
  });

export const periodName = (month: string) =>
  displayDate(month + "-01", { month: "long", year: "numeric" });
export const types = {
  INCOME: "Income",
  EXPENSE: "Expense",
  TRANSFER: "Transfer",
  ADJUSTMENT: "Reconciliation",
  REFUND: "Refund",
};
export const paise = (s: string) => {
  const [whole, fraction = ""] = s.replace("-", "").split(".");
  return (
    (BigInt(whole || 0) * 100n + BigInt(fraction.padEnd(2, "0"))) *
    (s.startsWith("-") ? -1n : 1n)
  );
};
export function decimal(n: bigint) {
  const a = n < 0n ? -n : n;
  return (
    (n < 0n ? "-" : "") +
    String(a / 100n) +
    "." +
    String(a % 100n).padStart(2, "0")
  );
}
