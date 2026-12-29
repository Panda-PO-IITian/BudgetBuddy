import { confirmAction } from "./confirm";
import { useState, useEffect, type FormEvent, type ReactNode } from "react";
import {
  UsersRound,
  UserPlus,
  ShieldCheck,
  Settings2,
  ArrowRight,
  KeyRound,
  Check,
  Copy,
  Mail,
  LockKeyhole,
  Download,
  RefreshCw,
} from "lucide-react";
import {
  type Session,
  type Space,
  request,
  submit,
  exportAccount,
} from "./api";
import { Install } from "./Install";
import "./settings.css";

type Team = {
  members: { id: string; name: string; role: string }[];
  pending: { id: string; email: string; role: string; expiresAt: string }[];
  events: { actor: string; action: string; occurred: string }[];
};
type Preview = { id: string; name: string; role: string; owner: string };
type Event = {
  actor: string;
  action: string;
  detail: string;
  occurred: string;
};
type Props = {
  user: Session;
  space: Space;
  switchTo: (id?: string) => Promise<void>;
  reload: () => void;
  admin: boolean;
  passwordChanged: () => void;
  updateSite: () => void;
};
const date = (x: string) =>
  new Date(x).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });
function Secret({
  title,
  value,
  clear,
}: {
  title: string;
  value: string;
  clear: () => void;
}) {
  const [copied, status] = useState(false);
  const [manual, manualCopy] = useState(false);
  return (
    <section className="card stSecret">
      <h2>
        <KeyRound />
        {title}
      </h2>
      <p>
        Shown once. Keep this private. Anyone with the link or code may be able
        to use it.
      </p>
      <input
        aria-label={title}
        readOnly
        value={value}
        onFocus={(e) => e.target.select()}
      />
      <div className="stRow">
        <button
          className="primary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(value);
              status(true);
            } catch {
              manualCopy(true);
            }
          }}
        >
          {copied ? <Check /> : <Copy />}
          {copied ? "Copied" : "Copy"}
        </button>
        {manual && !copied && (
          <span role="status">Select the text and copy it manually.</span>
        )}
        <button className="text" onClick={clear}>
          Hide
        </button>
      </div>
    </section>
  );
}
export default function Settings({
  passwordChanged,
  user,
  space,
  switchTo,
  reload,
  admin,
  updateSite,
}: Props) {
  const [tab, choose] = useState(0),
    [team, load] = useState<Team>(),
    [log, audit] = useState<Event[]>([]),
    [code, enter] = useState(""),
    [invite, inspect] = useState<Preview>(),
    [secret, show] = useState<{ title: string; value: string }>(),
    [busy, wait] = useState(false),
    [err, fail] = useState(""),
    [message, tell] = useState(""),
    [rev, refresh] = useState(0);
  const path = "/households/" + space.id,
    owner = space.role === "OWNER";
  useEffect(() => {
    let live = true;
    const error = (e: any) => {
      if (live) {
        if (e.status === 401 || e.status === 404) reload();
        else fail(e.message);
      }
    };
    if (tab === 0 && space.household)
      request<Team>(path)
        .then((t) => {
          if (live) load(t);
        })
        .catch(error);
    if (tab === 2 && admin)
      request<Event[]>("/site/events")
        .then((t) => {
          if (live) audit(t);
        })
        .catch(error);
    return () => {
      live = false;
    };
  }, [rev, tab, path]);
  async function run(work: () => Promise<void>, success = "") {
    if (busy) return;
    wait(true);
    fail("");
    tell("");
    show(undefined);
    try {
      await work();
      tell(success);
      refresh((v) => v + 1);
    } catch (e: any) {
      if (e.status === 401) reload();
      else fail(e.message || "Could not complete that action. Try again.");
    } finally {
      wait(false);
    }
  }
  function form(
    work: (values: Record<string, string>) => Promise<void>,
    ok = "",
  ) {
    return (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const f = e.currentTarget,
        values = Object.fromEntries(new FormData(f)) as Record<string, string>;
      run(async () => {
        await work(values);
        f.reset();
      }, ok);
    };
  }
  const block = (title: string, icon: ReactNode, child: ReactNode) => (
    <section className="card stBlock">
      <h2>
        {icon}
        {title}
      </h2>
      {child}
    </section>
  );
  async function role(id: string, next: string, name: string) {
    if (
      !(await confirmAction(
        next === "REMOVE" ? "Remove access?" : "Change permissions?",
        (next === "REMOVE"
          ? "Remove access for " + name
          : "Change " + name + " to " + next) +
          "? Existing entries will stay in the household.",
        next === "REMOVE" ? "Remove access" : "Change role",
        "Cancel",
        next === "REMOVE",
      ))
    )
      return;
    run(async () => {
      await submit(path + "/members/" + id, { role: next });
      if (id === user.id) await switchTo();
    }, "Membership updated.");
  }
  const password = (
    <label>
      Current password
      <input
        type="password"
        name="password"
        required
        autoComplete="current-password"
        maxLength={72}
      />
    </label>
  );
  const change = (i: number) => {
    choose(i);
    fail("");
    tell("");
    show(undefined);
    inspect(undefined);
    enter("");
  };
  function site(endpoint: string, success: string) {
    return form(async (v) => {
      await submit("/site/" + endpoint, v);
      updateSite();
    }, success);
  }
  return (
    <div className="wide settings">
      <div className="ixTabs">
        {["Households", "My account", ...(admin ? ["Site admin"] : [])].map(
          (name, i) => (
            <button
              key={name}
              disabled={busy}
              aria-pressed={tab === i}
              onClick={() => change(i)}
            >
              {name}
            </button>
          ),
        )}
      </div>
      {err && (
        <div className="problem" role="alert">
          {err}
        </div>
      )}
      {message && (
        <div className="success" role="status">
          {message}
        </div>
      )}
      {secret && (
        <Secret key={secret.value} {...secret} clear={() => show(undefined)} />
      )}
      <fieldset disabled={busy} className="stGrid">
        {tab === 0 && (
          <>
            <section className="card stBlock wide stSpaces">
              <h2>
                <UsersRound />
                Your workspaces
              </h2>
              <p>
                Each workspace has its own balances, transactions and goals. A
                household starts empty. Your personal records stay private.
              </p>
              <div className="stTiles">
                {user.workspaces.map((s) => (
                  <button
                    key={s.id}
                    aria-pressed={s.id === space.id}
                    onClick={() => run(() => switchTo(s.id))}
                  >
                    <span>
                      {s.name}
                      <small>
                        {s.household ? "Household" : "Private"} ·{" "}
                        {s.role.toLowerCase()}
                      </small>
                    </span>
                    {s.id === space.id ? <Check /> : <ArrowRight />}
                  </button>
                ))}
              </div>
            </section>
            {space.household &&
              block(
                "Members",
                <UsersRound />,
                <>
                  <p>
                    Viewers can read and export shared data. Editors can also
                    change shared records. Only the owner manages access.
                  </p>
                  <button
                    className="text stRefresh"
                    onClick={() => {
                      load(undefined);
                      refresh((x) => x + 1);
                    }}
                  >
                    <RefreshCw /> Refresh members
                  </button>
                  {!team && <p role="status">Loading members…</p>}
                  {team?.members.map((m) => (
                    <div className="stRow stPerson" key={m.id}>
                      <div>
                        <b>
                          {m.name}
                          {user.id === m.id ? " (you)" : ""}
                        </b>
                        <small>{m.role}</small>
                      </div>
                      {owner && m.role !== "OWNER" && (
                        <>
                          <button
                            className="text"
                            onClick={() =>
                              role(
                                m.id,
                                m.role === "VIEWER" ? "EDITOR" : "VIEWER",
                                m.name,
                              )
                            }
                          >
                            Make {m.role === "VIEWER" ? "editor" : "viewer"}
                          </button>
                          <button
                            className="danger"
                            onClick={() => role(m.id, "REMOVE", m.name)}
                          >
                            Remove
                          </button>
                        </>
                      )}
                    </div>
                  ))}
                  {!owner && (
                    <button
                      className="danger"
                      onClick={() => role(user.id, "REMOVE", "yourself")}
                    >
                      Leave household
                    </button>
                  )}
                </>,
              )}
            {space.household &&
              owner &&
              block(
                "Invite a member",
                <UserPlus />,
                <>
                  <p>
                    Enter the email they use for Budget Buddy, then share the
                    single-use code privately. It expires in seven days. No
                    email is sent.
                  </p>
                  <form
                    onSubmit={form(async (v) => {
                      const r = (await submit(path + "/invite", v)) as {
                        code: string;
                      };
                      show({ title: "Invitation code", value: r.code });
                      window.scrollTo(0, 0);
                    })}
                  >
                    <label>
                      Member email
                      <input
                        type="email"
                        required
                        name="email"
                        maxLength={254}
                      />
                    </label>
                    <label>
                      Access
                      <select name="role">
                        <option value="VIEWER">Viewer · Read and export</option>
                        <option value="EDITOR">
                          Editor · Read, export and change records
                        </option>
                      </select>
                    </label>
                    <button className="primary">Generate invitation</button>
                  </form>
                  {team?.pending.map((i) => (
                    <div className="stRow stPerson" key={i.id}>
                      <div>
                        {i.email}
                        <small>
                          {i.role} · Expires {date(i.expiresAt)} IST
                        </small>
                      </div>
                      <button
                        className="danger"
                        onClick={() =>
                          run(async () => {
                            await submit(path + "/cancel/" + i.id, {});
                          }, "Invitation cancelled.")
                        }
                      >
                        Cancel invitation
                      </button>
                    </div>
                  ))}
                </>,
              )}
            {block(
              "Create a household",
              <UsersRound />,
              <>
                <p>
                  Start a shared ledger with separate Bank and Cash accounts.
                  You’ll be its owner.
                </p>
                <form
                  onSubmit={form(async (v) => {
                    const r = (await submit("/households", v)) as {
                      id: string;
                    };
                    await switchTo(r.id);
                  })}
                >
                  <label>
                    Household name
                    <input
                      name="name"
                      required
                      maxLength={55}
                      placeholder="e.g. Family expenses"
                    />
                  </label>
                  <button className="primary">Create household</button>
                </form>
              </>,
            )}
            {block(
              "Join a household",
              <Mail />,
              <>
                <p>
                  Use the account the owner invited. Check the household and
                  your role before joining.
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    run(async () =>
                      inspect(
                        (await submit("/households/preview", {
                          code,
                        })) as Preview,
                      ),
                    );
                  }}
                >
                  <label>
                    Enter invitation code
                    <input
                      required
                      maxLength={90}
                      autoComplete="off"
                      value={code}
                      onChange={(e) => {
                        enter(e.target.value);
                        inspect(undefined);
                      }}
                    />
                  </label>
                  {!invite && (
                    <button className="primary">Check invitation</button>
                  )}
                </form>
                {invite && (
                  <>
                    <b>
                      {invite.name} · {invite.role}
                    </b>
                    <p>
                      Owner · {invite.owner}. Your display name will be visible
                      to members.
                    </p>
                    <button
                      className="primary"
                      onClick={() =>
                        run(async () => {
                          const r = (await submit("/households/join", {
                            code,
                          })) as Preview;
                          await switchTo(r.id);
                        })
                      }
                    >
                      Join household
                    </button>
                  </>
                )}
              </>,
            )}
            {owner && !!team?.events.length && (
              <details className="card wide">
                <summary>Recent access changes</summary>
                {team.events.map((e, i) => (
                  <p className="stPerson" key={i}>
                    {e.action} · {e.actor} · {date(e.occurred)} IST
                  </p>
                ))}
              </details>
            )}
          </>
        )}
        {tab === 1 && (
          <>
            {block(
              "Your account",
              <Settings2 />,
              <>
                <b>{user.displayName}</b>
                <p>{user.email}</p>
                <p>
                  Install from your browser menu where supported. After one
                  successful online load, the sample dashboard works offline.
                  Personal and shared records require a connection.
                </p>
                <Install />
              </>,
            )}
            {block(
              "Change password",
              <LockKeyhole />,
              <>
                <p>
                  Use your current password to choose a new one. This signs you
                  out on all devices and cancels old recovery links. Your
                  records stay in place.
                </p>
                <PasswordEditor
                  user={user}
                  busy={busy}
                  run={run}
                  passwordChanged={passwordChanged}
                />
              </>,
            )}
            {block(
              "Download your data",
              <Download />,
              <>
                <p>
                  Includes personal and shared workspace records in JSON. Keep
                  the downloaded file private.
                </p>
                <form
                  onSubmit={form(
                    (v) => exportAccount(v.password),
                    "Download requested.",
                  )}
                >
                  {password}
                  <button className="primary">Download account data</button>
                </form>
              </>,
            )}
            {block(
              "Account recovery",
              <KeyRound />,
              <>
                <p>
                  Create a private, single-use reset link while signed in. It
                  expires after 24 hours and replaces the previous link. Store
                  it securely.
                </p>
                <form
                  onSubmit={form(async (v) => {
                    const r = (await submit("/account/recovery", v)) as {
                      code: string;
                    };
                    show({
                      title: "Reset link",
                      value: location.origin + "/#reset=" + r.code,
                    });
                    window.scrollTo(0, 0);
                  })}
                >
                  {password}
                  <button className="primary">Create recovery link</button>
                </form>
              </>,
            )}
            {block(
              "Delete account",
              <LockKeyhole />,
              <details>
                <summary className="danger">Review permanent deletion</summary>
                <p>
                  Deletes your login, personal workspace and households you own.
                  Remove other members first. Records in other people's
                  households stay there, including any names in notes. This
                  cannot be undone.
                </p>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const target = e.currentTarget;
                    const v = Object.fromEntries(
                      new FormData(target),
                    ) as Record<string, string>;
                    if (
                      (await confirmAction(
                        "Delete your account?",
                        "Your account and every workspace you own will be permanently deleted. This cannot be undone.",
                        "Delete account",
                        "Cancel",
                        true,
                      )) &&
                      target.isConnected
                    )
                      run(async () => {
                        await submit("/account/delete", v);
                        if (typeof BroadcastChannel !== "undefined") {
                          const channel = new BroadcastChannel("bb-auth");
                          channel.postMessage("changed");
                          channel.close();
                        }
                        reload();
                      });
                  }}
                >
                  {password}
                  <label>
                    Type DELETE to confirm
                    <input
                      required
                      pattern="DELETE"
                      name="confirm"
                      autoComplete="off"
                    />
                  </label>
                  <button className="primary red">
                    Permanently delete account
                  </button>
                </form>
              </details>,
            )}
          </>
        )}
        {tab === 2 && admin && (
          <>
            {block(
              "Service announcement",
              <Mail />,
              <>
                <p>
                  Shown to signed-in users on refresh for seven days. Submit an
                  empty message to clear it.
                </p>
                <form onSubmit={site("notice", "Announcement updated.")}>
                  <label>
                    Announcement
                    <input name="message" maxLength={220} />
                  </label>
                  <button className="primary">Update announcement</button>
                </form>
              </>,
            )}
            {block(
              "Sign-in support",
              <LockKeyhole />,
              <>
                <p>
                  Clear the email sign-in limit after checking the request. This
                  leaves passwords and network limits in place.
                </p>
                <form onSubmit={site("unlock", "Sign-in limit cleared.")}>
                  <label>
                    Account email
                    <input type="email" name="email" required />
                  </label>
                  <button className="primary">Clear sign-in limit</button>
                </form>
              </>,
            )}
            {block(
              "Record a dated FD rate",
              <ShieldCheck />,
              <>
                <p>
                  Verify the existing SBI retail term deposit reference for 1 to
                  under 2 years. This adds an observation and preserves older
                  values.
                </p>
                <a
                  href="https://sbi.bank.in/web/interest-rates/deposit-rates/retail-domestic-term-deposits"
                  target="_blank"
                  rel="noreferrer"
                >
                  Check source
                </a>
                <form onSubmit={site("rate", "Reference added.")}>
                  <label>
                    Effective date
                    <input type="date" name="effective" required />
                  </label>
                  <label>
                    Annual rate (%)
                    <input
                      type="number"
                      min="0"
                      max="30"
                      step="0.01"
                      required
                      name="value"
                    />
                  </label>
                  <button className="primary">Add observation</button>
                </form>
              </>,
            )}
            {block(
              "Site activity",
              <ShieldCheck />,
              <>
                {log.length === 0 && <p>No actions yet.</p>}
                {log.map((e, i) => (
                  <div className="stPerson" key={i}>
                    <b>{e.action}</b>
                    <p>{e.detail}</p>
                    <small>
                      {date(e.occurred)} IST · {e.actor}
                    </small>
                  </div>
                ))}
              </>,
            )}
          </>
        )}
      </fieldset>
    </div>
  );
}

