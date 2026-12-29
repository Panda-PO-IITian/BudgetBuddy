import { confirmAction } from "./confirm";
import { submit, ApiError } from "./api";
import { useState } from "react";
import {
  Search,
  ArrowRight,
  Plus,
  ChevronRight,
  ArrowLeftRight,
  ArrowDownLeft,
  ArrowUpRight,
  RotateCcw,
  ReceiptText,
  AlertCircle,
  Wallet,
  Tag,
  X,
} from "lucide-react";
import { type Entry, type Overview, type Budget } from "./api";
import { type Action } from "./Actions";
import {
  money,
  displayDate,
  periodName,
  types,
  paise,
  decimal,
} from "./format";
type Props = { data: Overview; open: (a: Action) => void };
const title = (b: Budget) => b.category || "All expenses";
const status = (b: Budget) =>
  b.state === "OVER"
    ? money(b.remaining.slice(1)) + " over"
    : b.state === "FULL"
      ? "Limit reached"
      : money(b.remaining) + " left";

export function BudgetAlerts({ data, go }: { data: Overview; go: () => void }) {
  const alerts = data.budgets.filter((b) => b.state !== "OK");
  return alerts.length ? (
    <button className="warnings wide" onClick={go}>
      <AlertCircle size={19} />
      <div>
        <strong>Budget alerts</strong>
        {alerts.map((b) => (
          <div key={b.category}>
            {title(b)} · {status(b)}
            {b.state === "WARN" ? " · " + b.warnAt + "% threshold reached" : ""}
          </div>
        ))}
      </div>
      <ChevronRight />
    </button>
  ) : null;
}

