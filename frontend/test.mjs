import { build } from "esbuild";
import test from "node:test";
import assert from "node:assert/strict";
const r = await build({
  entryPoints: ["src/math.ts"],
  bundle: true,
  format: "esm",
  write: false,
});
const { balance, eta, due, project, totals, categoryExpenses, capacity } =
  await import(
    "data:text/javascript;base64," +
      Buffer.from(r.outputFiles[0].contents).toString("base64")
  );
test("faculty example", () => {
  assert.equal(eta(200000, 100000, 0, 7500), 14);
  assert.equal(due(200000, 100000, 0, 12), 8334);
  assert.equal(due(200000, 100000, 7, 12), 7750);
  assert.equal(eta(200000, 100000, 7, 7500), 13);
  assert.equal(balance(100000, 7, 12), 107000);
});
test("cash withdrawal is neutral", () =>
  assert.deepEqual(
    totals([
      { amount: 5000, kind: "Transfer" },
      { amount: 500, kind: "Expense" },
      { amount: 30000, kind: "Income" },
    ]),
    { income: 30000, spent: 500, net: 29500 },
  ));
test("goal boundaries", () => {
  assert.equal(eta(100, 0, 0, 0), null);
  assert.equal(eta(100, 100, 0, 0), 0);
  assert.equal(due(100, 200, 0, 8), 0);
  assert.equal(due(101, 0, 0, 10), 11);
});
test("investment timeline", () => {
  assert.equal(project(100000, 0, 7, 1), 107000);
  assert.equal(project(100000, 3000, 0, 5), 280000);
  assert.equal(project(100000, 0, -10, 1), 90000);
});
test("minimum contribution meets deadline", () => {
  for (const rate of [0, 3, 7, 12])
    for (let m = 1; m < 61; m++) {
      const need = due(200000, 100000, rate, m),
        p = balance(100000, rate, m);
      assert.ok(p + m * need >= 200000 - 1e-6);
      if (need > 0) assert.ok(p + m * (need - 1) < 200000);
    }
});
test("miscellaneous income stays out of the spending chart", () => {
  const rows = ["Income", "Expense", "Transfer"].map((kind, i) => ({
    kind,
    category: "Other",
    amount: [15000, 400, 2000][i],
  }));
  assert.equal(categoryExpenses(rows, "Other"), 400);
});
test("history includes deficits and keeps a buffer", () => {
  const rows = [8000, 11500, 9100, 11900, 9000, 15000].map((net) => ({ net }));
  assert.deepEqual(capacity(rows, 3000), { average: 10750, available: 7750 });
  assert.equal(capacity([{ net: 1500 }, { net: -3000 }], 0).available, 0);
  assert.equal(capacity([{ net: 8000 }, { net: -1000 }], 3000).available, 500);
});
test("monthly savings change only when the withdrawn cash is spent", () => {
  const month = [
    { amount: 50000, kind: "Income" },
    { amount: 35000, kind: "Expense" },
  ];
  assert.equal(totals(month).net, 15000);
  month.push({ amount: 5000, kind: "Transfer" });
  assert.equal(totals(month).net, 15000);
  month.push({ amount: 500, kind: "Expense" });
  assert.equal(totals(month).net, 14500);
});

const calc = await build({
  entryPoints: ["src/purchase.ts"],
  bundle: true,
  format: "esm",
  write: false,
});
const { loan, simulate } = await import(
  "data:text/javascript;base64," +
    Buffer.from(calc.outputFiles[0].contents).toString("base64")
);
const plan = {
  cash: 100000,
  reserve: 5000,
  goals: 10000,
  monthly: 2000,
  income: 30000,
  spend: 18000,
  target: 75000,
  essentials: 10000,
  months: 3,
  rate: 0,
  sip: 10000,
  bills: [],
};
test("protected cash and monthly commitments count once", () => {
  const p = simulate(plan);
  assert.equal(p.free, 60000);
  assert.equal(p.wait, 2);
  assert.equal(p.cushion(60000, 10000, 12), 0);
  assert.equal(simulate({ ...plan, reserve: 40000 }).free, 50000);
  assert.equal(simulate({ ...plan, sip: 0 }).wait, null);
});
test("lost pay, annual step-ups, irregular bills and shocks", () => {
  const q = { raise: 0, cut: 0, pause: 3, bill: 5000, step: 0, rate: 0 };
  assert.equal(simulate(plan, q).wait, 11);
  assert.equal(
    simulate({
      ...plan,
      bills: [{ name: "Fees", cost: 12000, saved: 2000, due: 2 }],
    }).wait,
    3,
  );
  assert.equal(
    simulate(
      { ...plan, target: 250000, sip: 5000 },
      { ...q, pause: 0, bill: 0, step: 100 },
    ).wait,
    25,
  );
  assert.equal(simulate(plan, { ...q, raise: 10, cut: 2000 }).first, -18000);
});
test("loan economics, down payment and zero rate", () => {
  assert.equal(loan(75000, 15000, 0, 12).emi, 5000);
  assert.equal(Math.round(loan(100000, 0, 12, 12).emi), 8885);
  assert.equal(loan(75000, 75000, 12, 12).interest, 0);
});
