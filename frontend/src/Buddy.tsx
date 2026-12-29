import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  ShieldCheck,
  CalendarDays,
  ChartNoAxesCombined,
  Wallet,
  Target,
  ReceiptText,
  Calculator,
  RotateCcw,
  ChevronRight,
  Lightbulb,
} from "lucide-react";
import { type Overview, request, submit } from "./api";
import { money } from "./format";
import "./buddy.css";
type Words = { en: string };
export type Example = {
  mode: "FD" | "SIP";
  amount: string;
  rate: string;
  term: number;
};
type View =
  | "overview"
  | "transactions"
  | "budgets"
  | "goals"
  | "investments"
  | "insights";
type Answer = {
  topic: string;
  title: Words;
  explanation: Words;
  period?: string;
  subject: string;
  facts: { label: Words; value: string; unit: string }[];
  choices: string[];
  view: View;
  scenario?: Example;
};
export type Result = {
  answer: Answer;
  source: "LOCAL" | "GUIDED" | "FALLBACK";
  tip?: Words;
};
const views: Record<View, [number, string]> = {
  overview: [0, "Open overview"],
  transactions: [1, "Check transactions"],
  budgets: [2, "Review budgets"],
  goals: [4, "Open savings planner"],
  investments: [5, "Open calculator"],
  insights: [6, "See trends"],
};
const starters = [
  [ReceiptText, "Spending", "How much did I spend last month?"],
  [Wallet, "Budgets", "How much of my food budget is left?"],
  [Target, "Savings goals", "Can I reach my goal in 12 months at 0%?"],
  [ChartNoAxesCombined, "Forecast", "Estimate my spending this month"],
  [Calculator, "Fixed deposit", "FD ₹1 lakh at 7% for 1 year"],
  [CalendarDays, "Monthly SIP", "SIP ₹5,000 at 8% for 3 years"],
] as const;
const sampleStarters = [
  [ReceiptText, "Spending", "How much did I spend last month?"],
  [Wallet, "Budgets", "How much of my food budget is left?"],
  [Target, "Savings goals", "Can I reach my goal in 12 months?"],
  [ChartNoAxesCombined, "Trends", "Where did I spend the most?"],
  [Calculator, "Balances", "What’s my bank balance?"],
  [CalendarDays, "Savings", "How much did I save this month?"],
] as const;
function BuddyMark() {
  return (
    <svg
      width="56"
      height="54"
      viewBox="0 0 64 60"
      fill="none"
      aria-hidden="true"
    >
      <path d="M32 13V7" stroke="#96ead0" strokeWidth="3" />
      <circle cx="32" cy="5" r="4" fill="#ffce72" />
      <rect x="3" y="24" width="58" height="15" rx="7" fill="#7edabb" />
      <path
        d="M8 29Q8 12 25 12H39Q56 12 56 29V34Q56 50 39 50H30L18 57V49Q8 47 8 34Z"
        fill="#e4fff5"
      />
      <rect x="15" y="21" width="34" height="21" rx="10" fill="#094c41" />
      <path
        d="M24 28v4m16-4v4"
        stroke="#9eefd1"
        strokeWidth="3.7"
        strokeLinecap="round"
      />
      <path
        d="M29 34q3 3 6 0"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function Buddy({
  data,
  sample,
  expired,
  visit,
}: {
  data: Pick<Overview, "month" | "today"> & {
    workspace?: Overview["workspace"];
  };
  sample?: (question: string, month: string) => Result;
  expired: () => void;
  visit: (tab: number, month?: string, example?: Example) => void;
}) {
  const path = "/workspaces/" + data.workspace?.id + "/buddy";

  const [q, edit] = useState(""),
    [month, period] = useState(data.month);
  const [reply, set] = useState<Result>(),
    [asked, echo] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const [enabled, enable] = useState(false),
    [consent, allow] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null),
    result = useRef<HTMLDivElement>(null);
  const a = reply?.answer;
  useEffect(() => {
    if (sample) return;
    let live = true;
    request<{ enabled: boolean }>(path)
      .then((r) => {
        if (live) enable(r.enabled);
      })
      .catch((e) => {
        if (live && e.status === 401) expired();
      });
    return () => {
      live = false;
    };
  }, [path]);
  useEffect(() => {
    if (reply) result.current?.focus({ preventScroll: false });
  }, [reply]);
  function draft(s: string) {
    edit(s);
    set(undefined);
    echo("");
    fail("");
    field.current?.focus();
  }
  async function ask(goal?: string) {
    if (busy || !q.trim()) return;
    const text = q.trim();
    const share = consent && enabled;
    wait(true);
    fail("");
    set(undefined);
    echo(text);
    allow(false);
    try {
      const res = sample
        ? sample(text, month)
        : ((await submit(path, {
            question: text,
            month,
            goal,
            consent: share,
          })) as Result);
      set(res);
    } catch (e: any) {
      if (e.status === 401) expired();
      else
        fail(
          e.status === 429
            ? "Please wait before asking again."
            : "I couldn't load that answer. Check the connection and retry.",
        );
    } finally {
      wait(false);
    }
  }
  return (
    <section className="wide bbAsk" lang="en">
      <div className="bbHero">
        <div className="bbRow">
          <div className="bbWelcome">
            <BuddyMark />
            <div>
              <h2>{"What would you like to know?"}</h2>
              <p>
                {sample
                  ? "Explore six sample months. Answers update when you edit the demo."
                  : "Ask about spending, savings or a calculation. Your records stay unchanged."}
              </p>
            </div>
          </div>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask();
          }}
        >
          <div className="bbCompose">
            <textarea
              aria-label={"Your question"}
              ref={field}
              lang="und"
              dir="auto"
              rows={2}
              maxLength={320}
              value={q}
              disabled={busy}
              placeholder={"Try “Can I afford my bike in 12 months?”"}
              onChange={(e) => {
                edit(e.target.value);
                set(undefined);
                fail("");
              }}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  ask();
                }
              }}
            />
            <div className="bbRow">
              <label>
                {"View month"}
                <input
                  type="month"
                  aria-label={"Question month"}
                  min={sample ? "2026-07" : "1900-01"}
                  max={data.today.slice(0, 7)}
                  value={month}
                  disabled={busy}
                  onChange={(e) => {
                    period(e.target.value || data.month);
                    set(undefined);
                  }}
                />
              </label>
              <div className="bbSend">
                <small>{q.length}/320</small>
                <button className="primary" disabled={busy || !q.trim()}>
                  {busy ? "Checking…" : "Ask"}
                  <ArrowUp size={17} />
                </button>
              </div>
            </div>
          </div>
          {enabled && (
            <label className="bbConsent">
              <input
                type="checkbox"
                checked={consent}
                disabled={busy}
                onChange={(e) => allow(e.target.checked)}
              />
              {
                "For this answer, let the local model choose a tip. It sees only the topic and approved tips."
              }
            </label>
          )}
        </form>
        <p className="bbSecure">
          <ShieldCheck size={15} />
          {
            "Read-only · No saved chat history · Never enter passwords or account numbers."
          }
        </p>
      </div>
      {error && (
        <div className="problem" role="alert">
          {error}
        </div>
      )}
      {reply && a && (
        <div
          ref={result}
          tabIndex={-1}
          className="card bbAnswer"
          aria-live="polite"
        >
          <div className="bbRow">
            <div className="bbBadge">
              <ShieldCheck size={16} />
              {reply.source === "GUIDED"
                ? "Local calculation · Model-selected tip"
                : reply.source === "FALLBACK"
                  ? "Model unavailable · Local answer"
                  : "Local answer"}
            </div>
            <button className="text" onClick={() => draft("")}>
              <RotateCcw size={15} />
              {"New question"}
            </button>
          </div>
          <p className="bbQuote" dir="auto">
            {asked}
          </p>
          <h2>{a.title.en}</h2>
          {(a.period || a.subject) && (
            <p className="bbPeriod">
              {[
                a.subject,
                a.period &&
                  new Date(a.period + "-01T12:00:00Z").toLocaleDateString(
                    "en-IN",
                    {
                      timeZone: "Asia/Kolkata",
                      month: "long",
                      year: "numeric",
                    },
                  ),
                !sample &&
                  a.period === data.today.slice(0, 7) &&
                  a.topic !== "TREND" &&
                  "Month to date",
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          {a.facts.length > 0 && (
            <dl>
              {a.facts.map(({ label, value, unit }, i) => (
                <div key={i}>
                  <dt>{label.en}</dt>
                  <dd>{unit === "INR" ? money(value) : value + unit}</dd>
                </div>
              ))}
            </dl>
          )}
          {a.choices.length > 0 && (
            <div className="bbChoices">
              {a.choices.map((n) => (
                <button
                  className="primary"
                  key={n}
                  onClick={() => {
                    edit(asked);
                    ask(n);
                  }}
                  disabled={q.trim() !== asked}
                >
                  {n}
                  <ChevronRight size={14} />
                </button>
              ))}
            </div>
          )}
          <p>{a.explanation.en}</p>
          {reply.tip && (
            <p className="bbTip">
              <Lightbulb size={18} />
              {reply.tip.en}
            </p>
          )}
          <div className="bbLinks">
            <button
              className="text"
              onClick={() => {
                draft(asked);
                field.current?.select();
              }}
            >
              {"Edit question"}
            </button>
            <button
              className="primary"
              onClick={() => visit(views[a.view][0], a.period, a.scenario)}
            >
              {views[a.view][1]}
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
      <div className="bbIdeas">
        <h2>{"Try a question"}</h2>
        <p>
          {
            "Choose a starting point, then edit the question before asking. Rates are examples."
          }
        </p>
        <div>
          {(sample ? sampleStarters : starters).map(([Icon, en, qe]) => (
            <button
              className="card"
              key={en}
              disabled={busy}
              onClick={() => draft(qe)}
            >
              <span>
                <Icon size={17} />
                {en}
                <ChevronRight size={16} />
              </span>
              <span>{qe}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
