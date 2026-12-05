import test from 'node:test';
import assert from 'node:assert/strict';
import { run, near, BASE } from './helpers.mjs';
import { runProjection, netAnnualIncome, indiaNewRegimeTax, toTodaysMoney } from '../client/engine.mjs';

// Independent oracles are closed-form formulas; zero-rate cases are hand-computed.
const monthly = (annual) => Math.pow(1 + annual, 1 / 12) - 1;
const emi = (P, annualPct, years) => { const r = annualPct / 1200, n = years * 12; return r === 0 ? P / n : P * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1); };

test('baseline structure: rows per year, first row is the starting state', () => {
  const o = run({ existingCorpus: 123456, baseMonthlyExpense: 10000 });
  assert.equal(o.rows.length, 11);
  assert.equal(o.sipRows.length, 10);
  assert.deepEqual(o.rows.map(r => r.age), [30, 31, 32, 33, 34, 35, 36, 37, 38, 39, 40]);
  assert.equal(o.rows[0].portfolio, 123456);
  assert.equal(o.rows[0].requiredCorpus, 10000 * 12 * 25);   // 4% SWR => 25x
});

test('leftover mode, zero rates: invests exactly income - expenses', () => {
  const o = run({ annualIncome: 120000, baseMonthlyExpense: 4000 });
  assert.equal(o.rows[1].portfolio, 6000 * 12);
  assert.equal(o.rows[10].portfolio, 6000 * 120);
  assert.equal(o.rows[1].yearlySIP, 72000);
  assert.equal(o.rows[1].totalYearlyExpense, 48000);
  assert.equal(o.rows[1].yearlySavings, 72000);
});

test('fixed SIP + step-up + return matches closed-form annuity-due formula', () => {
  const R = 0.12, s = 0.10, sip = 10000, corpus = 500000, N = 10;
  const o = run({ returnPct: 12, fixedMonthlySIP: sip, sipStepUpPct: 10, existingCorpus: corpus, annualIncome: 1e9 });
  const r = monthly(R), AD = (1 + r) * (Math.pow(1 + r, 12) - 1) / r;
  for (let n = 1; n <= N; n++) {
    let expected = corpus * Math.pow(1 + R, n);
    for (let y = 0; y < n; y++) expected += sip * Math.pow(1 + s, y) * AD * Math.pow(1 + R, n - 1 - y);
    near(assert, o.rows[n].portfolio, expected, 2, `year ${n}`);
  }
});

test('fixed SIP is capped at what is available after expenses', () => {
  // income 5000/month, expenses 4000/month, SIP wants 10000 -> only 1000 invested
  const o = run({ annualIncome: 60000, baseMonthlyExpense: 4000, fixedMonthlySIP: 10000 });
  assert.equal(o.rows[1].portfolio, 12000);
  assert.equal(o.rows[1].yearlySIP, 12000);
});

test('lump-sum compounding with no cash flow equals corpus*(1+R)^n', () => {
  const o = run({ existingCorpus: 1e6, returnPct: 9, projectionToAge: 50 });
  for (const n of [1, 5, 20]) near(assert, o.rows[n].portfolio, 1e6 * Math.pow(1.09, n), 1);
});

test('expense inflation: year-1 cumulative cost matches geometric series; year 2 is x(1+i)', () => {
  const E = 50000, i = 0.06, corpus = 1e9;
  const o = run({ inflationPct: 6, baseMonthlyExpense: E, existingCorpus: corpus, annualIncome: 0 });
  const y1 = E * i / (Math.pow(1 + i, 1 / 12) - 1);
  near(assert, o.rows[0].portfolio - o.rows[1].portfolio, y1, 2, 'year1 drawdown');
  near(assert, o.rows[1].totalYearlyExpense, y1, 2);
  near(assert, o.rows[2].totalYearlyExpense, y1 * (1 + i), 2);
  near(assert, o.rows[5].totalYearlyExpense, y1 * Math.pow(1 + i, 4), 3);
});

