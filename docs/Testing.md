# Verification

## Reproduce the checks

Run the frontend unit tests with `npm ci` and `npm test` from frontend. Run `npm run build` to check types and bundle the UI. Run `mvn test` from backend for isolated tests.

For integration tests, provide a separate PostgreSQL database dedicated to testing. Its name must end with _test. Give a dedicated test role permission to create tables in its public schema. Configure **BB_TEST_URL**, **BB_TEST_USERNAME** and **BB_TEST_PASSWORD** in the test shell. Use the JDBC URL format jdbc:postgresql://127.0.0.1:5432/budgetbuddy_test. Do not use a production or shared database. Run `mvn test` again. When no eligible test URL is present the database-backed class is skipped. Check the skipped count.

Start the packaged application with DB_URL, DB_USERNAME and DB_PASSWORD set to the test database credentials, and COOKIE_SECURE=false only on loopback HTTP. From frontend run the following commands.

```sh
npx playwright install chromium
npm run test:e2e
```

The browser suite uses port 8080 on the same machine. If you already have a compatible Chromium executable, set CHROMIUM_PATH to that path instead of installing a browser. Tests use random fictional addresses and add rows to the disposable database. A single process enforces throttles, so restart the local service if repeated test runs trip a limit.

## Coverage

| Layer | Checks |
| --- | --- |
| Calculations | Motorcycle scenario, cash withdrawal, reached and unreachable goals, investment timeline, minimum deposit, expense category isolation, spending history |
| Java units | Separate throttle buckets, email canonicalisation and multibyte password limit |
| HTTP and PostgreSQL | Missing CSRF, invalid registration, duplicate registration, hashed credentials, cookie flags, session ID rotation, logout, five-failure limit |
| Data isolation | Separate users and workspaces, foreign account rejection, read-only role, negative values, fractions smaller than a paisa, replay protection, persistence |
| UI | Entry into and exit from the sample, planner, registration, sign-in, salary and expense entry, search, refresh, mobile layout and sign-out |

## Limits of this check

The local HTTP suite deliberately permits loopback cookies without TLS. A public deployment must check HTTPS, the Secure cookie flag, forwarding behaviour and origin boundaries afresh. Device emulation only checks a viewport in Chromium. Check real devices, screen readers and other browsers before release.

## Phase 1 verification record

The local build passed seven frontend calculation tests, five Java tests including the PostgreSQL HTTP suite, and two browser journeys. A fresh copy passed npm ci, the TypeScript check, the Vite build and the seven tests. The browser checked the compiled application served by Spring Boot on loopback at a 1440-pixel desktop width and a 390-pixel phone width in Chromium.

The browser test credited ₹30,000 to Bank and spent ₹500.25 from Cash. It verified ₹29,499.75 in monthly savings after a reload and another sign-in. The test intentionally left the Cash account negative to show how an unrecorded opening balance affects the ledger.

The Java tests ran on JDK 21 against PostgreSQL 17 with a fresh database and the restricted application role created by scripts/init-db.sh. A duplicate-signup test intentionally triggers the database uniqueness constraint. Sign-in, session rotation, workspace isolation, blocked cross-account writes and a single posting on retry were checked over HTTP. There were no application exceptions in the final browser run.

The Compose configuration and shell syntax were checked. The SQL initialization ran against PostgreSQL. Docker Engine and Windows were not available for a full test of the Docker and Windows launchers. No public hosting or cloud accounts are involved in this build.

## Phase 2 verification record

The local build passed eight frontend tests, eight Java tests (two units and six HTTP tests with PostgreSQL) and three Chromium journeys. The Java service served the compiled frontend on loopback. The checks used JDK 21, PostgreSQL 17 and synthetic accounts.

- In the sample calculation, ₹50,000 of income and ₹35,000 of expenses leave ₹15,000. A ₹5,000 withdrawal leaves savings unchanged. A ₹500 cash purchase then reduces savings to ₹14,500.
- Transferring ₹5,000 out of ₹30,000 leaves ₹25,000 in Bank and ₹5,000 in Cash. Savings stay unchanged. The browser replayed the same request and reloaded the page. The withdrawal appeared once. A failed edit leaves both balances intact.
- A custom Canteen limit of ₹500 warns at ₹410 and shows a ₹25 overrun after an edit to ₹525. A ₹150 refund leaves ₹125 available. A reversed withdrawal and the earlier version of the purchase remain searchable.
- The API tests cover both category and overall limits, a leap day, over-refunds, linked reversals, stale balance adjustments and denied access from another account.
- Desktop and 390-pixel mobile views were checked for horizontal overflow. Windows and Docker launchers were not run in this environment.

