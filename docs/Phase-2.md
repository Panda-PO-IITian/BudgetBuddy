# Phase 2 · Household money tracking

## Five-minute demonstration

Use the signed-in personal workspace with a fresh fictional account. The separate sample dashboard resets on reload.

1. Under **Current balances**, reconcile Bank to ₹30,000 and Cash to ₹2,000. Give each the reason “Opening balance”. Total available money is ₹32,000. Monthly savings remain ₹0 because opening balances are money you already had.
2. Under **Categories**, create the expense category “Canteen” and the income source “Tutoring”. These are personal labels. Each list also has a separate Other option.
3. In **Budgets**, add a Canteen limit of ₹500 with an 80% warning. Add a separate overall limit of ₹2,000. The overall limit covers all expenses, including Canteen. The two limits are never added together.
4. Under **Add transaction**, choose Transfer. Move ₹5,000 from Bank to Cash. The balances become ₹25,000 and ₹7,000. No spending is recorded.
5. Record a ₹410 cash expense for Canteen with the note “Lunch”. The alert shows ₹90 left. Select Lunch and edit it to ₹525. The alert now shows ₹25 over. Look in Transactions under Reversed to see the earlier ₹410 record.
6. Select the active Lunch and record a partial ₹150 refund to Cash. Canteen spending becomes ₹375, leaving ₹125. The warning clears automatically. Cash is ₹6,625, Bank is ₹25,000 and the combined balance is ₹31,625.
7. Enter ₹1,000 of tutoring income in Bank. The month's net savings are now ₹625. Reload and check that the results persist.

## How to use the controls

- Select a month at the top to view its history or budgets. New entries default to today or the last day of a past month. The date on the form is the posting date. A saved entry takes you to its month.
- Current account balances always include all months. Search and filters apply to the selected month. Either account filter matches a transfer. Search accepts descriptions, amounts, IDs and dates in YYYY-MM-DD format.
- An expense or income can be edited within its type. Transfer edits replace both movements. For another type, reverse and re-enter. Reversal requires a reason and keeps the old record available in history.
- Record refunds from the original expense. Multiple partial refunds are allowed up to the purchase amount. A refund reduces spending during its posting month, which may make that month's net expenses negative. Reverse linked refunds before changing the purchase.
- For each month, set an overall limit or individual category limits. Alerts are shown inside the app only. The default warning is 80%. Reaching the limit and exceeding it are separate states. A zero limit flags any positive net spending. Editing or removing a budget leaves all transactions unchanged.
- Reconciliation posts only the difference between a current balance and a counted amount. Both upward and downward adjustments require a reason. Use this for missing opening balances or unexplained differences. Record known spending as expenses so the planner can learn from it.
- Labels can be added, but cannot yet be renamed or deleted. Limits are month-specific. Account balances may go negative. There are no automatic imports, recurring transactions or bank connections in this phase.

## Explain it in an interview

An entry records one event, and its postings explain which balances changed. A transfer creates two signed postings in the same database transaction. If either fails, neither commits. Dashboard spending includes active expenses less refunds. It excludes transfers, opening adjustments and reversed entries.

An edit marks the original entry as reversed and writes a new entry linked to it. Both operations commit together. A failed replacement preserves the previous total. Workspace membership controls access. A workspace lock serializes competing updates, and a request key keeps retries from creating duplicate entries. Balances and thresholds use decimal arithmetic in Java and PostgreSQL.