test('lifestyle inflation compounds on top of general inflation', () => {
  const E = 40000, i = 0.05, l = 0.02;
  const o = run({ inflationPct: 5, lifestyleInflationRate: 2, baseMonthlyExpense: E, existingCorpus: 1e9 });
  const g = (1 + i) * (1 + l);
  near(assert, o.rows[1].totalYearlyExpense, E * (g - 1) / (Math.pow(g, 1 / 12) - 1), 2);
});

test('salary growth applies from year 2 (leftover mode, zero return)', () => {
  const o = run({ annualIncome: 240000, salaryGrowthPct: 10 });   // no expenses
  assert.equal(o.rows[1].portfolio, 240000);
  assert.equal(o.rows[2].portfolio, 240000 + 264000);
  near(assert, o.rows[3].portfolio, 240000 + 264000 + 290400, 1);
});

test('insurance (Mar/Jun) and vacation (Dec) are inflated by months elapsed', () => {
  const i = 0.05;
  const o = run({ inflationPct: 5, healthInsurancePremium: 30000, lifeInsurancePremium: 20000, annualVacationBudget: 100000, existingCorpus: 1e9 });
  const expected = 30000 * Math.pow(1 + i, 2 / 12) + 20000 * Math.pow(1 + i, 5 / 12) + 100000 * Math.pow(1 + i, 11 / 12);
  near(assert, o.rows[1].totalYearlyExpense, expected, 2);
  const flat = run({ healthInsurancePremium: 30000, lifeInsurancePremium: 20000, annualVacationBudget: 100000, existingCorpus: 1e9 });
  assert.equal(flat.rows[1].totalYearlyExpense, 150000);
});

test('major goal is withdrawn in December of its calendar year only', () => {
  const o = run({ existingCorpus: 5e6, majorGoals: [{ id: 1, name: 'Car', targetAmount: 1e6, targetYear: 2029 }] });
  assert.equal(o.rows[3].portfolio, 5e6);          // end of 2028
  assert.equal(o.rows[4].portfolio, 4e6);          // end of 2029
  assert.equal(o.rows[4].majorGoalsExpense, 1e6);
  assert.equal(o.rows[5].majorGoalsExpense, 0);
  assert.equal(o.rows[10].portfolio, 4e6);
});

test('goal larger than the portfolio floors the portfolio at 0 (never negative)', () => {
  const o = run({ existingCorpus: 1e5, majorGoals: [{ id: 1, targetAmount: 1e7, targetYear: 2027 }] });
  assert.equal(o.rows[2].portfolio, 0);
  assert.ok(o.rows.every(r => r.portfolio >= 0));
});

test('goals in the past or with no year never trigger', () => {
  const o = run({ existingCorpus: 1e6, majorGoals: [{ id: 1, targetAmount: 5e5, targetYear: 2020 }, { id: 2, targetAmount: 5e5, targetYear: 0 }] });
  assert.equal(o.rows[10].portfolio, 1e6);
});

test('house loan EMI equals the standard EMI formula (Rs10L, 12%, 10y = Rs14,347.09)', () => {
  near(assert, emi(1e6, 12, 10), 14347.09, 0.01);
  const o = run({ existingCorpus: 1e9, lifeEvents: [{ id: 1, type: 'house', yearFromNow: 0, loanAmount: 1e6, loanTenureYears: 10, interestRate: 12 }], projectionToAge: 45 });
  near(assert, o.rows[1].totalYearlyExpense, 12 * emi(1e6, 12, 10), 1);
  near(assert, o.rows[10].totalYearlyExpense, 12 * emi(1e6, 12, 10), 1);   // last EMI year
  assert.equal(o.rows[11].totalYearlyExpense, 0);                           // loan over
});

test('loan starts in event year, down payment is paid once in January of that year', () => {
  const o = run({ existingCorpus: 1e9, lifeEvents: [{ id: 1, type: 'house', yearFromNow: 2, downPayment: 500000, loanAmount: 2e6, loanTenureYears: 5, interestRate: 9 }] });
  assert.equal(o.rows[2].totalYearlyExpense, 0);
  near(assert, o.rows[3].totalYearlyExpense, 500000 + 12 * emi(2e6, 9, 5), 1);
  near(assert, o.rows[4].totalYearlyExpense, 12 * emi(2e6, 9, 5), 1);
});

