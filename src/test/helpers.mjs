import { runProjection } from '../client/engine.mjs';

// All-zero baseline. plannedRetirementAge 99 means "never retire inside the projection" unless a test overrides it.
export const BASE = {
  currentAge: 30, projectionToAge: 40, returnPct: 0, inflationPct: 0, salaryGrowthPct: 0, swrPct: 4,
  emergencyTarget: 0, emergencyMonthlyContribution: 0, emergencyInterestPct: 0, existingCorpus: 0, annualIncome: 0,
  fixedMonthlySIP: 0, sipStepUpPct: 0, plannedRetirementAge: 99, numberOfKids: 0, yearsToKidsPlan: 3, lifeEvents: [],
  baseMonthlyExpense: 0, lifestyleInflationRate: 0, healthInsurancePremium: 0, lifeInsurancePremium: 0,
  annualVacationBudget: 0, majorGoals: [], carReplacementCost: 0, carReplacementEveryYears: 0,
  childDependentYears: 22, childAnnualExpensePerChild: 0, childEducationLumpSumPerChild: 0,
};
export const run = (o = {}, year = 2026) => runProjection({ ...BASE, ...o }, { currentYear: year });
export const near = (assert, actual, expected, tol, msg) =>
  assert.ok(Math.abs(actual - expected) <= tol, `${msg || ''} expected ${expected} +-${tol}, got ${actual}`);

// Realistic Indian INR profiles (annual gross income as the app's "annualIncome"; the app has no tax model).
export const PROFILES = {
  low:   { label: 'Low (Rs 30k/month)',   annualIncome: 360000,   baseMonthlyExpense: 20500,  existingCorpus: 25000,   fixedMonthlySIP: 5000,   sipStepUpPct: 5,  salaryGrowthPct: 8,  emergencyTarget: 100000,  emergencyMonthlyContribution: 3000,  healthInsurancePremium: 7000,   lifeInsurancePremium: 6000,   annualVacationBudget: 15000 },
  mid:   { label: 'Mid (Rs 1L/month)',    annualIncome: 1200000,  baseMonthlyExpense: 55000,  existingCorpus: 300000,  fixedMonthlySIP: 25000,  sipStepUpPct: 8,  salaryGrowthPct: 8,  emergencyTarget: 400000,  emergencyMonthlyContribution: 10000, healthInsurancePremium: 20000,  lifeInsurancePremium: 25000,  annualVacationBudget: 60000 },
  high:  { label: 'High (Rs 2.5L/month)', annualIncome: 3000000,  baseMonthlyExpense: 110000, existingCorpus: 2000000, fixedMonthlySIP: 70000,  sipStepUpPct: 10, salaryGrowthPct: 8,  emergencyTarget: 1000000, emergencyMonthlyContribution: 25000, healthInsurancePremium: 40000,  lifeInsurancePremium: 50000,  annualVacationBudget: 200000 },
  ultra: { label: 'Ultra (Rs 10L/month)', annualIncome: 12000000, baseMonthlyExpense: 350000, existingCorpus: 20000000, fixedMonthlySIP: 250000, sipStepUpPct: 10, salaryGrowthPct: 8, emergencyTarget: 3000000, emergencyMonthlyContribution: 100000, healthInsurancePremium: 120000, lifeInsurancePremium: 200000, annualVacationBudget: 800000 },
};
export const profileParams = (key, extra = {}) => ({
  currentAge: 30, projectionToAge: 90, returnPct: 12, inflationPct: 6, swrPct: 4, emergencyInterestPct: 6,
  plannedRetirementAge: 55, ...PROFILES[key], ...extra,
});
