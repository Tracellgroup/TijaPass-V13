# TijaPass V13 web MVP: release notes

Version 13.0.0, 13 December 2026. Built on V12.3 and the V13 review (developer review merged, 26 faults confirmed in code, one finding rejected). Dummy data only.

## How to check this release in 15 minutes

1. Sign in as **super@tijapass.test** and open **Test data**. The 60-business BOT pack is already selected. Load it.
2. Sign in as **bot@tijapass.test**. The dashboard should show 49 active of 60, PAR30 14.7%, TZS 25.9m requested against 14.35m approved, and 19 loans disbursed (11 to women). An Arusha filter must be hidden. `public/samples/test-data/expected_kpis.csv` has every expected figure.
3. Sign in as **fsp-a@tijapass.test** (Amani Microfinance). Open a business twice: the second view within 24 hours is free. Check the views counter and the Passport report.
4. Sign in as a test business (any test phone, PIN 2468). The app opens in Kiswahili. Try the bottom bar, "Can I repay?", the money coach and "Message my officer".
5. Sign in as **sysadmin@tijapass.test**, propose switching on Statement upload with a document name, then approve it as **super2@tijapass.test**.

## What changed for each user

**Businesses**
- Spoken Kiswahili across the app: 867 of 1,748 strings rewritten, one glossary of 39 terms (`docs/TijaPass_Kiswahili_glossary_V13.csv`).
- Businesses and officers start in Kiswahili; everyone else starts in English. The choice is saved per user.
- Sector first, then only the business types of that sector, with search and an "Other (write it)" option. Licence number asked where the sector needs one.
- Consent: "Select all" for the FSPs listed today, a receipt for every allow or withdraw, 12-month expiry, and a list of who viewed the Passport and when.
- Change requests: a reason from a list for each field, short follow-up questions, a rules pre-check and a history line under each detail.
- Money coach, a savings goal and "Can I repay?" (affordability check before a loan request).
- Offline: entries made without a network wait on the phone and send themselves when the network returns.
- Phone bottom bar: Home, Record, Activity, Loans, More.
- Packages: "Day and Week", "Verified plan" (TZS 5,000 a month, includes the officer visit and verified Passport) and "Premium Plus" (TZS 10,000). An upgrade starts at once and unused days become credit.
- Inbox: "Message my officer" opens a thread with the business's own officer only.

**FSPs (lenders)**
- Monthly free views: Starter 500k / 50 / 3,000; Growth 1m / 100 / 2,500; Professional 2m / 200 / 2,000; Enterprise 5m / 500 / 1,000. Repeat views of the same business within 24 hours are free. Each view keeps the tariff of its day.
- New dashboard, directory cards, Passport report (one page, printable), portfolio view and a bill that shows views used and the cheaper package if one fits.
- Notices at 80% and 100% of free views.

**Officers**
- "My day" screen: visits due (Verified and Premium Plus businesses), overdue first checks in red, and messages.
- In the business file: confirm the licence seen and the sector at the visit.

**Data Admin**
- Operations dashboard, bulk transfer of businesses between officers, change officer with a reason from a list, freeze a Passport for suspected fraud.
- Level 1 and 2 approvals; suspense handled per account.

**System Admin**
- IT only: no business records, no approvals. Proposes settings, prices, staff and switches. A Super user approves.
- System health screen (errors kept in the browser without personal data).
- Settings now cover approval limits, the pilot cap, go-live date, the free first month for pilot businesses and whether officers visit every business.

**Super user**
- Home dashboard with approvals, switches, partners and the pilot count.
- Feature switches: Statement upload and Wallet stay off until a signed document is attached and a second Super user approves. Any switch can be turned off at once in an emergency.
- Founding partners: Platinum (4 seats, TZS 250m) and Partner (10 seats, TZS 125m), set against a signed contract. Adverts proposed and approved here.
- Level 3 changes, staff approval and organisation approval.

**BOT reports**
- New KPI pages: overview tiles with change from last period, reach, credit, portfolio quality, women and youth, data quality, sandbox monthly export, and a page with every definition.
- Small groups are hidden (minimum group and cell size, plus the complement rule).

## Controls added

