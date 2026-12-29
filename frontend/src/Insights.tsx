import { confirmAction } from "./confirm";
import { useEffect, useState } from "react";
import {
  ArrowDownToLine,
  ChartColumn,
  Users,
  CalendarClock,
  FileUp,
  FileText,
  Check,
  ChevronRight,
  Repeat,
  CalendarDays,
  FolderOpen,
  Plus,
} from "lucide-react";
import { request, submit, type Overview } from "./api";
import { periodName, displayDate } from "./format";
import "./insights.css";

type Month = {
  period: string;
  totals: {
    categories: Record<string, number>;
    income: number;
    net: number;
    savings: number;
    records: number;
  };
};
type Pattern = {
  note: string;
  category: string;
  amount: number;
  account: string;
  months: number;
};
type Trends = {
  months: Month[];
  changes: {
    category: string;
    before: number;
    after: number;
    difference: number;
    unusual: boolean;
    reviewed: boolean;
  }[];
  repeating: Pattern[];
  forecast: {
    month: string;
    mean: number | null;
    median: number | null;
    meanError: number | null;
    medianError: number | null;
    trials: number;
  };
};
type Peer = {
  month: string;
  count: number | null;
  suppressed: boolean;
  categories: {
    category: string;
    mine: number | null;
    average: number;
    median: number;
  }[];
};
type Bill = {
  id: string;
  kind: "INCOME" | "EXPENSE";
  note: string;
  due: string;
  amount: number;
  category: string;
  accountId: string;
  intervalMonths: number;
  possibleMatch: boolean;
};
type Candidate = {
  row: number;
  day: string;
  kind: Bill["kind"];
  note: string;
  delta: number;
  category: string;
  reference: string;
  blocked: boolean;
  warning: string;
  selected: boolean;
  remember: boolean;
};
type State = { history: Trends; groups: string[] };
type Props = {
  data: Overview;
  changed: (month?: string) => void;
  expired: () => void;
};
type Panel = {
  data: Overview;
  path: string;
  changed: Props["changed"];
  report: (e: any) => void;
  tell: (message: string) => void;
};
const cash = (v: number | null) =>
  v == null
    ? "—"
    : (v < 0 ? "−" : "") +
      "₹" +
      Math.abs(v).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const day = (s: string) =>
  displayDate(s, { day: "numeric", month: "short", year: "numeric" });