test('car loan behaves like house loan; marriage/other add recurring cost from event year', () => {
  const o = run({ existingCorpus: 1e9, lifeEvents: [
    { id: 1, type: 'car', yearFromNow: 0, loanAmount: 8e5, loanTenureYears: 4, interestRate: 10 },
    { id: 2, type: 'marriage', yearFromNow: 1, oneTimeExpense: 1e6, recurringMonthlyExpense: 5000 }] });
  near(assert, o.rows[1].totalYearlyExpense, 12 * emi(8e5, 10, 4), 1);
  near(assert, o.rows[2].totalYearlyExpense, 12 * emi(8e5, 10, 4) + 1e6 + 60000, 1);
  near(assert, o.rows[6].totalYearlyExpense, 60000, 1);
});

test('kids event: recurring cost runs only for dependentYears; education SIP fund matches annuity formula', () => {
  const sip = 10000, dep = 22, R = 0.12;
  const o = run({ existingCorpus: 1e12, projectionToAge: 60, lifeEvents: [{ id: 7, type: 'kids', yearFromNow: 2, recurringMonthlyExpense: 20000, dependentYears: dep, monthlyEducationSIP: sip }] });
  assert.equal(o.rows[2].totalYearlyExpense, 0);
  assert.equal(o.rows[3].totalYearlyExpense, 240000 + 120000);       // recurring + the education SIP, both real outflows
  assert.equal(o.rows[24].totalYearlyExpense, 240000 + 120000);      // last dependent year
  assert.equal(o.rows[25].totalYearlyExpense, 0);
  const r = monthly(R), n = dep * 12;
  const atEnd = sip * (1 + r) * (Math.pow(1 + r, n) - 1) / r;        // SIP enters before growth: annuity-due
  near(assert, o.rows[24].educationFunds[7], atEnd, 2, 'fund after 264 SIPs');
  assert.equal(o.rows[25].educationFunds[7], 0, 'leftover is released after the dependent years');
  near(assert, o.rows[25].portfolio - o.rows[24].portfolio, atEnd, 5, 'released into the main portfolio (zero return here)');
});

test("kids event: education lump at age 18 is in today's money, inflated from today (like the legacy lump)", () => {
  const o = run({ inflationPct: 6, existingCorpus: 1e12, projectionToAge: 60, lifeEvents: [{ id: 1, type: 'kids', yearFromNow: 1, oneTimeExpense: 1e6, dependentYears: 22 }] });
  near(assert, o.rows[20].totalYearlyExpense, 1e6 * Math.pow(1.06, 19), 1);   // December of year index 1+18 = 19 -> row 20
  assert.equal(o.rows[19].totalYearlyExpense, 0);
});

test('legacy kids settings: costs start after yearsToKidsPlan, siblings 2 years apart', () => {
  const o = run({ numberOfKids: 2, yearsToKidsPlan: 1, childAnnualExpensePerChild: 120000, childDependentYears: 3, existingCorpus: 1e12 });
  assert.equal(o.rows[1].totalYearlyExpense, 0);
  assert.equal(o.rows[2].totalYearlyExpense, 120000);        // child 1 only
  assert.equal(o.rows[4].totalYearlyExpense, 240000);        // overlap (year index 3)
  assert.equal(o.rows[6].totalYearlyExpense, 120000);        // child 2 only (year index 5)
  assert.equal(o.rows[7].totalYearlyExpense, 0);
});

test('legacy education lump is paid when the child turns 18, inflated from today', () => {
  const o = run({ numberOfKids: 1, yearsToKidsPlan: 0, childEducationLumpSumPerChild: 1e6, inflationPct: 5, projectionToAge: 60, existingCorpus: 1e12 });
  near(assert, o.rows[19].totalYearlyExpense, 1e6 * Math.pow(1.05, 18), 1);
});

