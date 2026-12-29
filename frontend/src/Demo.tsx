import PageGuide from "./PageGuide";
import { Compare } from "./Insights";
import Buddy, { type Result } from "./Buddy";
import { confirmAction } from "./confirm";
import MoneyTools from "./MoneyTools";
import { useNavigation } from "./Navigation";
import { Install } from "./Install";
import { Dialog } from "./Dialog";
import { useState, type FormEvent } from "react";

import {
  LayoutDashboard,
  ArrowLeftRight,
  ChartPie,
  Target,
  ChartNoAxesCombined,
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowRight,
  Plus,
  RotateCcw,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  X,
  Utensils,
  House,
  Bus,
  ShoppingBag,
  ReceiptText,
  Sparkles,
  Landmark,
  Search,
  Trash2,
  Menu,
  Check,
  Sun,
  Info,
  BriefcaseBusiness,
  Eye,
  EyeOff,
  Calculator,
  Tags,
  ChartColumn,
  Tag,
  Pencil,
  Coins,
} from "lucide-react";
import { Logo, Valley, Bike } from "./art";
import { due, eta, project, totals, categoryExpenses, capacity } from "./math";

const money = (v: number) =>
  (v < 0 ? "−" : "") + "₹" + Math.abs(Math.round(v)).toLocaleString("en-IN");
const fixed = [
  "Housing",
  "Food",
  "Transport",
  "Shopping",
  "Health",
  "Education",
];
const sources = ["Salary", "Freelance", "Pocket money"];
const defaultLimits = new Map([
  ["Housing", 16000],
  ["Food", 8000],
  ["Transport", 4000],
  ["Shopping", 5000],
  ["Health", 2000],
  ["Education", 4000],
  ["Other", 3000],
]);

