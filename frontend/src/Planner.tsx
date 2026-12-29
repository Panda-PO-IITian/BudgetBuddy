import { ReservePicker } from "./MoneyTools";
import { confirmAction } from "./confirm";
import { useState, useEffect, useRef } from "react";
import {
  Plus,
  ArrowUp,
  Trash2,
  CircleCheck,
  SlidersHorizontal,
  ShieldCheck,
  CalendarDays,
  Target,
  ChartNoAxesCombined,
  MountainSnow,
  GraduationCap,
  House,
  Plane,
  Flag,
  Laptop,
} from "lucide-react";
import { request, submit, type Overview } from "./api";
import { Bike } from "./art";
import { periodName } from "./format";
import "./planner.css";

type Amount = number | string;
type Goal = {
  name: string;
  target: Amount;
  opening: Amount;
  deposit: Amount;
  deadline: string;
  rate: Amount;
  release: string | null;
};
type ExceptionItem = { id: string; reason: string };
type Plan = {
  revision: number;
  reserve: Amount;
  principal: Amount;
  buffer: Amount;
  topup: Amount;
  goals: Goal[];
  excluded: ExceptionItem[];
};
type Shock = { skip: Amount; loss: Amount; bill: Amount; inflation: Amount };
type Forecast = {
  needed: number | null;
  byDeadline: number;
  price: number;
  openingValue: number;
  months: number | null;
  status: string;
};
type Projection = {
  horizon: number;
  backed: number;
  ideal: Forecast;
  baseline: Forecast;
  behaviour: Forecast | null;
  allocated: number | null;
  stress: Forecast | null;
};
type History = {
  average: number | null;
  lowest: number | null;
  median: number | null;
  coverage: number;
  capacity: number | null;
  months: {
    month: string;
    actual: number;
    adjusted: number;
    events: { id: string; label: string; day: string; delta: number }[];
  }[];
};
export type Result = {
  plan: Plan;
  history: History;
  projections: Projection[];
  balance: number;
  month: string;
  unassigned: number;
};
const normal: Shock = { skip: 0, loss: 0, bill: 0, inflation: 0 };
const inr = (n: Amount | null) =>
  n === null
    ? "—"
    : (Number(n) < 0 ? "−" : "") +
      "₹" +
      Math.abs(Number(n)).toLocaleString("en-IN", { maximumFractionDigits: 2 });
