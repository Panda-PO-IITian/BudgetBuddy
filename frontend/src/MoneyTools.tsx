import { useEffect, useState } from "react";
import {
  Calculator,
  ShieldCheck,
  CalendarDays,
  SlidersHorizontal,
} from "lucide-react";
import { request, type Overview } from "./api";
import { periodName } from "./format";
import type { Result } from "./Planner";
import {
  loan,
  monthlyBill,
  simulate,
  type Bill,
  type Changes,
} from "./purchase";
import "./moneyTools.css";
const rupees = (v: number) =>
  v.toLocaleString("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  });
const eta = (m: number | null) =>
  m === null
    ? "Over 50 years or unreachable"
    : m === 0
      ? "Today"
      : m + " month" + (m === 1 ? "" : "s");
const cover = [3, 6, 9, 12];
const kinds = [
  "School or college fees",
  "Insurance premium",
  "Vehicle servicing",
  "Festival",
  "Medical costs",
  "Annual subscription",
  "Other",
];
const personas = [
  [
    "Student",
    "Include pocket money and a monthly share of tuition. Count hostel and food costs once.",
  ],
  [
    "Salaried",
    "Use take-home pay and include recurring repayments in monthly costs.",
  ],
  [
    "Self-employed",
    "Try a lower-income month and add provisions for annual bills.",
  ],
  [
    "Family",
    "Use combined household income and expenses. Add upcoming school fees separately.",
  ],
  [
    "Retired",
    "Include pensions and regular withdrawals. Try a one-time medical expense.",
  ],
];
function Field({
  label,
  value,
  set,
  min = 0,
  max = 1e9,
  step = 1,
}: {
  label: string;
  value: number;
  set: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
}) {
  const [draft, edit] = useState<string>();
  return (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={draft ?? value}
        onBlur={() => edit(undefined)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          edit(e.target.value);
          set(
            Math.min(
              max,
              Math.max(min, Math.round(Number(e.target.value) / step) * step),
            ),
          );
        }}
      />
    </label>
  );
}
export function ReservePicker({
  useAmount,
}: {
  useAmount: (value: number) => void;
}) {
  const [ess, set] = useState(0);
  return (
    <details className="mtReserve">
      <summary>Calculate an emergency reserve</summary>
      <p>
        Enter one month of essentials, including rent, groceries and minimum
        repayments. Choose a target to fill the emergency fund field, then
        review and save your plan.
      </p>
      <Field
        label="Essential costs per month (₹)"
        value={ess}
        set={set}
        max={800000000}
      />
      <div className="mtChoice">
        {cover.map((n) => (
          <button
            key={n}
            type="button"
            disabled={!ess}
            onClick={() => useAmount(n * ess)}
          >
            {n} months · {rupees(n * ess)}
          </button>
        ))}
      </div>
    </details>
  );
}
export function ConnectedTools({
  data,
  expired,
}: {
  data: Overview;
  expired: () => void;
}) {
  const [r, load] = useState<Result>(),
    [err, fail] = useState(""),
    [tick, retry] = useState(0);
  useEffect(() => {
    let active = true;
    request<Result>("/workspaces/" + data.workspace.id + "/planner")
      .then((v) => {
        if (active) load(v);
      })
      .catch((e) => {
        if (active) e.status === 401 ? expired() : fail(e.message);
      });
    return () => {
      active = false;
    };
  }, [data.workspace.id, tick]);
  if (!r)
    return (
      <section className="card wide">
        {err ? (
          <>
            {err}{" "}
            <button
              className="text"
              onClick={() => {
                fail("");
                retry(tick + 1);
              }}
            >
              Retry
            </button>
          </>
        ) : (
          "Loading protected savings…"
        )}
      </section>
    );
  const p = r.plan;
  return (
    <MoneyTools
      cash={Number(r.balance)}
      reserve={+p.reserve}
      goals={p.goals.reduce((n, x) => n + +x.opening, 0)}
      monthly={
        +p.principal +
        +p.buffer +
        +p.topup +
        p.goals.reduce((n, x) => n + +x.deposit, 0)
      }
      earned={+data.income}
      spent={Math.max(0, +data.expenses)}
      source={periodName(data.month)}
    />
  );
}
export default function MoneyTools({
  cash,
  reserve,
  goals,
  monthly,
  earned,
  spent,
  source,
}: {
  cash: number;
  reserve: number;
  goals: number;
  monthly: number;
  earned: number;
  spent: number;
  source: string;
}) {
  const [target, price] = useState(75000),
    [essentials, essential] = useState(0),
    [months, coverFor] = useState(3);
  const [income, pay] = useState(earned),
    [spend, cost] = useState(spent),
    [sip, save] = useState(Math.max(0, Math.round(earned - spent - monthly)));
  const [term, tenure] = useState(12),
    [rate, yieldAt] = useState(0),
    [apr, interest] = useState(12),
    [down, deposit] = useState(15000);
  const [bills, list] = useState<Bill[]>([]),
    [persona, profile] = useState(-1);
  const [shock, apply] = useState({
    raise: 0,
    cut: 0,
    pause: 0,
    bill: 0,
    step: 0,
    rate: 0,
  });
  const setup = [
    ["Pocket money", 0],
    ["Take-home salary", 1],
    ["Net business income", 2],
    ["Household income", 0],
    ["Pension and withdrawals", 4],
  ][persona] as [string, number] | undefined;
  const base = {
    target,
    cash,
    goals,
    reserve,
    monthly,
    essentials,
    months,
    income,
    spend,
    sip,
    bills,
    rate,
  };
  const normal = simulate(base),
    changed = simulate(base, shock);
  const patch = (change: Partial<Changes>) => apply({ ...shock, ...change });
  const update = (i: number, partial: Partial<Bill>) =>
    list(bills.map((b, j) => (j === i ? { ...b, ...partial } : b)));
  const dp = Math.min(target, down);
  const finance = (amount: number) => {
    const { emi, interest } = loan(target, amount, apr, term);
    const deficit = normal.cushion(amount, emi, term);
    return (
      <article>
        <h3>{amount ? "Down payment + EMI" : "Full EMI"}</h3>
        <strong>{rupees(emi)} / month</strong>
        <p>
          {rupees(amount)} upfront · {rupees(interest)} interest ·{" "}
          {rupees(target + interest)} total
        </p>
        <p>
          {deficit > 0.005
            ? rupees(deficit) +
              " short of protecting savings through the loan term."
            : "Protected savings stay intact over the loan term."}
        </p>
      </article>
    );
  };
  const available = normal.free - target;
  const after = cash - target;
  const impact = (pool: number) =>
    Math.min(pool, Math.max(0, pool - after)) -
    Math.min(pool, Math.max(0, pool - cash));
  const reserveHit = impact(normal.reserve),
    goalsHit =
      impact(normal.reserve + normal.earmarked + goals) -
      impact(normal.reserve + normal.earmarked);
  return (
    <div className="wide stack moneyTools">
      <section className="mtHero" aria-live="polite">
        <div>
          <span>Purchase check · {rupees(target)}</span>
          <h2>
            {available >= 0
              ? "Fits your available cash"
              : after < 0
                ? "More than your balance"
                : "Would use protected funds"}
          </h2>
          <p>
            {available >= 0
              ? rupees(available) + " would remain unassigned."
              : rupees(-available) + " more needed to keep your plan intact."}
          </p>
        </div>
        <div>
          <span>After paying in cash</span>
          <strong>
            {after < 0 ? rupees(-after) + " short" : rupees(after)}
          </strong>
          <span>Save first · {eta(normal.plain)}</span>
        </div>
      </section>
      <section className="card">
        <h2>
          <Calculator /> Your starting point
        </h2>
        <p>
          Based on {source} entries and today’s balance. Check the monthly
          figures if the month is incomplete. Changes here reset when you leave
          and won’t move money.
        </p>
        <details>
          <summary>Tailor the setup to your budget</summary>
          <div className="mtChoice">
            {personas.map(([name], i) => (
              <button
                key={i}
                aria-pressed={persona === i}
                onClick={() => profile(i)}
              >
                {name}
              </button>
            ))}
          </div>
          <p>
            {personas[persona]?.[1] ??
              "Choose a profile for an optional setup tip."}
          </p>
          {setup && (
            <button
              className="text"
              onClick={() => {
                list([
                  ...bills,
                  { name: kinds[setup[1]], cost: 0, saved: 0, due: 12 },
                ]);
                document.getElementById("upcoming")?.scrollIntoView();
              }}
            >
              Plan for {kinds[setup[1]].toLowerCase()}
            </button>
          )}
        </details>
        <div className="mtFields">
          <Field
            label="Purchase price (₹)"
            value={target}
            min={1}
            set={price}
          />
          <Field
            label={setup ? setup[0] + " per month (₹)" : "Monthly income (₹)"}
            value={income}
            set={pay}
          />
          <Field label="Monthly spending (₹)" value={spend} set={cost} />
          <Field label="Monthly saving / SIP (₹)" value={sip} set={save} />
        </div>
        <p>
          Cash and Bank {rupees(cash)} · Reserved for goals {rupees(goals)} ·
          Planned monthly deductions {rupees(monthly)} including goal deposits,
          buffer, principal and reserve top-ups. Exclude those from monthly
          spending above.
        </p>
        <button
          className="text"
          onClick={() => save(Math.max(0, Math.floor(normal.first)))}
        >
          Use this month’s available{" "}
          {rupees(Math.max(0, Math.floor(normal.first)))}
        </button>
      </section>
      <section className="card">
        <h2>
          <ShieldCheck /> Emergency cover
        </h2>
        <p>
          Your plan already protects {rupees(reserve)}. This calculation keeps
          the larger of that amount and your chosen target. Update the saved
          reserve under Savings goals.
        </p>
        <Field
          label="Monthly essentials within spending (₹)"
          value={essentials}
          set={essential}
        />
        <div className="mtChoice">
          {cover.map((n) => (
            <button
              key={n}
              aria-pressed={months === n}
              onClick={() => coverFor(n)}
            >
              {n} months · {rupees(essentials * n)}
            </button>
          ))}
        </div>
        <p>
          Protecting {rupees(normal.reserve)}.{" "}
          {normal.reserve === 0 ? "No emergency fund entered." : ""}{" "}
          {essentials > spend
            ? "Essentials exceed your monthly spending. Check your budget."
            : ""}
        </p>
        <p>
          Paying today would use {rupees(goalsHit)} of goal savings and{" "}
          {rupees(reserveHit)} of emergency money if you protect emergency money
          first, then upcoming bills, then goals.
        </p>
      </section>
      <section className="card">
        <h2>
          <CalendarDays id="upcoming" /> Irregular expenses
        </h2>
        <p>
          Plan one occurrence at a time. Only include costs outside your monthly
          spending and saved goals. Money already set aside must be part of Cash
          and Bank.
        </p>
        {bills.map((b, i) => (
          <div className="mtBill" key={i}>
            <div className="mtFields">
              <label>
                Expense
                <select
                  value={b.name}
                  onChange={(e) => update(i, { name: e.target.value })}
                >
                  {kinds.map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
              <Field
                label="Amount due (₹)"
                value={b.cost}
                set={(cost) =>
                  update(i, { cost, saved: Math.min(b.saved, cost) })
                }
              />
              <Field
                label="Set aside (₹)"
                value={b.saved}
                max={b.cost}
                set={(saved) => update(i, { saved })}
              />
              <Field
                label="Months until due"
                value={b.due}
                set={(due) => update(i, { due })}
                min={1}
                max={600}
              />
            </div>
            <div className="line">
              <b>{rupees(monthlyBill(b))} per month</b>
              <button
                className="text"
                onClick={() => list(bills.filter((_, j) => i !== j))}
              >
                Remove
              </button>
            </div>
          </div>
        ))}
        <button
          className="text"
          onClick={() =>
            list([
              ...bills,
              {
                name: kinds[bills.length % kinds.length],
                due: 12,
                saved: 0,
                cost: 0,
              },
            ])
          }
        >
          + Add irregular expense
        </button>
        <p>
          Protected for bills {rupees(normal.earmarked)} · Set aside this month{" "}
          {rupees(bills.reduce((n, b) => n + monthlyBill(b), 0))} · Remaining
          monthly capacity {rupees(normal.first)}
        </p>
      </section>
      <section className="card">
        <h2>Buy now or save first?</h2>
        <div className="mtFields">
          <Field
            label="Loan interest (% p.a.)"
            value={apr}
            set={interest}
            step={0.25}
            max={60}
          />
          <Field
            label="Loan months"
            value={term}
            set={tenure}
            min={1}
            max={360}
          />
          <Field
            label="Down payment (₹)"
            value={dp}
            set={deposit}
            max={target}
          />
          <Field
            label="Savings return (% p.a.)"
            value={rate}
            set={(v) => {
              yieldAt(v);
              patch({ rate: v });
            }}
            step={0.25}
            min={-50}
            max={30}
          />
        </div>
        <div className="mtOptions">
          <article>
            <h3>Save in cash</h3>
            <strong>{eta(normal.plain)}</strong>
            <p>
              {rupees(normal.free)} available after earmarks. A negative amount
              is a funding gap.
            </p>
          </article>
          <article>
            <h3>Save with returns</h3>
            <strong>{eta(normal.wait)}</strong>
            <p>Assuming {rate}% annual growth on available savings.</p>
          </article>
          {finance(0)}
          {dp > 0 && dp < target ? (
            finance(dp)
          ) : (
            <article>
              Enter a partial down payment to see a smaller loan.
            </article>
          )}
        </div>
        <p>
          EMIs use a fixed reducing balance. Loan checks use all monthly surplus
          instead of saving for this purchase. Projections exclude fees, taxes
          and price changes. Returns are illustrative.
        </p>
      </section>
      <section className="card">
        <h2>
          <SlidersHorizontal /> What if?
        </h2>
        <div className="mtChoice">
          {(
            [
              ["Pay +10%", { raise: 10 }],
              ["Spend ₹2,000 less", { cut: 2000 }],
              ["Miss 3 paychecks", { pause: 3 }],
              ["Lower returns", { rate: Math.max(-50, rate - 3) }],
              ["SIP +10% yearly", { step: 10 }],
              ["Medical bill", { bill: 25000 }],
            ] as [string, Partial<Changes>][]
          ).map(([name, val]) => (
            <button key={name} onClick={() => patch(val)}>
              {name}
            </button>
          ))}
        </div>
        <div className="mtFields">
          <Field
            label="Income change (%)"
            value={shock.raise}
            set={(raise) => patch({ raise })}
            min={-100}
            max={200}
          />
          <Field
            label="Spending cut (₹)"
            value={shock.cut}
            set={(cut) => patch({ cut })}
          />
          <Field
            label="Months without income"
            value={shock.pause}
            set={(pause) => patch({ pause })}
            max={60}
          />
          <Field
            label="New annual return (%)"
            value={shock.rate}
            set={(rate) => patch({ rate })}
            min={-50}
            max={30}
            step={0.25}
          />
          <Field
            label="Yearly SIP increase (%)"
            value={shock.step}
            set={(step) => patch({ step })}
            max={100}
          />
          <Field
            label="Unexpected bill today (₹)"
            value={shock.bill}
            set={(bill) => patch({ bill })}
          />
        </div>
        <div className="mtOptions" aria-live="polite">
          {[normal, changed].map((x, i) => (
            <article key={i}>
              <h3>{i ? "With changes" : "Original plan"}</h3>
              <strong>{eta(x.wait)}</strong>
              <p>
                Available now {rupees(x.free)}
                <br />
                Next month {rupees(x.first)}
                <br />
                Monthly capacity after any pause {rupees(x.steady)}
              </p>
            </article>
          ))}
        </div>
        <p>
          Monthly deposits are capped by your surplus and SIP target. Any
          deficit reduces available savings. Top-ups and existing commitments
          continue. Only positive unassigned money earns the selected return.
        </p>
        <button
          className="text"
          onClick={() =>
            apply({ raise: 0, cut: 0, pause: 0, bill: 0, step: 0, rate })
          }
        >
          Reset scenario
        </button>
      </section>
    </div>
  );
}