const colors = [
  "#0e7964",
  "#ffb855",
  "#9b92f6",
  "#58bcba",
  "#dd8582",
  "#658dc4",
  "#b7bfd0",
  "#d5a7dc",
  "#b3bd5d",
];
const glyphs = [House, Utensils, Bus, ShoppingBag, ReceiptText];
const accounts = ["Bank", "Cash"];
const months = [
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
type Row = {
  id: number;
  name: string;
  kind: string;
  amount: number;
  month: number;
  day: number;
  category: string;
  account: string;
};
const initial: Row[] = [];
function add(
  name: string,
  kind: string,
  amount: number,
  category: string,
  day: number,
  month: number,
  account = "Bank",
) {
  initial.push({
    id: initial.length + 1,
    name,
    kind,
    amount,
    category,
    day,
    month,
    account,
  });
}
// Asha's fictional ledger. Spending totals come from the transactions below.
months.forEach((_, m) => {
  add("Monthly salary", "Income", 45000, "Salary", 1, m);
  add("House rent", "Expense", 14000, "Housing", 3, m);
  add("Metro pass", "Expense", 2400, "Transport", 4, m);
  add(
    "Electricity and internet",
    "Expense",
    m === 0 ? 2400 : 2500,
    "Other",
    7,
    m,
  );
  add(
    "Groceries",
    "Expense",
    [4200, 4500, 4400, 4300, 4800, 4100][m],
    "Food",
    9,
    m,
  );
  add("Fruit and vegetables", "Expense", 1200, "Food", 16, m, "Cash");
  add(
    "Lunches at work",
    "Expense",
    [2100, 2300, 2400, 2000, 3000, 2200][m],
    "Food",
    25,
    m,
  );
});
function expense(
  month: number,
  day: number,
  name: string,
  amount: number,
  category: string,
) {
  add(name, "Expense", amount, category, day, month);
}
expense(0, 11, "Monsoon raincoat", 1800, "Shopping");
expense(0, 14, "Dental checkup", 800, "Health");
expense(0, 19, "Excel workshop", 2500, "Education");
expense(0, 23, "Auto rides", 600, "Transport");
add("Logo design", "Income", 4000, "Freelance", 21, 1);
expense(1, 6, "Design course", 5000, "Education");
expense(1, 12, "Train to visit family", 1100, "Transport");
expense(1, 18, "Household supplies", 1500, "Shopping");
expense(1, 22, "Pharmacy", 500, "Health");
expense(2, 6, "Clinic consultation", 1500, "Health");
expense(2, 8, "Hospital treatment", 15500, "Health");
expense(2, 10, "Cabs to hospital", 1600, "Transport");
expense(2, 20, "Kitchen supplies", 1000, "Shopping");
add("Website design project", "Income", 8000, "Freelance", 23, 3);
expense(3, 5, "Course renewal", 2000, "Education");
expense(3, 13, "Follow-up visit", 500, "Health");
expense(3, 17, "Office bag", 2500, "Shopping");
expense(3, 20, "Auto rides", 600, "Transport");
expense(4, 2, "Festival gifts", 6500, "Shopping");
expense(4, 5, "Festive clothes", 3500, "Shopping");
expense(4, 6, "Train tickets home", 2600, "Transport");
expense(4, 18, "Pharmacy", 500, "Health");
expense(4, 21, "Reference books", 1000, "Education");
add("ATM withdrawal", "Transfer", 2000, "Transfer", 5, 5);
expense(5, 11, "Winter jacket", 2000, "Shopping");
expense(5, 18, "Auto rides", 600, "Transport");
expense(5, 21, "Eye checkup", 1000, "Health");
expense(5, 26, "Professional course", 5000, "Education");
add("Illustration project", "Income", 5000, "Freelance", 27, 5);
const pages = [
  "Overview",
  "Transactions",
  "Budgets",
  "Savings goals",
  "Investments",
  "Money planner",
  "Categories",
  "Insights",
  "Ask Buddy",
];
const navIcons = [
  LayoutDashboard,
  ArrowLeftRight,
  ChartPie,
  Target,
  ChartNoAxesCombined,
  Calculator,
  Tags,
  ChartColumn,
];
const toTime = (v: number | null) =>
  v === null
    ? "Beyond 50 years"
    : v === 0
      ? "Reached"
      : v === 1
        ? "1 month"
        : v + " months";
const today = (m: number) => months[m] + " 2026";
function Field({
  name,
  value,
  set,
  max = 100000000,
  step = 1,
  min = 0,
}: {
  name: string;
  value: number;
  set: (n: number) => void;
  max?: number;
  step?: number;
  min?: number;
}) {
  return (
    <label>
      {name}
      <input
        type="number"
        value={value || ""}
        placeholder="0"
        step={step}
        min={min}
        max={max}
        onChange={(e) =>
          set(
            Math.min(
              max,
              Math.max(
                min,
                step === 1 ? Math.floor(+e.target.value) : +e.target.value,
              ),
            ),
          )
        }
      />
    </label>
  );
}
function NewRow({
  m,
  save,
  entry,
  expense,
  income,
}: {
  m: number;
  save: (r: Row) => void;
  entry?: Row;
  expense: string[];
  income: string[];
}) {
  const [kind, K] = useState(entry?.kind ?? "Expense"),
    [amount, A] = useState(entry?.amount ?? 0),
    [account, W] = useState(entry?.account ?? "Bank"),
    [err, E] = useState("");
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    const category = String(d.get("category") || "Transfer"),
      name = String(d.get("note") || "").trim() || category;
    if (amount < 1) return E("Enter an amount of at least ₹1.");
    save({
      kind,
      name,
      id: entry?.id ?? Date.now(),
      month: m,
      amount,
      category,
      account,
      day: Number(d.get("day")),
    });
  }
  return (
    <form onSubmit={submit} className="stack">
      <p className="note">
        Try sample entries only. Changes last until you reload.
      </p>
      <div className="switch">
        {["Expense", "Income", "Transfer"].map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => K(k)}
          >
            {k}
          </button>
        ))}
      </div>
      <Field name="Amount (₹)" value={amount} set={A} />
      <div className="pair">
        <label>
          {kind === "Transfer" ? "From" : "Account"}
          <select value={account} onChange={(e) => W(e.target.value)}>
            {accounts.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        {kind === "Transfer" ? (
          <label>
            To
            <input value={account === "Bank" ? "Cash" : "Bank"} readOnly />
          </label>
        ) : (
          <label>
            {kind === "Income" ? "Source" : "Category"}
            <select
              name="category"
              key={kind}
              defaultValue={entry?.kind === kind ? entry.category : undefined}
            >
              {Array.from(
                new Set([
                  ...(kind === "Income" ? income : expense),
                  ...(entry?.kind === kind ? [entry.category] : []),
                ]),
              ).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      {kind === "Transfer" && (
        <p className="note">
          Transfers move money between accounts without changing income or
          expenses.
        </p>
      )}
      <label>
        Day in {today(m)}
        <input
          required
          name="day"
          type="number"
          defaultValue={entry?.day ?? 28}
          min={1}
          max={new Date(2026, 7 + m, 0).getDate()}
        />
      </label>
      <label>
        Description (optional)
        <input
          name="note"
          defaultValue={entry?.name}
          maxLength={50}
          placeholder={
            kind === "Transfer" ? "ATM withdrawal" : "What was this for?"
          }
        />
      </label>
      {err && <p role="alert">{err}</p>}
      <button className="primary" type="submit">
        <Check size={17} /> Save transaction
      </button>
    </form>
  );
}
function Trend({ data }: { data: ReturnType<typeof totals>[] }) {
  const [n, N] = useState(6),
    [hover, H] = useState(-1);
  const v = data.slice(-n),
    l = v.length;
  const top = Math.max(
    60000,
    Math.ceil(Math.max(...v.map((t) => Math.max(t.spent, t.income))) / 30000) *
      30000,
  );
  const x = (i: number) => (l === 1 ? 280 : 50 + (475 * i) / (l - 1));
  const y = (a: number) => 160 - (145 * a) / top;
  const path = (k: "income" | "spent") =>
    v
      .map((t, i) =>
        i === 0
          ? "M" + x(i) + " " + y(t[k])
          : "C" +
            [
              (x(i) + x(i - 1)) / 2,
              y(v[i - 1][k]),
              (x(i) + x(i - 1)) / 2,
              y(t[k]),
              x(i),
              y(t[k]),
            ].join(" "),
      )
      .join("");
  return (
    <section className="card cashFlow">
      <div className="line">
        <h2>Cash flow</h2>
        <label className="tinySelect">
          <select
            aria-label="Cash flow period"
            value={n}
            onChange={(e) => {
              N(+e.target.value);
              H(-1);
            }}
          >
            <option value="6">6 months</option>
            <option value="3">3 months</option>
          </select>
          <ChevronDown size={13} />
        </label>
      </div>
      <div className="legend">
        <span>
          <i />
          Income
        </span>
        <span>
          <i />
          Expenses
        </span>
      </div>
      <div className="plot">
        <svg
          viewBox="0 0 545 198"
          role="img"
          aria-label="Income and expenses in rupees through the selected month"
          onMouseLeave={() => H(-1)}
        >
          <defs>
            {["#128568", "#efa452"].map((col, i) => (
              <linearGradient
                key={i}
                id={"fade" + i}
                x1="0"
                x2="0"
                y1="0"
                y2="1"
              >
                <stop stopColor={col} stopOpacity=".19" />
                <stop offset="1" stopColor={col} stopOpacity=".005" />
              </linearGradient>
            ))}
          </defs>
          {[0, 1, 2, 3].map((t) => (
            <g key={t}>
              <text x={0} y={y((t * top) / 3) + 4}>
                {t ? "₹" + Math.round((t * top) / 3000) + "k" : "₹0"}
              </text>
              <path
                d={"M50 " + y((t * top) / 3) + "H525"}
                stroke="#e0e6e6"
                strokeDasharray="4 4"
              />
            </g>
          ))}
          {(["income", "spent"] as const).map((k, j) => (
            <g key={k}>
              <path
                d={path(k) + " L" + x(l - 1) + " 160H" + x(0) + "Z"}
                fill={"url(#fade" + j + ")"}
              />
              <path
                d={path(k)}
                fill="none"
                stroke={j ? "#eea040" : "#098268"}
                strokeWidth={3}
              />
              {v.map((t, i) => (
                <circle
                  key={i}
                  cx={x(i)}
                  cy={y(t[k])}
                  r="4.5"
                  strokeWidth="2.6"
                  fill="white"
                  stroke={j ? "#eea040" : "#098268"}
                />
              ))}
            </g>
          ))}
          {v.map((t, i) => (
            <g key={i} onMouseEnter={() => H(i)} onClick={() => H(i)}>
              <text x={x(i)} textAnchor="middle" y="189">
                {months[data.length - l + i].slice(0, 3)}
              </text>
              <rect
                x={x(i) - 237 / Math.max(l - 1, 1)}
                width={474 / Math.max(l - 1, 1)}
                height={194}
                fill="transparent"
              />
            </g>
          ))}
        </svg>
        {v[hover] && (
          <div className="tooltip">
            {months[data.length - l + hover]} · In {money(v[hover].income)} ·
            Out {money(v[hover].spent)}
          </div>
        )}
      </div>
      <details className="sr">
        <summary>Cash flow table</summary>
        {v.map((t, i) => (
          <p key={i}>
            {months[data.length - l + i]} · Income {money(t.income)}, expenses{" "}
            {money(t.spent)}
          </p>
        ))}
      </details>
    </section>
  );
}
function Spending({
  cat,
  values,
  show,
}: {
  cat: string[];
  values: number[];
  show: (s: string) => void;
}) {
  const sum = values.reduce((a, b) => a + b, 0);
  let off = 0;
  return (
    <section className="card spending">
      <div className="line">
        <h2>Spending by category</h2>
        <button
          className="icon"
          aria-label="Show expenses"
          onClick={() => show("Expense")}
        >
          <ArrowUpRight />
        </button>
      </div>
      <div className="donutBody">
        <div className="ring">
          <svg viewBox="0 0 128 128" aria-hidden="true">
            <circle
              cx="64"
              cy="64"
              r="54"
              stroke="#eef1f2"
              strokeWidth="15"
              fill="none"
            />
            {values.map((v, i) => {
              if (!v) return null;
              let f = (v / sum) * 100,
                start = off;
              off += f;
              return (
                <circle
                  key={i}
                  strokeWidth="16"
                  stroke={colors[i % colors.length]}
                  fill="none"
                  cx="64"
                  cy="64"
                  r="54"
                  pathLength="100"
                  strokeDasharray={Math.max(0.01, f - 0.7) + " 100"}
                  strokeDashoffset={-start}
                  transform="rotate(-90 64 64)"
                />
              );
            })}
          </svg>
          <div>
            <small>Total spent</small>
            <strong>{money(sum)}</strong>
          </div>
        </div>
        <div className="slist">
          {!sum && <p className="note">No spending this month.</p>}
          {cat.map(
            (c, i) =>
              values[i] > 0 && (
                <button key={c} onClick={() => show(c)}>
                  <i style={{ background: colors[i % colors.length] }} />
                  {c}
                  <b>{sum ? +((values[i] * 100) / sum).toFixed(1) : 0}%</b>
                </button>
              ),
          )}
        </div>
      </div>
    </section>
  );
}
function History({
  edit,
  cat,
  rows,
  view,
  del,
}: {
  rows: Row[];
  cat: string[];
  edit?: (id: number) => void;
  view?: () => void;
  del?: (id: number) => void;
}) {
  return (
    <section className="card history">
      <div className="line">
        <h2>{view ? "Recent transactions" : "Activity"}</h2>
        {view ? (
          <button className="text" onClick={view}>
            View all <ArrowRight size={15} />
          </button>
        ) : (
          <span className="sub">{rows.length} entries</span>
        )}
      </div>
      {rows.map((r) => {
        let i = r.kind === "Expense" ? cat.indexOf(r.category) : -1,
          I =
            i < 0
              ? r.kind === "Transfer"
                ? ArrowLeftRight
                : BriefcaseBusiness
              : (glyphs[i] ?? ReceiptText);
        return (
          <div className="transaction" key={r.id}>
            <span
              className="round"
              style={{
                background: (colors[i % colors.length] || "#139173") + "20",
              }}
            >
              <I size={18} />
            </span>
            <div>
              {edit ? (
                <button
                  className="demoEdit"
                  aria-label={"Edit " + r.name}
                  onClick={() => edit(r.id)}
                >
                  <strong>{r.name}</strong> <Pencil size={13} />
                </button>
              ) : (
                <strong>{r.name}</strong>
              )}
              <small>
                {r.category} · {r.account}
                {r.kind === "Transfer"
                  ? r.account === "Cash"
                    ? " → Bank"
                    : " → Cash"
                  : ""}
              </small>
            </div>
            <span>
              {r.day} {months[r.month].slice(0, 3)} 2026
            </span>
            <b className={r.kind === "Income" ? "positive" : ""}>
              {r.kind === "Income" ? "+" : r.kind === "Expense" ? "−" : ""}
              {money(r.amount)}
            </b>
            {del && (
              <button
                className="icon"
                aria-label={"Remove " + r.name}
                onClick={() => del(r.id)}
              >
                <Trash2 size={16} />
              </button>
            )}
          </div>
        );
      })}
      {!rows.length && <p className="note">No entries match this view.</p>}
    </section>
  );
}
function Planner({
  goal,
  saved,
  G,
  S,
  history,
}: {
  goal: number;
  saved: number;
  G: (x: number) => void;
  S: (x: number) => void;
  history: ReturnType<typeof totals>[];
}) {
  const [monthly, M] = useState(7500),
    [months, D] = useState(12),
    [rate, R] = useState(7);

  const [reserve, B] = useState(3000);
  const { average: room, available: realistic } = capacity(history, reserve);
  const needed = due(goal, saved, rate, months),
    plain = due(goal, saved, 0, months);
  return (
    <div className="grid">
      <div className="stack">
        <section className="card stack">
          <div className="line">
            <h2>My motorcycle</h2>
            <Target color="#148269" />
          </div>
          <div className="pair">
            <Field name="Target (₹)" value={goal} set={G} />
            <Field name="Already set aside (₹)" value={saved} set={S} />
          </div>
          <div className="pair">
            <Field name="Monthly deposit (₹)" value={monthly} set={M} />
            <Field name="Monthly buffer (₹)" value={reserve} set={B} />
          </div>
          <label>
            Deadline · {months} months
            <input
              type="range"
              value={months}
              min={1}
              max={60}
              onChange={(e) => D(+e.target.value)}
            />
          </label>
          <label>
            Assumed annual growth on existing savings · {rate}%
            <input
              type="range"
              value={rate}
              min={0}
              max={15}
              step={0.25}
              onChange={(e) => R(+e.target.value)}
            />
          </label>
          <p className="note">
            Only the opening savings earn this illustrative effective annual
            rate. We assume the money is accessible at the goal date. New
            deposits arrive at month end. Taxes and fees are excluded.
          </p>
        </section>
        <section className="card stack">
          <h2>When could I reach it?</h2>
          <div className="compare">
            <strong>Monthly amount</strong>
            <strong>0% growth</strong>
            <strong>{rate}% scenario</strong>
            {[monthly, realistic].map((x, i) => (
              <div key={i}>
                <span>
                  {money(x)}
                  <small>{i ? "History estimate" : "Ideal plan"}</small>
                </span>
                <b>{!goal ? "—" : toTime(eta(goal, saved, 0, x))}</b>
                <b>{!goal ? "—" : toTime(eta(goal, saved, rate, x))}</b>
              </div>
            ))}
          </div>
          <p className="note">
            {!goal
              ? "Add a target amount to see a timeline."
              : "The estimate looks up to 50 years ahead. Adjust the monthly deposit to compare dates."}
          </p>
        </section>
      </div>
      <div className="stack">
        <section className="card dark stack">
          <div className="line">
            Needed each month <CalendarDays size={19} />
          </div>
          <h1>{goal ? money(needed) : "Set a target"}</h1>
          <div>
            To reach {money(goal)} in {months} months
          </div>
          <div className="split">
            <div>
              <small>With no growth</small>
              <strong>{money(plain)}</strong>
            </div>
            <div>
              <small>Monthly difference</small>
              <strong>{money(plain - needed)}</strong>
            </div>
          </div>
        </section>
        <section className="card stack">
          <h2>Does it fit my budget?</h2>
          <p>
            Your average monthly balance after expenses across {history.length}{" "}
            sample {history.length === 1 ? "month" : "months"} is{" "}
            <b>{money(room)}</b>. After keeping {money(reserve)} aside, the
            estimate is <b>{money(realistic)}</b>.
          </p>
          <div className="callout">
            {!goal
              ? "Enter a target to compare your options."
              : saved >= goal
                ? "You have already set aside enough for this goal."
                : realistic === needed
                  ? "This uses your entire estimated capacity. A slower month could delay the goal. Try moving the deadline out by a month."
                  : realistic < needed
                    ? "You would need another " +
                      money(needed - realistic) +
                      " a month. Try a longer deadline."
                    : "Your estimated capacity covers the monthly target. The remaining cushion is " +
                      money(realistic - needed) +
                      "."}
          </div>
          <p className="note">
            This estimate uses recorded income and spending. It cannot predict
            unexpected bills or future returns.
          </p>
        </section>
      </div>
    </div>
  );
}
function Invest() {
  const [principal, P] = useState(100000),
    [monthly, M] = useState(3000),
    [rate, R] = useState(7),
    [years, Y] = useState(3);
  const value = project(principal, monthly, rate, years),
    paid = principal + 12 * years * monthly;
  return (
    <div className="grid">
      <section className="card stack">
        <h2>Investment simulator</h2>
        <p>
          Try a lump sum, regular deposits, or both. Set either amount to zero
          to compare.
        </p>
        <div className="pair">
          <Field name="Lump sum (₹)" value={principal} set={P} />
          <Field name="Per month (₹)" value={monthly} set={M} />
        </div>
        <label>
          Annual growth assumption · {rate}%
          <input
            type="range"
            value={rate}
            min={-20}
            max={25}
            step={0.5}
            onChange={(e) => R(+e.target.value)}
          />
        </label>
        <div className="switch">
          {[1, 2, 3, 4, 5].map((y) => (
            <button key={y} aria-pressed={years === y} onClick={() => Y(y)}>
              {y} yr
            </button>
          ))}
        </div>
        <div className="dark card stack">
          <span>
            Projected value in {years} {years === 1 ? "year" : "years"}
          </span>
          <h1>{money(value)}</h1>
          <div className="split">
            <div>
              <small>Contributed</small>
              <strong>{money(paid)}</strong>
            </div>
            <div>
              <small>Gain or loss</small>
              <strong>{money(value - paid)}</strong>
            </div>
          </div>
        </div>
      </section>
      <section className="card stack">
        <h2>Compare time horizons</h2>
        {[1, 2, 3, 4, 5].map((y) => (
          <div key={y}>
            <div className="line">
              <span>
                {y} {y === 1 ? "year" : "years"}
              </span>
              <b>{money(project(principal, monthly, rate, y))}</b>
            </div>
            <div className="progress">
              <i
                style={{
                  width:
                    (100 * project(principal, monthly, rate, y)) /
                      Math.max(
                        1,
                        ...[1, 2, 3, 4, 5].map((t) =>
                          project(principal, monthly, rate, t),
                        ),
                      ) +
                    "%",
                  background: y === years ? "#0c7c63" : "#a7d9c8",
                }}
              />
            </div>
          </div>
        ))}
        <p className="note">
          Uses a constant effective annual rate with monthly compounding and
          month-end deposits. These are hypothetical values before costs and
          taxes. Actual market returns can be negative.
        </p>
      </section>
    </div>
  );
}
export default function Demo() {
  const {
    menu,
    toggle: U,
    railClass,
    heading,
    close: closeNav,
  } = useNavigation();
  const [p, P] = useState(0),
    [m, M] = useState(5),
    [rows, T] = useState(initial),
    [modal, O] = useState(""),
    [filter, F] = useState("All"),
    [q, Q] = useState(""),
    [hide, H] = useState(false);
  const [goal, G] = useState(200000),
    [saved, S] = useState(100000),
    [caps, L] = useState(defaultLimits),
    [labels, custom] = useState<{ Expense: string[]; Income: string[] }>({
      Expense: [],
      Income: [],
    }),
    [labelError, problem] = useState(""),
    [selected, V] = useState(0);
  function go(i: number, f = "All") {
    P(i);
    F(f);
    Q("");
    U(false);
    O("");
    window.scrollTo(0, 0);
  }
  const data = months
    .slice(0, m + 1)
    .map((_, i) => totals(rows.filter((r) => r.month === i)));
  const { income, spent, net } = data[m];
  const current = rows
    .filter((r) => r.month === m)
    .sort((a, b) => b.day - a.day || b.id - a.id);
  const expense = [...fixed, ...labels.Expense, "Other"],
    incomeLabels = [...sources, ...labels.Income, "Other"];
  const cat = Array.from(
    new Set([
      ...fixed,
      ...labels.Expense,
      ...current
        .filter((r) => r.kind === "Expense" && r.category !== "Other")
        .map((r) => r.category),
      "Other",
    ]),
  );
  const limits = cat.map((c) => caps.get(c) ?? 0);
  const amounts = cat.map((c) => categoryExpenses(current, c));
  const pct = goal ? Math.min(100, Math.floor((100 * saved) / goal)) : 0;
  function acc(a: string, until = m) {
    return rows
      .filter((r) => r.month <= until)
      .reduce(
        (s, r) =>
          s +
          (r.kind === "Transfer"
            ? r.account === a
              ? -1
              : 1
            : r.account === a
              ? r.kind === "Income"
                ? 1
                : -1
              : 0) *
            r.amount,
        a === "Cash" ? 12000 : 25000,
      );
  }
  function samplePeriod(i: number) {
    return "2026-" + String(i + 7).padStart(2, "0");
  }
  function askSample(question: string, period: string): Result {
    const text = question.toLowerCase();
    const named = months.findIndex((n) => text.includes(n.toLowerCase()));
    const i =
      named >= 0
        ? named
        : Number(period.slice(-2)) -
          7 -
          (/\b(last|previous) month/.test(text) ? 1 : 0);
    function answer(
      view: Result["answer"]["view"],
      title: string,
      explanation: string,
      values: Record<string, number> = {},
    ): Result {
      return {
        source: "LOCAL",
        answer: {
          view,
          topic: "SAMPLE",
          title: { en: title },
          explanation: { en: explanation },
          subject: "Sample workspace",
          period: i >= 0 && i <= 5 ? samplePeriod(i) : undefined,
          choices: [],
          facts: Object.entries(values).map(([en, value]) => ({
            label: { en },
            value: String(value),
            unit: "INR",
          })),
        },
      };
    }
    if (
      i < 0 ||
      i > 5 ||
      /\b(next month|january|february|march|april|may|june)\b/.test(text)
    )
      return answer(
        "overview",
        "Outside the sample",
        "Choose a month from July to December 2026.",
      );
    if (/\b(delete|change|remove|add|edit)\b/.test(text))
      return answer(
        "transactions",
        "Read-only answers",
        "Open Transactions to edit the demo.",
      );
    const items = rows.filter((r) => r.month === i);
    const { income, spent, net } = totals(items);
    const cats = [
      ...new Set([
        ...expense,
        ...items.filter((r) => r.kind === "Expense").map((r) => r.category),
      ]),
    ];
    const amounts = cats.map((c) => categoryExpenses(items, c));
    const match = cats.find(
      (c) =>
        text.split(/[^\p{L}\p{N}]+/u).includes(c.toLowerCase()) ||
        (" " + text.replace(/[?.!]/g, " ") + " ").includes(
          " " + c.toLowerCase() + " ",
        ),
    );
    if (match) {
      const cost = categoryExpenses(items, match),
        cap = caps.get(match) ?? 0,
        gap = cap - cost;
      return answer(
        "budgets",
        match + " budget",
        match +
          " spending in " +
          today(i) +
          " is " +
          money(cost) +
          ". " +
          (cap
            ? money(Math.abs(gap)) +
              (gap < 0 ? " over budget." : " left in your budget.")
            : "No limit set."),
        cap ? { Spent: cost, Limit: cap } : { Spent: cost },
      );
    }
    if (/goal|target|motorcycle|bike/.test(text)) {
      const duration = text.match(/(\d+)\s*(month|year)/);
      const n = duration
        ? Number(duration[1]) * (duration[2] === "year" ? 12 : 1)
        : 12;
      if (n < 1 || n > 600)
        return answer("goals", "Choose a timeframe", "Try 1 to 600 months.");
      const need = due(goal, saved, 0, n);
      return answer(
        "goals",
        "Your savings goal",
        need
          ? "Over " +
              n +
              " months without interest, you need " +
              money(need) +
              " per month. " +
              (net >= need
                ? "This month’s savings cover that amount."
                : "This month’s savings fall short by " +
                  money(need - net) +
                  ".")
          : "Your savings already cover this target.",
        { Target: goal, Saved: saved, "Monthly amount": need },
      );
    }
    if (/most|largest|biggest|highest/.test(text)) {
      const big = Math.max(...amounts);
      return answer(
        "transactions",
        "Top expense",
        big
          ? cats[amounts.indexOf(big)] +
              " accounts for " +
              ((big * 100) / spent).toFixed(1) +
              "% of spending."
          : "No expenses this month.",
        { Largest: big, "Total spending": spent },
      );
    }
    if (/balance|bank|cash/.test(text))
      return answer(
        "overview",
        "Account balances",
        "Includes opening balances and transfers through " + today(i) + ".",
        { Bank: acc("Bank", i), Cash: acc("Cash", i) },
      );
    if (/budget|limit/.test(text)) {
      const over = cats.filter(
        (c, k) => caps.get(c) && amounts[k] > caps.get(c)!,
      );
      return answer(
        "budgets",
        "Budget check",
        over.length
          ? "Over budget in " + over.join(", ") + "."
          : "No recorded spending exceeds a set limit.",
      );
    }
    if (/save|saving|spend|spent|income|expense|earn|salary/.test(text))
      return answer(
        "transactions",
        "Monthly summary",
        "Income minus spending gives your savings. Transfers are excluded.",
        { Income: income, Spending: spent, Savings: net },
      );
    return answer(
      "overview",
      "Try a sample question",
      "Ask about spending, budgets, savings goals or account balances. Try “How much did I spend on food?”",
    );
  }
  const reset = () => {
    T(initial);
    M(5);
    S(100000);
    G(200000);
    L(defaultLimits);
    custom({ Expense: [], Income: [] });
    H(false);

    go(0);
    location.reload();
  };
  const close = () => O("");
  const question = () => go(8);
  return (
    <>
      <div className="mobile">
        <button
          className="icon"
          id="openNav"
          aria-controls="sideNav"
          aria-expanded={menu}
          aria-label="Open menu"
          onClick={() => U(true)}
        >
          <Menu />
        </button>
        <div className="brand">
          <Logo />
          BudgetBuddy
        </div>
        <button className="icon" aria-label="Ask Buddy" onClick={question}>
          <Sparkles />
        </button>
      </div>
      {menu && (
        <button
          className="veil"
          aria-label="Dismiss navigation"
          onClick={closeNav}
        />
      )}
      <aside id="sideNav" aria-label="Sample navigation" className={railClass}>
        {heading}
        <div className="overline">Workspace</div>
        <nav>
          {[0, 1, 2, 6, 3, 5, 4, 7].map((i) => {
            const page = pages[i];
            const I = navIcons[i];
            return (
              <button
                key={i}
                aria-current={p === i ? "page" : undefined}
                onClick={() => go(i)}
              >
                <I />
                {page}
              </button>
            );
          })}
          <button
            aria-current={p === 8 ? "page" : undefined}
            onClick={() => {
              question();
            }}
          >
            <Sparkles />
            Ask Buddy
          </button>
        </nav>
        <div className="sideEnd">
          {import.meta.env.VITE_SHOWCASE === "true" ? (
            <>
              <Install />
              <button
                onClick={() =>
                  window.open(
                    "https://github.com/Panda-PO-IITian/BudgetBuddy",
                    "_blank",
                    "noopener,noreferrer",
                  )
                }
              >
                <ArrowUpRight />
                Full project
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                location.hash = "";
              }}
            >
              <ArrowLeftRight />
              Exit sample
            </button>
          )}
          <button onClick={() => O("About this demo")}>
            <Info />
            About this demo
          </button>
          <button onClick={() => O("Reset demo?")}>
            <RotateCcw />
            Reset demo
          </button>
          <div className="profile">
            <span>AM</span>
            <div>
              <b>Asha Mehta</b>
              <small>Sample workspace · Resets on reload</small>
            </div>
          </div>
        </div>
      </aside>
      <main>
        <header>
          <div>
            <div className="demo">
              <span />
              Sample workspace · Resets on reload
            </div>
            <h1>
              {p === 0 ? "Hello, Asha" : pages[p]}
              {p === 0 && <Sun aria-hidden="true" color="#eea439" size={28} />}
            </h1>
          </div>
          <div className="actions">
            {p !== 8 && (
              <div className="period">
                <CalendarDays />
                <select
                  aria-label="View month"
                  value={m}
                  onChange={(e) => M(+e.target.value)}
                >
                  {months.map((name, i) => (
                    <option key={name} value={i}>
                      {name} 2026
                    </option>
                  ))}
                </select>
                <ChevronDown size={15} />
              </div>
            )}
            <button className="primary" onClick={() => O("Add transaction")}>
              <Plus size={18} /> Add transaction
            </button>
          </div>
        </header>
        <PageGuide key={p} page={pages[p]} />
        {p === 0 && (
          <div className="grid">
            <section className="card summary">
              <Valley />
              <div className="sumInside">
                <div className="sumTitle">
                  Monthly savings
                  <button
                    className="icon"
                    aria-label={hide ? "Show amounts" : "Hide savings amounts"}
                    onClick={() => H(!hide)}
                  >
                    {hide ? <EyeOff /> : <Eye />}
                  </button>
                </div>
                <div className="sumVal">{hide ? "•••••" : money(net)}</div>
                <span className="chip">
                  {hide
                    ? "Hidden"
                    : income
                      ? ((net / income) * 100).toFixed(1).replace(".0", "") +
                        "% savings rate"
                      : "No income recorded"}
                </span>
                <div className="totals">
                  {[income, spent].map((v, i) => (
                    <div key={i}>
                      <span className={"arrow a" + i}>
                        {i ? <ArrowUpRight /> : <ArrowDownLeft />}
                      </span>
                      <div>
                        <small>{i ? "Expenses" : "Income"}</small>
                        <strong>{hide ? "•••••" : money(v)}</strong>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
            <section className="card goal">
              <div className="line">
                <h2>Savings goal</h2>
                <button className="text" onClick={() => go(3)}>
                  Plan goal <ArrowRight size={15} />
                </button>
              </div>
              <div className="motor">
                <div>
                  <strong>My motorcycle</strong>
                  <div>
                    <b>{money(saved)}</b> <span>of {money(goal)}</span>
                  </div>
                </div>
                <Bike />
              </div>
              <div>
                <div className="progress">
                  <i style={{ width: pct + "%" }} />
                </div>
                <div className="line">
                  <span>
                    {goal
                      ? money(Math.max(goal - saved, 0)) + " to go"
                      : "Set a target"}
                  </span>
                  <b>{pct}%</b>
                </div>
              </div>
            </section>
            <Trend data={data} />
            <Spending cat={cat} values={amounts} show={(f) => go(1, f)} />
            <div className="wide">
              <History
                cat={cat}
                rows={current.slice(0, 4)}
                view={() => go(1)}
              />
            </div>
          </div>
        )}
        {p === 1 && (
          <div className="stack">
            <div className="pair">
              {accounts.map((a, i) => (
                <div key={a} className="card account">
                  {i ? <Wallet /> : <Landmark />}
                  <div>
                    <small>{a} balance</small>
                    <b>{money(acc(a))}</b>
                  </div>
                </div>
              ))}
            </div>
            <div className="filters">
              <label>
                <Search size={17} />
                <input
                  type="search"
                  aria-label="Search transactions"
                  placeholder="Search transactions"
                  value={q}
                  onChange={(e) => Q(e.target.value)}
                />
              </label>
              <select
                aria-label="Filter entries"
                value={filter}
                onChange={(e) => F(e.target.value)}
              >
                {["All", "Income", "Expense", "Transfer", ...cat].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <History
              cat={cat}
              edit={(id) => {
                V(id);
                O("Edit transaction");
              }}
              rows={current.filter(
                (r) =>
                  (filter === "All" ||
                    (r.kind === "Expense" && r.category === filter) ||
                    r.kind === filter) &&
                  [r.name, r.category, r.account]
                    .join(" ")
                    .toLowerCase()
                    .includes(q.toLowerCase()),
              )}
              del={(id) => {
                V(id);
                O("Remove this entry?");
              }}
            />
            <p className="note">
              Opening balances on 1 July were ₹25,000 in the bank and ₹12,000 in
              cash. The goal planner is a separate simulation.
            </p>
          </div>
        )}
        {p === 6 && (
          <div className="pair labelCards">
            {(["Expense", "Income"] as const).map((kind) => {
              const add = kind === "Income" ? "Add source" : "Add category";
              return (
                <section className="card stack" key={kind}>
                  <div className="line">
                    <h2>
                      {kind === "Expense"
                        ? "Expense categories"
                        : "Income sources"}
                    </h2>
                    <button
                      className="text"
                      onClick={() => {
                        problem("");
                        O(add);
                      }}
                    >
                      <Plus size={15} />
                      {add}
                    </button>
                  </div>
                  <div className="labels">
                    {(kind === "Income" ? incomeLabels : expense).map((c) => (
                      <span key={c}>
                        <Tag size={14} />
                        {c}
                        {labels[kind].includes(c) && (
                          <button
                            aria-label={"Remove " + c}
                            onClick={async () => {
                              if (
                                await confirmAction(
                                  "Remove " + c + "?",
                                  "Existing sample entries will keep this label.",
                                  "Remove",
                                  "Cancel",
                                  true,
                                )
                              ) {
                                custom({
                                  ...labels,
                                  [kind]: labels[kind].filter(
                                    (label) => label !== c,
                                  ),
                                });
                              }
                            }}
                          >
                            <X size={16} />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                  <p className="note">
                    New labels are available across all six sample months.
                  </p>
                </section>
              );
            })}
          </div>
        )}
        {p === 8 && (
          <Buddy
            key={m}
            data={{ month: samplePeriod(m), today: "2026-12-31" }}
            sample={askSample}
            expired={() => {}}
            visit={(tab, period) => {
              if (period) M(Number(period.slice(-2)) - 7);
              go([0, 1, 2, 6, 3, 4, 7][tab]);
            }}
          />
        )}
        {p === 7 && <DemoInsights rows={rows} month={m} key={m} />}
        {p === 2 && (
          <section className="card stack">
            <h2>Monthly category limits</h2>
            <p>Change a limit to test a budget across all sample months.</p>
            {cat.map((c, i) => (
              <div key={c} className="budget">
                <div>
                  <b>{c}</b>
                  <div className="progress">
                    <i
                      style={{
                        width:
                          Math.min(
                            100,
                            (amounts[i] * 100) / (limits[i] || Infinity),
                          ) + "%",
                        background:
                          limits[i] < amounts[i] ? "#d3653f" : "#0b8067",
                      }}
                    />
                  </div>
                  <small>
                    {money(amounts[i])} spent ·{" "}
                    {limits[i]
                      ? money(Math.abs(limits[i] - amounts[i])) +
                        (limits[i] < amounts[i] ? " over" : " left")
                      : "No limit set"}
                  </small>
                </div>
                <Field
                  name="Limit (₹)"
                  value={limits[i]}
                  set={(v) => L(new Map(caps).set(c, v))}
                />
              </div>
            ))}
          </section>
        )}
        {p === 3 && (
          <Planner goal={goal} saved={saved} G={G} S={S} history={data} />
        )}
        {p === 4 && <Invest />}
        {p === 5 && (
          <MoneyTools
            key={m}
            cash={accounts.reduce((n, a) => n + acc(a), 0)}
            goals={saved}
            reserve={0}
            monthly={0}
            earned={income}
            spent={spent}
            source="sample month"
          />
        )}
        <footer>Budget Buddy · Fictional data · Changes reset on reload</footer>
      </main>
      {modal && (
        <Dialog title={modal} close={close}>
          {modal === "Add category" || modal === "Add source" ? (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                const name = String(
                  new FormData(e.currentTarget).get("name") ?? "",
                )
                  .trim()
                  .replace(/\s+/g, " ");
                const kind = modal === "Add source" ? "Income" : "Expense";
                if (
                  !name ||
                  [
                    ...(kind === "Expense" ? expense : incomeLabels),
                    "All",
                    "Expense",
                    "Income",
                    "Transfer",
                  ].some((c) => c.toLowerCase() === name.toLowerCase())
                )
                  return problem("Use a new, distinct name.");
                custom({ ...labels, [kind]: [...labels[kind], name] });
                close();
              }}
            >
              <label>
                {modal === "Add source" ? "Income source" : "Expense category"}
                <input name="name" required maxLength={32} />
              </label>
              {labelError && <p role="alert">{labelError}</p>}
              <button className="primary">Save label</button>
            </form>
          ) : modal === "Add transaction" || modal === "Edit transaction" ? (
            <NewRow
              m={m}
              expense={["Food", ...expense.filter((c) => c !== "Food")]}
              income={incomeLabels}
              entry={
                modal === "Edit transaction"
                  ? rows.find((r) => r.id === selected)
                  : undefined
              }
              save={(r) => {
                T(
                  modal === "Edit transaction"
                    ? rows.map((item) => (item.id === selected ? r : item))
                    : [...rows, r],
                );
                close();
                go(1);
              }}
            />
          ) : modal === "About this demo" ? (
            <div className="stack">
              <p>
                Follow Asha’s budget from July to December. Look for September’s
                hospital bill, then compare November’s festival purchases with
                December’s course fee in Insights. Try an ATM withdrawal as a
                transfer, change a budget or check how long a motorcycle
                purchase could take.
              </p>
              <p>
                Planner inputs are hypothetical. Rates are editable examples and
                no bank, investment provider or AI service is connected.
                Reloading resets all edits.
              </p>
              {import.meta.env.VITE_SHOWCASE === "true" && (
                <p>
                  The full version includes household accounts, statement
                  imports, PDF and Excel reports, and more assistant topics.
                  Open Full project for the setup guide.
                </p>
              )}
              <button className="primary" onClick={close}>
                Got it
              </button>
            </div>
          ) : (
            <div className="stack">
              <p>
                {modal === "Reset demo?"
                  ? "This restores the sample data and clears your changes."
                  : "This removes the selected transaction from the sample ledger."}
              </p>
              <button
                className="primary"
                onClick={() => {
                  if (modal === "Reset demo?") reset();
                  else T(rows.filter((r) => r.id !== selected));
                  close();
                }}
              >
                Confirm
              </button>
            </div>
          )}
        </Dialog>
      )}
    </>
  );
}

function DemoInsights({ rows, month }: { rows: Row[]; month: number }) {
  const [tab, select] = useState("Compare");
  const details = months.map((_, i) => {
    const items = rows.filter((r) => r.month === i && r.kind !== "Transfer");
    const { income, spent, net } = totals(items);
    const categories = Object.fromEntries(
      [
        ...new Set(
          items.filter((r) => r.kind === "Expense").map((r) => r.category),
        ),
      ].map((c) => [c, categoryExpenses(items, c)]),
    );
    return {
      period: "2026-" + String(7 + i).padStart(2, "0"),
      totals: {
        income,
        net: spent,
        savings: net,
        categories,
        records: items.length,
      },
    };
  });
  const current = details[month].totals;
  function download() {
    const csv = [
      "Month,Income (INR),Spending (INR),Savings (INR)",
      ...details.map(({ period, totals: t }) =>
        [period, t.income, t.net, t.savings].join(","),
      ),
    ].join("\r\n");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    link.download = "budget-buddy-sample.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  const data = months
    .slice(0, month + 1)
    .map((_, i) => totals(rows.filter((r) => r.month === i)));
  return (
    <div className="stack">
      <div className="compareButtons">
        {["Trends", "Compare", "Reports"].map((name) => (
          <button
            key={name}
            aria-pressed={tab === name}
            onClick={() => select(name)}
          >
            {name}
          </button>
        ))}
      </div>
      {tab === "Compare" ? (
        <Compare months={details} periodIndex={month} />
      ) : tab === "Trends" ? (
        <>
          <Trend data={data} />
          <section className="card stack">
            <h2>Monthly snapshot</h2>
            <p>
              In {today(month)}, spending was {money(current.net)}.{" "}
              {month
                ? money(Math.abs(current.net - data[month - 1].spent)) +
                  (current.net >= data[month - 1].spent
                    ? " more than "
                    : " less than ") +
                  months[month - 1] +
                  "."
                : ""}
            </p>
            <p>
              {current.income
                ? current.savings < 0
                  ? "Spending exceeded income by " +
                    money(-current.savings) +
                    "."
                  : "You saved " +
                    ((current.savings * 100) / current.income).toFixed(1) +
                    "% of your income."
                : "No income recorded."}
            </p>
            <p>
              Average monthly spending through {months[month]} was{" "}
              {money(data.reduce((sum, t) => sum + t.spent, 0) / data.length)}.
            </p>
          </section>
        </>
      ) : (
        <section className="card stack">
          <h2>Sample cash flow</h2>
          <div className="ixPeer">
            <b>Month</b>
            <b>Income</b>
            <b>Spent</b>
            <b>Saved</b>
          </div>
          {details.map(({ period, totals: t }, i) => (
            <div className="ixPeer" key={period}>
              <span>{months[i].slice(0, 3)}</span>
              <span>{money(t.income)}</span>
              <span>{money(t.net)}</span>
              <span>{money(t.savings)}</span>
            </div>
          ))}
          <button className="primary" onClick={download}>
            Download sample CSV
          </button>
        </section>
      )}
    </div>
  );
}
