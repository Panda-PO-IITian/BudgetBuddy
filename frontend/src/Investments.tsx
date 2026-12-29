import { confirmAction } from "./confirm";
import { useEffect, useRef, useState } from "react";
import {
  ChartNoAxesCombined,
  Landmark,
  ChartPie,
  Calculator,
  Bookmark,
  Trash2,
  ArrowUpRight,
  CalendarDays,
  SlidersHorizontal,
  Wallet,
  BookOpen,
} from "lucide-react";
import { type Overview, request, submit } from "./api";
import { Dialog } from "./Dialog";
import "./investments.css";

const labels = {
  MIX: "Combined",
  SIP: "Monthly SIP",
  LUMP: "Lump sum",
  STEP: "Step-up SIP",
  FD: "Fixed deposit",
  RD: "Recurring deposit",
  PORTFOLIO: "Portfolio",
  EMI: "EMI",
};
type Mode = keyof typeof labels;
const groups: { name: string; modes: Mode[]; Icon: typeof Wallet }[] = [
  {
    name: "Mutual funds",
    modes: ["MIX", "SIP", "LUMP", "STEP"],
    Icon: ChartNoAxesCombined,
  },
  { name: "Deposits", modes: ["FD", "RD"], Icon: Landmark },
  { name: "Portfolio", modes: ["PORTFOLIO"], Icon: ChartPie },
  { name: "EMI", modes: ["EMI"], Icon: Calculator },
];
const defaults = {
  term: 36,
  access: 12,
  amount: 100000,
  monthly: 3000,
  rate: 7,
  stress: -10,
  step: 10,
  bankRate: 6,
  frequency: 4,
  exitRate: 4,
  lockMonths: 0,
  tax: 0,
  cash: 15,
  bank: 45,
  fund: 40,
  down: 50000,
  fees: 1500,
  room: 10000,
  savings: 100000,
};
type Key = keyof typeof defaults;
type Inputs = Record<Key, number | string> & {
  mode: Mode;
  payout: boolean;
  early: boolean;
};
function initial(mode: Mode): Inputs {
  return {
    ...defaults,
    mode,
    payout: false,
    early: false,
    ...(mode === "EMI" ? { amount: 200000, rate: 10, term: 24 } : {}),
  };
}
type Point = {
  month: number;
  paid: number;
  gain: number;
  tax: number;
  value: number;
  available: number;
  downside: number;
  distributed: number;
};
type Split = { name: string; cash: number; bank: number; fund: number };
type Payment = {
  month: number;
  payment: number;
  interest: number;
  principal: number;
  balance: number;
};
type Loan = {
  borrowed: number;
  emi: number;
  interest: number;
  total: number;
  roomAfter: number;
  cashLeft: number;
  upfrontLeft: number;
  schedule: Payment[];
};
type Outcome = {
  end: Point;
  access: Point;
  loan: Loan | null;
  years: Point[];
  alternatives: { mix: Split; result: Point }[];
};
type Result = { date: string; version: string; outcome: Outcome };
type Snapshot = Result & { title: string; inputs: Inputs; id: string };
type Reference = {
  code: string;
  effective: string;
  checked: string;
  label: string;
  value: number;
  unit: string;
  source: string;
  url: string;
  stale: boolean;
};
type GoalInfo = {
  month: string;
  plan: {
    goals: {
      name: string;
      target: number;
      deposit: number;
      release: string | null;
    }[];
  };
  projections: { backed: number; horizon: number; allocated: number | null }[];
};
const money = (v: number) =>
  (v < 0 ? "−" : "") +
  "₹" +
  Math.abs(v).toLocaleString("en-IN", {
    minimumFractionDigits: Number.isInteger(v) ? 0 : 2,
    maximumFractionDigits: 2,
  });
const when = (day: string, n = 0) => {
  const [y, m] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};
const date = (v: string) =>
  new Date(v + "T00:00:00Z").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const market = (m: Mode) => !["FD", "RD", "EMI"].includes(m);
const hasBank = (m: Mode) => ["FD", "RD", "PORTFOLIO"].includes(m);
const price = (s: Snapshot) => s.outcome.loan?.total ?? s.outcome.end.value;
const ink = (n: number) => (n < 0 ? "invRed" : "invGreen");

