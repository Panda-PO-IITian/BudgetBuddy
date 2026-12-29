import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
const btn = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const fill = (page: Page, name: string, value: string) =>
  page.getByLabel(name, { exact: true }).fill(value);
async function create(page: Page, name: string) {
  const email = randomUUID() + "@example.org",
    password = randomUUID();
  await page.goto("/");
  await btn(page, "Create account").click();
  await fill(page, "Display name", name);
  await fill(page, "Email address", email);
  await fill(page, "Password", password);
  await btn(page, "Create my account").click();
  await expect(page.getByText(/Account created/)).toBeVisible();
  await fill(page, "Email address", email);
  await fill(page, "Password", password);
  await btn(page, "Sign in to Budget Buddy").click();
  await expect(
    page.getByRole("heading", { name: "Hello, " + name }),
  ).toBeVisible();
  return { email, password };
}
async function narrow(page: Page) {
  await page.setViewportSize({ width: 320, height: 720 });
  await expect
    .poll(() =>
      page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    )
    .toBeLessThanOrEqual(1);
}
test("two independent logins can join, change roles and revoke household access", async ({
  page,
  browser,
  baseURL,
}) => {
  const family = await browser.newPage({ baseURL });
  try {
    await create(page, "Meera");
    const { email } = await create(family, "Nitin");
    await btn(page, "Settings").click();
    await fill(page, "Household name", "Family expenses");
    await btn(page, "Create household").click();
    await fill(page, "Member email", email);
    await btn(page, "Generate invitation").click();
    const code = await page
      .getByLabel("Invitation code", { exact: true })
      .inputValue();
    await btn(page, "Hide").click();
    await btn(family, "Settings").click();
    await fill(family, "Enter invitation code", code);
    await btn(family, "Check invitation").click();
    await btn(family, "Join household").click();
    await expect(btn(family, "Leave household")).toBeVisible();
    await btn(family, "Overview").click();
    await expect(btn(family, "Add transaction")).toHaveCount(0);
    await btn(page, "Refresh members").click();
    await btn(page, "Make editor").click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Change role", exact: true })
      .click();
    await expect(btn(page, "Make viewer")).toBeVisible();
    await btn(family, "Refresh balances").click();
    await expect(btn(family, "Add transaction")).toBeVisible();
    if (process.env.BB_UI_CHECKS)
      await page.screenshot({
        path: process.env.BB_UI_CHECKS + "/family.png",
        fullPage: true,
      });
    await narrow(page);
    if (process.env.BB_UI_CHECKS)
      await page.screenshot({
        path: process.env.BB_UI_CHECKS + "/familyPhone.png",
        fullPage: true,
      });
    await btn(page, "Remove").click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Remove access", exact: true })
      .click();
    await expect(page.getByText("Nitin", { exact: true })).toHaveCount(0);
    await btn(family, "Refresh balances").click();
    await expect(family.getByRole("alert")).toContainText(
      "Workspace unavailable",
    );
    await btn(family, "Retry").click();
    await expect(
      family.getByText("Personal workspace", { exact: true }),
    ).toBeVisible();
  } finally {
    await family.close();
  }
});
test("slow startup, keyboard navigation and retry after lost save response", async ({
  page,
}) => {
  await page.route(
    "**/api/v1/session",
    async (route) => {
      await new Promise((r) => setTimeout(r, 3000));
      await route.fulfill({ status: 503, body: "Starting up" });
    },
    { times: 1 },
  );
  await page.goto("/");
  await expect(page.getByText(/server is taking/)).toBeVisible();
  await expect(btn(page, "Sign in to Budget Buddy")).toBeDisabled();
  await expect(btn(page, "Explore the demo")).toBeEnabled();
  await expect(btn(page, "Sign in to Budget Buddy")).toBeEnabled();
  await expect(btn(page, "Create account")).toBeVisible();
  await create(page, "Jaya");
  await narrow(page);
  const open = btn(page, "Open menu");
  await open.focus();
  await page.keyboard.press("Enter");
  await expect(btn(page, "Close navigation")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(
    page.locator("aside").getByRole("button", { name: "Sign out" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await btn(page, "Add transaction").click();
  await btn(page, "Expense").click();
  await fill(page, "Amount (₹)", "500");
  await fill(page, "Description (optional)", "Notebook");
  const keys: string[] = [];
  await page.route("**/entries", async (route) => {
    keys.push(route.request().headers()["idempotency-key"]);
    if (keys.length === 1) {
      const response = await route.fetch();
      expect(response.status()).toBe(201);
      await route.abort("failed");
    } else await route.continue();
  });
  await btn(page, "Save transaction").click();
  await expect(page.getByRole("alert")).toContainText("Save status unknown");
  await expect(page.getByLabel("Amount (₹)")).toHaveValue("500");
  await btn(page, "Save transaction").click();
  await expect(page.getByText("Notebook", { exact: true })).toHaveCount(1);
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[0]).toBe(keys[1]);
  await page.reload();
  await expect(page.getByText("Notebook", { exact: true })).toHaveCount(1);
  await narrow(page);
});
test("only the public shell is cached and the fictional demo opens offline", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await expect(btn(page, "Create account")).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBeTruthy();
  const items = await page.evaluate(async () => {
    const all = [];
    for (const key of await caches.keys())
      for (const req of await (await caches.open(key)).keys())
        all.push(new URL(req.url).pathname);
    return all;
  });
  expect(items).toContain("/");
  expect(items.some((i) => i.startsWith("/api"))).toBe(false);
  expect(
    items.every(
      (i) =>
        i === "/" || i === "/manifest.webmanifest" || i.startsWith("/assets/"),
    ),
  ).toBe(true);
  const manifest = await (
    await page.request.get("/manifest.webmanifest")
  ).json();
  expect(manifest.display).toBe("standalone");
  for (const icon of manifest.icons)
    expect((await page.request.get(icon.src)).status()).toBe(200);
  await context.setOffline(true);
  await page.reload();
  await expect(btn(page, "Retry connection")).toBeVisible();
  await btn(page, "Try the demo").click();
  await expect(btn(page, "Exit sample")).toBeVisible();
  await context.setOffline(false);
});
test("private download, single-use recovery and verified account removal", async ({
  page,
}) => {
  const { email, password } = await create(page, "Rhea");
  await btn(page, "Settings").click();
  await btn(page, "My account").click();
  const credentials = page.getByLabel("Current password");
  await credentials.first().fill(password);
  const download = page.waitForEvent("download");
  await btn(page, "Download account data").click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("budget-buddy-private.json");
  const data = JSON.parse(
    await (
      await import("node:fs/promises")
    ).readFile(await file.path(), "utf-8"),
  );
  expect(data.email).toBe(email);
  expect(JSON.stringify(data)).not.toContain(password);
  await credentials.nth(1).fill(password);
  await btn(page, "Create recovery link").click();
  const link = await page.getByLabel("Reset link").inputValue();
  await btn(page, "Sign out").click();
  await expect(btn(page, "Create account")).toBeVisible();
  const recovery = await page.context().newPage();
  await recovery.goto(link);
  const next = randomUUID().slice(0, 8);
  await fill(recovery, "New password", next);
  expect(recovery.url()).not.toContain("reset=");
  await btn(recovery, "Reset password").click();
  await expect(recovery.getByText("Password changed")).toBeVisible();
  await recovery.close();
  await page.reload();
  await fill(page, "Email address", email);
  await fill(page, "Password", next);
  await btn(page, "Sign in to Budget Buddy").click();
  await btn(page, "Settings").click();
  await btn(page, "My account").click();
  const replacement = randomUUID().slice(0, 8);
  await btn(page, "Change password").click();
  const form = page
    .locator("form")
    .filter({ has: btn(page, "Update password") });
  await form.getByLabel("Current password", { exact: true }).fill(next);
  await fill(page, "New password", replacement);
  await fill(page, "Confirm new password", "mismatch");
  await btn(page, "Update password").click();
  await expect(page.getByText(/new passwords don’t match/)).toBeVisible();
  await fill(page, "Confirm new password", replacement);
  await btn(page, "Update password").click();
  await expect(page.getByText(/Password changed. Sign in again/)).toBeVisible();
  await fill(page, "Email address", email);
  await fill(page, "Password", replacement);
  await btn(page, "Sign in to Budget Buddy").click();
  await btn(page, "Settings").click();
  await btn(page, "My account").click();
  await page.getByText("Review permanent deletion").click();
  await credentials.last().fill(replacement);
  await fill(page, "Type DELETE to confirm", "DELETE");
  await btn(page, "Permanently delete account").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete account", exact: true })
    .click();
  await expect(btn(page, "Create account")).toBeVisible();
});
