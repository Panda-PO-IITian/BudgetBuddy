# Phase 4 · Investment comparisons

## A five-minute walkthrough

Open **Investments** after signing in. All figures below are fictional examples unless explicitly labelled as published history. Use a local test account.

1. **Mutual funds → Combined** starts with ₹1,00,000 and ₹3,000 a month for 36 months. The assumed 7% effective annual return gives a projected ₹2,41,908.55. Contributions total ₹2,08,000. The difference is ₹33,908.55 before tax. Change the return to zero. The value now equals the contributions.
2. **Save scenario** records a snapshot. Give it a descriptive name. Change the assumptions and save another to compare. Loading restores the inputs and projects from the current month. Removing a snapshot leaves the underlying savings plan unchanged.
3. **Deposits → Fixed deposit** uses an editable nominal rate. At ₹1,00,000, 6%, 12 months and quarterly compounding, the maturity value is ₹1,06,136.36. Check access in month 6. With reinvestment and no early closure, ₹0 is accessible. Allow early closure at 4% and ₹1,02,010 becomes accessible under these assumptions.
4. **Portfolio** allows 100% split across cash, a deposit and a fund. Choose an example in the comparison table to copy its weights. Change the total to 99% to see validation. Compare value and the amount accessible by the purchase month.
5. **EMI** starts with a ₹2,00,000 purchase, ₹50,000 down and 24 instalments. Set the loan rate to zero. Each payment becomes ₹6,250 and the ₹1,500 upfront fee remains. Change the interest rate and inspect the principal and interest in each payment.

## Using an existing goal

The optional goal selector copies the goal's backed opening money, chosen deposit and months left when relevant. The EMI view copies the goal price, accessible savings and estimated monthly share with an editable down payment. Without enough history, enter monthly room manually. Review all copied values, particularly when several goals compete.

Opening money still locked today is left out. A future release does not automatically add money to the simulation. The planner protects the emergency reserve before calculating backed savings. Selecting a goal creates no new allocation. A scenario is an alternative use of the same money, so adding several scenario totals would overstate wealth.

## Calculation conventions

| Tool | Assumption |
| --- | --- |
| Goal planner | Only the starting pot grows. Future deposits earn zero. |
| Combined | Start with an opening balance, grow each previous balance, then add the new month-end payment. |
| Lump sum | Only the initial purchase grows. |
| SIP | Contribute at month end, starting with zero. |
| Step-up SIP | Increase the monthly instalment after every 12 payments. Round the new instalment to paise. |
| FD and RD | FD begins with one payment. RD adds each monthly instalment at the beginning of the month. Periodic payouts remain available in cash. |
| Portfolio | Apply the weights once. Assume zero growth on cash and reinvested deposit interest. No rebalancing or additional deposits. |
| EMI | Use a fixed nominal rate, monthly reducing balance, upfront fees and a final adjustment for rounding. Compare the largest payment with the stated monthly room. |

For an effective annual fund rate r expressed as a fraction, multiply the previous balance by (1 + r)^(1/12) before each new payment. Each fund contribution has its own lock. The downside repeats the calculation with the stressed fund rate. It is one possibility and losses could be larger.

For a nominal deposit rate r with k credits per year, the equivalent monthly factor is (1 + r/k)^(k/12). Partial periods follow that rule. Under early closure, reprice elapsed months at the entered reduced rate. Prior payouts are included in the total. The simulator assumes any excess payout is reconciled at closure. The model omits daily accrual conventions, missed instalment penalties and provider-specific rounding.

Each 1–5 year row models a separate term at unchanged assumptions. A custom term from 1 to 300 months appears alongside them. Access is measured before tax. If supplied, a flat illustrative tax applies to positive net gains at the end. The app does not calculate individual tax liability. Providers can use different terms and charging conventions.

## Rate information

| Label | Meaning |
| --- | --- |
| Published history | A dated reference, flagged stale after 90 days. The linked source may later change. |
| Curated example | An editable teaching example from Budget Buddy. The initial version is dated 28 December 2026. |
| Personal what-if | Inputs changed or loaded by the user. Shared references stay unchanged. |

The published deposit example uses the [SBI retail domestic term deposit table](https://sbi.bank.in/web/interest-rates/deposit-rates/retail-domestic-term-deposits) for the general public below ₹3 crore, effective 15 December 2025. Only the quoted rate is copied. Compounding and exit assumptions stay illustrative.

Historical per-unit values for SBI Nifty Index Fund Direct Growth come from its [October 2025 factsheet](https://www.sbimf.com/docs/default-source/scheme-factsheets/sbi-nifty-index-fund-factsheet-october-2025.pdf) and [December 2025 factsheet](https://www.sbimf.com/docs/default-source/scheme-factsheets/sbi-nifty-index-fund-factsheet-december-2025.pdf). The app never converts NAV levels into forecast returns.

No external data service or API key is required. The release ships static snapshots. Verify fresh terms with the provider. To compare modelling approaches, see the SEBI Investor [SIP calculator](https://investor.sebi.gov.in/calculators/sip_calculator.html) and [EMI calculator](https://investor.sebi.gov.in/calc/emi.html). Different deposit timing or rate definitions can give different results.
