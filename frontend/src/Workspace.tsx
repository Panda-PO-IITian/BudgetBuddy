import PageGuide from "./PageGuide";
import { ConnectedTools } from "./MoneyTools";
import { Calculator } from "lucide-react";
import { useNavigation } from "./Navigation";
import { confirmAction } from "./confirm";
import { useState, useEffect } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Eye,
  EyeOff,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Sun,
  Wallet,
  RefreshCw,
} from "lucide-react";
import { Logo, Valley } from "./art";
import Settings from "./Settings";
import { Settings2 } from "lucide-react";
import { overview, session, request, type Session, type Overview } from "./api";
import { Actions, type Action } from "./Actions";
import {
  Activity,
  BudgetAlerts,
  Budgets,
  Categories,
  Breakdown,
} from "./MoneyPanels";
import { money } from "./format";
import Planner from "./Planner";
import Buddy, { type Example } from "./Buddy";
import { MessagesSquare } from "lucide-react";
import Insights from "./Insights";
import { ChartColumn } from "lucide-react";
import Investments from "./Investments";
import { ChartPie, Tags, Target, ChartNoAxesCombined } from "lucide-react";
import "./ledger.css";
const pages = [
  "Overview",
  "Transactions",
  "Budgets",
  "Categories",
  "Savings goals",
  "Investments",
  "Insights",
  "Ask Buddy",
  "Settings",
  "Money planner",
];
const icons = [
  LayoutDashboard,
  ArrowLeftRight,
  ChartPie,
  Tags,
  Target,
  ChartNoAxesCombined,
  ChartColumn,
  MessagesSquare,
  Settings2,
  Calculator,
];
type Props = {
  user: Session;
  signout: () => Promise<void>;
  passwordChanged: () => void;
  reload: () => void;
};
export default function Workspace(props: Props) {
  const [current, change] = useState({
    user: props.user,
    wid: props.user.workspaces[0]?.id,
    settings: false,
  });
  async function switchTo(id?: string, settings = true) {
    const u = await session();
    if (u.id !== props.user.id) {
      props.reload();
      return;
    }
    const w = u.workspaces.find((s) => s.id === id) ?? u.workspaces[0];
    change({ user: u, wid: w.id, settings });
  }
  return (
    <SpaceView
      key={current.wid}
      {...props}
      user={current.user}
      wid={current.wid}
      settings={current.settings}
      switchTo={switchTo}
    />
  );
}
function SpaceView({
  wid,
  settings,
  switchTo,
  user,
  signout,
  passwordChanged,
  reload,
}: Props & {
  wid: string;
  settings: boolean;
  switchTo: (id?: string, settings?: boolean) => Promise<void>;
}) {
  const [example, preview] = useState<Example>();
  const [data, setData] = useState<Overview>();
  const [error, fail] = useState("");
  const [waiting, setWaiting] = useState(false),
    [offline, setOffline] = useState(!navigator.onLine);

  const [page, setPage] = useState(settings ? 8 : 0);
  const { menu, toggle, railClass, heading, close } = useNavigation();
  const [action, open] = useState<Action | null>(null),
    [hide, mask] = useState(false);
  const [rev, refresh] = useState(0),
    [saved, announce] = useState(""),
    [month, selectMonth] = useState("");
  const [site, info] = useState({ admin: false, message: "" });
  function updateSite() {
    request<typeof site>("/site")
      .then(info)
      .catch(() => info({ admin: false, message: "" }));
  }
  useEffect(() => {
    updateSite();
  }, []);
  useEffect(() => {
    if (!wid) {
      fail("No workspace is available for this account.");
      return;
    }
    let live = true;
    const ac = new AbortController();
    const timer = window.setTimeout(() => setWaiting(true), 1800);
    overview(wid, month, ac.signal)
      .then((summary) => {
        if (live) {
          setData(summary);
          fail("");
        }
      })
      .catch((e) => {
        if (!live) return;
        if (e.status === 401) {
          reload();
          return;
        }
        if (e.status !== 0 && e.status !== 503) setData(undefined);
        fail(e.message);
      })
      .finally(() => {
        clearTimeout(timer);
        if (live) setWaiting(false);
      });
    return () => {
      clearTimeout(timer);
      ac.abort();
      live = false;
    };
  }, [wid, rev, month]);
  useEffect(() => {
    let last = Date.now();
    const check = () => {
      if (document.hidden || !navigator.onLine) return;
      last = Date.now();
      refresh((r) => r + 1);
    };
    const resume = () => {
      if (Date.now() - last > 60000) check();
    };
    const network = () => {
      setOffline(!navigator.onLine);
      check();
    };
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    window.addEventListener("focus", resume);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.removeEventListener("online", network);
      window.removeEventListener("offline", network);
      window.removeEventListener("focus", resume);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  const [dirty, setDirty] = useState(false);
  const leavePlan = () =>
    confirmAction(
      "Leave savings goals?",
      "Your changes to this plan haven’t been saved. Discard them and continue?",
      "Discard changes",
      "Keep editing",
      true,
    );
  async function go(tab: number) {
    if (tab !== page && dirty && !(await leavePlan())) return;
    if (tab !== page) setDirty(false);
    if (tab !== 5) preview(undefined);
    setPage(tab);
    requestAnimationFrame(() =>
      document.getElementById("workspace")?.focus({ preventScroll: true }),
    );
    toggle(false);
    announce("");
    window.scrollTo(0, 0);
  }
  async function out() {
    if (dirty && !(await leavePlan())) return;
    try {
      await signout();
    } catch {
      fail("Sign-out could not be confirmed. Reconnect and try again.");
    }
  }
  const initials = user.displayName
    .split(/\s+/u)
    .slice(0, 2)
    .map((n) => [...n][0])
    .join("")
    .toUpperCase();
  return (
    <>
      <a
        className="skip"
        href="#workspace"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("workspace")?.focus();
        }}
      >
        Skip to content
      </a>
      <div className="mobile">
        <button
          className="icon"
          id="openNav"
          aria-expanded={menu}
          aria-controls="sideNav"
          aria-label="Open menu"
          onClick={() => toggle(true)}
        >
          <Menu />
        </button>
        <div className="brand">
          <Logo />
          BudgetBuddy
        </div>
        <button className="icon" aria-label="Sign out" onClick={out}>
          <LogOut />
        </button>
      </div>
      {menu && (
        <button
          onClick={close}
          className="veil"
          tabIndex={-1}
          aria-label="Close menu"
        />
      )}
      <aside
        id="sideNav"
        aria-label="Workspace navigation"
        className={railClass}
      >
        {heading}
        {user.workspaces.length > 1 ? (
          <label className="chooseSpace">
            Workspace
            <select
              aria-label="Active workspace"
              value={wid}
              onChange={async (e) => {
                const next = e.target.value;
                if (!dirty || (await leavePlan()))
                  switchTo(next, false).catch(() => reload());
              }}
            >
              {user.workspaces.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · {s.role.toLowerCase()}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <div className="overline">Workspace</div>
        )}
        <nav>
          {[0, 1, 2, 3, 4, 9, 5, 6, 7, 8].map((i) => {
            const p = pages[i];
            const Icon = icons[i];
            return (
              <button
                key={p}
                onClick={() => go(i)}
                aria-current={page === i ? "page" : undefined}
              >
                <Icon />
                {p}
              </button>
            );
          })}
        </nav>
        <div className="sideEnd">
          <button onClick={out}>
            <LogOut />
            Sign out
          </button>
          <div className="profile">
            <span>{initials}</span>
            <div className="member">
              <b>{user.displayName}</b>
              <small>{user.email}</small>
            </div>
          </div>
        </div>
      </aside>
      <main className="private" id="workspace" tabIndex={-1}>
        {site.message && (
          <p className="notice7" role="status">
            {site.message}
          </p>
        )}
        <header>
          <div>
            <div className="demo">
              <span />
              {data?.workspace.name || "Personal workspace"}
              {data?.workspace.household && " · " + data.workspace.role}
            </div>
            <h1>
              {page
                ? pages[page]
                : "Hello, " + user.displayName.split(/\s+/u)[0]}
              {!page && <Sun aria-hidden="true" color="#eea439" size={28} />}
            </h1>
          </div>
          {data && (
            <div className="actions">
              {page < 3 && (
                <input
                  aria-label="View month"
                  type="month"
                  className="monthPick"
                  min="1900-01"
                  max={data.today.slice(0, 7)}
                  value={month || data.month}
                  onChange={(ev) => {
                    const m = ev.target.value;
                    if (!m || (m >= "1900-01" && m <= data.today.slice(0, 7))) {
                      selectMonth(m);
                      announce("");
                    }
                  }}
                />
              )}
              {page < 7 && data.workspace.role !== "VIEWER" && (
                <button
                  className="primary"
                  onClick={() => {
                    announce("");
                    open({ type: "new" });
                  }}
                >
                  <Plus size={17} /> Add transaction
                </button>
              )}
            </div>
          )}
        </header>
        <PageGuide key={page} page={pages[page]} />
        {(offline || waiting) && (
          <div className="connectionHint" role="status">
            <span>
              {offline
                ? "Offline. We’ll reconnect when you’re back online."
                : "Reconnecting to your workspace…"}{" "}
              {data ? "Showing the last loaded balances." : ""}
            </span>
            {!offline && <progress aria-label="Refreshing balances" />}
          </div>
        )}
        {error && !offline && !waiting && (
          <div className="problem" role="alert">
            {error} <button onClick={() => refresh((r) => r + 1)}>Retry</button>
          </div>
        )}
        {saved && (
          <div role="status" className="success">
            {saved}
          </div>
        )}
        {!data && !error && !offline && !waiting && <p>Loading balances…</p>}
        {data && (
          <div className="grid">
            {page === 0 && (
              <>
                <BudgetAlerts data={data} go={() => go(2)} />
                <section className="card summary">
                  <Valley />
                  <div className="sumInside">
                    <div className="sumTitle">
                      Monthly savings
                      <button
                        className="icon"
                        aria-label={hide ? "Show summary" : "Hide summary"}
                        onClick={() => mask(!hide)}
                      >
                        {hide ? <EyeOff /> : <Eye />}
                      </button>
                    </div>
                    <div className="sumVal">
                      {hide ? "•••••" : money(data.surplus)}
                    </div>
                    <span className="chip">
                      {hide
                        ? "Hidden"
                        : Number(data.income) > 0
                          ? (
                              (Number(data.surplus) * 100) /
                              Number(data.income)
                            ).toLocaleString("en-IN", {
                              maximumFractionDigits: 1,
                            }) + "% savings rate"
                          : "No income recorded"}
                    </span>
                    <div className="totals">
                      {[data.income, data.expenses].map((v, i) => (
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
                <section className="card balances">
                  <div className="line">
                    <h2>Current balances</h2>
                    <button
                      className="icon"
                      aria-label="Refresh balances"
                      onClick={() => refresh((r) => r + 1)}
                    >
                      <RefreshCw size={16} />
                    </button>
                  </div>
                  {data.accounts.map((a) => (
                    <div className="walletRow" key={a.id}>
                      <span className="round">
                        {a.name === "Bank" ? (
                          <Landmark size={19} />
                        ) : (
                          <Wallet size={19} />
                        )}
                      </span>
                      <span>
                        {a.name}
                        {data.workspace.role !== "VIEWER" && (
                          <button
                            className="text reconcile"
                            aria-label={"Reconcile " + a.name}
                            onClick={() =>
                              open({ type: "reconcile", account: a.id })
                            }
                          >
                            Reconcile
                          </button>
                        )}
                      </span>
                      <b>{money(a.balance)}</b>
                    </div>
                  ))}
                  <p className="note">
                    Balances include all months. Use Reconcile for opening
                    amounts or corrections.
                  </p>
                </section>
              </>
            )}
            {page < 2 && (
              <Activity
                key={page + "-" + data.month + "-" + (saved ? rev : 0)}
                data={data}
                open={open}
                all={page === 1}
                view={() => go(1)}
              />
            )}
            {page === 0 && <Breakdown data={data} />}
            {page === 2 && (
              <div className="wide">
                <Budgets data={data} open={open} />
              </div>
            )}
            {page === 9 && <ConnectedTools data={data} expired={reload} />}{" "}
            {page === 8 && (
              <Settings
                passwordChanged={passwordChanged}
                user={user}
                space={data.workspace}
                switchTo={switchTo}
                admin={site.admin}
                updateSite={updateSite}
                reload={reload}
              />
            )}
            {page === 7 && (
              <Buddy
                data={data}
                expired={reload}
                visit={(tab, m, scenario) => {
                  if (tab <= 2 && m) selectMonth(m);
                  preview(scenario);
                  go(tab);
                }}
              />
            )}
            {page === 6 && (
              <Insights
                data={data}
                expired={reload}
                changed={(target) => {
                  if (target) selectMonth(target);
                  refresh((r) => r + 1);
                }}
              />
            )}
            {page === 5 && (
              <Investments example={example} data={data} expired={reload} />
            )}
            {page === 4 && (
              <Planner
                data={data}
                dirty={dirty}
                mark={setDirty}
                expired={reload}
              />
            )}
            {page === 3 && (
              <div className="wide">
                <Categories
                  data={data}
                  open={open}
                  expired={reload}
                  changed={(message) => {
                    announce(message);
                    refresh((r) => r + 1);
                  }}
                />
              </div>
            )}
          </div>
        )}

        {action && data && (
          <Actions
            key={action.type}
            data={data}
            action={action}
            open={open}
            expired={reload}
            done={(message, target) => {
              open(null);
              if (target) selectMonth(target);
              announce(message);
              refresh((r) => r + 1);
            }}
          />
        )}
      </main>
    </>
  );
}