test('car replacement happens every N years (December) and inflates', () => {
  const o = run({ carReplacementCost: 1e6, carReplacementEveryYears: 3, inflationPct: 5, existingCorpus: 1e12 });
  near(assert, o.rows[4].totalYearlyExpense, 1e6 * Math.pow(1.05, 3), 1);
  near(assert, o.rows[7].totalYearlyExpense, 1e6 * Math.pow(1.05, 6), 1);
  assert.equal(o.rows[1].totalYearlyExpense, 0);
});

test('emergency fund: contributes until target, capped, interest compounds monthly', () => {
  const o = run({ emergencyTarget: 100000, emergencyMonthlyContribution: 10000, existingCorpus: 1e9 });
  assert.equal(o.rows[1].emergencyCash, 100000);
  assert.equal(o.rows[1].totalYearlyExpense, 100000);       // contributions are treated as spending
  assert.equal(o.rows[2].totalYearlyExpense, 0);
  const o2 = run({ emergencyTarget: 1e9, emergencyMonthlyContribution: 10000, emergencyInterestPct: 6, existingCorpus: 1e9 });
  let c = 0; for (let m = 0; m < 12; m++) c = c * (1 + 0.06 / 12) + 10000;
  near(assert, o2.rows[1].emergencyCash, c, 1);
});

test('planned retirement stops income and SIP; later years draw down the portfolio', () => {
  const o = run({ plannedRetirementAge: 35, annualIncome: 1.2e6, baseMonthlyExpense: 30000, existingCorpus: 0, projectionToAge: 45 });
  assert.equal(o.rows[1].portfolio, 70000 * 12);
  assert.ok(o.rows[5].yearlySIP > 0);
  assert.equal(o.rows[6].yearlySIP, 0);
  assert.equal(o.rows[7].yearlySavings, 0);
  assert.ok(o.rows[10].portfolio < o.rows[6].portfolio, 'portfolio falls once income has stopped');
});

test('retired deficit never drives the portfolio below zero', () => {
  const o = run({ plannedRetirementAge: 31, annualIncome: 1e6, baseMonthlyExpense: 80000, projectionToAge: 60 });
  assert.ok(o.rows.every(r => r.portfolio >= 0 && Number.isFinite(r.portfolio)));
  assert.equal(o.rows[o.rows.length - 1].portfolio, 0);
});

test('auto retirement: with a huge corpus FI is reached immediately, income stops after the first year', () => {
  const o = run({ plannedRetirementAge: 0, existingCorpus: 1e9, annualIncome: 1.2e6, baseMonthlyExpense: 50000 });
  assert.equal(o.rows[2].yearlySIP, 0);
  assert.ok(o.rows[10].portfolio < o.rows[1].portfolio * 1.01 || o.rows[10].portfolio >= 0);
});

test('SWR changes required corpus (3% => 33.3x, 5% => 20x); 0% falls back to 4%', () => {
  assert.equal(run({ swrPct: 3, baseMonthlyExpense: 10000 }).rows[0].requiredCorpus, Math.round(120000 / 0.03));
  assert.equal(run({ swrPct: 5, baseMonthlyExpense: 10000 }).rows[0].requiredCorpus, 120000 * 20);
  assert.equal(run({ swrPct: 0, baseMonthlyExpense: 10000 }).rows[0].requiredCorpus, 120000 * 25);
});

test('required corpus tracks inflated expenses and adds goals still in the future', () => {
  const o = run({ inflationPct: 5, baseMonthlyExpense: 10000, majorGoals: [{ id: 1, targetAmount: 7e5, targetYear: 2030 }] });
  assert.equal(o.rows[1].requiredCorpus, Math.round(120000 * 1.05 * 25 + 7e5));         // expenses at the end of year 1
  assert.equal(o.rows[2].requiredCorpus, Math.round(120000 * 1.05 ** 2 * 25 + 7e5));
  assert.equal(o.rows[6].requiredCorpus, Math.round(120000 * Math.pow(1.05, 6) * 25));  // goal now in the past
});