function FiveYears({
  outcome: o,
  inputs: i,
}: {
  outcome: Outcome;
  inputs: Inputs;
}) {
  const points = [...o.years];
  if (!points.some((p) => p.month === o.end.month)) points.push(o.end);
  points.sort((a, b) => a.month - b.month);
  const max = Math.max(1, ...points.map((p) => Math.max(p.value, p.paid)));
  return (
    <section className="card invYears">
      <div className="line">
        <h2>Year-by-year comparison</h2>
        <span className="invKey">
          <i />
          Contributions
          <i />
          Projected value
        </span>
      </div>
      <p>
        Each row uses the same assumptions for a separate term.{" "}
        {hasBank(i.mode) && "Each deposit matures at the end of that row."}
      </p>
      <div className="invScroll">
        <table>
          <thead>
            <tr>
              <th>Term</th>
              <th>Paid in</th>
              <th className="barHead">Paid in vs value</th>
              <th>Gross gain</th>
              <th>Projected value</th>
              <th>Access before tax</th>
              {market(i.mode) && <th>Downside</th>}
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr
                key={p.month}
                className={p.month === o.end.month ? "invCurrent" : ""}
              >
                <td>
                  {p.month % 12 === 0 ? p.month / 12 + " yr" : p.month + " mo"}
                </td>
                <td data-col="Paid in">{money(p.paid)}</td>
                <td className="barHead">
                  <div className="invBars">
                    <i style={{ width: (100 * p.paid) / max + "%" }} />
                    <i style={{ width: (100 * p.value) / max + "%" }} />
                  </div>
                </td>
                <td data-col="Gross gain" className={ink(p.gain)}>
                  {money(p.gain)}
                </td>
                <td data-col="Value">
                  <b>{money(p.value)}</b>
                </td>
                <td data-col="Access before tax">{money(p.available)}</td>
                {market(i.mode) && (
                  <td data-col="Downside">{money(p.downside)}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
function Allocation({ i }: { i: Inputs }) {
  const parts = [Number(i.cash), Number(i.bank), Number(i.fund)],
    max = Math.max(...parts);
  return (
    <>
      <div className="invBuckets">
        {parts.map((v, k) => (
          <span key={k} style={{ width: v + "%" }} />
        ))}
      </div>
      <div className="invLegend">
        {parts.map((v, k) => (
          <span key={k}>
            <i />
            {["Cash", "Deposit", "Fund"][k]} {v}% ·{" "}
            {money((Number(i.amount) * v) / 100)}
          </span>
        ))}
      </div>
      <p>
        Largest allocation · {max}%.{" "}
        {max >= 70 ? "This mix concentrates at least 70% in one bucket. " : ""}
        The fund portion carries market risk. The deposit may restrict early
        access. Cash earns 0% here.
      </p>
    </>
  );
}
function LoanView({ loan: l, i, day }: { loan: Loan; i: Inputs; day: string }) {
  return (
    <>
      <section className="card invResult">
        <div className="invHero">
          <span>Monthly EMI · {l.schedule.length} payments</span>
          <strong>{money(l.emi)}</strong>
          <span>
            Final payment {money(l.schedule.at(-1)!.payment)} ·{" "}
            {when(day, l.schedule.length)}
          </span>
        </div>
        <div className="invStat">
          <span>Amount borrowed</span>
          <b>{money(l.borrowed)}</b>
        </div>
        <div className="invStat">
          <span>Total interest</span>
          <b>{money(l.interest)}</b>
        </div>
        <div className="invStat">
          <span>Upfront fees</span>
          <b>{money(Number(i.fees))}</b>
        </div>
        <div className="invStat">
          <span>Monthly room after largest EMI</span>
          <b className={ink(l.roomAfter)}>{money(l.roomAfter)}</b>
        </div>
        <div className="invPair">
          {[l.cashLeft, l.upfrontLeft].map((left, k) => (
            <div key={k}>
              <span>{k ? "Finance · all payments" : "Buy in cash"}</span>
              <b>{money(k ? l.total : Number(i.amount))}</b>
              <small className={ink(left)}>
                {money(Math.abs(left))} {left < 0 ? "short" : "left"} upfront
              </small>
            </div>
          ))}
        </div>
        <p>
          Financing adds {money(l.interest + Number(i.fees))} in interest and
          fees. The comparison excludes investment returns on any cash you keep.
        </p>
      </section>
      <section className="card invYears">
        <h2>Repayment schedule</h2>
        <p>
          Reducing balance with monthly payments. The last instalment absorbs
          rounding.
        </p>
        <div className="invScroll invSchedule">
          <table>
            <thead>
              <tr>
                {["Due", "Payment", "Interest", "Principal", "Remaining"].map(
                  (label) => (
                    <th key={label}>{label}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {l.schedule.map((p) => (
                <tr key={p.month}>
                  <td>{when(day, p.month)}</td>
                  {[p.payment, p.interest, p.principal, p.balance].map(
                    (n, j) => (
                      <td
                        data-col={
                          ["Payment", "Interest", "Principal", "Remaining"][j]
                        }
                        key={j}
                      >
                        {money(n)}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
function Returns({
  i,
  r,
  apply,
  target,
}: {
  i: Inputs;
  r: Result;
  apply: (s: Split) => void;
  target: number | null;
}) {
  const o = r.outcome;
  if (o.loan) return <LoanView loan={o.loan} i={i} day={r.date} />;
  const p = o.end,
    q = o.access,
    m = market(i.mode),
    bank = hasBank(i.mode),
    mix = i.mode === "PORTFOLIO";
  return (
    <>
      <section className="card invResult">
        <div className="invHero">
          <span>
            {bank && !mix
              ? i.payout
                ? "Total with payouts"
                : "Maturity value"
              : "Projected value"}{" "}
            · {when(r.date, p.month)}
          </span>
          <strong>{money(p.value)}</strong>
          <span>
            {Number(i.tax) > 0 ? "After assumed tax" : "Before tax"} · {p.month}{" "}
            months
          </span>
          <div
            className="invMeter"
            style={{ background: p.value < p.paid ? "#f29c80" : "#97e5c2" }}
          >
            <i
              style={{
                width:
                  (100 * Math.min(p.paid, p.value)) /
                    Math.max(0.01, p.paid, p.value) +
                  "%",
              }}
            />
          </div>
          <div className="invHeroFoot">
            <span>
              Paid in <b>{money(p.paid)}</b>
            </span>
            <span>
              {p.gain < 0 ? "Loss" : m ? "Gross gain" : "Interest"}{" "}
              <b>{money(p.gain)}</b>
            </span>
          </div>
        </div>
        {Number(i.tax) > 0 && (
          <div className="invStat">
            <span>Assumed tax on gains</span>
            <b>{money(p.tax)}</b>
          </div>
        )}
        {mix && <Allocation i={i} />}
        <div className="invAccessible">
          <div className="invStat">
            <span>
              <CalendarDays size={16} />
              Accessible in {when(r.date, q.month)}
            </span>
            <b>{money(q.available)}</b>
          </div>
          <p>
            Before tax · {money(q.paid)} paid in by then.{" "}
            {bank &&
              q.month < p.month &&
              (i.early
                ? "Deposit closed at " +
                  i.exitRate +
                  "% instead of the full-term rate."
                : "Deposit principal is still locked. ")}
            {m && Number(i.lockMonths) > 0
              ? "Each fund purchase has its own lock."
              : ""}
          </p>
          {target !== null && (
            <p>
              <b>
                {target === q.available
                  ? "Exactly covers"
                  : money(Math.abs(target - q.available)) +
                    (target > q.available ? " short of" : " above")}{" "}
                the {money(target)} goal before tax
              </b>
            </p>
          )}
        </div>
        {m && (
          <>
            <div className="invStat">
              <span>Downside · fund at {i.stress}% a year</span>
              <b className={ink(p.downside - p.paid)}>{money(p.downside)}</b>
            </div>
            <p>
              The downside uses a constant stressed return. Losses can be
              larger. Market returns can vary.
            </p>
          </>
        )}
        {bank && !mix && (
          <>
            <div className="invStat">
              <span>Interest paid out during term</span>
              <b>{money(p.distributed)}</b>
            </div>
            <p>
              {i.payout
                ? "Payouts are included in the total and held as cash."
                : "Interest stays invested until maturity."}{" "}
              {i.mode === "RD"
                ? "Recurring deposits start at the beginning of each month."
                : ""}
            </p>
            <details>
              <summary>Interest payout dates</summary>
              <p>
                {Array.from(
                  { length: Math.ceil(p.month / (12 / Number(i.frequency))) },
                  (_, k) =>
                    Math.min(p.month, ((k + 1) * 12) / Number(i.frequency)),
                )
                  .filter((n) => i.payout || n === p.month)
                  .map((n) => when(r.date, n))
                  .join(" · ")}
              </p>
            </details>
          </>
        )}
      </section>
      {mix && (
        <section className="card invYears">
          <h2>Compare allocation examples</h2>
          <p>
            Same amount, rates and term. Each example changes only the weights.
            These are illustrative mixes.
          </p>
          <div className="invScroll">
            <table>
              <thead>
                <tr>
                  <th>Mix</th>
                  <th>Cash</th>
                  <th>Deposit</th>
                  <th>Fund</th>
                  <th>Value</th>
                  <th>Downside</th>
                  <th>Access before tax</th>
                </tr>
              </thead>
              <tbody>
                {[
                  {
                    mix: {
                      name: "Custom",
                      cash: Number(i.cash),
                      bank: Number(i.bank),
                      fund: Number(i.fund),
                    },
                    result: p,
                  },
                  ...o.alternatives,
                ].map(({ mix: s, result: v }, idx) => (
                  <tr key={s.name} className={idx === 0 ? "invCurrent" : ""}>
                    <td>
                      {idx ? (
                        <button
                          type="button"
                          className="text"
                          onClick={() => apply(s)}
                        >
                          {s.name} <ArrowUpRight size={14} />
                        </button>
                      ) : (
                        s.name
                      )}
                    </td>
                    <td data-col="Cash">{s.cash}%</td>
                    <td data-col="Deposit">{s.bank}%</td>
                    <td data-col="Fund">{s.fund}%</td>
                    <td data-col="Value">{money(v.value)}</td>
                    <td data-col="Downside">{money(v.downside)}</td>
                    <td data-col="Access before tax">{money(v.available)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <FiveYears outcome={o} inputs={i} />
    </>
  );
}

export default function Investments({
  example,
  data,
  expired,
}: {
  data: Overview;
  example?: import("./Buddy").Example;
  expired: () => void;
}) {
  const path = "/workspaces/" + data.workspace.id,
    api = path + "/investments";
  const canWrite = data.workspace.role !== "VIEWER";
  const [i, set] = useState<Inputs>(() =>
      example
        ? {
            ...initial(example.mode),
            term: example.term,
            access: example.term,
            ...(example.mode === "FD"
              ? { amount: example.amount, bankRate: example.rate, exitRate: 0 }
              : {
                  monthly: example.amount,
                  rate: example.rate,
                  stress: Math.min(-10, Number(example.rate)),
                }),
          }
        : initial("MIX"),
    ),
    [r, result] = useState<Result>();
  const [title, name] = useState(""),
    [modal, show] = useState(false),
    [busy, wait] = useState(false);
  const [error, fail] = useState(""),
    [message, announce] = useState(""),
    [custom, personal] = useState(!!example);
  const [saved, remember] = useState<Snapshot[]>(),
    [refs, sources] = useState<Reference[]>(),
    [goals, load] = useState<GoalInfo>();
  const [goal, pick] = useState(""),
    [retry, again] = useState(0);
  const [origin, stamp] = useState(
    example ? "Ask Buddy · Unsaved example" : "",
  );
  const controls = useRef<HTMLDivElement>(null);
  const mode = i.mode,
    m = market(mode),
    bank = hasBank(mode),
    loan = mode === "EMI",
    mix = mode === "PORTFOLIO";
  const active = groups.find((g) => g.modes.includes(mode))!;
  const goalItem = goal !== "" ? goals?.plan.goals[Number(goal)] : undefined;
  const weight = Number(i.bank) + Number(i.cash) + Number(i.fund);
  useEffect(() => {
    let current = true;
    request<Reference[]>(api + "/sources")
      .then((v) => {
        if (current) sources(v);
      })
      .catch(() => {
        if (current) sources([]);
      });
    request<Snapshot[]>(api)
      .then((v) => {
        if (current) remember(v);
      })
      .catch((e) => {
        if (current) {
          if (e.status === 401) expired();
          else
            announce(
              "Saved scenarios could not load. You can still calculate.",
            );
        }
      });
    request<GoalInfo>(path + "/planner")
      .then((v) => {
        if (current) load(v);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [api, retry]);
  useEffect(() => {
    let live = true;
    fail("");
    result(undefined);
    const timer = setTimeout(async () => {
      const invalid =
        controls.current?.querySelector<HTMLInputElement>("input:invalid");
      if (invalid) {
        fail(
          "Check " +
            (invalid.labels?.[0]?.textContent || "the highlighted field") +
            ". " +
            invalid.validationMessage,
        );
        return;
      }
      if (mix && Math.round(weight * 100) !== 10000) {
        fail("Portfolio weights must total 100%.");
        return;
      }
      try {
        const res = (await submit(api + "/preview", i)) as Result;
        if (live) result(res);
      } catch (e: any) {
        if (live) {
          if (e.status === 401) expired();
          else fail(e.message);
        }
      }
    }, 220);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [i, retry]);
  function replace(v: Inputs, from = "", personalData = true) {
    set(v);
    stamp(from);
    personal(personalData);
    pick("");
    announce("");
    name("");
  }
  function update(part: Partial<Inputs>) {
    personal(true);
    set({ ...i, ...part });
    stamp("");
    announce("");
  }
  function choose(mode: Mode) {
    if (mode !== i.mode) replace(initial(mode), "", false);
  }
  function useGoal(value: string) {
    if (!value || !goals) {
      pick("");
      return;
    }
    const item = goals.plan.goals[Number(value)],
      p = goals.projections[Number(value)];
    const duration = Math.max(1, Math.min(300, p.horizon));
    const locked = !!item.release && item.release > goals.month;
    const accessible = locked ? 0 : p.backed;
    const changes = loan
      ? {
          amount: item.target,
          savings: accessible,
          down: Math.min(accessible, Math.floor(item.target / 2)),
          room: p.allocated ?? 0,
        }
      : {
          amount: accessible,
          monthly: item.deposit,
          term: duration,
          access: duration,
        };
    update(changes);
    pick(value);
    announce(
      (locked ? "Locked goal funds excluded. " : "") +
        (loan
          ? "Check the down payment and monthly room. Savings include only the accessible balance assigned to this goal."
          : "Copied applicable inputs from this goal. Only funds available today can start a new investment. The goal stays unchanged."),
    );
  }
  function field(
    k: Key,
    label: string,
    min = 0,
    max = 9999999999,
    step = "0.01",
  ) {
    return (
      <label>
        {label}
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          required
          value={i[k]}
          onChange={(e) => {
            const v = e.target.value,
              changes: Partial<Inputs> = { [k]: v };
            if (
              k === "term" &&
              Number(v) > 0 &&
              (Number(i.access) > Number(v) ||
                i.term === i.access ||
                Number(i.term) === Number(i.access))
            )
              changes.access = v;
            update(changes);
          }}
        />
      </label>
    );
  }
  async function save() {
    if (!r || !title.trim() || busy) return;
    wait(true);
    try {
      const val = (await submit(api, {
        title: title.trim(),
        inputs: i,
      })) as Snapshot;
      remember([val, ...(saved || [])]);
      announce("Scenario saved. Your ledger and goals are unchanged.");
      show(false);
      name("");
    } catch (e: any) {
      if (e.status === 401) expired();
      else {
        announce(e.message);
        show(false);
      }
    } finally {
      wait(false);
    }
  }
  async function remove(s: Snapshot) {
    if (
      !(await confirmAction(
        "Delete scenario?",
        "Your ledger and goals will stay unchanged. This saved scenario will be removed.",
        "Delete scenario",
        "Cancel",
        true,
      ))
    )
      return;
    wait(true);
    try {
      await submit(api + "/" + s.id + "/remove", {});
      remember(saved?.filter((other) => other.id !== s.id));
      announce("Saved scenario removed.");
    } catch (e: any) {
      if (e.status === 401) expired();
      else announce(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="wide invest">
      <div className="invNav">
        {groups.map(({ name, modes, Icon }) => (
          <button
            key={name}
            aria-pressed={active.name === name}
            onClick={() => choose(modes[0])}
          >
            <Icon size={17} />
            {name}
          </button>
        ))}
      </div>
      <p className="investmentHint">
        {
          {
            MIX: "Start with an amount you already have, then add money every month.",
            SIP: "A systematic investment plan (SIP) invests the same amount regularly. Enter what you can invest each month.",
            LUMP: "A lump sum is one payment today. See what it could be worth if you leave it invested.",
            STEP: "A step-up SIP increases your monthly investment each year. Try a 10% increase to see ₹1,000 become ₹1,100 a month in year two.",
            FD: "A fixed deposit (FD) locks in a single deposit for a set period. Check the amount you’d receive at the end.",
            RD: "A recurring deposit (RD) builds a balance from regular monthly deposits. Each payment earns interest for the time it stays deposited.",
            PORTFOLIO:
              "Split your money across different investments. The percentages show how much of every ₹100 goes into each one.",
            EMI: "An EMI is a monthly loan payment. Check both the monthly amount and how much extra you pay in interest.",
          }[mode]
        }
      </p>
      <div className="invToolbar">
        <div className="invChips">
          {active.modes.length > 1 ? (
            active.modes.map((key) => (
              <button
                key={key}
                aria-pressed={mode === key}
                onClick={() => choose(key)}
              >
                {labels[key]}
              </button>
            ))
          ) : (
            <b>{loan ? "Buy now or finance?" : "Build your own mix"}</b>
          )}
        </div>
        <div className="invChips">
          <button
            className="text"
            onClick={() => replace(initial(mode), "", false)}
          >
            Reset
          </button>
          {canWrite && (
            <button
              disabled={!r || busy || !saved}
              className="primary"
              onClick={() => show(true)}
            >
              <Bookmark size={15} /> Save scenario
            </button>
          )}
        </div>
      </div>
      {message && (
        <div role="status" className="success">
          {message}
        </div>
      )}
      <div className="invGrid">
        <section className="card invControls" ref={controls}>
          <div className="line">
            <h2>
              <SlidersHorizontal size={17} />{" "}
              {loan
                ? "Loan details"
                : mix
                  ? "Allocation"
                  : labels[mode] + " inputs"}
            </h2>
            <span className="invTag">
              {custom ? "Personal what-if" : "Curated example"}
            </span>
          </div>
          {goals && goals.plan.goals.length > 0 && (
            <label>
              Start from a savings goal
              <select value={goal} onChange={(e) => useGoal(e.target.value)}>
                <option value="">Independent scenario</option>
                {goals.plan.goals.map((item, j) => (
                  <option
                    key={j}
                    disabled={
                      !loan &&
                      (goals.projections[j].horizon < 1 ||
                        goals.projections[j].horizon > 300)
                    }
                    value={j}
                  >
                    {item.name} · {money(item.target)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="invFields">
            {!["SIP", "STEP", "RD"].includes(mode) &&
              field(
                "amount",
                loan
                  ? "Purchase price (₹)"
                  : mode === "FD"
                    ? "Deposit (₹)"
                    : "Opening amount (₹)",
              )}
            {["SIP", "STEP", "RD", "MIX"].includes(mode) &&
              field("monthly", "Monthly contribution (₹)")}
            {loan && field("down", "Down payment (₹)")}
            {field(
              "term",
              loan ? "Loan term (months)" : "Term (months)",
              1,
              300,
              "1",
            )}
            {!loan &&
              field(
                "access",
                "Check access in month",
                1,
                Number(i.term) || 300,
                "1",
              )}
            {loan && (
              <>
                {field("rate", "Loan rate (% p.a.)", 0, 60)}
                {field("fees", "Upfront fees (₹)")}
                {field("savings", "Savings available (₹)")}
                {field("room", "Monthly room (₹)")}
              </>
            )}
            {mode === "STEP" && field("step", "Annual step-up (%)", 0, 30)}
          </div>
          {loan ? (
            <p>
              Use monthly income left after essentials, existing obligations and
              reserves. Fees are paid upfront. This model uses a fixed annual
              rate divided by 12.
            </p>
          ) : (
            <>
              {mix && (
                <>
                  <div className="invWeights">
                    {field("cash", "Cash (%)", 0, 100)}
                    {field("bank", "Deposit (%)", 0, 100)}
                    {field("fund", "Fund (%)", 0, 100)}
                  </div>
                  <span
                    className={
                      Math.round(weight * 100) === 10000 ? "invGreen" : "invRed"
                    }
                  >
                    Total allocation · {Number(weight.toFixed(2))}%
                  </span>
                </>
              )}
              {m && (
                <div className="invFields">
                  {field("rate", "Assumed return (% p.a.)", -90, 30)}
                  {field("stress", "Downside (% p.a.)", -100, 30)}
                </div>
              )}
              {bank && (
                <>
                  <div className="invFields">
                    {field("bankRate", "Quoted rate (% p.a.)", 0, 30)}
                    <label>
                      Compounding
                      <select
                        value={i.frequency}
                        onChange={(e) =>
                          update({ frequency: Number(e.target.value) })
                        }
                      >
                        {[
                          [12, "Monthly"],
                          [4, "Quarterly"],
                          [2, "Half-yearly"],
                          [1, "Yearly"],
                        ].map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {!mix && (
                    <label>
                      Interest payout
                      <select
                        value={i.payout ? "pay" : "reinvest"}
                        onChange={(e) =>
                          update({ payout: e.target.value === "pay" })
                        }
                      >
                        <option value="reinvest">
                          Reinvest until maturity
                        </option>
                        <option value="pay">Pay out each credit period</option>
                      </select>
                    </label>
                  )}
                  <label className="invCheck">
                    <input
                      type="checkbox"
                      checked={i.early}
                      onChange={(e) => update({ early: e.target.checked })}
                    />
                    Model early closure
                  </label>
                  {i.early && (
                    <>
                      {field(
                        "exitRate",
                        "Reduced annual rate on exit (%)",
                        0,
                        30,
                      )}
                      <p>
                        The exit rate replaces the quoted rate for the elapsed
                        term. Earlier payouts are reconciled at closure.
                      </p>
                    </>
                  )}
                </>
              )}
              <details className="invOptions">
                <summary>Tax {m ? "and lock-in " : ""}assumptions</summary>
                <div className="invFields">
                  {field("tax", "Tax on positive gains (%)", 0, 100)}
                  {m && field("lockMonths", "Fund lock (months)", 0, 600, "1")}
                </div>
                <p>
                  Default tax is zero. A personal flat percentage applies to
                  positive net gains at the end. This is a simplified estimate.
                </p>
              </details>
              <p>
                {m
                  ? "Fund growth uses an effective annual assumption. New deposits arrive at month end. "
                  : ""}
                {mode === "STEP"
                  ? "Deposits increase after every 12 payments. "
                  : ""}
                {bank
                  ? "Deposit rates are nominal. The simulator uses equivalent monthly growth between credit dates. "
                  : ""}
                Excludes fees, spreads and statutory deductions.
              </p>
            </>
          )}
          <small>
            {origin || (custom ? "Your inputs" : "Budget Buddy examples")} ·
            Calculated {date(r?.date ?? data.today)}
          </small>
        </section>
        {error ? (
          <section className="card invProblem" role="alert">
            <h2>Check your scenario</h2>
            <p>{error}</p>
            <button className="text" onClick={() => again((x) => x + 1)}>
              Try again
            </button>
          </section>
        ) : !r ? (
          <section className="card invProblem" role="status">
            Calculating…
          </section>
        ) : (
          <Returns
            i={i}
            r={r}
            apply={(s) => update({ bank: s.bank, fund: s.fund, cash: s.cash })}
            target={goalItem?.target ?? null}
          />
        )}
      </div>
      <section className="card invSaved">
        <div className="line">
          <h2>
            <Bookmark size={18} /> Saved scenarios
          </h2>
          <span>{saved?.length ?? 0} / 20</span>
        </div>
        {!saved?.length ? (
          <p>
            Save a scenario to compare it later. Switching calculators replaces
            the current inputs. No money is moved.
          </p>
        ) : (
          saved.map((s) => (
            <div key={s.id} className="invSavedRow">
              <div>
                <b>{s.title}</b>
                <small>
                  {labels[s.inputs.mode]} · {s.inputs.term} months ·{" "}
                  {date(s.date)}
                </small>
              </div>
              <div>
                <small>
                  {s.outcome.loan ? "Total cost" : "Projected value"}
                </small>
                <b>{money(price(s))}</b>
              </div>
              <button
                className="text"
                disabled={busy}
                onClick={() => {
                  replace(s.inputs, "Saved " + date(s.date));
                  window.scrollTo(0, 0);
                }}
              >
                Load
              </button>
              {canWrite && (
                <button
                  className="icon"
                  disabled={busy}
                  aria-label={"Remove " + s.title}
                  onClick={() => remove(s)}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))
        )}
        {saved && saved.length > 0 && (
          <p>
            Saved totals keep the original calculation. Loading starts a fresh
            projection from this month.
          </p>
        )}
      </section>
      <section className="card invSources">
        <h2>
          <BookOpen size={18} /> Sources and assumptions
        </h2>
        <p>
          Published history is separate from future assumptions. Figures older
          than 90 days carry a stale label. Verify the terms with the provider
          before using a figure. Manual calculation works without a data feed.
        </p>
        {!refs?.length ? (
          <p>Published data unavailable. Enter a rate above.</p>
        ) : (
          refs.map((source) => (
            <div key={source.code + source.effective} className="invSource">
              <div>
                <a target="_blank" rel="noreferrer" href={source.url}>
                  {source.source}
                  <ArrowUpRight size={13} />
                </a>
                <small>{source.label}</small>
              </div>
              <div>
                <b>
                  {source.unit === "NAV"
                    ? "₹" + source.value.toFixed(4) + " / unit"
                    : source.value + "% p.a."}
                </b>
                <small>
                  {date(source.effective)} ·{" "}
                  {source.stale ? "Stale" : "Historical"}
                </small>
              </div>
              {source.code === "FD12" && mode === "FD" && (
                <button
                  className="text"
                  onClick={() => {
                    replace(
                      {
                        ...i,
                        term: 12,
                        access: 12,
                        bankRate: source.value,
                        early: false,
                      },
                      "Copied historical rate · " + date(source.effective),
                    );
                    window.scrollTo(0, 0);
                  }}
                >
                  Try {source.value}% · 12 months
                  <br /> {source.effective}
                </button>
              )}
            </div>
          ))
        )}
        <details>
          <summary>Example history and limits</summary>
          <p>
            Version 1 · 28 Dec 2026 · Budget Buddy educational examples. The
            initial rates, stress cases, weights and costs are editable
            assumptions. Historical net asset values are per-unit observations
            and never populate a return forecast. The published deposit rate is
            a dated reference, and the payout and closure rules are
            hypothetical. All dates show months from today.
          </p>
        </details>
      </section>
      {modal && (
        <Dialog
          title="Save scenario"
          close={() => {
            if (!busy) show(false);
          }}
        >
          <form
            className="invSave"
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
          >
            <label>
              Scenario name
              <input
                autoFocus
                required
                maxLength={52}
                value={title}
                onChange={(e) => name(e.target.value)}
                placeholder="Motorcycle in three years"
              />
            </label>
            <p>
              Creates a private comparison in this workspace. No transaction
              will be posted.
            </p>
            <button className="primary" disabled={busy || !title.trim()}>
              {busy ? "Saving…" : "Save comparison"}
            </button>
          </form>
        </Dialog>
      )}
    </div>
  );
}