### Upgrade fixture

From the project root, run the following with a disposable local test database and a test role allowed to create a schema. Configure the connection through your usual PostgreSQL client settings.

```sh
psql -X -d budgetbuddy_test -f scripts/test-upgrade.sql
```

The script creates a temporary test schema inside a transaction, installs V1 and V2, inserts a fictional ₹500.25 expense dated 29 February 2024, applies V3 through V7, checks the original date, amount and refund eligibility and confirms the new plan table is empty, then rolls back the fixture. The expected last line is ROLLBACK.

## Phase 3 checks

- The calculation suite checks the ₹2 lakh case, ₹1 below each tested minimum and the month before the first successful deposit. It also covers negative growth, zero progress, an already-funded target, month 600, locked funds, invalid dates, a missed payment, an income drop, a bill and inflation.
- History checks retain a negative month, handle missing data, require three recorded months and preserve the original surplus after excluding an event.
- The PostgreSQL HTTP test checks preview isolation, ownership, read-only roles, stale revisions, invalid targets and deadlines, insufficient funds, a decline in backing after spending and two goals competing for the same monthly surplus.
- The Chromium planner journey starts with an empty account, loads six fictional historical months plus current income, changes the rate and deadline, saves and reloads, tests a temporary interruption, excludes and restores one event and changes priorities at a 390-pixel viewport width.

See [Phase 3](Phase-3.md) for the steps and arithmetic. The Windows and Docker launchers require separate verification.

## Phase 4 verification record

The local build passed eight frontend calculation checks, 21 Java tests including eight HTTP tests on PostgreSQL, and five browser journeys. The migration fixture also completed with rollback. Tests use fictional accounts only.

- InvestmentMathTest checks combined growth, lock periods, loss, tax, missing rates, zero growth, payout timing, early closure, step-up timing, portfolio weights and loan reconciliation.
- WorkspaceTest verifies a preview does not save anything. It checks that another workspace cannot read or remove snapshots and that a viewer cannot save. The investment test starts in a separate application context to avoid exhausting a shared test IP registration limit. Production limits are unchanged.
- The Chromium suite checks all four investment tabs, scenario persistence, removal, selecting a dated reference, invalid weights and a 24-month zero-rate loan. It also copies two savings goals and checks that locked opening money is excluded. Desktop and 390-pixel mobile views use the compiled frontend served by Spring Boot.

The test environment used JDK 21 and PostgreSQL 17. The Windows and Docker launchers still need platform-specific verification.

## Phase 5 verification record

The local Java 21 and PostgreSQL 17 build passed all 41 checks. Eight frontend tests, 27 Java tests including ten PostgreSQL HTTP tests, and six Chromium journeys completed. The upgrade fixture retained the dated ₹500.25 entry through V6 before rolling back.

- Statement tests cover CSV, Excel values and formulas, malformed amounts, ambiguous date columns, label reuse, duplicates, rollback and permission checks.
- Report checks read both file formats and verify that ₹500 of expenses with a ₹125 refund and a separate reversed ₹700 expense produces ₹375 of net spending.
- The new browser journey previews and imports nine entries, blocks repeat imports, reviews a change, schedules and records an occurrence, checks opt-in comparisons and small-group suppression, and downloads both report formats. It covers desktop and mobile layouts.
- See [Phase 5](Phase-5.md) for the optional synthetic forecasting experiment. Windows launch and Docker Desktop still need separate platform verification.

## Phase 6 verification record

All 51 checks passed locally. The run included eight frontend tests, 36 Java tests including eleven PostgreSQL HTTP journeys and seven Chromium browser journeys. The migration fixture also completed and rolled back. The new release does not change any migrations.