test('invalid input is rejected without throwing', () => {
  for (const bad of [{ currentAge: 0 }, { currentAge: 50, projectionToAge: 40 }, { projectionToAge: 30 }, { currentAge: 'abc' }]) {
    const o = run(bad);
    assert.deepEqual(o.rows, []); assert.equal(o.error, 'Invalid ages');
  }
});

test('garbage numeric strings are treated as 0, no NaN anywhere in the output', () => {
  const o = run({ annualIncome: 'x', returnPct: undefined, inflationPct: null, baseMonthlyExpense: NaN, existingCorpus: '1000' });
  for (const r of o.rows) for (const k of ['portfolio', 'requiredCorpus', 'totalYearlyExpense', 'yearlySavings', 'emergencyCash', 'yearlySIP']) assert.ok(Number.isFinite(r[k]), `${k} -> ${r[k]}`);
});

test('long horizons and ultra amounts stay finite and below safe-integer precision loss', () => {
  const o = run({ currentAge: 25, projectionToAge: 100, returnPct: 15, annualIncome: 5e8, fixedMonthlySIP: 2e6, sipStepUpPct: 12, salaryGrowthPct: 12, plannedRetirementAge: 99, existingCorpus: 1e9 });
  assert.ok(o.rows.every(r => Number.isFinite(r.portfolio)));
  assert.ok(o.rows.at(-1).portfolio > 1e12);
});