const tabs = [
  { title: "Trends", Icon: ChartColumn },
  { title: "Import", Icon: FileUp },
  { title: "Recurring", Icon: CalendarClock },
  { title: "Compare", Icon: Users },
  { title: "Reports", Icon: FileText },
];
function ImportPanel({ data, path, changed, report, tell }: Panel) {
  const [account, choose] = useState(data.accounts[0].id),
    [file, upload] = useState<File>(),
    [rows, set] = useState<Candidate[]>([]),
    [busy, wait] = useState(false),
    [rev, reset] = useState(0);
  const selected = rows.filter((r) => r.selected && !r.blocked),
    total =
      selected.reduce((sum, r) => sum + Math.round(r.delta * 100), 0) / 100;
  function edit(row: number, part: Partial<Candidate>) {
    set((all) => all.map((r) => (r.row === row ? { ...r, ...part } : r)));
  }
  async function send(preview: boolean) {
    if (!file || busy) return;
    if (
      !preview &&
      !(await confirmAction(
        "Import transactions?",
        "Record " +
          selected.length +
          " entries in " +
          data.accounts.find((a) => a.id === account)?.name +
          "? Net change " +
          cash(total) +
          ".",
        "Import entries",
      ))
    )
      return;
    wait(true);
    tell("");
    const form = new FormData();
    form.append("file", file);
    if (!preview)
      form.append(
        "selection",
        new Blob(
          [
            JSON.stringify({
              picks: selected.map((r) => ({
                row: r.row,
                category: r.category,
                remember: r.remember,
                reviewed: !!r.warning,
              })),
            }),
          ],
          { type: "application/json" },
        ),
      );
    try {
      const result = await submit(
        path +
          "/imports/" +
          (preview ? "preview" : "confirm") +
          "?account=" +
          account,
        form,
      );
      if (preview) {
        const list = result as Candidate[];
        set(
          list.map((r) => ({
            ...r,
            selected: !r.blocked && !r.warning,
            remember: false,
          })),
        );
      } else {
        const month = selected
          .map((r) => r.day)
          .sort()
          .at(-1)
          ?.slice(0, 7);
        tell(
          selected.length +
            " entries imported. Net change " +
            cash(total) +
            ". Open Transactions to review them.",
        );
        set([]);
        upload(undefined);
        reset((v) => v + 1);
        changed(month);
      }
    } catch (e) {
      report(e);
      if (!preview) set([]);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <section className="card ixPanel">
        <div className="line">
          <h2>
            <FileUp />
            Import a statement
          </h2>
          <a className="text" href="/assets/sample-statement.csv" download>
            Sample CSV <ArrowDownToLine size={15} />
          </a>
        </div>
        <p>
          Choose a fictional UTF-8 CSV or single-sheet XLSX file. Preview checks
          the file against this account. The app keeps confirmed entries and
          matching details only.
        </p>
        <div className="ixForm">
          <label>
            Destination account
            <select
              disabled={busy}
              value={account}
              onChange={(e) => {
                choose(e.target.value);
                set([]);
                tell("");
              }}
            >
              {data.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Statement file
            <input
              key={rev}
              type="file"
              accept=".csv,.xlsx"
              disabled={busy}
              onChange={(e) => {
                upload(e.target.files?.[0]);
                set([]);
                tell("");
              }}
            />
          </label>
          <button
            className="primary"
            disabled={!file || busy}
            onClick={() => send(true)}
          >
            <FolderOpen size={16} />
            Preview file
          </button>
        </div>
        <details>
          <summary>File format and limits</summary>
          <p>
            Up to 300 rows, 40 columns and 2 MB. Use Date (YYYY-MM-DD or
            DD/MM/YYYY), Description and a signed Amount (negative for expenses)
            or separate positive Debit and Credit columns. Optional columns
            include Account, Reference and Category. Keep one account per file.
            Use unique references for separate identical payments. Replace
            formulas with values.
          </p>
        </details>
      </section>
      {rows.length > 0 && (
        <section className="card ixPanel">
          <div className="line">
            <h2>Review transactions</h2>
            <b>
              {rows.filter((r) => r.blocked).length} blocked ·{" "}
              {rows.filter((r) => !r.blocked && r.warning).length} to check
            </b>
          </div>
          <p>
            Exact duplicates are blocked. Check similar payments before
            selecting them. Leave transfers and refunds unchecked and use their
            dedicated ledger actions. Remembering a label applies it to future
            matches of this description and entry type.
          </p>
          <div className="ixSelect">
            <button
              disabled={busy}
              className="text"
              onClick={() =>
                set(
                  rows.map((r) => ({
                    ...r,
                    selected: !r.warning && !r.blocked,
                  })),
                )
              }
            >
              Select clear rows
            </button>
            <button
              className="text"
              disabled={busy}
              onClick={() => set(rows.map((r) => ({ ...r, selected: false })))}
            >
              Clear selection
            </button>
          </div>
          <div className="ixPreview">
            {rows.map((r) => (
              <div key={r.row} className="ixImport">
                <label className="ixBox">
                  <input
                    type="checkbox"
                    disabled={busy || r.blocked}
                    checked={r.selected}
                    onChange={(e) =>
                      edit(r.row, { selected: e.target.checked })
                    }
                    aria-label={"Include row " + r.row}
                  />
                  <span>
                    {r.note}
                    <small>
                      {day(r.day)} ·{" "}
                      {r.kind === "EXPENSE" ? "Expense" : "Income"}
                    </small>
                    {r.warning && <em>{r.warning}</em>}
                  </span>
                </label>
                <b className={r.delta < 0 ? "ixMinus" : "ixPlus"}>
                  {cash(r.delta)}
                </b>
                <select
                  aria-label={"Category row " + r.row}
                  disabled={busy || r.blocked}
                  value={r.category}
                  onChange={(e) => edit(r.row, { category: e.target.value })}
                >
                  {data.labels[r.kind].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <label className="ixBox">
                  <input
                    type="checkbox"
                    disabled={busy || !r.selected}
                    checked={r.remember}
                    onChange={(e) =>
                      edit(r.row, { remember: e.target.checked })
                    }
                  />
                  Remember
                </label>
              </div>
            ))}
          </div>
          <div className="line">
            <b>
              {selected.length} selected · {cash(total)} net
            </b>
            <button
              className="primary"
              disabled={!selected.length || busy}
              onClick={() => send(false)}
            >
              Confirm import
            </button>
          </div>
        </section>
      )}
    </>
  );
}

function Recurring({
  data,
  path,
  changed,
  report,
  tell,
  pattern,
}: Panel & { pattern?: Pattern }) {
  const [items, list] = useState<Bill[]>([]),
    [kind, select] = useState<Bill["kind"]>("EXPENSE"),
    [busy, wait] = useState(false),
    [rev, reset] = useState(0);
  const write = data.workspace.role !== "VIEWER";
  useEffect(() => {
    let live = true;
    request<Bill[]>(path + "/recurring")
      .then((r) => {
        if (live) list(r);
      })
      .catch(report);
    return () => {
      live = false;
    };
  }, [data, rev]);
  const next = data.today;
  async function update(
    route: string,
    body: object,
    message: string,
    month?: string,
  ) {
    wait(true);
    tell("");
    try {
      await submit(path + "/recurring" + route, body);
      tell(message);
      reset((v) => v + 1);
      changed(month);
    } catch (e) {
      report(e);
    } finally {
      wait(false);
    }
  }
  async function resolve(item: Bill, action: string) {
    const text =
      action === "STOP"
        ? "Stop this schedule? Previous entries will stay in the ledger."
        : action === "SKIP"
          ? "Skip this occurrence without posting it?"
          : "Record " + cash(item.amount) + " on " + day(item.due) + "?";
    if (
      await confirmAction(
        "Recurring transaction",
        text,
        action === "STOP"
          ? "Stop schedule"
          : action === "SKIP"
            ? "Skip occurrence"
            : "Record entry",
      )
    )
      void update(
        "/" + item.id,
        { due: item.due, action },
        action === "STOP"
          ? "Schedule stopped."
          : action === "SKIP"
            ? "Occurrence skipped."
            : "Occurrence recorded.",
        action === "POST" ? item.due.slice(0, 7) : undefined,
      );
  }
  return (
    <>
      <section className="card ixPanel">
        <h2>
          <CalendarClock />
          Bills and regular income
        </h2>
        <p>
          Nothing posts automatically. Record a due occurrence once, skip it if
          you have already paid, or stop the schedule. A short month uses its
          last day.
        </p>
        {!items.length && <div className="ixEmpty">No active schedules.</div>}
        {items.map((item) => (
          <div className="ixBill" key={item.id}>
            <div>
              <b>{item.note}</b>
              <small>
                {item.category} ·{" "}
                {data.accounts.find((a) => a.id === item.accountId)?.name} ·{" "}
                {item.intervalMonths === 12 ? "Yearly" : "Monthly"}
              </small>
            </div>
            <div>
              <b className={item.kind === "INCOME" ? "ixPlus" : ""}>
                {item.kind === "INCOME" ? "+" : "−"}
                {cash(item.amount)}
              </b>
              <small>
                {item.due <= next ? "Due" : "Next"} · {day(item.due)}
              </small>
            </div>
            {write && (
              <div className="ixSelect">
                <button
                  className="text"
                  disabled={busy || item.possibleMatch || item.due > next}
                  onClick={() => resolve(item, "POST")}
                >
                  Record
                </button>
                <button
                  className="text"
                  disabled={busy}
                  onClick={() => resolve(item, "SKIP")}
                >
                  Skip
                </button>
                <button
                  className="text ixMinus"
                  disabled={busy}
                  onClick={() => resolve(item, "STOP")}
                >
                  Stop
                </button>
              </div>
            )}
            {item.possibleMatch && (
              <p className="wide">
                A payment of this amount already exists on this date. Check
                Transactions. For a separate payment, enter it manually and skip
                this occurrence.
              </p>
            )}
          </div>
        ))}
      </section>
      {write && (
        <section className="card ixPanel">
          <h2>
            <Plus />
            New schedule
          </h2>
          <form
            key={rev}
            className="ixForm"
            onSubmit={(e) => {
              e.preventDefault();
              const fields = Object.fromEntries(new FormData(e.currentTarget));
              void update("", fields, "Schedule created. No money moved.");
            }}
          >
            <label>
              Description
              <input
                name="note"
                maxLength={120}
                required
                defaultValue={rev ? "" : pattern?.note}
              />
            </label>
            <label>
              Amount (₹)
              <input
                type="number"
                name="amount"
                min=".01"
                step=".01"
                max="9999999999.99"
                required
                defaultValue={rev ? "" : pattern?.amount}
              />
            </label>
            <label>
              First due date
              <input
                type="date"
                name="due"
                required
                min="1900-01-01"
                defaultValue={next}
              />
            </label>
            <label>
              Type
              <select
                name="kind"
                value={kind}
                onChange={(e) => select(e.target.value as Bill["kind"])}
              >
                <option value="EXPENSE">Expense</option>
                <option value="INCOME">Income</option>
              </select>
            </label>
            <label>
              Category
              <select
                key={kind}
                name="category"
                defaultValue={
                  rev || kind !== "EXPENSE" ? undefined : pattern?.category
                }
              >
                {data.labels[kind].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Account
              <select
                name="accountId"
                defaultValue={
                  rev
                    ? undefined
                    : data.accounts.find((a) => a.name === pattern?.account)?.id
                }
              >
                {data.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Frequency
              <select name="intervalMonths">
                <option value="1">Monthly</option>
                <option value="12">Yearly</option>
              </select>
            </label>
            <button disabled={busy} className="primary">
              Create schedule
            </button>
          </form>
        </section>
      )}
    </>
  );
}

function TrendsPanel({
  t,
  review,
  schedule,
  write,
}: {
  t: Trends;
  review: (category: string, expected: boolean) => void;
  schedule: (p: Pattern) => void;
  write: boolean;
}) {
  const last = t.months[5],
    prev = t.months[4],
    f = t.forecast,
    max = Math.max(
      1,
      ...t.months.flatMap((m) => [Math.abs(m.totals.net), m.totals.income]),
    );
  const complete = last.totals.records > 0 && prev.totals.records > 0;
  return (
    <>
      <div className="ixSplit">
        <section className="card ixPanel">
          <div className="line">
            <h2>Six completed months</h2>
            <div className="ixKeys">
              <span>Income</span>
              <span>Net spend</span>
            </div>
          </div>
          <p>
            Includes posted refunds and excludes transfers. Blank months have no
            recorded income, expenses or refunds.
          </p>
          {t.months.map(({ period, totals: s }) => (
            <div className="ixMonth" key={period}>
              <b>
                {periodName(period).slice(0, 3)} {period.slice(2, 4)}
              </b>
              <div className="ixBars">
                <i style={{ width: (s.income / max) * 100 + "%" }} />
                <i
                  style={{
                    width: (Math.abs(s.net) / max) * 100 + "%",
                    background: s.net < 0 ? "#8f75c9" : undefined,
                  }}
                />
              </div>
              <div>
                {s.records ? (
                  <>
                    <b>{cash(s.income)}</b>
                    <small>{cash(s.net)}</small>
                  </>
                ) : (
                  "—"
                )}
              </div>
            </div>
          ))}
        </section>
        <section className="card ixPanel">
          <div className="ixForecast">
            <span>Estimated net spending · {periodName(f.month)}</span>
            <strong>
              {f.mean === null ? "Building history" : cash(f.mean)}
            </strong>
            <p>
              {f.mean === null
                ? "Record transactions in the last three completed months for an estimate."
                : "Average of the previous three completed months."}
            </p>
          </div>
          <div className="line">
            <span>Median estimate</span>
            <b>{cash(f.median)}</b>
          </div>
          <div className="line">
            <span>{periodName(last.period)} savings</span>
            <b>{cash(last.totals.records ? last.totals.savings : null)}</b>
          </div>
          <details>
            <summary>How accurate were earlier estimates?</summary>
            <p>
              {f.trials
                ? "Across " +
                  f.trials +
                  " earlier month(s), the mean estimate missed actual net spending by " +
                  cash(f.meanError) +
                  " on average. The median missed by " +
                  cash(f.medianError) +
                  "."
                : "Four consecutive months of entries are needed to test a forecast."}{" "}
              Each test uses the three preceding months in the past year.
              Missing transactions affect both estimates.
            </p>
          </details>
        </section>
      </div>
      <section className="card ixPanel">
        <h2>What changed?</h2>
        <p>
          {periodName(last.period)} compared with {periodName(prev.period)}. An
          increase of at least ₹500 and 50% is flagged for review. Marking it
          expected keeps it in your totals.
        </p>
        {!complete ? (
          <div className="ixEmpty">
            Both months need records for a comparison.
          </div>
        ) : !t.changes.length ? (
          <p>No category spending in either month.</p>
        ) : (
          t.changes.map((c) => (
            <div key={c.category} className="ixChange">
              <div>
                <b>{c.category}</b>
                <small>
                  {cash(c.before)} → {cash(c.after)}
                </small>
              </div>
              <b className={c.difference > 0 ? "ixMinus" : "ixPlus"}>
                {c.difference > 0 ? "+" : ""}
                {cash(c.difference)}
              </b>
              {c.unusual && (
                <div className="ixSelect">
                  <em>{c.reviewed ? "Expected" : "Review"}</em>
                  {write && (
                    <button
                      className="text"
                      onClick={() => review(c.category, !c.reviewed)}
                    >
                      {c.reviewed ? "Undo" : "Mark expected"}
                    </button>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </section>
      <section className="card ixPanel">
        <h2>
          <Repeat />
          Possible regular payments
        </h2>
        <p>
          Same description, account and amount in at least three of the last six
          months. Check before scheduling a payment.
        </p>
        {!t.repeating.length && (
          <small>No repeated payments detected yet.</small>
        )}
        {t.repeating.map((item, i) => (
          <div key={i} className="line">
            <div>
              <b>
                {item.note} · {cash(item.amount)}
              </b>
              <small>
                {item.account} · {item.months} months
              </small>
            </div>
            {write && (
              <button className="text" onClick={() => schedule(item)}>
                Set up <ChevronRight size={14} />
              </button>
            )}
          </div>
        ))}
      </section>
    </>
  );
}

function Compare({
  groups,
  months,
  path,
  report,
  tell,
}: Pick<Panel, "path" | "report" | "tell"> & {
  groups: string[];
  months: Month[];
}) {
  const [group, choose] = useState(0),
    [examples, setExamples] = useState(false),
    [peer, show] = useState<Peer>(),
    [busy, wait] = useState(false);
  async function load() {
    wait(true);
    tell("");
    show(undefined);
    try {
      show(
        (await submit(path + "/comparison", { group, optIn: true })) as Peer,
      );
    } catch (e) {
      report(e);
    } finally {
      wait(false);
    }
  }
  const [first, setFirst] = useState(4),
    [second, setSecond] = useState(5);
  const before = months[first].totals,
    after = months[second].totals;
  const names = Array.from(
    new Set([
      ...Object.keys(before.categories),
      ...Object.keys(after.categories),
    ]),
  ).sort(
    (a, b) =>
      Number(a === "Other") - Number(b === "Other") || a.localeCompare(b),
  );
  return (
    <section className="card ixPanel">
      <h2>Category comparison</h2>
      <div className="switch compareModes">
        <button aria-pressed={!examples} onClick={() => setExamples(false)}>
          My spending
        </button>
        <button aria-pressed={examples} onClick={() => setExamples(true)}>
          Example groups
        </button>
      </div>
      {!examples ? (
        <>
          <p>
            Compare spending after refunds across two completed months in this
            workspace.
          </p>
          <div className="ixCompare">
            <label>
              From
              <select
                value={first}
                onChange={(e) => setFirst(Number(e.target.value))}
              >
                {months.map((m, i) => (
                  <option value={i} key={m.period} disabled={i >= second}>
                    {periodName(m.period)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              To
              <select
                value={second}
                onChange={(e) => setSecond(Number(e.target.value))}
              >
                {months.map((m, i) => (
                  <option value={i} key={m.period} disabled={i <= first}>
                    {periodName(m.period)}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {!before.records || !after.records ? (
            <div className="ixEmpty" role="status">
              Choose two months with recorded transactions. Months with no
              records are left blank to avoid showing misleading savings.
            </div>
          ) : names.length === 0 ? (
            <p>No expenses recorded for these months.</p>
          ) : (
            <>
              <div className="ixPeer">
                <b>Category</b>
                <b>{periodName(months[first].period)}</b>
                <b>{periodName(months[second].period)}</b>
                <b>Change</b>
              </div>
              {names.map((name) => {
                const a = before.categories[name] ?? 0,
                  b = after.categories[name] ?? 0;
                const delta = (Math.round(b * 100) - Math.round(a * 100)) / 100;
                return (
                  <div className="ixPeer" key={name}>
                    <b>{name}</b>
                    <span>{cash(a)}</span>
                    <span>{cash(b)}</span>
                    <span>
                      {delta > 0 ? "+" : ""}
                      {cash(delta)}
                    </span>
                  </div>
                );
              })}
            </>
          )}
        </>
      ) : (
        <>
          <p>
            These simulated examples illustrate age and income ranges. They
            don’t represent survey results or other users’ spending.
          </p>
          <div className="ixCompare">
            <label>
              Group · age and monthly income
              <select
                value={group}
                disabled={busy}
                onChange={(e) => {
                  choose(Number(e.target.value));
                  show(undefined);
                }}
              >
                {groups.map((s, i) => (
                  <option value={i} key={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <button className="primary" disabled={busy} onClick={load}>
              Compare spending
            </button>
          </div>
          {peer &&
            (peer.suppressed ? (
              <div className="ixEmpty">
                Example unavailable. Fewer than 30 simulated profiles. Your
                personal trends remain available.
              </div>
            ) : (
              <>
                <b>
                  {periodName(peer.month)} · {peer.count} simulated profiles
                </b>
                <p>
                  Each member counts once per category, including ₹0. A dash
                  means there is no personal history. Only the standard
                  categories are shown.
                </p>
                <div className="ixPeer">
                  <span>Category</span>
                  <span>Yours</span>
                  <span>Median</span>
                  <span>Mean</span>
                </div>
                {peer.categories.map((c) => (
                  <div className="ixPeer" key={c.category}>
                    <b>{c.category}</b>
                    <span>{cash(c.mine)}</span>
                    <span>{cash(c.median)}</span>
                    <span>{cash(c.average)}</span>
                  </div>
                ))}
              </>
            ))}
        </>
      )}
    </section>
  );
}

function ReportsPanel({ path, data, report, tell }: Panel) {
  const [annual, yearly] = useState(false),
    [month, pick] = useState(data.month),
    [year, setYear] = useState(data.month.slice(0, 4)),
    [busy, wait] = useState(false);
  const period = annual ? year : month;
  async function download(format: "pdf" | "xlsx") {
    wait(true);
    tell("");
    try {
      const response = await fetch(
        "/api/v1" +
          path +
          "/reports?period=" +
          encodeURIComponent(period) +
          "&format=" +
          format,
        { cache: "no-store" },
      );
      if (!response.ok)
        throw {
          status: response.status,
          message:
            (await response.json().catch(() => ({}))).message ||
            "Could not generate the report.",
        };
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await response.blob());
      a.download = "BudgetBuddy-" + period + "." + format;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch (e) {
      report(e);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="card ixPanel">
      <h2>
        <CalendarDays />
        Account reports
      </h2>
      <p>
        Review income, gross expenses, refunds, net spending, category totals
        and transaction history. Reversed rows stay visible and are excluded
        from totals. Current periods run through today.
      </p>
      <div className="ixForm">
        <label>
          Report period
          <select
            value={annual ? "year" : "month"}
            onChange={(e) => yearly(e.target.value === "year")}
          >
            <option value="month">Monthly</option>
            <option value="year">Annual</option>
          </select>
        </label>
        {annual ? (
          <label>
            Calendar year
            <input
              type="number"
              min="1900"
              max={data.today.slice(0, 4)}
              value={year}
              onChange={(e) => setYear(e.target.value)}
            />
          </label>
        ) : (
          <label>
            Report month
            <input
              type="month"
              min="1900-01"
              max={data.today.slice(0, 7)}
              value={month}
              onChange={(e) => pick(e.target.value)}
            />
          </label>
        )}
      </div>
      <div className="ixSelect">
        <button
          className="primary"
          disabled={busy || !period}
          onClick={() => download("pdf")}
        >
          <ArrowDownToLine size={16} />
          Download PDF
        </button>
        <button
          className="primary"
          disabled={busy || !period}
          onClick={() => download("xlsx")}
        >
          <ArrowDownToLine size={16} />
          Download Excel
        </button>
      </div>
      <p>
        Files include descriptions and amounts for the selected period. Keep
        them private. Excel preserves full text and transaction IDs.
      </p>
    </section>
  );
}

export default function Insights({ data, changed, expired }: Props) {
  const [tab, select] = useState(0),
    [state, load] = useState<State>(),
    [msg, message] = useState(""),
    [error, fail] = useState(""),
    [pattern, setup] = useState<Pattern>();
  const path = "/workspaces/" + data.workspace.id,
    write = data.workspace.role !== "VIEWER";
  function tell(text: string) {
    message(text);
    fail("");
  }
  function report(e: any) {
    if (e.status === 401) expired();
    else fail(e.message || "Could not complete this action.");
  }
  const props = { data, path, changed, report, tell };
  useEffect(() => {
    let live = true;
    request<State>(path + "/trends")
      .then((s) => {
        if (live) load(s);
      })
      .catch((e) => {
        if (live) report(e);
      });
    return () => {
      live = false;
    };
  }, [data, path]);
  function go(i: number, p?: Pattern) {
    select(i);
    tell("");
    setup(p);
    window.scrollTo(0, 0);
  }
  async function review(category: string, expected: boolean) {
    try {
      await submit(path + "/trends/review", {
        category,
        expected,
        period: state!.history.months[5].period,
      });
      changed();
    } catch (e) {
      report(e);
    }
  }
  return (
    <div className="wide insights">
      <div className="ixTabs">
        {tabs.map(({ title, Icon }, i) =>
          i === 1 && !write ? null : (
            <button key={title} aria-pressed={tab === i} onClick={() => go(i)}>
              <Icon size={16} />
              {title}
            </button>
          ),
        )}
      </div>
      {error && (
        <div role="alert" className="problem">
          {error}
        </div>
      )}
      {msg && (
        <div role="status" className="success">
          {msg}
        </div>
      )}
      {tab === 0 && state && (
        <TrendsPanel
          t={state.history}
          write={write}
          review={review}
          schedule={(p) => go(2, p)}
        />
      )}
      {tab === 1 && write && <ImportPanel {...props} />}
      {tab === 2 && <Recurring {...props} pattern={pattern} />}
      {tab === 3 && state && (
        <Compare
          {...props}
          groups={state.groups}
          months={state.history.months}
        />
      )}
      {tab === 4 && <ReportsPanel {...props} />}
    </div>
  );
}
