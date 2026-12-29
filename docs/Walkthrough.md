# Questions to explain in an interview

## What have you built so far?

I built a personal workspace backed by PostgreSQL. Each user has separate cash and bank accounts. I also built a sample dashboard that lets someone experiment with savings projections without entering real data.

## Where does a ₹500 expense go?

1. The React form sends an amount, category, account ID and a retry key.
2. Spring Security checks the session and CSRF token. The application checks membership, access level and account ownership.
3. A database transaction writes the description and a negative ₹500 posting. If either insert fails, both roll back.
4. The dashboard requests updated totals. Cash falls by ₹500 and spending rises by ₹500. Repeating the request with the same key does not record it twice.

## Why have both an entry and a posting?

The entry explains what happened. The posting explains which account changed. An ATM withdrawal uses two postings, minus ₹5,000 in Bank and plus ₹5,000 in Cash. Overall wealth is unchanged. The private ledger records both movements atomically.

## How do you isolate two people?

Each request starts from the authenticated identity. The server resolves membership before querying a workspace. The database also requires each posting and its parent account to share a workspace ID. A random workspace ID alone never grants permission.

## How does the prototype predict savings?

The ideal contribution uses the target, opening amount and remaining months. The other estimate uses monthly surplus, including deficits, less a buffer. The sample uses arithmetic. A trained forecast would need an evaluation against future months and a simple baseline before it could replace that estimate.

## How does the planner decide what I can afford?

There are two independent questions. The ideal plan computes the deposit required by a deadline, or the first month a chosen deposit reaches the price. The spending estimate checks how much the household has typically kept after expenses and monthly commitments. With less than three recorded months the app shows only the ideal calculation. The [worked example](Phase-3.md) explains why the two answers may differ.

## How does importing a file affect my savings?

A preview makes no ledger changes. Confirmation parses the file again and checks the selected rows against existing entries. A single failed selection cancels the whole import. A confirmed expense reduces savings. A transfer between your accounts leaves savings unchanged, so record transfers with the dedicated action. [Try the duplicate example](Phase-5.md).

## How can I explain Ask Buddy in an interview?

A question first passes through local intent recognition. For a budget question, Java checks workspace membership, resolves the month and category, then calls the same function that powers Budgets. The response contains exact rupee amounts plus two sets of labels and explanations. Changing the language keeps the values. A model can optionally select an approved tip. It cannot supply figures, receive a bank statement or modify the ledger.

[Run the bilingual walkthrough](Phase-6.md) to demonstrate a deadline, a monthly shortfall and an alternative.

## What keeps a family account separate?

A household starts with a new workspace ID. The server verifies membership for each request. Its Cash and Bank accounts are separate from personal ones. The household owner manages membership, and a separate site grant controls operational tools. [Try the two-window exercise](Phase-7.md).

## Showing the project

Open the [interactive demo](https://budgetbuddy-india.vercel.app/). Start with monthly savings and the motorcycle goal. Change the deadline, compare the monthly requirement, and explain why an assumed return can change the result. Reload to reset the sample. Use the [full setup](Deployment.md) for private workspaces, statement imports and the bilingual assistant.
