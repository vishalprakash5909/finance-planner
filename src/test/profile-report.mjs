// Prints a per-profile summary: node test/profile-report.mjs
import { runProjection } from '../client/engine.mjs';
import { PROFILES, profileParams, BASE } from './helpers.mjs';
const inr = (v) => v >= 1e7 ? (v / 1e7).toFixed(2) + ' Cr' : v >= 1e5 ? (v / 1e5).toFixed(1) + ' L' : Math.round(v).toLocaleString('en-IN');
for (const key of Object.keys(PROFILES)) for (const mode of ['planned 55', 'auto']) {
  const p = { ...BASE, ...profileParams(key, mode === 'auto' ? { plannedRetirementAge: 0 } : {}) };
  const o = runProjection(p, { currentYear: 2026 }); const r = o.rows;
  const fi = r.find(x => x.portfolio >= x.requiredCorpus)?.age;
  const zero = r.find((x, i) => i && x.portfolio === 0)?.age;
  const at = (age) => r.find(x => x.age === age)?.portfolio;
  const firstSave = r[1];
  const sr = Math.max(0, r[1].yearlyIncome - r[1].totalYearlyExpense) / p.annualIncome * 100;   // engine year-1 cash flow
  console.log(`${PROFILES[key].label.padEnd(24)} ${mode.padEnd(10)} FI age ${String(fi ?? 'none').padEnd(5)} | @55 ${inr(at(55)).padStart(9)} | @70 ${inr(at(70)).padStart(9)} | @90 ${inr(at(90)).padStart(9)} | runs out ${zero ?? 'never'} | yr1 SIP ${inr(firstSave.yearlySIP)} | dashboard savings rate ${sr.toFixed(0)}%`);
}
