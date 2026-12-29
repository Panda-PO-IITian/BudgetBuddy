# Budget Buddy

[Open the interactive demo](https://budgetbuddy-india.vercel.app/#demo) · [Setup and deployment](docs/Deployment.md) · [Test report](docs/Testing.md) · [Project walkthrough](docs/Walkthrough.md)

**How much should I save each month for a ₹2 lakh motorcycle if I already have ₹1 lakh?** Budget Buddy compares a deadline with recent spending and shows how a return on the money already saved changes the plan. Record cash and bank transactions in INR, set budgets, and explore investment scenarios without changing the ledger.

![Budget Buddy sample dashboard showing savings, category totals and a motorcycle goal](docs/media/dashboard.webp)

The public demo opens a fictional household budget and resets on reload. Open the [full application](https://budgetbuddy-india.vercel.app/) for persistent accounts, shared household ledgers, imports, reports and Ask Buddy. The first sign-in after inactivity may take longer while the free server starts. Use fictional financial details and unique test passwords.

| Personal workspace | Sample dashboard |
| --- | --- |
| Sign up with a display name, email identifier and password. Start with empty Cash and Bank accounts. | Explore six fictional months without an account. |
| Record dated income, expenses, cash transfers and refunds. Set budgets, reconcile balances and search history. | Edit income, spending, transfers, categories and budgets. Try Money planner, Insights, monthly CSV exports and typed questions about the sample. |
| PostgreSQL keeps records after signing out. The browser holds an HTTP-only session cookie. | Reloading discards changes. No sample entries are sent to the ledger API. |

## Architecture

```mermaid
flowchart LR
  UI[React and TypeScript] -->|Sample mode| Demo[In-memory examples]
  UI -->|Full mode · same-origin API| API[Spring Boot and Spring Security]
  API --> Planning[Goal and investment calculations]
  API --> Ledger[Workspace and ledger services]
  Ledger --> DB[(PostgreSQL)]
  Flyway[Flyway migrations] --> DB
```

## Accounts and households

To change your password, open **Settings → My account → Change password**. Enter your current password and the new password twice, then select **Update password**. Sign in again on each device. Previous recovery links expire and your records stay in place. You can create a fresh recovery link from My account.

Open **Settings → Households** to create a separate family ledger or accept a single-use invitation. **My account** includes private export, a 24-hour recovery link and verified deletion. **Site admin** is available only to accounts explicitly granted access by the database operator.

The compiled app can be installed in supported browsers. The fictional demo remains available offline after the first successful online load. Personal and household data require a connection. Follow the [Phase 7 walkthrough](docs/Phase-7.md) for permissions, administrator setup, installation and safe retries.

## Returning after inactivity

The sign-in form and sample dashboard load independently of the Java service. During a cold start you can enter your details while the app checks your session or use the [interactive sample](https://budgetbuddy-india.vercel.app/#demo). Session and data reads retry transient failures for about 75 seconds. The client never retries passwords or ledger changes automatically. Reconnection refreshes balances. An expired session requires sign-in.

The installed app checks for updates on return and offers a refresh when a newer version is ready. Save open drafts before refreshing. Only the public interface and sample assets are cached. Personal balances and transactions require a connection.

## Workspace controls

Open **See example** below a page title for a short walkthrough. For instance, Transactions explains how to record a cash withdrawal without counting it as an expense.

The sidebar stays visible on desktop. On screens up to 1,040 CSS pixels wide, use the menu button to open it and the × to close it. In Categories, the × on a custom label removes it from new transactions while preserving past entries. Stop an active schedule or remove the current monthly limit using that label first. Built-in categories stay available, with Other at the end.

## Ask Buddy

Ask Buddy now uses English throughout the app and the public demo.

Sign in and ask “FD ₹1 lakh at 7% for 1 year”. Open the prefilled investment calculator to change the assumptions.

The assistant reads the signed-in workspace. It can explain monthly spending, category totals, budgets, savings goals, spending forecasts and FD or SIP examples. It has no write tools. It works locally without an API key. The [Ask Buddy walkthrough](docs/Phase-6.md) covers the bike example, supported questions, privacy, the optional local model and testing.

## Imports and reports

Sign in, open **Insights → Import** and download **Sample CSV**. Choose **Bank**, preview the file and check the nine selected transactions. One repeated grocery purchase is blocked. Confirm the import, then try the same file again. No additional transactions should be selected.

Open **Trends** for monthly changes and spending estimates, **Recurring** for reminders and **Reports** for PDF and Excel downloads.

### Compare and plan

**Insights → Compare → My spending** compares two months in your workspace. Pick From and To to see each category’s spending after refunds and the change in rupees. Months without entries are flagged. The demo uses only its own editable sample data.

Follow Asha Mehta’s fictional July–December budget in the demo. September’s hospital visit pushes spending ₹1,500 above income. Compare November and December to see shopping fall by ₹8,000 and education rise by ₹4,000. Overall spending falls by ₹7,000. December’s ATM withdrawal moves money between accounts without counting as spending.

In the [demo](https://budgetbuddy-india.vercel.app/#demo), open **Money planner** and try the ₹75,000 laptop. The sample has ₹1,01,500 in cash and bank accounts and ₹1,00,000 reserved for a goal. With ₹1,500 available and ₹15,000 saved each month, the remaining ₹73,500 takes five months. Select the ₹25,000 phone to see the estimate drop to two months. Open **How did we calculate this?** to see the steps.

**Money planner** tests a purchase against Cash and Bank, emergency cover, saved goals and upcoming bills. Compare cash, saving with or without growth, full EMI and partial financing. Combine changes to income, costs, returns, medical expenses and annual SIP increases. These temporary scenarios reset on leaving. In **Savings goals**, calculate a reserve from 3, 6, 9 or 12 months of essentials and save it with your plan.

## Investment planning

Open **Investments** in the signed-in workspace. Explore fixed and recurring deposits, fund contribution methods, portfolio mixes or a purchase financed by EMI. Choose a saved goal to copy relevant inputs into an independent projection. Changing rates, saving or removing a scenario never posts transactions or modifies goals.

Try the [investment walkthrough](docs/Phase-4.md). The app includes dated historical references and editable examples. It has no live rate feed, trade execution or personalised product recommendations.

## Savings goals

Open **Savings goals** after signing in to plan a purchase from your own ledger. Compare deposits for a deadline, estimate a finish date and test an interruption. The [motorcycle walkthrough](docs/Phase-3.md) explains the ₹584 difference, balance checks and monthly priorities.

## Transactions and budgets

Read the [five-minute walkthrough](docs/Phase-2.md) for a cash withdrawal, an edited lunch purchase, a partial refund and two budget limits. Try these in a private test account. The sample dashboard is a separate planner demonstration.

**Upgrading locally from Phases 1–6** — Stop the old app first. Back up your database and keep its credentials. Retain your original local .env and the same Docker project and volume, or point the Java service to the existing database. Start the new version. Flyway applies any missing migrations through V8 once. Existing workspaces remain personal. Never run the old version against the upgraded database. Older builds do not understand the full schema.

## Run locally

### Docker Desktop

Install Docker Desktop with Compose v2 and start the engine. Extract the entire archive. The first build needs internet access to download dependencies.

- **Windows** — Double-click `Start-BudgetBuddy.cmd` or run it from the extracted directory. It launches the app and opens the browser once the server responds.
- **macOS or Linux** — With OpenSSL installed, run `sh start.sh` from this directory.

Open [Budget Buddy](http://127.0.0.1:8080/) or [the sample dashboard](http://127.0.0.1:8080/#demo). The app is bound to the local computer. The scripts generate two random database passwords in a private local `.env` on first launch. Keep that file with this installation. Its credentials must match the existing PostgreSQL volume. Never commit or share it.

Use `docker compose logs --tail 60 app` to check startup. Run `docker compose down` to stop the services and retain the named volume. Running the start script again reuses the volume. Avoid deleting the volume or replacing the credentials if you need those records.

### Java and PostgreSQL

Use JDK 21, Maven 3.9, Node.js 24 with npm, and PostgreSQL 17. Prepare an empty database owned by a dedicated, non-superuser application role. Keep the database on loopback. Set these environment variables in the shell that will start Java.

| Name | Value |
| --- | --- |
| DB_URL | jdbc:postgresql://127.0.0.1:5432/budgetbuddy |
| DB_USERNAME | Your local application role |
| DB_PASSWORD | Your local application password |
| COOKIE_SECURE | false for loopback HTTP only. The application default is true. |
| PORT | Optional, defaults to 8080 |

From the project root, run each line in order.

```sh
cd frontend
npm ci
npm test
npm run build
cd ../backend
mvn clean package
java -jar target/budgetbuddy-1.0.0.jar
```

The Maven build copies the compiled React frontend from the adjacent frontend directory. Flyway applies migrations at startup. For UI development run `npm run dev` in another terminal inside frontend. Vite serves the app on 127.0.0.1 port 5173 and proxies API requests to port 8080.

## Three-minute walkthrough

1. Choose **Create account**. Use a fictional email such as anya@example.org and a unique password with at least 8 characters, up to 72 UTF-8 bytes. Sign in. No sign-up email is sent.
2. Enter ₹30,000 of salary into Bank. Record a ₹5,000 cash income and a ₹500.25 cash food expense. Cash is ₹4,499.75. Net savings are ₹34,499.75. Balances can be negative when past funds have not been recorded.
3. Search for the expense, reload, then sign out and back in. Create a second test user and check that both accounts start at zero.
4. In the second account open **Savings goals** and choose **Try the motorcycle example**. Check the preview warning, then discard it. Sign out and choose **Explore sample dashboard**. Choose **Savings goals**. For ₹2 lakh with ₹1 lakh saved and a 12-month deadline, compare ₹8,334 monthly at 0% with ₹7,750 if the opening amount earns an illustrative 7%. The result excludes taxes and fees. The sample is an arithmetic illustration.
5. Choose **Exit sample** to return. Entering the sample keeps a signed-in session active. On shared devices, sign out of the private workspace before leaving.

## Technical guide

- [The request path and access model](docs/Architecture.md)
- [Verification and repeatable tests](docs/Testing.md)
- [Project walkthrough](docs/Walkthrough.md)

The application uses React, TypeScript, Vite, Tailwind utilities, CSS, Java 21, Spring Boot, Spring Security, Spring Data JPA, JDBC, Flyway and PostgreSQL. Dashboard art is local SVG. Third-party font and icon notices are in frontend/licenses.

## Limits

Private workspaces support Cash and Bank in INR. Imports require confirmation. Scheduled entries require a manual action. Reminders are inside the app. Spending estimates use past entries. Keep test statements and private exports outside the project. There is no bank sync, email delivery or mailbox verification. Share invitation codes privately and store recovery links securely. The demo uses the same Ask Buddy screen with local, rule-based answers about six sample months, budget limits, balances and goal timelines. Sign in for the full set of calculations and forecasts.

Sessions and sign-in limits are local to one Java process. Restarting the server signs users out. Use a reviewed HTTPS setup, persistent abuse controls, verified mailbox recovery, stronger operational controls and a tested backup process before handling personal data.
