import { savedLanguage, saveLanguage } from "./answerLanguage";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  Languages,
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
type Words = { en: string; hi: string };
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
type Result = {
  answer: Answer;
  source: "LOCAL" | "GUIDED" | "FALLBACK";
  tip?: Words;
};
const views: Record<View, [number, string, string]> = {
  overview: [0, "Open overview", "सारांश खोलें"],
  transactions: [1, "Check transactions", "लेनदेन देखें"],
  budgets: [2, "Review budgets", "बजट देखें"],
  goals: [4, "Open savings planner", "बचत योजना देखें"],
  investments: [5, "Open calculator", "कैलकुलेटर खोलें"],
  insights: [6, "See trends", "रुझान देखें"],
};
const starters = [
  [
    ReceiptText,
    "Spending",
    "खर्च",
    "How much did I spend last month?",
    "पिछले महीने कितना खर्च हुआ?",
  ],
  [
    Wallet,
    "Budgets",
    "बजट",
    "How much of my food budget is left?",
    "खाने के बजट में कितना बचा है?",
  ],
  [
    Target,
    "Savings goals",
    "बचत लक्ष्य",
    "Can I reach my goal in 12 months at 0%?",
    "क्या मैं १२ महीने में ०% पर अपना लक्ष्य पूरा कर सकता हूँ?",
  ],
  [
    ChartNoAxesCombined,
    "Forecast",
    "अनुमान",
    "Estimate my spending this month",
    "इस महीने के खर्च का अनुमान बताएं",
  ],
  [
    Calculator,
    "Fixed deposit",
    "एफडी",
    "FD ₹1 lakh at 7% for 1 year",
    "एफडी ₹१ लाख पर ७% से १ साल",
  ],
  [
    CalendarDays,
    "Monthly SIP",
    "मासिक एसआईपी",
    "SIP ₹5,000 at 8% for 3 years",
    "एसआईपी ₹५,००० प्रति माह ८% से ३ साल",
  ],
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
  expired,
  visit,
}: {
  data: Overview;
  expired: () => void;
  visit: (tab: number, month?: string, example?: Example) => void;
}) {
  const path = "/workspaces/" + data.workspace.id + "/buddy";
  const [lang, language] = useState<"en" | "hi">(() => savedLanguage() ?? "en"),
    [q, edit] = useState(""),
    [month, period] = useState(data.month);
  const [reply, set] = useState<Result>(),
    [asked, echo] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const [enabled, enable] = useState(false),
    [consent, allow] = useState(false);
  const manualLanguage = useRef(!!savedLanguage());
  const field = useRef<HTMLTextAreaElement>(null),
    result = useRef<HTMLDivElement>(null);
  const hi = lang === "hi",
    t = (en: string, hindi: string) => (hi ? hindi : en),
    a = reply?.answer;
  useEffect(() => {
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
    if (!manualLanguage.current)
      language(/[\u0900-\u097F]/.test(text) ? "hi" : "en");
    echo(text);
    allow(false);
    try {
      const res = (await submit(path, {
        question: text,
        month,
        goal,
        consent: share,
      })) as Result;
      set(res);
    } catch (e: any) {
      if (e.status === 401) expired();
      else
        fail(
          e.status === 429
            ? t("Please wait before asking again.", "फिर पूछने से पहले थोड़ा रुकें।")
            : t(
                "I couldn't load that answer. Check the connection and retry.",
                "जवाब नहीं मिला। कनेक्शन जाँचें और फिर पूछें।",
              ),
        );
    } finally {
      wait(false);
    }
  }
  return (
    <section className="wide bbAsk" lang={lang}>
      <div className="bbHero">
        <div className="bbRow">
          <div className="bbWelcome">
            <BuddyMark />
            <div>
              <h2>
                {t("What would you like to know?", "आप क्या जानना चाहते हैं?")}
              </h2>
              <p>
                {t(
                  "Ask in English, Hindi or Hinglish. I can explain your numbers without changing them.",
                  "अंग्रेज़ी, हिंदी या हिंग्लिश में पूछें। आपके रिकॉर्ड नहीं बदलेंगे।",
                )}
              </p>
            </div>
          </div>
          <div className="bbSwitch" role="group" aria-label="Answer language">
            <Languages size={16} />
            {(["en", "hi"] as const).map((l) => (
              <button
                key={l}
                aria-pressed={lang === l}
                lang={l}
                onClick={() => {
                  manualLanguage.current = true;
                  saveLanguage(l);
                  language(l);
                }}
              >
                {l === "en" ? "English" : "हिंदी"}
              </button>
            ))}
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
              aria-label={t("Your question", "आपका सवाल")}
              ref={field}
              lang="und"
              dir="auto"
              rows={2}
              maxLength={320}
              value={q}
              disabled={busy}
              placeholder={t(
                "Try “Can I afford my bike in 12 months?”",
                "जैसे “क्या मैं १२ महीने में बाइक खरीद सकता हूँ?”",
              )}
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
                {t("View month", "महीना")}
                <input
                  type="month"
                  aria-label={t("Question month", "सवाल का महीना")}
                  min="1900-01"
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
                  {busy ? t("Checking…", "जाँच जारी है…") : t("Ask", "पूछें")}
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
              {t(
                "For this answer, let the local model choose a tip. It sees only the topic and approved tips.",
                "इस जवाब के लिए स्थानीय मॉडल को सुझाव चुनने दें। उसे सिर्फ़ विषय और स्वीकृत सुझाव मिलेंगे।",
              )}
            </label>
          )}
        </form>
        <p className="bbSecure">
          <ShieldCheck size={15} />
          {t(
            "Read-only · No saved chat history · Never enter passwords or account numbers.",
            "सिर्फ़ पढ़ने की अनुमति · चैट सेव नहीं होती · पासवर्ड या खाता नंबर न लिखें।",
          )}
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
                ? t(
                    "Local calculation · Model-selected tip",
                    "स्थानीय गणना · मॉडल ने सुझाव चुना",
                  )
                : reply.source === "FALLBACK"
                  ? t(
                      "Model unavailable · Local answer",
                      "मॉडल अनुपलब्ध · स्थानीय जवाब",
                    )
                  : t("Local answer", "स्थानीय जवाब")}
            </div>
            <button className="text" onClick={() => draft("")}>
              <RotateCcw size={15} />
              {t("New question", "नया सवाल")}
            </button>
          </div>
          <p className="bbQuote" dir="auto">
            {asked}
          </p>
          <h2>{a.title[lang]}</h2>
          {(a.period || a.subject) && (
            <p className="bbPeriod">
              {[
                a.subject,
                a.period &&
                  new Date(a.period + "-01T12:00:00Z").toLocaleDateString(
                    hi ? "hi-IN" : "en-IN",
                    {
                      timeZone: "Asia/Kolkata",
                      month: "long",
                      year: "numeric",
                    },
                  ),
                a.period === data.today.slice(0, 7) &&
                  a.topic !== "TREND" &&
                  t("Month to date", "इस महीने अब तक"),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          )}
          {a.facts.length > 0 && (
            <dl>
              {a.facts.map(({ label, value, unit }, i) => (
                <div key={i}>
                  <dt>{label[lang]}</dt>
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
          <p>{a.explanation[lang]}</p>
          {reply.tip && (
            <p className="bbTip">
              <Lightbulb size={18} />
              {reply.tip[lang]}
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
              {t("Edit question", "सवाल बदलें")}
            </button>
            <button
              className="primary"
              onClick={() => visit(views[a.view][0], a.period, a.scenario)}
            >
              {views[a.view][hi ? 2 : 1]}
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
      <div className="bbIdeas">
        <h2>{t("Try a question", "एक सवाल चुनें")}</h2>
        <p>
          {t(
            "Choose a starting point, then edit the question before asking. Rates are examples.",
            "एक सवाल चुनें और अपनी ज़रूरत के हिसाब से बदलें। दरें केवल उदाहरण हैं।",
          )}
        </p>
        <div>
          {starters.map(([Icon, en, h, qe, qh]) => (
            <button
              className="card"
              key={en}
              disabled={busy}
              onClick={() => draft(t(qe, qh))}
            >
              <span>
                <Icon size={17} />
                {t(en, h)}
                <ChevronRight size={16} />
              </span>
              <span>{t(qe, qh)}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