export function Budgets({ data, open }: Props) {
  const edit = data.workspace.role !== "VIEWER";
  return (
    <div className="stack">
      <section className="card stack">
        <div className="line">
          <h2>Monthly limits</h2>
          {edit && data.budgets.length <= data.labels.EXPENSE.length && (
            <button className="text" onClick={() => open({ type: "budget" })}>
              <Plus size={16} />
              Add budget
            </button>
          )}
        </div>
        <p className="note">
          Limits apply to {periodName(data.month)}. Alerts appear here and on
          Overview. Refunds reduce spending.
        </p>
        {!data.budgets.length && (
          <div className="empty">
            <span className="round">
              <Wallet />
            </span>
            <h3>No limits this month</h3>
            <p className="note">
              Choose an overall limit or start with a single spending category.
            </p>
          </div>
        )}
        {data.budgets.map((b) => {
          const pct = Number(b.cap)
            ? Math.min(
                100,
                Math.max(0, (100 * Number(b.spent)) / Number(b.cap)),
              )
            : Number(b.spent) > 0
              ? 100
              : 0;
          return (
            <div className={"meter " + b.state} key={b.category}>
              <div className="line">
                <b>{title(b)}</b>
                <strong>{status(b)}</strong>
              </div>
              <div className="progress">
                <i style={{ width: pct + "%" }} />
              </div>
              <div className="line">
                <span className="note">
                  {money(b.spent)} of {money(b.cap)} · Alert at {b.warnAt}%
                  {b.state === "WARN" ? " reached" : ""}
                </span>
                {edit && (
                  <div className="actions">
                    <button
                      className="text"
                      onClick={() => open({ type: "budget", budget: b })}
                    >
                      Edit
                    </button>
                    <button
                      className="danger"
                      onClick={() => open({ type: "remove", budget: b })}
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
export function Categories({
  data,
  open,
  changed,
  expired,
}: Props & { changed: (message: string) => void; expired: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState("");
  async function remove(kind: "INCOME" | "EXPENSE", name: string) {
    const noun = kind === "INCOME" ? "income source" : "expense category";
    if (
      busy ||
      !(await confirmAction(
        "Remove " + noun + "?",
        "“" +
          name +
          "” will disappear from new transactions in this workspace. Past entries and amounts will stay unchanged.",
        "Remove",
        "Cancel",
        true,
      ))
    )
      return;
    setBusy(true);
    fail("");
    try {
      await submit("/workspaces/" + data.workspace.id + "/labels/remove", {
        kind,
        name,
      });
      changed(name + " removed. Past entries are unchanged.");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) expired();
      else
        fail(e instanceof Error ? e.message : "Unable to remove this label.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {" "}
      {error && (
        <p role="alert" className="problem">
          {error}
        </p>
      )}
      <div className="pair labelCards">
        {(["EXPENSE", "INCOME"] as const).map((kind) => (
          <section className="card stack" key={kind}>
            <div className="line">
              <h2>
                {kind === "EXPENSE" ? "Expense categories" : "Income sources"}
              </h2>
              {data.workspace.role !== "VIEWER" && (
                <button
                  className="text"
                  onClick={() => open({ type: "label", kind })}
                >
                  <Plus size={15} />
                  {kind === "EXPENSE" ? "Add category" : "Add source"}
                </button>
              )}
            </div>
            <div className="labels">
              {data.labels[kind].map((c) => (
                <span key={c}>
                  <Tag size={14} />
                  {c}
                  {data.workspace.role !== "VIEWER" &&
                    data.customLabels?.[kind].includes(c) && (
                      <button
                        className="removeLabel"
                        aria-label={"Remove " + c}
                        title={"Remove " + c}
                        disabled={busy}
                        onClick={() => remove(kind, c)}
                      >
                        <X size={15} />
                      </button>
                    )}
                </span>
              ))}
            </div>
            <p className="note">
              Custom labels can be removed without changing past transactions.
            </p>
          </section>
        ))}
      </div>
    </>
  );
}

export function Activity({
  data,
  open,
  all,
  view,
}: { all: boolean; view: () => void } & Props) {
  const [q, search] = useState(""),
    [kind, setKind] = useState(""),
    [account, setAccount] = useState(""),
    [category, setCategory] = useState(""),
    [state, setState] = useState("Active");
  const filtered = data.entries.filter((e) => {
    if (!all) return !e.reversed;
    return (
      (state === "All" || (state === "Reversed") === e.reversed) &&
      (!kind || kind === e.kind) &&
      (!account || [e.accountId, e.destinationId].includes(account)) &&
      (!category || category === e.category) &&
      [
        e.category,
        e.note,
        e.accountName,
        e.destinationName,
        e.kind,
        e.postedOn,
        e.amount,
        e.id,
        e.refundOf,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase())
    );
  });
  const labels = [...new Set(data.entries.map((e) => e.category))].sort(
    (a, b) =>
      Number(a === "Other") - Number(b === "Other") || a.localeCompare(b),
  );
  return (
    <section className="card wide">
      <div className="line">
        <h2>{all ? periodName(data.month) : "Recent transactions"}</h2>
        {all ? (
          <small>{filtered.length} shown</small>
        ) : (
          <button className="text" onClick={view}>
            View all <ArrowRight size={15} />
          </button>
        )}
      </div>
      {all && (
        <>
          <div className="filters searchbar">
            <label>
              <Search size={17} />
              <input
                type="search"
                aria-label="Search transactions"
                placeholder="Search transactions"
                value={q}
                onChange={(ev) => search(ev.target.value)}
              />
            </label>
          </div>
          <div className="controls">
            <select
              aria-label="Filter type"
              value={kind}
              onChange={(ev) => setKind(ev.target.value)}
            >
              <option value="">All types</option>
              {Object.entries(types).map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter account"
              value={account}
              onChange={(ev) => setAccount(ev.target.value)}
            >
              <option value="">All accounts</option>
              {data.accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter category"
              value={category}
              onChange={(ev) => setCategory(ev.target.value)}
            >
              <option value="">All labels</option>
              {labels.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select
              aria-label="Show records"
              value={state}
              onChange={(ev) => setState(ev.target.value)}
            >
              {["Active", "Reversed", "All"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
        </>
      )}
      {filtered.length === 0 ? (
        <div className="empty">
          <span className="round">
            <ReceiptText />
          </span>
          <h3>
            {all && data.entries.length
              ? "No matching transactions"
              : "No transactions this month"}
          </h3>
          <p className="note">
            {all
              ? "Try another month or change the filters."
              : "Your latest income and expenses will appear here."}
          </p>
        </div>
      ) : (
        <>
          {filtered.slice(0, all ? undefined : 5).map((e) => {
            const transfer = e.kind === "TRANSFER",
              credit = Number(e.delta) > 0;
            return (
              <button
                className={"record " + (e.reversed ? "voided" : "")}
                key={e.id}
                onClick={() => open({ type: "details", entry: e })}
              >
                <span className={"round " + (credit ? "" : "EXPENSE")}>
                  {e.reversed ? (
                    <RotateCcw size={17} />
                  ) : transfer ? (
                    <ArrowLeftRight size={17} />
                  ) : credit ? (
                    <ArrowDownLeft />
                  ) : (
                    <ArrowUpRight />
                  )}
                </span>
                <span>
                  <strong>{e.note || e.category}</strong>
                  <small>
                    {e.reversed ? "Reversed · " : e.replaces ? "Edited · " : ""}
                    {e.kind === "REFUND" ? "Refund · " : ""}
                    {transfer
                      ? e.accountName + " → " + e.destinationName
                      : e.category + " · " + e.accountName}
                  </small>
                </span>
                <span className="note">
                  {displayDate(e.postedOn, { day: "numeric", month: "short" })}
                </span>
                <b className={credit ? "positive" : ""}>
                  {transfer ? "" : credit ? "+" : "−"}
                  {money(e.amount)}
                </b>
                <ChevronRight size={16} />
              </button>
            );
          })}
          <p className="note footnote">
            Select an entry to view details and available actions.
          </p>
        </>
      )}
    </section>
  );
}

export function Breakdown({ data }: { data: Overview }) {
  const groups = new Map<string, bigint>();
  for (const e of data.entries)
    if (!e.reversed && ["EXPENSE", "REFUND"].includes(e.kind))
      groups.set(e.category, (groups.get(e.category) || 0n) - paise(e.delta));
  const rows = [...groups].sort((a, b) => Number(b[1] - a[1]));
  const top = Math.max(1, ...rows.map((x) => Math.abs(Number(x[1]))));
  return rows.length ? (
    <section className="card wide stack">
      <div className="line">
        <h2>Spending by category</h2>
        <span className="note">After refunds</span>
      </div>
      {rows.map(([name, value], i) => (
        <div key={name}>
          <div className="line">
            <span>{name}</span>
            <b>{money(decimal(value))}</b>
          </div>
          <div className="progress">
            <i
              style={{
                width: (100 * Math.abs(Number(value))) / top + "%",
                background: ["#12836c", "#efa94b", "#958ee6", "#58bcba"][i % 4],
              }}
            />
          </div>
        </div>
      ))}
    </section>
  ) : null;
}