function PasswordEditor({
  user,
  run,
  busy,
  passwordChanged,
}: Pick<Props, "user" | "passwordChanged"> & {
  busy: boolean;
  run: (action: () => Promise<void>) => Promise<void>;
}) {
  const [editing, toggle] = useState(false),
    [visible, reveal] = useState(false),
    [error, invalid] = useState("");
  if (!editing)
    return (
      <button className="primary" onClick={() => toggle(true)}>
        Change password
      </button>
    );
  function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fields = new FormData(form);
    const currentPassword = String(fields.get("currentPassword") || "");
    const newPassword = String(fields.get("newPassword") || "");
    if (
      !newPassword.trim() ||
      [...newPassword].length < 8 ||
      new TextEncoder().encode(newPassword).length > 72
    )
      return invalid(
        "Use at least 8 characters and no more than 72 UTF-8 bytes.",
      );
    if (currentPassword === newPassword)
      return invalid("Choose a different password from your current one.");
    if (newPassword !== fields.get("repeatPassword"))
      return invalid("The new passwords don’t match. Enter them again.");
    invalid("");
    run(async () => {
      try {
        await submit("/account/password", { currentPassword, newPassword });
        form.reset();
        passwordChanged();
      } catch (e: any) {
        if (e.status === 401) throw e;
        invalid(e.message || "Couldn’t update the password. Try again.");
      }
    });
  }
  return (
    <form onSubmit={save} onInput={() => invalid("")}>
      <input
        hidden
        readOnly
        autoComplete="username"
        name="username"
        value={user.email}
      />
      <label>
        Current password
        <input
          required
          name="currentPassword"
          type="password"
          autoComplete="current-password"
          maxLength={72}
        />
      </label>
      <label>
        New password
        <input
          required
          name="newPassword"
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          aria-describedby="newRules"
        />
      </label>
      <small id="newRules">
        At least 8 characters. A longer passphrase is easier to remember.
      </small>
      <label>
        Confirm new password
        <input
          required
          name="repeatPassword"
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          maxLength={72}
        />
      </label>
      <button
        type="button"
        className="text"
        aria-pressed={visible}
        onClick={() => reveal(!visible)}
      >
        {visible ? "Hide new passwords" : "Show new passwords"}
      </button>
      {error && (
        <div className="problem" role="alert">
          {error}
        </div>
      )}
      <div className="stRow">
        <button disabled={busy} type="submit" className="primary">
          {busy ? "Updating…" : "Update password"}
        </button>
        <button
          type="button"
          className="text"
          onClick={() => {
            toggle(false);
            reveal(false);
            invalid("");
          }}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