function offset(start: string, count: number) {
  const [y, m] = start.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + count, 1)).toISOString().slice(0, 7);
}
function distance(start: string, end: string) {
  if (!end) return "";
  const [sy, sm] = start.split("-").map(Number);
  const [ey, em] = end.split("-").map(Number);
  return Math.max(0, (ey - sy) * 12 + em - sm);
}
function eta(f: Forecast, start: string) {
  if (f.months === null)
    return f.status === "STALLED" ? "No progress" : "Beyond 600 months";
  return f.months === 0
    ? "Reached"
    : f.months +
        " month" +
        (f.months === 1 ? "" : "s") +
        " · " +
        periodName(offset(start, f.months));
}
function Field({
  label,
  value,
  change,
  min = 0,
  max = 9999999999,
  step = "0.01",
}: {
  label: string;
  value: Amount;
  change: (v: string) => void;
  min?: number;
  max?: number;
  step?: string;
}) {
  return (
    <label>
      {label}
      <input
        required
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}
function Picture({ name }: { name: string }) {
  if (/bike|motor|scooter/i.test(name)) return <Bike />;
  const Icon = /home|house|flat/i.test(name)
    ? House
    : /college|study|course|education/i.test(name)
      ? GraduationCap
      : /trip|travel|holiday/i.test(name)
        ? Plane
        : /laptop|computer/i.test(name)
          ? Laptop
          : MountainSnow;
  return (
    <div className="goalPicture">
      <Icon size={48} strokeWidth={1.5} />
    </div>
  );
}
function ForecastView({
  p,
  g,
  start,
}: {
  p: Projection;
  g: Goal;
  start: string;
}) {
  const a = p.ideal,
    b = p.baseline,
    beh = p.behaviour,
    s = p.stress;
  const gap =
    beh?.needed == null ? null : Math.max(0, beh.needed - (p.allocated ?? 0));
  const diff = a.needed == null || b.needed == null ? 0 : b.needed - a.needed;
  return (
    <div className="forecast">
      <div className="goalHero">
        <div>
          <span className="goalKicker">Ideal plan · {p.horizon} months</span>
          <strong>
            {a.status === "REACHED"
              ? "Reached"
              : p.horizon === 0
                ? "Deadline passed"
                : inr(a.needed)}
          </strong>
          <span>
            {a.status === "REACHED"
              ? "Your opening savings cover this goal."
              : p.horizon === 0
                ? "Choose a new deadline."
                : "per month by " + periodName(g.deadline)}
          </span>
        </div>
        <Picture name={g.name} />
      </div>
      <div className="planRow">
        <span>At {inr(g.deposit)} per month</span>
        <b>{eta(a, start)}</b>
      </div>
      <div className="planRow">
        <span>Accessible opening funds at deadline</span>
        <b>{inr(a.openingValue)}</b>
      </div>
      <div className="planRow">
        <span>Total at deadline</span>
        <b>{inr(a.byDeadline)}</b>
      </div>
      {a.status !== "REACHED" && a.byDeadline < a.price && (
        <div className="planRow">
          <span>Gap at your chosen deposit</span>
          <b>{inr(a.price - a.byDeadline)}</b>
        </div>
      )}
      <div className="explain">
        <b>With 0% growth</b>
        <div className="planRow">
          <span>{inr(b.needed)} / month</span>
          <b>{eta(b, start)}</b>
        </div>
        {diff !== 0 && (
          <p>
            At {g.rate}%, the required deposit is {inr(Math.abs(diff))}{" "}
            {diff > 0 ? "lower" : "higher"} per month.
          </p>
        )}
        {g.release && g.release > g.deadline && (
          <p>Locked funds become available after this deadline.</p>
        )}
      </div>
      <h2>
        <ChartNoAxesCombined /> Based on your spending
      </h2>
      {beh ? (
        <>
          <div className="planRow">
            <span>Monthly share</span>
            <b>{inr(p.allocated)}</b>
          </div>
          <div className="planRow">
            <span>Estimated finish</span>
            <b>{eta(beh, start)}</b>
          </div>
          {gap !== null && (
            <p className={gap ? "caution" : "onTrack"}>
              {gap
                ? inr(gap) + " short each month at this priority."
                : "Your monthly share covers this deadline."}
            </p>
          )}
          {p.backed < Number(g.opening) && (
            <p>
              Only {inr(p.backed)} of your opening amount is backed by current
              balances.
            </p>
          )}
        </>
      ) : (
        <p>
          The ideal plan works now. Record income or spending in at least three
          completed months for a personal estimate.
        </p>
      )}
      {s && (
        <div className="shockReport">
          <h2>What changes</h2>
          <div className="planRow">
            <span>Adjusted target</span>
            <b>{inr(s.price)}</b>
          </div>
          <div className="planRow">
            <span>Required before income loss</span>
            <b>
              {s.needed === null
                ? "No deposit slot"
                : inr(s.needed) + " / month"}
            </b>
          </div>
          <div className="planRow">
            <span>New finish</span>
            <b>{eta(s, start)}</b>
          </div>
          <div className="planRow">
            <span>Deadline shortfall</span>
            <b>{inr(Math.max(0, s.price - s.byDeadline))}</b>
          </div>
          <p>
            Compared with {inr(Math.max(0, a.price - a.byDeadline))} short in
            the ideal plan. The finish date uses your chosen deposit after the
            changes.
          </p>
        </div>
      )}
    </div>
  );
}

function HistoryCard({
  history: h,
  plan,
  patch,
  readOnly,
}: {
  history: History;
  plan: Plan;
  patch: (next: Partial<Plan>) => void;
  readOnly: boolean;
}) {
  const [choose, setChoose] = useState(""),
    [reason, reasonSet] = useState("");
  const events = h.months.flatMap((m) => m.events);
  return (
    <section className="card historyPlan">
      <div className="line">
        <h2>
          <CalendarDays /> Spending history
        </h2>
        <b>{h.coverage} / 6 months</b>
      </div>
      <p>
        Completed calendar months with income, spending or refunds count.
        Missing months stay blank. Check that your records are complete.
      </p>
      <div className="trend">
        {h.months.map((m) => (
          <div key={m.month} className="trendMonth">
            <span>
              {periodName(m.month).slice(0, 3)} {m.month.slice(2, 4)}
            </span>
            <div className="trendBar">
              <i
                style={{
                  width:
                    (Math.abs(m.adjusted) /
                      Math.max(
                        1,
                        ...h.months.map((r) => Math.abs(r.adjusted)),
                      )) *
                      100 +
                    "%",
                  background: m.adjusted < 0 ? "#ca6745" : undefined,
                }}
              />
            </div>
            <b>{m.events.length ? inr(m.adjusted) : "—"}</b>
            {m.actual !== m.adjusted && <small>Actual {inr(m.actual)}</small>}
          </div>
        ))}
      </div>
      <div className="stats">
        {[
          ["Average", h.average],
          ["Median", h.median],
          ["Lowest", h.lowest],
          ["Available / month", h.capacity],
        ].map(([label, n]) => (
          <div key={label}>
            <span>{label}</span>
            <b>{inr(n)}</b>
          </div>
        ))}
      </div>
      <p>
        Available savings use the average surplus after your monthly deductions,
        rounded down to whole rupees. Deficits count. Transfers and balance
        corrections stay out.
      </p>
      {events.length > 0 && (
        <details open={plan.excluded.length > 0 || undefined}>
          <summary>
            Review one-off transactions ({plan.excluded.length} excluded)
          </summary>
          <p>
            Exclude a single event from this estimate with a reason. The month
            stays in the average. Your transaction history stays intact.
          </p>
          {plan.excluded.map((item) => {
            const event = events.find((e) => e.id === item.id);
            return (
              <div key={item.id} className="planRow">
                <span>
                  {event?.label} · {inr(event?.delta ?? 0)} · {item.reason}
                </span>
                <button
                  type="button"
                  disabled={readOnly}
                  className="text"
                  onClick={() =>
                    patch({
                      excluded: plan.excluded.filter((x) => x.id !== item.id),
                    })
                  }
                >
                  Restore
                </button>
              </div>
            );
          })}
          {!readOnly && (
            <div className="exceptionFields">
              <label>
                Transaction
                <select
                  value={choose}
                  onChange={(e) => setChoose(e.target.value)}
                >
                  <option value="">Choose an event</option>
                  {events
                    .filter((e) => !plan.excluded.some((x) => x.id === e.id))
                    .map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.day} · {e.label} · {inr(e.delta)}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Reason
                <input
                  value={reason}
                  maxLength={120}
                  onChange={(e) => reasonSet(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="text"
                disabled={
                  !choose || !reason.trim() || plan.excluded.length >= 24
                }
                onClick={() => {
                  patch({
                    excluded: [
                      ...plan.excluded,
                      { id: choose, reason: reason.trim() },
                    ],
                  });
                  setChoose("");
                  reasonSet("");
                }}
              >
                Exclude event
              </button>
            </div>
          )}
        </details>
      )}
    </section>
  );
}

export default function Planner({
  data,
  dirty,
  mark,
  expired,
}: {
  data: Overview;
  dirty: boolean;
  mark: (value: boolean) => void;
  expired: () => void;
}) {
  const path = "/workspaces/" + data.workspace.id + "/planner";
  const readOnly = data.workspace.role === "VIEWER";
  const [plan, setPlan] = useState<Plan>(),
    [result, setResult] = useState<Result>();
  const [ix, select] = useState(0),
    [shock, setShock] = useState<Shock>(normal);
  const [error, fail] = useState(""),
    [notice, tell] = useState(""),
    [busy, wait] = useState(false),
    [checking, check] = useState(false);
  const [refresh, reset] = useState(0);
  const form = useRef<HTMLFormElement>(null);
  const active = plan?.goals[ix];
  const scenario =
    active && Object.values(shock).some((v) => Number(v) !== 0)
      ? { index: ix, ...shock }
      : null;
  const month = data.today.slice(0, 7);
  function loadAgain() {
    setShock(normal);
    select(0);
    setPlan(undefined);
    setResult(undefined);
    mark(false);
    tell("");
    fail("");
    reset((x) => x + 1);
  }
  useEffect(() => {
    let live = true;
    request<Result>(path)
      .then((r) => {
        if (live) {
          setResult(r);
          setPlan(r.plan);
        }
      })
      .catch((e) => {
        if (live) e.status === 401 ? expired() : fail(e.message);
      });
    return () => {
      live = false;
    };
  }, [path, refresh]);
  useEffect(() => {
    if (!plan || busy) return;
    let live = true;
    check(true);
    fail("");
    const t = setTimeout(async () => {
      const problemGoal = plan.goals.findIndex(
        (item) =>
          !item.name.trim() ||
          !item.deadline ||
          item.deadline <= month ||
          Number(item.target) <= 0 ||
          [item.deposit, item.rate, item.opening].includes(""),
      );
      if (problemGoal >= 0) {
        check(false);
        fail(
          "Review goal " +
            (problemGoal + 1) +
            ". Enter its name, a positive target, complete amounts and a future deadline.",
        );
        return;
      }
      if (!form.current?.checkValidity()) {
        check(false);
        fail(
          "Check the highlighted fields, including dates and whole-rupee deposits.",
        );
        return;
      }
      try {
        const r = (await submit(path + "/preview", {
          plan,
          scenario,
        })) as Result;
        if (live) {
          setResult(r);
          check(false);
        }
      } catch (e: any) {
        if (live) {
          check(false);
          if (e.status === 401) expired();
          else fail(e.message);
        }
      }
    }, 240);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [plan, shock, ix, data, busy]);
  useEffect(() => {
    if (!dirty) return;
    function leave(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, [dirty]);
  if (!plan || !result)
    return (
      <div className="wide card">
        {error ? (
          <p role="alert">
            {error}{" "}
            <button className="text" onClick={loadAgain}>
              Retry
            </button>
          </p>
        ) : (
          "Loading savings plan…"
        )}
      </div>
    );
  const draft = plan,
    r = result,
    g = active,
    p = r.projections[ix],
    h = r.history;
  const patch = (part: Partial<Plan>) => {
    mark(true);
    setPlan({ ...draft, ...part });
    tell("");
    check(true);
  };
  const edit = (part: Partial<Goal>) =>
    patch({
      goals: draft.goals.map((goal, i) =>
        i === ix ? { ...goal, ...part } : goal,
      ),
    });
  const changeGoal = (i: number) => {
    setShock(normal);
    select(i);
  };
  function add(sample: boolean) {
    const goal: Goal = {
      name: sample ? "My motorcycle" : "Goal " + (draft.goals.length + 1),
      target: sample ? 200000 : 50000,
      opening: sample ? 100000 : 0,
      rate: sample ? 7 : 0,
      deposit: sample ? 7500 : 4000,
      deadline: offset(month, 12),
      release: null,
    };
    changeGoal(draft.goals.length);
    patch({ goals: [...draft.goals, goal] });
  }
  function prioritize() {
    const goals = [...draft.goals];
    goals.unshift(...goals.splice(ix, 1));
    changeGoal(0);
    patch({ goals });
  }
  async function remove() {
    if (
      await confirmAction(
        "Remove this goal?",
        "Save the plan to confirm the removal. No transactions will change.",
        "Remove goal",
        "Cancel",
        true,
      )
    ) {
      changeGoal(Math.max(0, ix - 1));
      patch({ goals: draft.goals.filter((_, i) => i !== ix) });
    }
  }
  async function save() {
    if (busy || readOnly || !dirty || checking || error || r.unassigned < 0)
      return;
    wait(true);
    tell("");
    try {
      const saved = (await submit(path, draft)) as Result;
      setPlan(saved.plan);
      setResult(saved);
      mark(false);
      tell("Plan saved. Your account balances are unchanged.");
    } catch (e: any) {
      if (e.status === 401) expired();
      else tell(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <form
      className="wide planner"
      ref={form}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="planTools">
        <div className="goalTabs">
          {plan.goals.map((item, i) => (
            <button
              key={i}
              type="button"
              aria-pressed={ix === i}
              onClick={() => changeGoal(i)}
            >
              <span>{i + 1}</span>
              {item.name || "Untitled"}
            </button>
          ))}
          {!readOnly && plan.goals.length < 12 && (
            <button
              className="text"
              type="button"
              onClick={() => add(false)}
              disabled={busy}
            >
              <Plus size={17} />
              New goal
            </button>
          )}
        </div>
        {!readOnly && (
          <div className="saveTools">
            {dirty && (
              <button
                className="text"
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (
                    await confirmAction(
                      "Discard changes?",
                      "This will restore your last saved plan.",
                      "Discard changes",
                      "Keep editing",
                      true,
                    )
                  )
                    loadAgain();
                }}
              >
                Discard
              </button>
            )}
            <button
              className="primary"
              disabled={
                busy || !dirty || checking || !!error || r.unassigned < 0
              }
            >
              <CircleCheck size={17} />
              {busy ? "Saving…" : "Save plan"}
            </button>
          </div>
        )}
      </div>
      {notice && (
        <div role="status" className={dirty ? "problem" : "success"}>
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="problem">
          {error}{" "}
          <button
            type="button"
            className="text"
            onClick={async () => {
              if (
                !dirty ||
                (await confirmAction(
                  "Reload saved plan?",
                  "Your unsaved changes will be lost.",
                  "Reload plan",
                  "Keep editing",
                  true,
                ))
              )
                loadAgain();
            }}
          >
            Reload saved plan
          </button>
        </div>
      )}
      {!checking && !error && r.unassigned < 0 && (
        <div className="caution" role="status">
          <b>Preview only · {inr(-r.unassigned)} unbacked</b>
          <p>
            Reserve and opening amounts exceed the money in Cash and Bank.
            Reduce them or reconcile the balances on Overview before saving. The
            ideal calculation still uses your inputs.
          </p>
        </div>
      )}
      {!g ? (
        <section className="card emptyGoal">
          <div>
            <span className="goalKicker">Plan a purchase</span>
            <h2>When can you afford it?</h2>
            <p>
              Choose a monthly deposit to see a finish date, or set a deadline
              to see how much to save. Start with your own goal or explore a ₹2
              lakh motorcycle.
            </p>
            {!readOnly && (
              <button
                type="button"
                className="primary"
                onClick={() => add(true)}
              >
                <Target size={18} />
                Try the motorcycle example
              </button>
            )}
          </div>
          <Bike />
        </section>
      ) : (
        <div className="planGrid">
          <section className="card inputsCard">
            <div className="line">
              <h2>
                <Flag />
                Goal details
              </h2>
              <span className="priority">Priority {ix + 1}</span>
            </div>
            <fieldset disabled={readOnly || busy} className="goalFields">
              <label>
                Goal name
                <input
                  required
                  maxLength={48}
                  value={g.name}
                  onChange={(e) => edit({ name: e.target.value })}
                />
              </label>
              <Field
                label="Months to deadline"
                min={1}
                max={600}
                step="1"
                value={distance(month, g.deadline)}
                change={(v) =>
                  edit({
                    deadline:
                      v &&
                      Number.isInteger(Number(v)) &&
                      Number(v) >= 0 &&
                      Number(v) <= 600
                        ? offset(month, Number(v))
                        : "",
                  })
                }
              />
              <Field
                label="Target amount (₹)"
                value={g.target}
                min={0.01}
                change={(v) => edit({ target: v })}
              />
              <Field
                label="Already saved (₹)"
                value={g.opening}
                change={(v) => edit({ opening: v })}
              />
              <label>
                Deadline
                <input
                  required
                  type="month"
                  min={offset(month, 1)}
                  max={offset(month, 600)}
                  value={g.deadline}
                  onChange={(e) => edit({ deadline: e.target.value })}
                />
              </label>
              <Field
                label="Monthly deposit (₹)"
                step="1"
                value={g.deposit}
                change={(v) => edit({ deposit: v })}
              />
              <Field
                label="Annual growth (%)"
                min={-50}
                max={30}
                value={g.rate}
                change={(v) => edit({ rate: v })}
              />
              <label>
                Locked until (optional)
                <input
                  type="month"
                  max={offset(month, 600)}
                  value={g.release ?? ""}
                  onChange={(e) => edit({ release: e.target.value || null })}
                />
              </label>
            </fieldset>
            <p>
              Only the opening amount grows at your illustrative annual rate.
              Deposits start next month and earn no return. Locked funds count
              from their release month. No fees or taxes are modelled.
            </p>
            <div className="planProgress">
              <div className="line">
                <span>Already set aside</span>
                <b>
                  {inr(g.opening)} of {inr(g.target)}
                </b>
              </div>
              <div className="trendBar">
                <i
                  style={{
                    width:
                      Math.min(
                        100,
                        (100 * Number(g.opening)) /
                          Math.max(0.01, Number(g.target)),
                      ) + "%",
                  }}
                />
              </div>
            </div>
            {!readOnly && (
              <div className="line">
                {ix > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    className="text"
                    onClick={prioritize}
                  >
                    <ArrowUp size={15} />
                    Make first priority
                  </button>
                )}
                <button
                  type="button"
                  className="text removeGoal"
                  disabled={busy}
                  onClick={remove}
                >
                  <Trash2 size={15} />
                  Remove goal
                </button>
              </div>
            )}
          </section>
          <section
            className="card outputCard"
            aria-live="polite"
            aria-busy={checking}
          >
            {error ? (
              <p>Complete the goal details to see your projection.</p>
            ) : p && r.plan.goals[ix]?.name === g.name ? (
              <ForecastView p={p} g={g} start={r.month} />
            ) : (
              <p>Calculating…</p>
            )}
          </section>
        </div>
      )}
      <section className="card allocations">
        <div className="line">
          <h2>
            <ShieldCheck />
            Money available for goals
          </h2>
          <b>{inr(r.balance)} in Cash and Bank</b>
        </div>
        <p>
          Protect emergency money first. Set monthly deductions only for
          commitments outside recorded spending. Opening amounts are earmarks
          within existing balances. Update them as you save.
        </p>
        {!readOnly && !busy && (
          <ReservePicker useAmount={(reserve) => patch({ reserve })} />
        )}
        <fieldset disabled={readOnly || busy} className="goalFields">
          <Field
            label="Emergency fund (₹)"
            value={plan.reserve}
            change={(v) => patch({ reserve: v })}
          />
          <Field
            label="Monthly buffer (₹)"
            value={plan.buffer}
            change={(v) => patch({ buffer: v })}
          />
          <Field
            label="Principal per month (₹)"
            value={plan.principal}
            change={(v) => patch({ principal: v })}
          />
          <Field
            label="Reserve top-up / month (₹)"
            value={plan.topup}
            change={(v) => patch({ topup: v })}
          />
        </fieldset>
        <div className="planRow">
          <b>Unassigned balance</b>
          <b>{inr(r.unassigned)}</b>
        </div>
        {h.capacity !== null && (
          <>
            <p>
              Each goal gets up to its required deposit in priority order. The
              estimate keeps those shares fixed. It does not redirect freed
              deposits automatically.
            </p>
            {plan.goals.map((goal, i) => (
              <div className="planRow" key={i}>
                <span>
                  {i + 1}. {goal.name}
                </span>
                <b>{inr(r.projections[i]?.allocated ?? null)} / month</b>
              </div>
            ))}
          </>
        )}
      </section>
      <HistoryCard
        history={h}
        plan={plan}
        patch={patch}
        readOnly={readOnly || busy}
      />
      {g && (
        <details className="card scenario">
          <summary>
            <SlidersHorizontal size={18} />
            What if things change?
          </summary>
          <p>
            Try a missed month, reduced take-home pay, a one-time bill or a
            rising price. These changes apply to this goal only and are never
            saved. Month 1 is {periodName(offset(month, 1))}. Use 0 to skip
            none.
          </p>
          <fieldset className="goalFields" disabled={busy}>
            <Field
              label="Missed month number"
              step="1"
              value={shock.skip}
              max={600}
              change={(skip) => setShock({ ...shock, skip })}
            />
            <Field
              label="Monthly income loss (₹)"
              step="1"
              value={shock.loss}
              change={(loss) => setShock({ ...shock, loss })}
            />
            <Field
              label="One-time bill (₹)"
              value={shock.bill}
              change={(bill) => setShock({ ...shock, bill })}
            />
            <Field
              label="Annual inflation (%)"
              value={shock.inflation}
              max={30}
              change={(inflation) => setShock({ ...shock, inflation })}
            />
          </fieldset>
          <p>
            Income loss reduces each deposit to a minimum of zero. The bill uses
            those deposits first, leaving opening funds intact.
          </p>
          {scenario && p?.stress && !error && (
            <div className="onTrack">
              New finish · {eta(p.stress, r.month)} ·{" "}
              {inr(Math.max(0, p.stress.price - p.stress.byDeadline))} short at
              deadline
            </div>
          )}
          <button
            type="button"
            className="text"
            onClick={() => setShock(normal)}
          >
            Reset scenario
          </button>
        </details>
      )}
      {dirty && (
        <div className="saveTools">
          <span>{checking ? "Updating estimate…" : "Unsaved changes"}</span>
          <button
            className="primary"
            disabled={busy || checking || !!error || r.unassigned < 0}
          >
            Save changes
          </button>
        </div>
      )}
    </form>
  );
}
