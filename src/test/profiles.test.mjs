import test from 'node:test';
import assert from 'node:assert/strict';
import { runProjection } from '../client/engine.mjs';
import { templates } from '../client/templates.mjs';
import { PROFILES, profileParams, BASE } from './helpers.mjs';

const go = (p) => runProjection(p, { currentYear: 2026 });
const KEYS = ['portfolio', 'requiredCorpus', 'totalYearlyExpense', 'majorGoalsExpense', 'yearlySavings', 'emergencyCash', 'yearlySIP'];

function sane(o, label) {
  assert.ok(o.rows.length > 1, label + ' has rows');
  o.rows.forEach((r, i) => {
    if (i) assert.equal(r.age, o.rows[i - 1].age + 1, label + ' ages contiguous');
    for (const k of KEYS) { assert.ok(Number.isFinite(r[k]), `${label} ${k} finite @${r.age}`); assert.ok(r[k] >= 0, `${label} ${k} >= 0 @${r.age} (${r[k]})`); }
    assert.ok(r.portfolio < 1e15, label + ' magnitude sane');
  });
}

for (const key of Object.keys(PROFILES)) {
  for (const mode of ['planned55', 'auto']) {
    const extra = mode === 'auto' ? { plannedRetirementAge: 0 } : {};
    test(`${PROFILES[key].label} / ${mode}: sane output, no negatives or NaN`, () => {
      sane(go({ ...BASE, ...profileParams(key, extra) }), key + mode);
    });
  }
  test(`${PROFILES[key].label}: higher return never lowers the final portfolio; higher expenses never raise it`, () => {
    const lo = go({ ...BASE, ...profileParams(key, { returnPct: 8 }) }).rows.at(-1).portfolio;
    const hi = go({ ...BASE, ...profileParams(key, { returnPct: 14 }) }).rows.at(-1).portfolio;
    assert.ok(hi >= lo);
    const p = profileParams(key);
    const cheap = go({ ...BASE, ...p }).rows.at(-1).portfolio;
    const dear = go({ ...BASE, ...p, baseMonthlyExpense: p.baseMonthlyExpense * 1.3 }).rows.at(-1).portfolio;
    assert.ok(dear <= cheap);
  });
  test(`${PROFILES[key].label}: with life events (home loan, kids, car replacement, goal) stays sane`, () => {
    const scale = PROFILES[key].annualIncome / 1.2e6;
    const o = go({ ...BASE, ...profileParams(key), numberOfKids: 0,
      carReplacementCost: 800000 * scale, carReplacementEveryYears: 8,
      majorGoals: [{ id: 1, name: 'Home', targetAmount: 4e6 * scale, targetYear: 2032 }],
      lifeEvents: [
        { id: 1, type: 'house', yearFromNow: 3, downPayment: 1.5e6 * scale, loanAmount: 4e6 * scale, loanTenureYears: 20, interestRate: 8.5 },
        { id: 2, type: 'kids', yearFromNow: 4, recurringMonthlyExpense: 15000 * scale, dependentYears: 22, oneTimeExpense: 2e6 * scale, monthlyEducationSIP: 10000 * scale },
      ] });
    sane(o, key + ' events');
    assert.ok(o.rows.some(r => Object.keys(r.educationFunds).length));
  });
}

test('higher income profile always ends with at least as much nominal wealth (same ratios)', () => {
  const finals = Object.keys(PROFILES).map(k => go({ ...BASE, ...profileParams(k) }).rows.at(-1).portfolio);
  for (let i = 1; i < finals.length; i++) assert.ok(finals[i] > finals[i - 1], finals.join(' < '));
});

test('every built-in quick-start template runs clean (planned and auto retirement)', () => {
  for (const t of templates) for (const auto of [false, true]) {
    const c = { ...t.config, ...(auto ? { plannedRetirementAge: 0 } : {}) };
    sane(go({ ...BASE, ...c, baseMonthlyExpense: c.expenses.reduce((s, e) => s + e.monthly, 0), majorGoals: c.majorGoals.map(g => ({ ...g, targetYear: g.targetYear })) }), t.id);
  }
});
