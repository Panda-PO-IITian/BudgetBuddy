import { useState, useRef, type FormEvent } from "react";
import { Check, Pencil, RotateCcw, Undo2 } from "lucide-react";
import { Dialog } from "./Dialog";
import {
  ApiError,
  submit,
  type Budget,
  type Entry,
  type Overview,
} from "./api";
import { money, periodName, types, decimal, paise } from "./format";

export type Action =
  | { type: "new" }
  | { type: "edit" | "refund" | "reverse" | "details"; entry: Entry }
  | { type: "reconcile"; account: string }
  | { type: "label"; kind: "INCOME" | "EXPENSE" }
  | { type: "budget" | "remove"; budget?: Budget };

const titles = {
  new: "Add transaction",
  edit: "Edit transaction",
  reverse: "Reverse transaction",
  details: "Transaction details",
  refund: "Record refund",
  reconcile: "Reconcile account",
  label: "Create label",
  budget: "Monthly budget",
  remove: "Remove budget",
};
const submitLabels = {
  new: "Save transaction",
  edit: "Save changes",
  reverse: "Confirm reversal",
  details: "",
  refund: "Save refund",
  reconcile: "Confirm adjustment",
  label: "Save label",
  budget: "Save budget",
  remove: "Remove budget",
};
const success = {
  new: "Transaction saved.",
  edit: "Correction saved. The original is in history.",
  reverse: "Transaction reversed.",
  refund: "Refund recorded.",
  reconcile: "Balance adjusted.",
  label: "Label saved.",
  budget: "Budget saved.",
  remove: "Budget removed.",
  details: "",
};
type Props = {
  action: Action;
  data: Overview;
  open: (a: Action | null) => void;
  done: (message: string, month?: string) => void;
  expired: () => void;
};
export function Actions({ action, data, open, done, expired }: Props) {
  const { type } = action;
  const e = "entry" in action ? action.entry : undefined;
  const budget = "budget" in action ? action.budget : undefined;
  const [kind, choose] = useState(
    type === "label" ? action.kind : e?.kind || "EXPENSE",
  );
  const [from, source] = useState(
    type === "reconcile" ? action.account : e?.accountId || data.accounts[0].id,
  );
  const [busy, wait] = useState(false),
    [error, fail] = useState("");
  const [balance, setBalance] = useState("");
  const retry = useRef({ body: "", key: "" });
  const expense = kind === "EXPENSE",
    isRefund = type === "refund",
    transfer = kind === "TRANSFER";
  const [actualAccount] = useState(() =>
    data.accounts.find((a) => a.id === from)!,
  );
  const validBalance = /^-?\d+(\.\d{1,2})?$/.test(balance);
  const delta = validBalance
    ? paise(balance) - paise(actualAccount.balance)
    : 0n;
  const path = "/workspaces/" + data.workspace.id;
  const latest =
    data.month === data.today.slice(0, 7)
      ? data.today
      : new Date(
          Date.UTC(
            Number(data.month.slice(0, 4)),
            Number(data.month.slice(-2)),
            0,
          ),
        )
          .toISOString()
          .slice(0, 10);
  const [day, setDay] = useState(isRefund ? data.today : e?.postedOn || latest);
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    let route = "/entries",
      body: object = fields;
    switch (type) {
      case "details":
        return;
      case "label":
        route = "/labels";
        body = { ...fields, kind };
        break;
      case "reverse":
        route += "/" + e!.id + "/reversals";
        break;
      case "budget":
      case "remove":
        route = "/budgets";
        body = {
          ...fields,
          month: data.month,
          category: budget?.category ?? fields.category,
          warnAt: Number(fields.warnAt || 80),
          remove: type === "remove",
        };
        break;
      case "reconcile":
        body = {
          kind: "ADJUSTMENT",
          accountId: from,
          expectedBalance: actualAccount.balance,
          actualBalance: balance,
          note: fields.note,
        };
        break;
      default:
        body = {
          ...fields,
          kind: isRefund ? "REFUND" : kind,
          refundOf: isRefund ? e?.id : undefined,
          replaces: type === "edit" ? e?.id : undefined,
        };
    }
    const encoded = JSON.stringify(body);
    if (retry.current.body !== encoded)
      retry.current = { body: encoded, key: crypto.randomUUID() };
    wait(true);
    fail("");
    try {
      await submit(path + route, body, retry.current.key);
      done(
        success[type],
        ["new", "edit", "refund"].includes(type) ? day.slice(0, 7) : undefined,
      );
    } catch (err) {
      if (err instanceof ApiError && [401, 403].includes(err.status)) {
        expired();
        return;
      }
      fail(
        err instanceof ApiError && err.status === 0
          ? "Save status unknown. Retry without changes to reuse the same transaction ID, or check your history."
          : (err as Error).message,
      );
    } finally {
      wait(false);
    }
  }
  function switcher(options: string[]) {
    return (
      <div className="switch">
        {options.map((label) => (
          <button
            key={label}
            type="button"
            aria-pressed={kind === label.toUpperCase()}
            onClick={() => choose(label.toUpperCase() as Entry["kind"])}
          >
            {label}
          </button>
        ))}
      </div>
    );
  }
  return (
    <Dialog
      title={titles[type]}
      close={() => {
        if (!busy) open(null);
      }}
    >
      {type === "details" && e ? (
        <div className="stack">
          <div className="dark card">
            <small>
              {e.postedOn} · {types[e.kind]}
            </small>
            <h2>{e.note || e.category}</h2>
            <h1>{money(e.kind === "ADJUSTMENT" ? e.delta : e.amount)}</h1>
            <span>
              {e.accountName}
              {e.destinationName
                ? " → " + e.destinationName
                : " · " + e.category}
            </span>
          </div>
          {e.reversed && <p>Reversed · {e.reversalReason}</p>}
          {e.replaces && (
            <p className="note">
              Corrected transaction. Previous version in history.
            </p>
          )}
          {e.refundOf && (
            <p className="note">
              Linked to purchase {e.refundOf.slice(0, 8)}. Reduces expenses in
              the refund month.
            </p>
          )}
          {e.refundable && !e.reversed && (
            <p>
              Available for refund <b>{money(e.refundable)}</b> · Purchase{" "}
              {e.id.slice(0, 8)}
            </p>
          )}
          {!e.reversed && data.workspace.role !== "VIEWER" && (
            <>
              {e.refundable && Number(e.refundable) > 0 && (
                <button
                  className="primary"
                  onClick={() => open({ type: "refund", entry: e })}
                >
                  <Undo2 size={16} />
                  Record refund
                </button>
              )}
              {e.refundable && e.refundable !== e.amount ? (
                <p className="note">
                  Reverse the linked refunds before changing this purchase.
                </p>
              ) : (
                <>
                  {["EXPENSE", "INCOME", "TRANSFER"].includes(e.kind) && (
                    <button
                      className="prompt"
                      onClick={() => open({ type: "edit", entry: e })}
                    >
                      <Pencil size={16} />
                      Edit transaction
                    </button>
                  )}
                  <button
                    className="prompt danger"
                    onClick={() => open({ type: "reverse", entry: e })}
                  >
                    <RotateCcw size={16} />
                    Reverse transaction
                  </button>
                </>
              )}
            </>
          )}
        </div>
      ) : (
        <form onSubmit={send} className="stack">
          {["new", "edit", "refund"].includes(type) && (
            <>
              {type === "new" ? (
                switcher(["Expense", "Income", "Transfer"])
              ) : (
                <p className="note">
                  {isRefund
                    ? "Refund for " +
                      (e!.note || e!.category) +
                      " · Up to " +
                      money(e!.refundable!)
                    : types[kind] +
                      " · The previous version will stay in history."}
                </p>
              )}
              <label>
                Amount (₹)
                <input
                  name="amount"
                  type="number"
                  inputMode="decimal"
                  step=".01"
                  min=".01"
                  max={isRefund ? e!.refundable! : "9999999999.99"}
                  required
                  defaultValue={isRefund ? e!.refundable! : e?.amount}
                  placeholder="0.00"
                  autoFocus
                />
              </label>
              <div className="pair">
                <label>
                  {transfer ? "From" : "Account"}
                  <select
                    name="accountId"
                    value={from}
                    onChange={(ev) => source(ev.target.value)}
                  >
                    {data.accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
                {transfer ? (
                  <label>
                    To
                    <select name="destinationId" key={from} required>
                      {data.accounts
                        .filter((a) => a.id !== from)
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                    </select>
                  </label>
                ) : !isRefund ? (
                  <label>
                    {expense ? "Category" : "Source"}
                    <select
                      name="category"
                      key={kind}
                      defaultValue={e?.category}
                    >
                      {type === "edit" &&
                        e &&
                        !data.labels[expense ? "EXPENSE" : "INCOME"].includes(
                          e.category,
                        ) && (
                          <option value={e.category}>
                            {e.category} (removed)
                          </option>
                        )}
                      {data.labels[expense ? "EXPENSE" : "INCOME"].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <label>
                    Category
                    <input value={e!.category} readOnly />
                  </label>
                )}
              </div>
              {transfer && (
                <p className="note">
                  Moving money between accounts leaves savings unchanged.
                </p>
              )}
              <label>
                Date
                <input
                  type="date"
                  name="postedOn"
                  min={isRefund ? e!.postedOn : "1900-01-01"}
                  max={data.today}
                  required
                  value={day}
                  onChange={(ev) => setDay(ev.target.value)}
                />
              </label>
              <label>
                Description (optional)
                <input
                  name="note"
                  maxLength={120}
                  defaultValue={
                    isRefund
                      ? "Refund for " + (e!.note || e!.category).slice(0, 108)
                      : e?.note
                  }
                  placeholder={
                    transfer
                      ? "ATM withdrawal"
                      : expense
                        ? "Groceries"
                        : "Salary"
                  }
                />
              </label>
              {type === "new" && !transfer && (
                <small>
                  Manage custom categories and sources under Categories.
                </small>
              )}
            </>
          )}
          {type === "reverse" && (
            <>
              <p>
                Exclude{" "}
                <b>
                  {e!.note || e!.category} · {money(e!.amount)}
                </b>{" "}
                from totals? {transfer ? "Both accounts will update. " : ""}The
                record stays in history. This action cannot be undone.
              </p>
              <label>
                Reason
                <input
                  name="reason"
                  required
                  maxLength={120}
                  placeholder="Duplicate entry"
                />
              </label>
            </>
          )}
          {type === "reconcile" && (
            <>
              <p>
                Check <b>{actualAccount.name}</b> against the amount you have
                today. The recorded balance is{" "}
                <b>{money(actualAccount.balance)}</b>.
              </p>
              <label>
                Actual balance (₹)
                <input
                  type="number"
                  step=".01"
                  required
                  value={balance}
                  onChange={(ev) => setBalance(ev.target.value)}
                  placeholder="0.00"
                />
              </label>
              {validBalance && (
                <p className="callout">
                  {delta === 0n
                    ? "Balances already match."
                    : "Adjustment " +
                      (delta > 0n ? "+" : "") +
                      money(decimal(delta))}
                </p>
              )}
              <label>
                Reason
                <input
                  name="note"
                  required
                  maxLength={120}
                  placeholder="Opening balance"
                />
              </label>
              <p className="note">
                Adjustments do not count as income or expenses. Record purchases
                separately.
              </p>
            </>
          )}
          {type === "label" && (
            <>
              {switcher(["Expense", "Income"])}
              <label>
                {expense ? "Category name" : "Income source"}
                <input
                  name="name"
                  maxLength={40}
                  placeholder={expense ? "Pet care" : "Tuition work"}
                  required
                />
              </label>
            </>
          )}
          {type === "budget" && (
            <>
              <p className="note">
                {periodName(data.month)} · Limits apply to this month only.
              </p>
              <label>
                Spending category
                <select
                  name="category"
                  disabled={!!budget}
                  defaultValue={budget?.category}
                >
                  {(budget ? [budget.category] : ["", ...data.labels.EXPENSE])
                    .filter(
                      (c) =>
                        budget || !data.budgets.some((b) => b.category === c),
                    )
                    .map((c) => (
                      <option value={c} key={c}>
                        {c || "All expenses"}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Spending limit (₹)
                <input
                  name="cap"
                  required
                  min="0"
                  max="9999999999.99"
                  type="number"
                  step=".01"
                  defaultValue={budget?.cap}
                />
              </label>
              <label>
                Warn me at (%)
                <input
                  name="warnAt"
                  type="number"
                  required
                  min="1"
                  max="100"
                  defaultValue={budget?.warnAt ?? 80}
                />
              </label>
            </>
          )}
          {type === "remove" && (
            <p>
              Remove the <b>{budget!.category || "All expenses"}</b> limit for{" "}
              {periodName(data.month)}? Transactions will stay unchanged.
            </p>
          )}
          {error && (
            <p className="problem" role="alert">
              {error}
            </p>
          )}
          <button
            className={
              "primary " + (["reverse", "remove"].includes(type) ? "red" : "")
            }
            disabled={
              busy || (type === "reconcile" && (!validBalance || delta === 0n))
            }
          >
            <Check size={17} />
            {busy ? "Saving…" : submitLabels[type]}
          </button>
        </form>
      )}
    </Dialog>
  );
}
