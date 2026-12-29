import { useEffect, useState } from "react";
import {
  Calculator,
  ChevronDown,
  Wallet,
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
    [planned, save] = useState<number | null>(null);
  const automatic = Math.max(0, Math.floor(income - spend - monthly)),
    sip = planned ?? automatic;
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
      <div className="mtStart">
        <section className="card mtEntry">
          <h2>
            <Calculator size={21} />
            Can I afford this purchase?
          </h2>
          <p>
            Enter a price to see if you can pay today and how long you’d need to
            save. Try an example or enter your own amount.
          </p>
          <Field
            label="Purchase price (₹)"
            value={target}
            min={1}
            set={price}
          />
          <div className="mtChoice mtQuick">
            {(
              [
                ["Phone", 25000],
                ["Laptop", 75000],
                ["Bike", 120000],
              ] as const
            ).map(([name, v]) => (
              <button
                key={name}
                aria-pressed={target === v}
                onClick={() => price(v)}
              >
                {name} · {rupees(v)}
              </button>
            ))}
          </div>
          <div className="mtFields">
            <Field
              label={setup ? setup[0] + " per month (₹)" : "Monthly income (₹)"}
              value={income}
              set={pay}
            />
            <Field label="Monthly spending (₹)" value={spend} set={cost} />
          </div>
          <Field
            label="How much can you save each month? (₹)"
            value={sip}
            set={save}
          />
          {planned !== null ? (
            <button className="text mtAuto" onClick={() => save(null)}>
              Use my monthly surplus · {rupees(automatic)}
            </button>
          ) : (
            <p>
              We filled in what’s left after spending and monthly commitments.
              You can enter a smaller amount.
            </p>
          )}
          <small>
            Starting figures from {source}. Use a typical month if your records
            are incomplete. Changes here reset when you leave.
          </small>
        </section>
        <section className="mtHero" aria-live="polite">
          <div className="mtHeadline">
            <span>Paying in cash · {rupees(target)}</span>
            <h2>
              {available >= 0
                ? "You can pay today"
                : normal.plain === null
                  ? "You need a savings plan"
                  : "Save for " + eta(normal.plain)}
            </h2>
            <p>
              {available >= 0
                ? "You would have " +
                  rupees(available) +
                  " left after keeping your other savings intact."
                : normal.free < 0
                  ? "First cover a " +
                    rupees(-normal.free) +
                    " gap in the money set aside. Then save " +
                    rupees(target) +
                    " for this purchase."
                  : "You need " +
                    rupees(-available) +
                    " more to buy this without using the money you’ve set aside."}
            </p>
          </div>
          <div className="mtBreak">
            <div>
              <span>Cash and bank balance</span>
              <b>{rupees(cash)}</b>
            </div>
            <div>
              <span>Set aside for goals</span>
              <b>− {rupees(goals)}</b>
            </div>
            <div>
              <span>Emergency savings and bills</span>
              <b>− {rupees(normal.reserve + normal.earmarked)}</b>
            </div>
            <div>
              <span>
                {normal.free < 0 ? "Shortfall" : "Available to spend now"}
              </span>
              <b>{rupees(Math.abs(normal.free))}</b>
            </div>
          </div>
          <div className="mtMeter">
            <div
              style={{
                width:
                  Math.min(100, Math.max(0, (normal.free / target) * 100)) +
                  "%",
              }}
            />
          </div>
          <p>
            {available >= 0
              ? "Your cash and bank balance would fall to " +
                rupees(after) +
                "."
              : normal.plain === null
                ? !income
                  ? "Enter your monthly income and spending to see a timeline."
                  : !sip
                    ? "Set a monthly saving amount above zero to see a timeline."
                    : normal.first <= 0
                      ? "There’s no room to save at this spending level. Try reducing monthly spending."
                      : "This would take over 50 years. Try a lower price or a higher monthly amount."
                : "This estimate assumes no interest. " +
                  (normal.first < 0
                    ? "This month’s expenses exceed income by " +
                      rupees(-normal.first) +
                      "."
                    : "This month you can put " +
                      rupees(Math.min(sip, normal.first)) +
                      " towards the purchase.")}
          </p>
          {available < 0 && normal.plain !== null && normal.first < sip && (
            <p>
              We use only the money left after your bills and commitments, even
              if you enter a higher saving amount.
            </p>
          )}
          {available < 0 && after >= 0 && (
            <p>
              Paying today would leave {rupees(after)} in total, with a{" "}
              {rupees(-available)} gap in the amount set aside.
            </p>
          )}
        </section>
      </div>
      <details className="card mtFold">
        <summary>
          <Wallet />
          <span>
            How did we calculate this?
            <small>See your monthly budget and what counts as savings.</small>
          </span>
          <ChevronDown />
        </summary>
        <div className="mtOptions">
          <article>
            <h3>Money left each month</h3>
            <strong>{rupees(normal.first)}</strong>
            <p>
              {rupees(income)} income minus {rupees(spend)} spending,{" "}
              {rupees(monthly)} in other monthly commitments and{" "}
              {rupees(bills.reduce((n, b) => n + monthlyBill(b), 0))} for
              upcoming bills.
            </p>
          </article>
          <article>
            <h3>Time to buy</h3>
            <strong>{eta(normal.plain)}</strong>
            <p>
              {available >= 0
                ? "The price is covered by what you can spend today."
                : normal.plain === null
                  ? "This plan doesn’t reach the price within 50 years."
                  : !bills.length && normal.first > 0
                    ? "Divide the remaining " +
                      rupees(-available) +
                      " by " +
                      rupees(Math.min(normal.first, sip)) +
                      " a month and round up to the next whole month."
                    : "We add savings one month at a time. Once an upcoming bill is funded, more may be available to save."}
            </p>
          </article>
        </div>
        <p>
          Savings goals can already reserve money for other purchases, loan
          repayments or emergencies. Leave those commitments out of monthly
          spending here so they count only once.
        </p>
        <p>
          For example, a ₹25,000 phone with ₹10,000 available today and ₹5,000
          saved each month takes three months.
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
                const panel = document.getElementById(
                  "upcoming",
                ) as HTMLDetailsElement | null;
                if (panel) {
                  panel.open = true;
                  panel.scrollIntoView({ block: "start" });
                }
              }}
            >
              Plan for {kinds[setup[1]].toLowerCase()}
            </button>
          )}
        </details>
      </details>
      <h2 className="mtNext">What else might affect your decision?</h2>
      <details className="card mtFold">
        <summary>
          <ShieldCheck />
          <span>
            Keep emergency money safe
            <small>
              Set aside 3, 6, 9 or 12 months of essentials. Currently{" "}
              {rupees(normal.reserve)}.
            </small>
          </span>
          <ChevronDown />
        </summary>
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
      </details>
      <details className="card mtFold" id="upcoming">
        <summary>
          <CalendarDays />
          <span>
            Plan for upcoming bills
            <small>
              Spread a large expense like school fees or insurance over several
              months.{" "}
              {bills.length > 0 &&
                rupees(bills.reduce((n, b) => n + monthlyBill(b), 0)) +
                  " this month."}
            </small>
          </span>
          <ChevronDown />
        </summary>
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
      </details>
      <details className="card mtFold">
        <summary>
          <Calculator />
          <span>
            Compare saving with borrowing
            <small>
              See the monthly payment, interest and total cost of a loan.
            </small>
          </span>
          <ChevronDown />
        </summary>
        <p>
          An EMI is your fixed monthly loan payment. A down payment is what you
          pay today to borrow less. These rates are editable examples.
        </p>
        <div className="mtFields">
          <Field
            label="Annual loan interest (%)"
            value={apr}
            set={interest}
            step={0.25}
            max={60}
          />
          <Field
            label="Repayment period (months)"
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
            label="Annual return on savings (%)"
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
              {rupees(normal.free)} left after protecting your savings. A
              negative number means you need to cover a shortfall first.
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
          Interest is charged on the unpaid loan balance. Loan checks use all
          money left each month instead of saving for this purchase. Projections
          exclude fees, taxes and price changes. Returns are illustrative.
        </p>
      </details>
      <details className="card mtFold">
        <summary>
          <SlidersHorizontal />
          <span>
            What if my circumstances change?
            <small>
              Test a pay rise, a break from work or an unexpected bill.
            </small>
          </span>
          <ChevronDown />
        </summary>
        <p>
          Choose one or more changes. Compare the new waiting time with your
          original plan below. The original figures stay the same.
        </p>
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
        <p className="mtChange" role="status">
          {normal.wait === null || changed.wait === null
            ? "Check both timelines below. A missing timeline means the purchase isn’t reached in 50 years."
            : normal.wait === changed.wait
              ? "The estimated purchase date stays the same."
              : eta(Math.abs(normal.wait - changed.wait)) +
                (changed.wait > normal.wait
                  ? " longer to reach the price."
                  : " sooner than the original plan.")}
        </p>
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
                Money left each month after any pause {rupees(x.steady)}
              </p>
            </article>
          ))}
        </div>
        <p>
          A SIP is a regular investment. A yearly increase raises the amount you
          aim to save each year, only if your budget allows it. Any deficit
          reduces available savings. Top-ups and existing commitments continue.
          Only positive unassigned money earns the selected return.
        </p>
        <button
          className="text"
          onClick={() =>
            apply({ raise: 0, cut: 0, pause: 0, bill: 0, step: 0, rate })
          }
        >
          Reset scenario
        </button>
      </details>
    </div>
  );
}
