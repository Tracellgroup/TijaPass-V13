# TijaPass BOT report test pack (V13)

Prepared 13 December 2026. All businesses, people, phone numbers and lenders are fictional.

## What is in the pack

| File | Rows | Use |
|---|---|---|
| profiles.csv | 60 businesses | Same columns as the V12 loader, plus V13 sector and type, start date, activity pattern, mobile money and stated finance need |
| transactions.csv | 8,286 entries | 14 Sep to 12 Dec 2026, cash, M-Pesa and bank |
| ratings.csv | 46 Records Ratings | Reviewed 18 Nov to 10 Dec 2026; 14 businesses not yet checked |
| loans.csv | 32 loan requests | 3 fictional FSPs; requested, declined, offered, disbursed and repaid |
| loan_schedule.csv | instalments | Due and paid dates for every disbursed loan, used for PAR30 and on-time rate |
| complaints.csv | 8 complaints | 6 resolved, 2 open |
| expected_kpis.csv | expected answers | What each BOT KPI should show, for 7 cuts (all, women, men, youth, Dar es Salaam, Arusha, all except Dar) |

## Built-in test cases

- **Group size:** Arusha has 8 businesses, so a filter on Arusha must be hidden. Tanga, Kilimanjaro and Zanzibar have 2 or 3 each.
- **Complement rule:** "all except Dar es Salaam" (38) shows; any filter that leaves fewer than 10 outside it must be hidden.
- **Activity:** 30 businesses record most days, 15 about half the days, 7 rarely, 3 stopped on 20 Oct, and 5 joined in mid-November. Active (10+ days in the last 30) should be 49 of 60.
- **PAR30 edge cases:** TL-001 is 45 days past due and TL-003 is 35 days past due (both count); TL-002 is 29 days past due (must not count).
- **Financing gap:** 6 requests still pending and 4 declined, so requested and approved differ.
- **Asset loans:** 5 loans for equipment from a supplier quote.
- **Women and youth:** 36 women-owned and 29 youth-owned businesses; 11 of 19 disbursed loans went to women.
- **B9 check:** September and December are part months. Today's app compares them; V13 compares October with November.

## How to load

1. Sign in as a Super user, open **Test data** and choose all six files (profiles, transactions, ratings, loans, loan_schedule, complaints). The pack in this folder is the default.
2. The loader moves every date forward so the last transaction falls on yesterday. Ratings stay within 45 days and PAR30 ages do not change.
3. Loans come in with their schedules, complaints come in as queries marked "complaint", and the three test FSPs are created with consent from their borrowers.
4. Sign in as bot@tijapass.test, open the BOT dashboard and compare each figure with expected_kpis.csv. Any difference is a fault to log.

Test businesses sign in with their test phone number and PIN 2468.

Credit-ready share (KPI 3) is not in the expected file, because it depends on the score and gates run inside the app. Check it against the Passport screen of 5 businesses instead.
