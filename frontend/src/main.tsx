import { lazy, Suspense, useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  UserRound,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";
import { Logo, Valley } from "./art";
import { ApiError, session, submit, type Session } from "./api";
import { Install, UpdateNotice } from "./Install";
import Workspace from "./Workspace";
import "./style.css";
import "./foundation.css";
import "./refinements.css";

const recovery = location.hash.startsWith("#reset=")
  ? location.hash.slice(7)
  : "";
if (recovery) history.replaceState(null, "", location.pathname);
function Reset() {
  const [error, fail] = useState(""),
    [done, finish] = useState(false),
    [busy, wait] = useState(false);
  return (
    <main className="reset7">
      <div className="card stack">
        <Logo />
        <h1>{done ? "Password changed" : "Choose a new password"}</h1>
        {done ? (
          <p>Previous sessions have expired. Sign in with your new password.</p>
        ) : (
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (busy) return;
              const password = String(
                new FormData(e.currentTarget).get("password"),
              );
              wait(true);
              try {
                await submit("/recover", { code: recovery, password });
                finish(true);
                changeAccount();
              } catch (e: any) {
                fail(e.message);
              } finally {
                wait(false);
              }
            }}
          >
            <label>
              New password
              <input
                type="password"
                name="password"
                minLength={8}
                maxLength={72}
                required
                autoComplete="new-password"
              />
            </label>
            <p>Use at least 8 characters and at most 72 UTF-8 bytes.</p>
            {error && (
              <p className="problem" role="alert">
                {error}
              </p>
            )}
            <button className="primary" disabled={busy}>
              Reset password
            </button>
          </form>
        )}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            location.reload();
          }}
        >
          Return to Budget Buddy
        </a>
      </div>
    </main>
  );
}
const Demo = lazy(() => import("./Demo"));
const sample = () => {
  location.hash = "demo";
};
// Use one channel per tab so our own sign-out cannot clear the confirmation.
const authChannel =
  typeof BroadcastChannel === "undefined"
    ? null
    : new BroadcastChannel("bb-auth");
const changeAccount = () => authChannel?.postMessage("changed");

function Auth({
  notice,
  reload,
  failure,
  connecting = false,
  slow = false,
}: {
  reload: () => void;
  failure: string;
  notice?: string;
  connecting?: boolean;
  slow?: boolean;
}) {
  const [joining, join] = useState(false);
  const [show, see] = useState(false);
  const [pending, wait] = useState(false);
  const [message, setMessage] = useState("");
  const [created, confirm] = useState(false);
  const [password, type] = useState("");
  function swap(register: boolean) {
    join(register);
    see(false);
    type("");
    setMessage("");
    confirm(false);
  }
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || connecting) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim();
    const displayName = String(form.get("name") || "").trim();
    if (
      joining &&
      (!displayName ||
        [...password].length < 8 ||
        new TextEncoder().encode(password).length > 72 ||
        !password.trim())
    ) {
      setMessage(
        "Enter a name and a password with at least 8 characters and no more than 72 UTF-8 bytes.",
      );
      return;
    }
    wait(true);
    setMessage("");
    try {
      if (joining) {
        await submit("/register", { displayName, email, password });
        swap(false);
        confirm(true);
      } else {
        await submit("/session", new URLSearchParams({ email, password }));
        changeAccount();
        reload();
      }
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="gate">
      <section className="scene">
        <Valley />
        <div className="brand">
          <Logo />
          BudgetBuddy
        </div>
        <div className="intro">
          <div className="eyebrow">
            <Sparkles size={15} />
            Personal finance
          </div>
          <h1>
            Plan for what
            <br />
            matters <em>next.</em>
          </h1>
          <p>
            Track everyday spending, see what’s left and work out when that next
            big purchase fits your budget.
          </p>
        </div>
        <button className="explore" onClick={sample}>
          Explore sample dashboard <ArrowUpRight size={18} />
        </button>
      </section>
      <section className="access">
        <div className="accessInner tw:mx-auto">
          <Install />
          {connecting && (
            <div className="connectionHint" role="status">
              <span>
                {slow
                  ? "The server is taking longer to start. We’ll retry automatically. You can use the demo immediately."
                  : "Checking your session…"}
              </span>
              {slow && <button onClick={sample}>Explore the demo</button>}
              <progress aria-label="Connecting to Budget Buddy" />
            </div>
          )}
          {failure && (
            <button className="text" onClick={reload}>
              Retry connection
            </button>
          )}
          <h2>{joining ? "Create your account" : "Welcome back"}</h2>
          <p>
            {joining
              ? "Your Cash and Bank accounts start at ₹0."
              : "Sign in to your personal workspace."}
          </p>
          <div className="switch">
            <button
              type="button"
              aria-pressed={!joining}
              disabled={pending}
              onClick={() => swap(false)}
            >
              Sign in
            </button>
            <button
              type="button"
              aria-pressed={joining}
              disabled={pending}
              onClick={() => swap(true)}
            >
              Create account
            </button>
          </div>
          {notice && !joining && !created && (
            <p className="success" role="status">
              {notice}
            </p>
          )}
          {created && (
            <p className="success" role="status">
              Account created. Sign in with your new password.
            </p>
          )}
          <form className="stack" onSubmit={send}>
            {joining && (
              <label>
                Display name
                <div className="inputbox">
                  <UserRound />
                  <input
                    name="name"
                    required
                    autoComplete="name"
                    maxLength={60}
                    placeholder="Your name"
                  />
                </div>
              </label>
            )}
            <label>
              Email address
              <div className="inputbox">
                <Mail />
                <input
                  name="email"
                  type="email"
                  required
                  autoComplete="username"
                  maxLength={254}
                  placeholder="you@example.com"
                />
              </div>
            </label>
            <div>
              <label htmlFor="password">Password</label>
              <div className="inputbox">
                <LockKeyhole />
                <input
                  id="password"
                  name="password"
                  type={show ? "text" : "password"}
                  autoComplete={joining ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => type(e.target.value)}
                  minLength={joining ? 8 : 1}
                  maxLength={72}
                  required
                  placeholder={
                    joining ? "At least 8 characters" : "Enter your password"
                  }
                />
                <button
                  className="icon"
                  type="button"
                  aria-label={show ? "Hide password" : "Show password"}
                  onClick={() => see(!show)}
                >
                  {show ? <EyeOff /> : <Eye />}
                </button>
              </div>
              {joining && (
                <small>
                  Use a unique passphrase. Recovery links are available in
                  Settings. For your privacy, use sample financial details.
                </small>
              )}
            </div>
            {(message || failure) && (
              <p role="alert" className="problem">
                {message || failure}
              </p>
            )}
            <button
              disabled={pending || connecting}
              className="primary"
              type="submit"
            >
              {pending
                ? "Connecting securely…"
                : joining
                  ? "Create my account"
                  : "Sign in to Budget Buddy"}
              <ArrowRight size={17} />
            </button>
          </form>
          <p className="gateNote">
            Prefer to look around first?{" "}
            <button onClick={sample}>Try the demo</button>
          </p>
        </div>
      </section>
    </div>
  );
}

