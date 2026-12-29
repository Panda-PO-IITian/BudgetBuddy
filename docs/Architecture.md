# How the first release works

## One origin, two distinct modes

The compiled frontend and the API share one address. A cookie identifies the session. Client code does not keep authentication tokens in web storage. A direct visit to #demo skips the session lookup, loads a separate React module and uses only synthetic in-memory records. Leaving the sample repeats the server session check.

## Request path

1. React reads the currently authenticated session. Registration, sign-in, sign-out and financial writes first request a masked CSRF token and send it in X-CSRF-TOKEN. Form login uses a URL-encoded body. Application writes use JSON.
2. The server validates names, email identifiers, passwords, categories and amounts. It canonicalises the email and hashes the password with BCrypt at cost 12. The 72-byte cap also applies when signing in.
3. Registration inserts one user, one workspace, an owner membership and two accounts together. The member entity uses JPA. Transactional JDBC handles linked records and reporting queries in the same database.
4. Spring Security rotates the session ID on authentication. The session expires after 30 minutes of inactivity. Logout invalidates the session. A bounded process-local guard limits repeated sign-in and registration attempts.
5. For every ledger request the server looks up membership from the authenticated user. Unknown workspaces return 404. Viewers cannot post. An account must belong to the same workspace as the entry.
6. The server writes an entry and a signed posting atomically. A positive request amount is stored with the sign determined by its type. SQL parameters keep account data separate from the query. Reusing an idempotency key with the same payload returns the original entry. A different payload under that key returns 409.
7. Dashboard queries run against one consistent snapshot. Balances use all active postings. The summary uses the chosen month in India. Amounts use BigDecimal and NUMERIC(19,2) and are returned as decimal strings. The frontend formats totals and computes only the displayed percentage.

## Routes

The base path is `/api/v1`. The application only accepts authenticated access to private data.

| Method | Path | Successful result |
| --- | --- | --- |
| GET | /csrf | Masked token for the current session |
| POST | /register | 201 after creating the workspace |
| POST | /session | 204 after checking email and password |
| GET | /session | User profile and memberships |
| POST | /logout | 204 after clearing the session |
| GET | /workspaces/{id}/overview | Balances and this month's entries |
| POST | /workspaces/{id}/entries | 201 for a new entry or 200 for a replay |
| POST | /workspaces/{id}/entries/{entryId}/reversals | Reverse an active transaction with a reason |
| POST | /workspaces/{id}/labels | Create an expense category or income source |
| POST | /workspaces/{id}/labels/remove | Remove a custom choice while keeping transaction history |
| POST | /workspaces/{id}/budgets | Set or remove a monthly limit |

The overview supports an optional ?month=YYYY-MM parameter. It returns active and reversed entries, budgets, labels and current balances. History filters apply to the selected month.

For an entry, supply an Idempotency-Key header containing a fresh UUID. A retry of the same action must send the original key. The body uses accountId, kind, amount, category, optional note and optional postedOn in YYYY-MM-DD format. Without a date, the Indian calendar day on the server applies. Dates cannot be in the future. New entry requests store a JSON copy of their payload for retry checks. Requests with a Phase 1 key are rejected because the old payload is unavailable.

| Kind | Additional rule |
| --- | --- |
| INCOME or EXPENSE | Use an existing category or source. To edit, include replaces with the previous ID. |
| TRANSFER | Provide a distinct destinationId. The server writes two opposite postings. An edit replaces both together. |
| REFUND | Provide refundOf. Use the original spending category and a date on or after the purchase. |
| ADJUSTMENT | Provide expectedBalance, actualBalance and a reason in note, with no amount. The server computes the difference and checks that the submitted starting balance is current. |

Submit a label as kind plus name. A budget uses month, category, cap and warnAt, an integer percentage. An empty category targets all expenses. Supply remove=true with the month, category and warnAt to clear the limit. Budget states are computed from active net spending. They clear automatically if the total drops below the threshold.

## Tables

- app_user holds the login identifier, display name and password hash.
- membership links each user to a workspace with OWNER, EDITOR or VIEWER. Registration grants ownership only of the newly created workspace.
- account stores Cash and Bank. Compound keys on posting and its parent tables prevent cross-workspace account links.
- ledger_entry holds category, kind, date, note, author and a retry key. posting holds the signed amount. The ledger_history view combines both postings of a transfer into one row. Reversed entries stay available for inspection. Reversals correct the original month. Refunds affect the refund month.
- custom_label and monthly_budget are scoped to the workspace. Membership checks and a transaction-scoped workspace lock precede financial writes. Foreign keys include the workspace on replacement, refund and posting links.

Only the first workspace is displayed in this version. There is no public endpoint for adding a member or editing roles. All credentials come from the environment.

## Savings plans

The following routes live under `/api/v1/workspaces/{workspaceId}/planner`. The server checks membership on every request. POST calls need the existing session and CSRF token.