- BuddyTest checks three language styles, paraphrase matching, unclear dates, units, invalid inputs, redaction, consent, network failure and untrusted model content. A temporary HTTP server on loopback tests the actual request and response adapter. It supplies controlled responses. No live language model or hosted API was used.
- WorkspaceTest checks CSRF, workspace isolation, viewer access, missing data, identical bilingual answers, multiple goals, priority, the ₹584 shortfall and the ₹7,693 alternative. It confirms no ledger or plan changes and checks a transaction note containing misleading instructions.
- The Chromium journey checks the English-only interface and calculator handoff.

Windows and Docker Desktop launchers require separate verification.

## Phase 7 verification record

The release suite covers eight frontend calculations, 39 Java tests including 14 PostgreSQL HTTP journeys, and 11 Chromium browser journeys. The upgrade fixture checks a pre-existing entry after all seven migrations. Use a disposable database when running integration checks.

- The access tests create separate logins. They cover the wrong invitation recipient, owner-only actions, token reuse, cancellation, expiration, role changes and revocation before reports and assistant requests. They verify that a shared expense survives removal and verified deletion of its author.
- Administrative tests grant and revoke a test user's site access directly in the disposable database. They check the activity log, announcements, sign-in unlocks and dated reference additions. A site administrator still cannot open an unrelated private workspace.
- Account tests cover password re-entry, private download, expired and consumed recovery links, existing session invalidation, confirmed removal and reuse of an email by a different account.
- The browser simulates a three-second startup and drops the response after the server accepts a payment. Retrying the unchanged form reuses the request identifier and leaves one entry after reload. The suite exercises keyboard focus, Escape and Shift+Tab, and two separate browser sessions on the same household.
- Offline checks inspect Cache Storage, verify the manifest icons and load the fictional demo with network access disabled. No API path was in the shell cache.
- A separate local axe-core 4.14.1 scan covered 14 desktop states with WCAG 2.0 and 2.1 A and AA rule tags. The checks included sign-in, overview, transaction dialog, household settings, personal settings, site administration, goals, investments, insights, Ask Buddy, budgets, categories, transaction history and the demo. The same states were checked for horizontal document overflow at 320 CSS pixels. Automated checks are partial and cannot certify accessibility.

Windows launch scripts, Docker Desktop, on-device installation and screen reader behaviour need separate platform checks. The [local walkthrough](Phase-7.md) explains test accounts and access.

## Version 1.0.0 release checks

The local release run passed 8 frontend tests, 39 Java tests with the PostgreSQL test database enabled (zero skipped) and 11 Chromium scenarios. The migration fixture ran against a disposable PostgreSQL 17 database. The static demo loaded at 1440 and 390 pixels, with no horizontal overflow at 390 pixels. Navigating the sample goals, investments and guided assistant made no API requests. These results cover the local full stack and the separate static build. Hosted account and session checks require a deployed API.

## Workspace refinements

Local checks passed for 8 frontend tests, 40 Java tests with a disposable PostgreSQL database, and 11 Chromium scenarios. Coverage includes eight-character signup and recovery, custom label order and removal, workspace isolation, keeping historical income, both sidebar sizes, language switching, optional simulated examples, and in-app confirmations. The local accessibility run scanned 17 states, including the confirmation dialog and both comparison views. Automated checks do not replace screen reader and real device testing.

## Purchase planning and monthly comparison

The calculation suite covers earmarked balances, loan interest and zero-rate EMIs, a missed-pay scenario, irregular bills and annual contribution increases. PostgreSQL checks cover separate workspaces, voluntary contribution and withdrawal, per-person spending, percentage of income and an immutable release tested with 29, 30 and 31 accounts. Browser journeys cover the English assistant, recovery after a simulated 503, phone-sized comparisons, opt-in controls and a medical or income shock in Money planner.

## Account password and guided planning

- The PostgreSQL integration test starts two sessions, creates a recovery link and records a transaction. It rejects a wrong current password, reuse of the same password and invalid new lengths. A successful change invalidates both sessions, the recovery link and the previous password. Signing in with the new password retains the transaction.
- Chromium checks mismatched confirmation, changing the password from Settings, signing back in and using the replacement password for a verified action on a disposable account.
- The sample planner starts with the five-month laptop example. Choosing a phone recalculates the wait to two months. The test opens the explanation and a Savings goals example. The phone-width journey checks emergency cover, annual bills and a three-month pay interruption.
