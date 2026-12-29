# Ask Buddy

## A one-minute tour

1. Start the app, sign in with a fictional account and open **Ask Buddy** in the private workspace. The sample dashboard is separate.
2. Choose **Fixed deposit**. You can edit the example before sending it. Ask about a ₹1 lakh FD at 7% for one year. With quarterly compounding and no tax, the illustrative value is ₹1,07,185.90. The ₹7,185.90 gain is based on the supplied rate.
3. Switch to **हिंदी**. The same values remain on the page. Try “एफडी ₹१ लाख पर ७% से १ साल”. Choose **कैलकुलेटर खोलें** to open Investments with those values. Change the term and compare the result. Opening a scenario leaves the ledger untouched.
4. Return to Ask Buddy. Try an expense question before entering data. An empty month is labelled as missing history. Import the [fictional statement](Phase-5.md), then ask about November 2026. Net spending should be ₹8,800 and savings ₹31,200 if those are the only entries.
5. Try “Delete my expenses”. The assistant refuses to modify the ledger. Sign out on shared devices.

## Questions to try

| English | Hindi or Hinglish |
| --- | --- |
| How much did I spend on food last month? | पिछले महीने खाने पर कितना खर्च हुआ? |
| Show my savings for 2026-11 | २०२६-११ में कितनी बचत हुई? |
| How much of my food budget is left? | Mera Food budget kitna bacha? |
| Estimate my spending this month | इस महीने के खर्च का अनुमान बताएं |
| Can I buy Bike in 12 months at 0%? | क्या मैं Bike १२ महीने में ०% पर खरीद सकता हूँ? |
| What if I save ₹8,000 monthly for Bike? | अगर मैं Bike के लिए हर महीने ₹८,००० बचाऊँ? |
| SIP ₹5,000 at 8% for 3 years | एसआईपी ₹५,००० प्रति माह ८% से ३ साल |

English and Hindi use the same facts. Typing Devanagari selects Hindi automatically until you explicitly select a language. Hinglish recognition covers common phrases. Keep custom category and goal names as saved. The interface supports one current question, with follow-up buttons for ambiguous goals. It does not retain a conversation across pages.

### Your faculty's motorcycle example

Use the [saved-goal walkthrough](Phase-3.md) to create a ₹2,00,000 target, ₹1,00,000 backed savings and ₹7,750 monthly room. At 0% for 12 months the remaining ₹1,00,000 divided by 12 rounds up to ₹8,334. The monthly shortfall is ₹584. Thirteen months reduces the requirement to ₹7,693. At a hypothetical annual 7% on the opening savings only, the opening amount grows to ₹1,07,000 and the 12-month requirement becomes ₹7,750. Ask both versions and compare them. These scenarios change no saved values.

The goal estimate uses the current backed amount after reserves, any lock period, planned deposits and the saved growth rate unless the question changes the duration, rate or deposit. The comparison uses planner capacity after earlier goals. It needs at least three recorded months in the previous six. Without that evidence only the arithmetic is shown. The spending forecast separately requires the last three consecutive completed months. Neither estimate can infer missing cash transactions.

### Scope and limits

- The month selector starts from the dashboard. Explicit dates take precedence. Use YYYY-MM or a month and year. A month name alone refers to the most recent occurrence. Relative dates use India time. A range, a week or an ambiguous numeric date needs clarification. Spending uses recorded entries, deducts refunds and omits transfers, corrections and reversals.
- Name one expense category or request a summary. The summary includes up to four categories ranked by net spending. Overall limits and category limits are separate. When a category is missing, check its spelling in Categories. Always check the returned subject and month.
- A goal question uses a saved goal. If several fit, select the one you mean. With a single saved goal the response names it. Check that name. Use “monthly” with a whole-rupee deposit. Optional durations are in months or years.
- For FD and SIP questions supply one amount in rupees, one annual percentage and one term of 1–300 months. Use digits, lakh or k. An FD example compounds quarterly. SIP examples assume month-end payments and a constant illustrative annual return. Both exclude tax. Other investment modes are available in Investments. The assistant does not choose a product or place an order.
- This is a bounded question interface. Unfamiliar wording can be misunderstood. Review the labelled figures and edit the question or open the linked tool. The language selector translates the answer, leaving user-entered names and the question as written.

## Privacy and optional model

No key or model is required. The local application server receives the question and the selected context. It keeps no chat history table. Use fictional entries and keep secrets out of questions.

The optional model can choose a teaching tip from an approved list. It receives the general topic and fixed candidate tips only. The server never sends it the question, account identifiers, dates, figures, names or transaction descriptions. The topic still reveals a broad interest, so consent starts off and resets after each submission.

For an optional Java developer test on the same host, run a trusted local chat-completions service on loopback port 11434. Set the Java process environment variable `BUDGETBUDDY_LOCAL_MODEL` to the local model name and restart the app. Spring property `budgetbuddy.local-model` controls this setting. The endpoint is fixed to `http://127.0.0.1:11434/v1/chat/completions`. The standard Docker setup leaves this feature off. A host service is outside the app container's loopback.

When enabled, tick the consent box for one answer. Only an exact approved tip identifier is accepted. Unknown identifiers, extra text, network errors or timeouts fall back to the built-in tip. The model never supplies an amount. Clearing the environment setting and restarting restores the default. No hosted provider was enabled for this release.