function App() {
  const [demo, setDemo] = useState(location.hash === "#demo");
  const [notice, announce] = useState("");
  const [user, setUser] = useState<Session | null>();
  const [failure, fail] = useState("");
  const [slow, showSlow] = useState(false);
  const [revision, refresh] = useState(0);
  function reload() {
    announce("");
    setUser(undefined);
    fail("");
    refresh((n) => n + 1);
  }
  useEffect(() => {
    function route() {
      setDemo(location.hash === "#demo");
      reload();
    }
    window.addEventListener("hashchange", route);

    function restore(e: PageTransitionEvent) {
      if (e.persisted) reload();
    }
    window.addEventListener("pageshow", restore);
    authChannel?.addEventListener("message", reload);
    return () => {
      authChannel?.removeEventListener("message", reload);
      window.removeEventListener("hashchange", route);

      window.removeEventListener("pageshow", restore);
    };
  }, []);
  useEffect(() => {
    if (demo) return;
    let live = true;
    showSlow(false);
    const timer = setTimeout(() => {
      if (live) showSlow(true);
    }, 2000);
    const controller = new AbortController();
    session(controller.signal)
      .then((s) => {
        clearTimeout(timer);
        if (live) setUser(s);
      })
      .catch((e) => {
        clearTimeout(timer);
        if (!live) return;
        if (!(e instanceof ApiError && e.status === 401))
          fail(
            !navigator.onLine
              ? "You’re offline. Your workspace will reconnect when the internet returns."
              : "Your workspace is taking longer than expected. Retry the connection or open the demo.",
          );
        setUser(null);
      });
    return () => {
      controller.abort();
      clearTimeout(timer);
      live = false;
    };
  }, [demo, revision]);
  useEffect(() => {
    if (demo || user || !failure) return;
    const reconnect = () => {
      if (!document.hidden && navigator.onLine) reload();
    };
    window.addEventListener("online", reconnect);
    document.addEventListener("visibilitychange", reconnect);
    return () => {
      window.removeEventListener("online", reconnect);
      document.removeEventListener("visibilitychange", reconnect);
    };
  }, [demo, user, failure]);
  const loading = (
    <div className="loading" role="status">
      <Logo />
      Opening the sample workspace…
    </div>
  );
  if (demo)
    return (
      <Suspense fallback={loading}>
        <Demo />
      </Suspense>
    );
  if (!user)
    return (
      <Auth
        notice={notice}
        reload={reload}
        failure={failure}
        connecting={user === undefined}
        slow={slow}
      />
    );
  return (
    <Workspace
      passwordChanged={() => {
        setUser(null);
        fail("");
        announce("Password changed. Sign in again with your new password.");
        changeAccount();
        window.scrollTo(0, 0);
      }}
      user={user}
      reload={reload}
      signout={async () => {
        await submit("/logout", {});
        changeAccount();
        reload();
      }}
    />
  );
}
createRoot(document.getElementById("root")!).render(
  <>
    <UpdateNotice />
    {import.meta.env.VITE_SHOWCASE === "true" ? (
      <Suspense
        fallback={
          <div className="loading" role="status">
            <Logo />
            Opening the sample workspace…
          </div>
        }
      >
        <Demo />
      </Suspense>
    ) : recovery ? (
      <Reset />
    ) : (
      <App />
    )}
  </>,
);