| Request | Behaviour |
| --- | --- |
| GET | Load the latest revision or an empty plan and recalculate from the current ledger. |
| POST /preview | Accept a plan and optional stress scenario. Return the live comparison without writing to either plans or accounts. |
| POST | Validate the full ordered plan, compare its revision, check available balances and append one revision. Viewers cannot save. |

The planner does not change account balances. Each revision stores the shared deductions, goal order, deadlines, rates, declared opening amounts, exclusions, as-of date, formula identifier, saving user and numerical evidence. Removing a goal removes it from the current revision. Earlier revisions remain in the local database. A retry with an older revision returns a conflict. Reload the current plan after a conflict.

Reads use a repeatable snapshot. Saving uses the ledger's workspace lock to serialize against spending and other goal changes. Only active income, expenses and refunds in the previous six completed Indian calendar months supply the history. Reconciliation and transfers still affect the current balances used for funding checks. Missing or reversed exclusions have no effect on later reads. Changing the dashboard's historical month does not move the planner's clock.

### Opening-only formula v1

For month m, grow the opening principal P by the effective annual factor (1 + rate/100) raised to m/12. Whole years use decimal powers and any remaining fraction uses StrictMath.pow. Round the resulting pot and any inflated target to paise. Treat the opening amount as inaccessible before its release month. Add m deposits without growth.

The first month that covers the target determines the finish, starting at zero and stopping at 600. For a fixed deadline, subtract accessible opening funds from the target and divide the positive remainder by the number of deposits, rounding up to whole rupees. A missed month removes one payment slot. A one-time bill consumes deposits before they count. A monthly income loss reduces the chosen deposit, floored at zero. No positive gap can be funded with zero remaining deposit slots.

The behaviour estimate floors the mean adjusted surplus less the shared monthly commitments at zero and rounds down to whole rupees. The first goal receives up to its required payment, followed by the next goal from the remainder. A decline in current funds reduces the opening amounts available to this estimate in reverse priority order. The manual calculation retains the user's inputs so the differences remain visible. The estimate is rule-based and cannot infer missing transactions.

## Investment comparisons

All investment endpoints start with `/api/v1/workspaces/{workspaceId}/investments`. The InvestmentApi controller checks the authenticated membership. Only editors and owners may save and remove. Preview requests are read-only. InvestmentMath runs the same calculation for preview and save. The client cannot submit an authoritative outcome.

| Request | Operation |
| --- | --- |
| GET /sources | Read published historical observations, source links, effective dates, check dates and staleness. |
| POST /preview | Validate the instrument, amounts, term and risk assumptions, then return a projection or repayment schedule. |
| GET | List saved comparisons within the workspace. |
| POST | Recalculate, then save an independent snapshot under a workspace lock. |
| POST /{id}/remove | Remove that saved snapshot only if it belongs to this workspace. |

V5 adds investment_reference and investment_example. The first holds dated observations. Append new observations using new migrations. The second stores the date, author, model version, inputs and calculated outcome. A workspace can keep 20 comparisons. Loading an example reuses its inputs at the current date. Saving again creates a separate snapshot. The application never needs a bank password, stockbroker token or external API key.

The model uses BigDecimal amounts and decimal arithmetic. Fractional monthly factors use StrictMath.pow. End values round to paise. EMI rounds monthly interest and payment, then clears the rest of the principal on the last payment. The optional flat tax affects end values. The amount available at the chosen date is a separate gross measure. The app uses whole months and does not replicate a particular provider's day-count rules.

The initial examples and portfolio weights are versioned in the source. For changes to assumptions, update the example history, dated release notes and regression fixtures together. Change the formula identifier when the calculation contract changes. Historical NAV observations are context only.

### Example history

| Version | Date | Defaults |
| --- | --- | --- |
| investment-v1 | 28 Dec 2026 | ₹1 lakh opening, ₹3,000 monthly, 36 months, 7% illustrative fund growth, −10% stress, 6% nominal deposit with quarterly credits, 0% tax. EMI starts at ₹2 lakh price, ₹50,000 down, 10% over 24 months and ₹1,500 upfront fees. |

See the [worked comparisons](Phase-4.md) for timing, calculation boundaries and published sources.

## Phase 5 data flow

All routes below are relative to `/api/v1/workspaces/{workspaceId}`. The server checks workspace membership. Import, recurring changes and marking a category as expected require write access. All POST requests use the existing CSRF protection.

| Routes | Behaviour |
| --- | --- |
| POST /imports/preview and /imports/confirm | Parse a bounded multipart file against one account. Confirmation recomputes candidates and posts accepted entries in one transaction. |
| GET and POST /recurring, POST /recurring/{id} | List, schedule or resolve items. Recording a payment uses the same ledger path as manual entry. |
| GET /trends and POST /trends/review | Compute history from ledger_history and store an expected change by category, workspace and month. |
| POST /comparison | Compare the last completed month with a simulated group or a released community snapshot. |
| POST /community | Add or withdraw this month’s optional contribution from a personal workspace. |
| GET /reports | Derive a monthly or calendar-year report. Render PDF with PDFBox and local Inter fonts, or XLSX with Apache POI. |

