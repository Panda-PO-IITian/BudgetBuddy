export type Space = {
  household: boolean;
  id: string;
  name: string;
  role: "OWNER" | "EDITOR" | "VIEWER";
};
export type Session = {
  id: string;
  displayName: string;
  email: string;
  workspaces: Space[];
};
export type Account = { id: string; name: string; balance: string };
export type Entry = {
  id: string;
  accountName: string;
  accountId: string;
  destinationId: string | null;
  destinationName: string | null;
  delta: string;
  reversed: boolean;
  reversalReason: string | null;
  refundable: string | null;
  refundOf: string | null;
  replaces: string | null;
  kind: "EXPENSE" | "INCOME" | "TRANSFER" | "ADJUSTMENT" | "REFUND";
  amount: string;
  postedOn: string;
  category: string;
  note: string;
};
export type Budget = {
  category: string;
  cap: string;
  warnAt: number;
  spent: string;
  remaining: string;
  state: "OK" | "WARN" | "FULL" | "OVER";
};
export type Overview = {
  budgets: Budget[];
  customLabels?: Record<"INCOME" | "EXPENSE", string[]>;
  labels: Record<"INCOME" | "EXPENSE", string[]>;
  workspace: Space;
  today: string;
  month: string;
  income: string;
  expenses: string;
  surplus: string;
  accounts: Account[];
  entries: Entry[];
};

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function request<T>(
  path: string,
  opts: RequestInit = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch("/api/v1" + path, {
      credentials: "same-origin",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
      ...opts,
    });
  } catch {
    throw new ApiError(
      0,
      "Could not reach your workspace. Check the connection and retry.",
    );
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new ApiError(
      response.status,
      body.message || "Request failed. Refresh and try again.",
    );
  }
  const text = await response.text();
  if (!text && !opts.method)
    throw new ApiError(502, "Expected a workspace response.");
  return (text ? JSON.parse(text) : undefined) as T;
}
export const session = () => request<Session>("/session");
export const overview = (id: string, month: string) =>
  request<Overview>(
    "/workspaces/" +
      id +
      "/overview" +
      (month ? "?month=" + encodeURIComponent(month) : ""),
  );

export async function submit(path: string, body: object, key?: string) {
  // Login and logout rotate the session token. Always ask for a current masked token.
  const { token } = await request<{ token: string }>("/csrf");
  const form = body instanceof URLSearchParams;
  const headers: Record<string, string> = {
    "X-CSRF-TOKEN": token,
    "Content-Type": form
      ? "application/x-www-form-urlencoded"
      : "application/json",
  };
  if (body instanceof FormData) delete headers["Content-Type"];
  if (key) headers["Idempotency-Key"] = key;
  return request(path, {
    method: "POST",
    headers,
    body: form || body instanceof FormData ? body : JSON.stringify(body),
  });
}

export async function exportAccount(password: string) {
  const { token } = await request<{ token: string }>("/csrf");
  const res = await fetch("/api/v1/account/export", {
    method: "POST",
    cache: "no-store",
    headers: { "Content-Type": "application/json", "X-CSRF-TOKEN": token },
    body: JSON.stringify({ password }),
  });
  if (!res.ok)
    throw new ApiError(
      res.status,
      (await res.json().catch(() => ({}))).message ||
        "Export failed. Try again.",
    );
  const link = document.createElement("a");
  link.download = "budget-buddy-private.json";
  link.href = URL.createObjectURL(await res.blob());
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
