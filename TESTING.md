# finance-planner: calculation testing (2026-12-04)

Run: `cd src && npm test` (47 pass, 3 "known issue" todos) and `npm run report` (per-profile table).

## What was and was not verified
- Before today: nothing. The original maths was copied unchanged and only checked to render.
- Now: the projection engine (monthly simulation) lives in `src/client/engine.mjs`, a pure function, used by the app
  and by the tests. Dashboard values in the browser were identical before and after the extraction.
- Tests compare against independent closed-form values (annuity-due SIP with step-up, geometric inflation series,
  standard EMI formula, annuity for the education fund, compound growth) or exact hand-computed zero-rate cases.
- NOT covered by tests (still inline in app.jsx, untested): dashboard cards (FI age, savings rate, portfolio health),
  the asset-allocation/score recommender and its CAGR/XIRR blend, the EMI/FV preview boxes in the life-events form,
  export/import. They are small formulas; extracting them is the next step.

## Salary profiles used (age 30 to 90, return 12%, inflation 6%, SWR 4%, emergency interest 6%)
| Profile | Monthly gross | Annual | Expenses/mo | SIP/mo (step-up) |
|---|---|---|---|---|
| Low | 30,000 | 3.6 L | 20,500 | 5,000 (5%) |
| Mid | 1,00,000 | 12 L | 55,000 | 25,000 (8%) |
| High | 2,50,000 | 30 L | 1,10,000 | 70,000 (10%) |
| Ultra | 10,00,000 | 1.2 Cr | 3,50,000 | 2,50,000 (10%) |
Each also tested with a home loan, kids (recurring + education SIP + lump), car replacement and a major goal, with
planned retirement at 55 and with auto-retirement, plus all 18 built-in templates.

## Results (nominal rupees)
    Low (Rs 30k/month)       planned 55 FI age none  | @55   1.09 Cr | @70         0 | @90         0 | runs out 69 | yr1 SIP 45,000 | dashboard savings rate 32%
    Low (Rs 30k/month)       auto       FI age 68    | @55   1.09 Cr | @70   7.02 Cr | @90  41.06 Cr | runs out never | yr1 SIP 45,000 | dashboard savings rate 32%
    Mid (Rs 1L/month)        planned 55 FI age 54    | @55   7.78 Cr | @70  24.63 Cr | @90 146.32 Cr | runs out never | yr1 SIP 2.5 L | dashboard savings rate 45%
    Mid (Rs 1L/month)        auto       FI age 54    | @55   7.78 Cr | @70  29.15 Cr | @90 190.00 Cr | runs out never | yr1 SIP 2.5 L | dashboard savings rate 45%
    High (Rs 2.5L/month)     planned 55 FI age 47    | @55  28.06 Cr | @70 116.03 Cr | @90 927.51 Cr | runs out never | yr1 SIP 7.6 L | dashboard savings rate 56%
    High (Rs 2.5L/month)     auto       FI age 47    | @55  19.62 Cr | @70  69.14 Cr | @90 475.12 Cr | runs out never | yr1 SIP 7.6 L | dashboard savings rate 56%
    Ultra (Rs 10L/month)     planned 55 FI age 43    | @55 124.02 Cr | @70 554.85 Cr | @90 4718.95 Cr | runs out never | yr1 SIP 27.5 L | dashboard savings rate 65%
    Ultra (Rs 10L/month)     auto       FI age 43    | @55  67.17 Cr | @70 241.38 Cr | @90 1695.13 Cr | runs out never | yr1 SIP 27.5 L | dashboard savings rate 65%

No overflow, NaN or negative balances in any profile (largest value ~47,000 Cr nominal at age 90, far below float limits).

## Fixes applied (2026-12-04, Vi: "fix all"), each with a test
1. NaN from corrupt inputs: sanitised to 0 (no number changes for valid input).
2. 0% interest loan: now principal / tenure per month (was free). Blank rate = 0%.
3. Planned retirement at A now means exactly (A - current age) x 12 working months (was +1 month); salary growth stops at A.
4. Education SIP is now paid from cash flow, enters the fund before growth (matches the on-screen preview),
   the fund pays the age-18 lump first, and any leftover is released to the portfolio when the dependent years end.
5. Education lump (life-event kids) is entered in today's money and inflated from today, same as the legacy lump.
6. Required corpus now includes lifestyle inflation and uses end-of-year expenses (was start-of-year, so FI age moved ~+1).
   Auto-retirement (FI + goals + 25% buffer) is reported by the engine and shown on the dashboard instead of being guessed.
7. Savings rate / monthly savings / "remaining for SIP" use the engine's year-1 cash flow (insurance, vacation, loans,
   emergency and education contributions, tax). The template-default example moved from 43.6% to 17.8% for this reason.
8. New "Show tables & charts in today's money" toggle (calculation untouched; values deflated by inflation).
9. New tax treatment selector: None (default, unchanged numbers) / flat % / India new regime FY25-26 (approximate:
   salaried, 75k standard deduction, 87A rebate with marginal relief, surcharge, 4% cess, no other deductions).
10. Applying a template now resets car replacement, kids and life events too (was leaving earlier edits behind).
11. Hooks inside inline blocks moved into a small `Hooked` wrapper (rules-of-hooks safe).

## Still not covered by tests
Dashboard score/allocation recommender (CAGR/XIRR blend), the small calculators at the bottom, import/export.