V6 adds import_marker for source references and matching details, label_rule for remembered categories, recurring_item for schedules, recurring_resolution for occurrence decisions and trend_review for expected changes. Posting an import stores its normalized description, optional reference, date and signed amount alongside the linked entry. The application does not persist a copy of the uploaded file. Reports are generated on request. V9 stores explicit monthly contributions in community_sample and frozen group statistics in community_release.

The [Phase 5 walkthrough](Phase-5.md) covers the forecast, grouping rules, aggregation and the optional research script.

## Phase 6 question path

The signed-in interface uses GET and POST on `/api/v1/workspaces/{workspaceId}/buddy`. GET checks membership and reports whether optional tip selection is configured. POST uses the session and CSRF token. The per-user in-memory limit is 90 questions per 15 minutes. Membership is verified for each calculation inside a read-only PostgreSQL transaction at repeatable-read isolation. Viewers receive the same read-only calculations. No new table or chat log is created.

1. BuddyLanguage normalizes Devanagari digits and uses bilingual patterns to route known questions. A small nearest-neighbour classifier compares character trigrams with hand-written examples for additional paraphrases. It requires a Dice similarity of at least 0.64 and a margin of 0.12 over the next class. These are heuristic thresholds. Unknown or ambiguous requests can be rephrased.
2. Buddy calls Ledger.overview, Insights.summarize, Insights.trends, Planner.read, GoalMath.project or InvestmentMath.simulate. Saved plans and actual balances are read within the authorized workspace. There is no path from the question to a database command or a ledger mutation. Free-text transaction notes never become model input.
3. The server returns a bounded type of answer, bilingual text, units and exact decimal strings. The UI maps view identifiers to local controls. There is no HTML interpretation or model-supplied destination. FD and SIP values can populate an unsaved calculator scenario.
4. BuddyGuide runs after the calculation transaction. Only explicit consent and a configured model allow a loopback call. The model receives a fixed topic and approved tips. Server validation requires a single exact identifier from the choices for that topic. Rejected responses never reach the UI. A fallback tip remains available without the model.

The [Phase 6 walkthrough](Phase-6.md) documents recognized question formats and limitations.

## Phase 7 access boundaries

Flyway V7 preserves existing workspaces as personal. A new household gets its own owner membership, Bank and Cash. The frontend remounts workspace components on a switch so unsaved forms and previously loaded private data cannot carry over. Invite creation requires the household owner. The recipient must supply the code while signed in with the designated email. The server stores a digest, checks expiration and consumes the invitation in the same transaction as membership creation. The household permission history is separate from the financial ledger and from site administration events.

| API path under /api/v1 | Authority and effect |
| --- | --- |
| POST /households | Signed-in account creates a separate household. |
| GET /households/{id} | Members see display names and roles. Owners also see pending invitations and recent access events. |
| POST /households/{id}/invite and /cancel/{inviteId} | Owner creates a seven-day invitation or cancels a pending one. |
| POST /households/preview and /households/join | Check the recipient and display the role, then consume the code on acceptance. |
| POST /households/{id}/members/{userId} | Owner edits or removes a non-owner. Members can remove themselves except for the owner. |
| GET /site | Current administrator flag and active announcement. |
| GET /site/events and POST /site/notice, /site/rate, /site/unlock | The site grant is checked on every operation. The log contains no financial ledger entries. |
| POST /account/export, /account/delete, /account/recovery | Verify the current password. Export only current workspaces, remove the account with confirmation or issue a recovery link. |
| POST /recover | Require CSRF and a single-use credential. Rotate the authenticated identity version on reset. |

Session checks bind the user ID and authentication version to the authenticated principal. A stale cookie cannot regain access when an email is reused. The application retains a nameless, non-login author record when foreign keys from other households require it. Site grants do not confer workspace membership.

The production build generates a service worker from a fixed list of public file types and the bundled sample. It fetches these without session credentials. The worker ignores writes, query strings, other origins and paths outside that list, including every API route. Its version derives from the bundled files. Activation deletes older Budget Buddy caches. Changes in browser storage, operating system installation, older clients and network conditions should also be checked on the deployment target.

## Custom labels and account preferences

Flyway V8 copies older custom transaction categories into the active label list once. The active list is stored separately from ledger history. Removal requires write access and is blocked for active schedules and current category budgets. Edits can retain the label originally recorded. Import suggestions only use active labels. Built-in options stay available and Other comes last.

The desktop sidebar is fixed. Only the small-screen drawer can be toggled. Ask Buddy shows English answers. Personal month comparisons are the default. See the [comparison data model](Phase-5.md#compare-and-export) for participation and release rules.