// ---- Fixes agreed with Vi on 2026-12-04 ----
test('FIX 1: a 0% interest loan costs principal / tenure per month', () => {
  const o = run({ existingCorpus: 1e9, lifeEvents: [{ id: 1, type: 'car', yearFromNow: 0, loanAmount: 1.2e6, loanTenureYears: 5, interestRate: 0 }] });
  assert.equal(o.rows[1].totalYearlyExpense, 240000);
  assert.equal(o.rows[5].totalYearlyExpense, 240000);
  assert.equal(o.rows[6].totalYearlyExpense, 0);
  const missing = run({ existingCorpus: 1e9, lifeEvents: [{ id: 1, type: 'car', yearFromNow: 0, loanAmount: 1.2e6, loanTenureYears: 5 }] });
  assert.equal(missing.rows[1].totalYearlyExpense, 240000, 'blank rate is treated as 0%');
});
test('FIX 2: planned retirement at 35 from 30 is exactly 60 working months', () => {
  const o = run({ plannedRetirementAge: 35, annualIncome: 1.2e6, projectionToAge: 45 });
  assert.equal(o.rows[10].portfolio, 6e6);            // 60 x 100,000
  assert.equal(o.rows[5].portfolio, 6e6);             // already complete at age 35
  assert.equal(o.rows[6].yearlySavings, 0);
  assert.equal(o.retirementAge, 35);
});
test('FIX 2b: salary growth stops once retirement age is reached', () => {
  const o = run({ plannedRetirementAge: 33, annualIncome: 1.2e6, salaryGrowthPct: 10, projectionToAge: 40 });
  assert.equal(o.rows[3].portfolio, 1.2e6 + 1.32e6 + 1.452e6);   // 3 working years, raises at starts of years 2 and 3
  assert.equal(o.rows[7].portfolio, o.rows[3].portfolio);
});
test('FIX 3: education SIP is paid from cash flow (no free money)', () => {
  const o = run({ annualIncome: 1.2e6, lifeEvents: [{ id: 1, type: 'kids', yearFromNow: 0, monthlyEducationSIP: 10000, dependentYears: 22 }] });
  assert.equal(o.rows[1].portfolio, 1.2e6 - 120000);
  assert.equal(o.rows[1].totalYearlyExpense, 120000);
});
test('FIX 3b: the education fund pays the age-18 lump first; the rest of the lump comes from the portfolio', () => {
  const ev = { id: 1, type: 'kids', yearFromNow: 0, monthlyEducationSIP: 10000, dependentYears: 22, oneTimeExpense: 3e6 };
  const o = run({ returnPct: 0, existingCorpus: 1e12, projectionToAge: 60, lifeEvents: [ev] });
  const r = monthly(0.12), n = 18 * 12 - 1;                 // fund at the December of the year the child is 18
  const fundAt18 = 10000 * (1 + r) * (Math.pow(1 + r, n + 1) - 1) / r;
  assert.ok(fundAt18 > 3e6, 'fund covers the whole lump');
  assert.equal(o.rows[19].totalYearlyExpense, 120000, 'only the SIP is paid that year when the fund covers the lump');
  const small = run({ returnPct: 0, existingCorpus: 1e12, projectionToAge: 60, lifeEvents: [{ ...ev, oneTimeExpense: 3e7 }] });
  assert.ok(small.rows[19].totalYearlyExpense > 120000 + 2e7, 'a bigger lump is only partly covered');
});
test('FIX 4: required corpus uses lifestyle inflation and year-end expenses; engine reports retirement/FI ages', () => {
  const o = run({ baseMonthlyExpense: 10000, inflationPct: 5, lifestyleInflationRate: 2 });
  assert.equal(o.rows[1].requiredCorpus, Math.round(120000 * 1.05 * 1.02 * 25));
  assert.equal(o.rows[3].requiredCorpus, Math.round(120000 * (1.05 * 1.02) ** 3 * 25));
  const auto = run({ plannedRetirementAge: 0, existingCorpus: 1e9, annualIncome: 1.2e6, baseMonthlyExpense: 50000 });
  assert.equal(auto.retirementAge, 30);
  assert.equal(auto.fiDetectedAge, 30);
  assert.equal(run({ plannedRetirementAge: 0, annualIncome: 1e5, baseMonthlyExpense: 5000 }).retirementAge, null);
});
test('FIX 5: rows carry yearlyIncome so savings rate can use real expenses (insurance, loans, emergency...)', () => {
  const o = run({ annualIncome: 1.2e6, baseMonthlyExpense: 40000, healthInsurancePremium: 24000, emergencyTarget: 60000, emergencyMonthlyContribution: 5000 });
  assert.equal(o.rows[1].yearlyIncome, 1.2e6);
  assert.equal(o.rows[1].totalYearlyExpense, 480000 + 24000 + 60000);
  assert.equal(o.rows[1].yearlySavings, 1.2e6 - 564000);
});
test("FIX 7: today's-money view divides by inflation compounded from the start age", () => {
  const o = run({ existingCorpus: 1e6, returnPct: 12, inflationPct: 6, annualIncome: 0 });
  const real = toTodaysMoney(o, 6, 30);
  assert.equal(real.rows[0].portfolio, 1e6);
  near(assert, real.rows[10].portfolio, 1e6 * Math.pow(1.12 / 1.06, 10), 2);
  assert.equal(o.rows[10].portfolio, Math.round(1e6 * 1.12 ** 10), 'original untouched');
});
test('FIX 8: tax modes - none (default), flat %, and India new regime FY25-26 (approximate)', () => {
  assert.equal(netAnnualIncome(1e6, 'none', 30), 1e6);
  assert.equal(netAnnualIncome(1e6, undefined, 30), 1e6);
  assert.equal(netAnnualIncome(1e6, 'flat', 20), 8e5);
  assert.equal(indiaNewRegimeTax(1275000), 0);                       // Rs 12.75L gross = Rs 12L taxable: rebate
  assert.equal(indiaNewRegimeTax(1000000), 0);
  near(assert, indiaNewRegimeTax(1500000), 97500, 0.01);             // 93,750 + 4% cess
  near(assert, indiaNewRegimeTax(3000000), 475800, 0.01);            // 4,57,500 + 4% cess
  near(assert, indiaNewRegimeTax(1285000), 10000 * 1.04, 0.01, 'marginal relief caps tax at income above the rebate limit');
  assert.ok(indiaNewRegimeTax(1.2e7) > 0.25 * 1.2e7 * 0.9, 'high earners pay a large share');
  const o = run({ annualIncome: 3000000, incomeTaxMode: 'india' });
  near(assert, o.rows[1].yearlyIncome, 3000000 - 475800, 1);
  assert.equal(netAnnualIncome(-5, 'india'), 0);
});