- **Permissions** replace the old rank ladder. Each role has its own list (`src/core/perms.js`).
- **Change levels 0 to 3**: small profile fixes apply at once for Basic businesses; officers approve Level 1; Data Admin Level 2; Super user Level 3. Amounts add up over 30 days so a big change cannot be split, a change above 10% of the verified balance goes one level up, and a request left undecided past its time limit moves up a level.
- **Segregation of duties**: the person who proposes a setting, price, staff change or switch cannot approve it.
- **Pilot cap** (default 100 businesses) and an optional free first month of the Verified plan.

## Faults fixed from the review

| Area | Fix |
|---|---|
| Packages (B1) | Upgrade starts today with credit for unused days; renewal queues after the current period |
| Test data (B2) | Dates shift so the last transaction is yesterday; ratings and PAR30 ages stay right |
| AI function (B3) | Own origin only, hourly and daily limits, optional signed token, long numbers masked before sending, replies checked |
| BOT KPIs (B8, B9) | "Active" counted at the period end; month-on-month uses complete months only |
| Screens (B10, B11) | Package name shown instead of its code; overdue first checks in red |
| Fonts and size (B12, B13) | Fonts bundled (no Google call); role screens load only when opened |
| Owners on phones (B14) | Cards instead of a wide table; NIDA masked for lenders |
| Change requests (B16) | Only the owner or the business's own officer can ask |
| Evidence (B17) | Set by the rules only; values sent from the phone are ignored |
| Statement lines (B18) | Must come from a real upload of this business, used once |
| Messages (B19) | Participants come from the thread, never from the sender |
| Back-dated payments (B20) | The back-dated day itself is checked |
| Daily close (B21) | Differences kept per account; +20,000 and -20,000 no longer cancel out |
| Reversals (B22) | Refused if any account would go below zero on any later day |
| Score (B23, B24) | Reversed entries drop out; the records gate needs 30 entries over 90 real days |
| Affordability (B25) | What the owner pays through linked businesses comes off capacity |
| Browser storage (found in final testing) | The 60-business pack (5.7 MB) was over the browser limit and was lost on reload. Large saves are now gzip-compressed to about 0.4 MB |
| Records Rating (B26) | Sampled entries must belong to the business being rated |

## Tests

`npm test` runs 107 rule and action tests (95 carried over and updated, 12 new in `tests/v13.test.js`). `npm run build` passes.

## New environment variables (Netlify, Functions scope)

| Variable | Default | Use |
|---|---|---|
| `AI_API_KEY` | none | Anthropic key. Never with a `VITE_` prefix |
| `AI_MODEL` | `claude-haiku-5-5` | Model id |
| `AI_ALLOWED_ORIGINS` | not set (any origin) | Comma list of origins allowed to call the function. Set it to the site URL before real users come in |
| `AI_HOURLY_LIMIT` | 30 | Calls per caller per hour |
| `AI_DAILY_CAP` | 2000 | Calls per day for the whole site |
| `AI_TOKEN_SECRET` | not set | When set, the app must send a signed token with each call |

## Not in the web MVP (for the native build and server)

The web MVP keeps data in the browser, so these are designed and switched in the code but need a real server or the native app:

- Real SMS codes, PIN hashing and sessions held on a server; the web version shows the code on screen.
- A shared database. Each tester's data stays in their own browser.
- Statement feeds from banks and mobile money (upload is off until a signed agreement exists).
- Wallet payments (off until BOT gives written go-ahead).
- Voice entry and the AI review of change-request answers. The rules pre-check runs now; the AI read is a server step.
- Background jobs: consent expiry reminders, SLA escalation notices and monthly FSP bills are worked out when a screen opens, not on a timer.
- A true offline store. The web queue uses browser storage and sends when the network returns; the native app should use device storage with sync.
- Error reporting to a server. The web version keeps the last 100 errors in the browser for the System health screen.

## Files

- `docs/TijaPass_translations_V13_spoken_Kiswahili.csv` and `docs/TijaPass_Kiswahili_glossary_V13.csv`: the Kiswahili review.
- `docs/translations.csv`: every English and Kiswahili string as now in the code (regenerate with `npm run extract-text`).
- `public/samples/test-data/`: the 60-business BOT pack with expected KPIs. The old 10-business files are in `tests/fixtures/test-data/`.
- `docs/V12_RELEASE_NOTES.md`: the previous notes, kept for reference.
