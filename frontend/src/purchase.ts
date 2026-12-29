export type Bill = { name: string; cost: number; saved: number; due: number };
export type Budget = {
  cash: number;
  reserve: number;
  goals: number;
  monthly: number;
  income: number;
  spend: number;
  target: number;
  essentials: number;
  months: number;
  rate: number;
  sip: number;
  bills: Bill[];
};
export type Changes = {
  raise: number;
  cut: number;
  pause: number;
  bill: number;
  step: number;
  rate: number;
};
export const monthlyBill = (b: Bill) =>
  Math.ceil(Math.max(0, b.cost - b.saved) / b.due);
export function loan(
  price: number,
  down: number,
  annual: number,
  months: number,
) {
  const principal = Math.max(0, price - down),
    rate = annual / 1200;
  const emi = rate
    ? (principal * rate) / -Math.expm1(-months * Math.log1p(rate))
    : principal / months;
  return { emi, interest: Math.max(0, emi * months - principal) };
}
export function simulate(b: Budget, change?: Changes) {
  const c = change ?? {
    raise: 0,
    cut: 0,
    pause: 0,
    bill: 0,
    step: 0,
    rate: b.rate,
  };
  const reserve = Math.max(b.reserve, b.essentials * b.months);
  const earmarked = b.bills.reduce((n, x) => n + x.saved, 0);
  const cash = b.cash - c.bill;
  const free = cash - reserve - b.goals - earmarked;
  const income = b.income * (1 + c.raise / 100);
  function surplus(m: number) {
    const irregular = b.bills.reduce(
      (n, x) =>
        n +
        (m <= x.due
          ? Math.min(
              monthlyBill(x),
              Math.max(0, x.cost - x.saved - monthlyBill(x) * (m - 1)),
            )
          : 0),
      0,
    );
    return (
      (m <= c.pause ? 0 : income) -
      Math.max(0, b.spend - c.cut) -
      b.monthly -
      irregular
    );
  }
  function wait(rate: number) {
    let value = free;
    const growth = Math.expm1(Math.log1p(rate / 100) / 12);
    for (let m = 1; m <= 600; m++) {
      if (value >= b.target - 1e-7) return m - 1;
      const available = surplus(m);
      // Keep deficits visible. Only positive, unassigned money earns returns.
      const deposit = Math.min(
        available,
        b.sip * (1 + c.step / 100) ** Math.floor((m - 1) / 12),
      );
      value += Math.max(0, value) * growth + deposit;
    }
    return value >= b.target - 1e-7 ? 600 : null;
  }
  function cushion(down: number, emi: number, term: number) {
    let balance = free - down,
      low = balance;
    for (let i = 1; i <= term; i++) {
      balance += surplus(i) - emi;
      low = Math.min(low, balance);
    }
    return Math.max(0, -low);
  }
  return {
    reserve,
    earmarked,
    free,
    cash,
    first: surplus(1),
    steady: surplus(c.pause + 1),
    wait: wait(c.rate),
    plain: wait(0),
    cushion,
  };
}
