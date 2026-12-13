# TijaPass V13 · web MVP (test version)

TijaPass helps small Tanzanian businesses (Business / Mjasiriamali) record money in and out in plain words, close each day by counting their money, get a monthly **TijaPass Records Rating** from their officer, and build a credit passport that lenders see only with consent. Lenders assess and lend, suppliers quote and deliver, TijaPass Admin supervises, and report users (BOT and others) see aggregated, de-identified KPIs.

This repository is the **V13 web MVP**, version 13.0.0 (13 December 2026): V12.3 with every change from the V13 review, the new FSP view packages, spoken Kiswahili, the founding-partner tiers, change levels 0 to 3, feature switches and the 60-business BOT test pack. What changed is in [V13_RELEASE_NOTES.md](V13_RELEASE_NOTES.md). It is a single-page React app with **dummy data only**, built to test design, flow, rules and look before the native pilot app is developed.

> Test version: no real money, no real security, data lives in the browser. Never enter real passwords, PINs or ID numbers.

## Run it locally

Requires Node.js 18 or later (20 recommended).

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 107 rule and action tests
npm run build      # production build into dist/
npm run preview    # serve the build at http://localhost:4173
```

AI reading runs through a Netlify Function, so locally (without `netlify dev`) the app uses its built-in Kiswahili/English rules and says so on screen. To try the AI locally: `npm i -g netlify-cli`, put `AI_API_KEY=...` in `.env`, then `netlify dev`.

## Sign in

The app starts **empty**: no businesses, entries, ratings or loans. On the sign-in screen, the **Test accounts** tab signs in with one tap:

| Account | User type |
|---|---|
| officer1@tijapass.test, officer2@tijapass.test | TijaPass Admin · Officer |
| dataadmin@tijapass.test | TijaPass Admin · Data Admin |
| sysadmin@tijapass.test | TijaPass Admin · System Admin |
| super@tijapass.test, super2@tijapass.test | TijaPass Admin · Super user (two, so one can approve what the other proposes) |
| fi@tijapass.test | FSP (Test Bank Ltd) |
| fsp-a@tijapass.test | FSP (Amani Microfinance, used by the BOT test pack) |
| supplier@tijapass.test | Supplier (Test Supplies Ltd) |
| bot@tijapass.test | Reports (Bank of Tanzania) |

Only the business itself can register ("Register my business"): business details first, then owners, management, money accounts, a few questions, a code sent to the main phone and a 4-digit PIN. In this test version the phone code is shown on screen instead of sent by SMS. Officers and admins cannot create businesses. Businesses then sign in with phone number and PIN (5 wrong tries lock for 15 minutes). New lenders and suppliers register themselves and wait for Data Admin approval. Businesses created in the browser also appear under Test accounts for quick switching.

### Testing helpers (web MVP only)

- **Tester clock** (clock button in the top bar): jump to 17:00, the next morning, several days later, the end of the month or 46 days ahead, to test the daily close, reminders, catch-up and rating overdue.
- **Test data** (Super user only): load the 60-business BOT pack (8,286 transactions, 46 Records Ratings, 32 loans with schedules, 8 complaints and 3 test FSPs) from `public/samples/test-data/`, or your own CSV files in the same format. Dates move forward so the last transaction is yesterday. Remove them all in one step. Test businesses use PIN 2468. Expected BOT figures are in `expected_kpis.csv`.
- **Settings → Test tools** (System Admin): fill a business with sample past activity and daily closes (default 95 days), and **Reset all data** behind a confirmation.
- **Sample statements** in `public/samples/` (also downloadable at `/samples/...` on the deployed site), plus a "download a sample statement for this business" link on the upload screen.

See [TESTING.md](TESTING.md) for the acceptance checklist and how to run each test.

## Deploy

GitHub repository `Tijapass-V13` → Netlify site `tijapass-v13`, build `npm run build`, publish `dist`. Step by step: [DEPLOYMENT.md](DEPLOYMENT.md).

## Project layout

```
src/core/        Rules as plain JavaScript, no screen code (moves to the native server unchanged)
  accounting.js  double-entry engine, statements (income, balance sheet, direct cash flow), ledger, trial balance
  kinds.js       chart of accounts and entry types (ready phrases) with their debit/credit
  reader.js      rules-based Kiswahili/English reader (fallback when AI is off)
  posting.js     post-or-hold rules: duplicates, direction conflict, unusual amount, overdraw
  dailyClose.js  daily close, tolerance, catch-up, on-time days
  rating.js      TijaPass Records Rating: five checks, bands, sampling, overdue, tips
  credit.js      score (V9's five criteria + rating, evidence-weighted), gates, affordability, instalment limits, schedules
  billing.js     packages, FSP views and free-view allowance, founding-partner tiers
  changes.js     change reasons, levels 0-3, 30-day totals, SLA escalation, pre-check
  perms.js       permission list per staff role
  sectors.js     sector catalogue and business types per sector
  coach.js       money coach and affordability check
  kpi.js         BOT KPIs with minimum group and cell size and complementary suppression
  statements.js  statement parsing (CSV/XLSX/PDF text) and reliability checks
  people.js      4-digit PINs, ages and dates of birth, NIDA, owners and shares, linking one person's businesses
  seed.js        setup lists, default settings, prices, test accounts (no business data)
src/lib/         store (browser storage), domain actions + audit trail, access rules, AI client, files, i18n, test-data loader
src/screens/     screens per user type (business, officer/admin, fi, supplier, reports, shared); v13/ holds the new dashboards, FSP screens and sector picker
src/ui/          shell, menus, components
netlify/functions/ai/  AI function (key on the server) and its prompts
tests/           node:test unit tests for the rules and actions
scripts/         extract-text (translations CSV), accounting-map (docs table)
docs/            translations.csv, Kiswahili review and glossary, ACCOUNTING_MAP.md, AI_PROMPTS.md, V12 notes
public/guide/    help-guide screenshots per menu item (en.json, sw.json); the same images as JPGs in docs/guide-screenshots.zip
public/samples/  sample statements for upload tests; test-data/ holds the loader's sample CSV files
```

## Documents

- [V12_RELEASE_NOTES.md](V12_RELEASE_NOTES.md): what changed from V9, mapped to requirement IDs
- [TESTING.md](TESTING.md): acceptance tests and results
- [HANDOVER.md](HANDOVER.md): handover pack for the native pilot app developer
- [DEPLOYMENT.md](DEPLOYMENT.md): GitHub and Netlify steps

TijaPass is operated by Tracell Finance Limited.
