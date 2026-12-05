// Pure projection engine (no React, no DOM): monthly simulation returning yearly rows.
// Extracted unchanged from the original single-file app so it can be unit-tested.
export function clampNumber(x){ return Number.isFinite(Number(x)) ? Number(x) : 0; }

/**
 * @param p   planner inputs (same names as the app state)
 * @param opts.currentYear calendar year used to place goals/life events (defaults to this year)
 */
const NUMERIC_KEYS = ['currentAge','projectionToAge','returnPct','inflationPct','salaryGrowthPct','swrPct','emergencyTarget',
  'emergencyMonthlyContribution','emergencyInterestPct','existingCorpus','annualIncome','fixedMonthlySIP','sipStepUpPct',
  'plannedRetirementAge','numberOfKids','yearsToKidsPlan','baseMonthlyExpense','lifestyleInflationRate','healthInsurancePremium',
  'lifeInsurancePremium','annualVacationBudget','carReplacementCost','carReplacementEveryYears','childDependentYears',
  'childAnnualExpensePerChild','childEducationLumpSumPerChild','incomeTaxPct'];

/**
 * Net (take-home) annual income. mode: 'none' (default, income is used as entered), 'flat' (pct % of income),
 * 'india' (approximate FY2025-26 new regime for salaried: Rs75k standard deduction, slabs, 87A rebate up to
 * Rs12L taxable with marginal relief, surcharge, 4% cess; no other deductions).
 */
export function indiaNewRegimeTax(gross){
  const taxable = Math.max(0, gross - 75000);
  const slabs = [[400000,0],[800000,0.05],[1200000,0.10],[1600000,0.15],[2000000,0.20],[2400000,0.25],[Infinity,0.30]];
  let tax = 0, prev = 0;
  for (const [limit, rate] of slabs) { if (taxable > prev) tax += (Math.min(taxable, limit) - prev) * rate; prev = limit; }
  if (taxable <= 1200000) tax = 0;
  else tax = Math.min(tax, taxable - 1200000);            // marginal relief just above the rebate limit
  const surchargeRate = taxable > 20000000 ? 0.25 : taxable > 10000000 ? 0.15 : taxable > 5000000 ? 0.10 : 0;
  return tax * (1 + surchargeRate) * 1.04;
}
export function netAnnualIncome(gross, mode, pct){
  if (!(gross > 0)) return 0;
  if (mode === 'flat') return gross * (1 - Math.min(100, Math.max(0, clampNumber(pct))) / 100);
  if (mode === 'india') return gross - indiaNewRegimeTax(gross);
  return gross;
}

/** Re-express every money column in today's rupees (divide by inflation compounded since the start age). */
export function toTodaysMoney(output, inflationPct, startAge){
  const i = clampNumber(inflationPct) / 100;
  const money = ['portfolio','requiredCorpus','totalYearlyExpense','majorGoalsExpense','yearlyIncome','yearlySavings','emergencyCash','yearlySIP'];
  const rows = output.rows.map(r => {
    const f = Math.pow(1 + i, r.age - startAge);
    const o = { ...r };
    for (const k of money) if (typeof o[k] === 'number') o[k] = Math.round(o[k] / f);
    if (r.educationFunds) { o.educationFunds = {}; for (const k of Object.keys(r.educationFunds)) o.educationFunds[k] = Math.round(r.educationFunds[k] / f); }
    return o;
  });
  const sipRows = (output.sipRows || []).map(r => ({ ...r, yearlySIP: Math.round(r.yearlySIP / Math.pow(1 + i, r.age - startAge)) }));
  return { ...output, rows, sipRows };
}

export function runProjection(rawInputs, opts = {}){
  // Corrupt/missing numeric inputs (bad import, edited storage) become 0 instead of poisoning the run with NaN.
  const p = { ...rawInputs };
  for (const k of NUMERIC_KEYS) p[k] = clampNumber(p[k]);
  p.lifeEvents = Array.isArray(p.lifeEvents) ? p.lifeEvents : [];
  p.majorGoals = Array.isArray(p.majorGoals) ? p.majorGoals : [];
  const currentYear = opts.currentYear ?? new Date().getFullYear();
  const {
    currentAge,
    projectionToAge,
    returnPct,
    inflationPct,
    salaryGrowthPct,
    swrPct,
    emergencyTarget,
    emergencyMonthlyContribution,
    emergencyInterestPct,
    existingCorpus,
    annualIncome,
    fixedMonthlySIP,
    sipStepUpPct,
    plannedRetirementAge,
    numberOfKids,
    yearsToKidsPlan,
    lifeEvents,
    baseMonthlyExpense,
    lifestyleInflationRate,
    healthInsurancePremium,
    lifeInsurancePremium,
    annualVacationBudget,
    majorGoals,
    carReplacementCost,
    carReplacementEveryYears,
    childDependentYears,
    childAnnualExpensePerChild,
    childEducationLumpSumPerChild,
    incomeTaxMode,
    incomeTaxPct
  } = p;
  const lifeEventsArr = lifeEvents;
  const baseYearlyExpense = baseMonthlyExpense * 12;
  const startAge = clampNumber(currentAge);
  const toAge = clampNumber(projectionToAge);
  if(startAge <= 0 || toAge <= startAge) return { rows: [], sipRows: [], error:'Invalid ages' };

  const annualReturn = clampNumber(returnPct) / 100;
  const monthlyReturn = Math.pow(1 + annualReturn, 1/12) - 1;
  const annualInflation = clampNumber(inflationPct) / 100;
  const monthlyInflation = Math.pow(1 + annualInflation, 1/12) - 1;
  const annualSalaryGrowth = clampNumber(salaryGrowthPct) / 100;
  const swrMultiplier = 1 / (clampNumber(swrPct) / 100 || 0.04);

  const emergencyTargetAmt = clampNumber(emergencyTarget);
  const emergencyMonthly = clampNumber(emergencyMonthlyContribution);
  const emergencyBankMonthlyReturn = (clampNumber(emergencyInterestPct) / 100) / 12;

  const monthsToProject = (toAge - startAge) * 12;
  let portfolio = clampNumber(existingCorpus); // start exactly at user corpus
  let emergencyCash = 0;
  let monthlyIncome = clampNumber(annualIncome) / 12;

  // SIP
  let sipMonthly = clampNumber(fixedMonthlySIP); // if 0 => leftover mode
  const sipStepUpRate = clampNumber(sipStepUpPct) / 100;

  // planned retirement age
  const plannedRetAge = clampNumber(plannedRetirementAge); // 0 = not set

  // child birth ages
  const childBirthAges = [];
  if(Number(numberOfKids) > 0){
    for(let i=0;i<numberOfKids;i++){
      childBirthAges.push(startAge + Number(yearsToKidsPlan) + i*2);
    }
  }

  const yearlySnapshots = [];
  const sipYearlySnapshots = [];
  
  // Education fund tracking (separate from main portfolio)
  const educationFunds = {}; // { eventId: corpus }
  if(lifeEvents && lifeEvents.length > 0) {
    lifeEvents.forEach(event => {
      if(event.type === 'kids' && event.monthlyEducationSIP > 0) {
        educationFunds[event.id] = 0;
      }
    });
  }

  // Add initial snapshot at current age with existing corpus
  const initialRequiredCorpus = Math.round(baseMonthlyExpense * 12 * swrMultiplier);
  yearlySnapshots.push({
    age: startAge,
    portfolio: Math.round(portfolio),
    requiredCorpus: initialRequiredCorpus,
    totalYearlyExpense: Math.round(baseMonthlyExpense * 12),
    majorGoalsExpense: 0,
    yearlySavings: 0,
    emergencyCash: 0,
    yearlySIP: 0,
    educationFunds: {}
  });

  // For yearly accumulation
  let yearSIPSum = 0;
  let yearExpenseSum = 0;
  let yearMajorGoalsSum = 0;
  let yearSavingsSum = 0;
  let yearIncomeSum = 0;
  let yearEmergencyContributionSum = 0;
  let fiAchievedAge = null; // Track when FI is first achieved

  for(let month = 0; month < monthsToProject; month++){
    const yearIndex = Math.floor(month / 12);
    const monthOfYear = (month % 12) + 1;

    // apply salary growth & SIP step-up at start of year (month > 0 && monthOfYear === 1)
    // but ONLY if NOT already past retirement age at the start of this year.
    // start-of-year age (integer) = startAge + yearIndex
    const startOfYearAge = startAge + yearIndex;
    if(month > 0 && monthOfYear === 1){
      // Check if still working at start of this year
      // If plannedRetAge > 0: work until and including retirement age year (retire AFTER that year)
      // If plannedRetAge = 0: compare against fiAchievedAge (if FI not yet achieved, continue working)
      const effectiveRetAgeForGrowth = plannedRetAge > 0 ? plannedRetAge : fiAchievedAge;
      const stillWorking = effectiveRetAgeForGrowth === null ||
        (plannedRetAge > 0 ? startOfYearAge < effectiveRetAgeForGrowth : startOfYearAge <= effectiveRetAgeForGrowth);
      
      if(stillWorking){
        // still working at start of this year -> apply salary growth
        monthlyIncome = monthlyIncome * (1 + annualSalaryGrowth);
        // apply SIP step-up only if fixed SIP mode and still working
        if(clampNumber(fixedMonthlySIP) > 0){
          sipMonthly = sipMonthly * (1 + sipStepUpRate);
        }
      } else {
        // retired at or before start of this year: do not grow salary or step-up SIP
      }
    }

    // inflation factor for this month (floating years passed)
    const yearsPassed = yearIndex + (monthOfYear - 1)/12;
    const inflationFactor = Math.pow(1 + annualInflation, yearsPassed);

    // monthly base expenses inflated (with lifestyle inflation)
    const lifestyleInflationFactor = Math.pow(1 + (lifestyleInflationRate/100), yearsPassed);
    const monthlyExpenseInflated = baseMonthlyExpense * inflationFactor * lifestyleInflationFactor;

    // Annual insurance premiums (spread across the year)
    let monthlyInsuranceCost = 0;
    if(monthOfYear === 3) { // March - health insurance renewal
      monthlyInsuranceCost += healthInsurancePremium * inflationFactor;
    }
    if(monthOfYear === 6) { // June - life insurance renewal
      monthlyInsuranceCost += lifeInsurancePremium * inflationFactor;
    }

    // Annual vacation budget (December)
    let monthlyVacationCost = 0;
    if(monthOfYear === 12) {
      monthlyVacationCost = annualVacationBudget * inflationFactor;
    }

    // Major goals expenses (lump sum in December of target year)
    // Note: goal amounts are NOT inflation-adjusted - enter the amount you need in that future year
    let majorGoalsExpenseThisMonth = 0;
    if(majorGoals && majorGoals.length > 0 && monthOfYear === 12) {
      // Current simulation year (calendar year)
      const simulationYear = currentYear + yearIndex;
      majorGoals.forEach(goal => {
        const targetYear = goal.targetYear || 0;
        if(targetYear > 0 && simulationYear === targetYear) {
          majorGoalsExpenseThisMonth += (goal.targetAmount || 0);
        }
      });
    }

    // monthly child expense
    let monthlyChildExpense = 0;
    childBirthAges.forEach(birthAge => {
      const childAge = (startAge + yearsPassed) - birthAge;
      if(childAge >= 0 && childAge < childDependentYears){
        monthlyChildExpense += (childAnnualExpensePerChild / 12) * inflationFactor;
      }
    });

    // Education Fund Tracking (separate from main portfolio, 12% annual returns)
    const educationMonthlyReturn = Math.pow(1.12, 1/12) - 1; // 12% annual = ~0.95% monthly
    
    // Life Events expenses (houses, kids, marriages, cars, etc.)
    let lifeEventsMonthlyExpense = 0;
    let lifeEventsOneTimeExpense = 0;
    let educationReleaseThisMonth = 0;
    
    if(lifeEvents && lifeEvents.length > 0) {
      lifeEvents.forEach(event => {
        const eventYear = currentYear + (event.yearFromNow || 0);
        const simulationYear = currentYear + yearIndex;
        const yearsSinceEvent = yearIndex - (event.yearFromNow || 0);
        
        // One-time expenses (down payment, marriage cost, etc.) - paid in January of event year
        // Note: down payments and one-time costs are NOT inflated - enter future values
        if(simulationYear === eventYear && monthOfYear === 1) {
          if(event.downPayment) {
            lifeEventsOneTimeExpense += event.downPayment;
          }
          if(event.oneTimeExpense && event.type !== 'kids') {
            lifeEventsOneTimeExpense += event.oneTimeExpense;
          }
        }
        
        // EMI for house/car loans - starts from event year onwards for loan tenure
        if(event.type === 'house' || event.type === 'car') {
          if(yearsSinceEvent >= 0 && yearsSinceEvent < (event.loanTenureYears || 0)) {
            if(event.loanAmount && event.loanTenureYears) {
              const monthlyRate = clampNumber(event.interestRate) / 100 / 12;
              const tenureMonths = event.loanTenureYears * 12;
              // 0% interest: equal instalments of principal / tenure (the EMI formula would divide by zero)
              const emi = monthlyRate === 0
                ? event.loanAmount / tenureMonths
                : event.loanAmount * monthlyRate * Math.pow(1 + monthlyRate, tenureMonths) / (Math.pow(1 + monthlyRate, tenureMonths) - 1);
              lifeEventsMonthlyExpense += emi;
            }
          }
        }
        
        // Kids expenses - recurring monthly + education SIP investment
        if(event.type === 'kids') {
          const childBirthAge = startAge + (event.yearFromNow || 0);
          const childCurrentAge = (startAge + yearsPassed) - childBirthAge;
          const dependentYears = event.dependentYears || 22;
          
          if(childCurrentAge >= 0 && childCurrentAge < dependentYears) {
            lifeEventsMonthlyExpense += (event.recurringMonthlyExpense || 0) * inflationFactor;
          }
          
          // Education SIP: invest monthly from birth to dependent years (tracked separately with 12% returns)
          // The SIP is real money leaving the household cash flow (counted as a monthly expense), enters the fund
          // before growth (same convention as the main portfolio), and any balance left when the dependent period
          // ends is released into the main portfolio.
          if(event.monthlyEducationSIP > 0 && educationFunds[event.id] !== undefined) {
            if(childCurrentAge >= 0 && childCurrentAge < dependentYears) {
              educationFunds[event.id] = (educationFunds[event.id] + event.monthlyEducationSIP) * (1 + educationMonthlyReturn);
              lifeEventsMonthlyExpense += event.monthlyEducationSIP;
            } else if(childCurrentAge >= dependentYears && educationFunds[event.id] > 0) {
              educationReleaseThisMonth += educationFunds[event.id];
              educationFunds[event.id] = 0;
            }
          }
          
          // Education lumpsum at age 18 (December of that year) - only if oneTimeExpense is set
          if(Math.floor(childCurrentAge + 1e-9) === 18 && monthOfYear === 12 && event.oneTimeExpense) {
            // Entered in today's money, inflated from today (same basis as the legacy per-child lump sum);
            // the child's education fund (if any) pays first.
            let lump = event.oneTimeExpense * Math.pow(1 + annualInflation, yearIndex);
            if(educationFunds[event.id] > 0){
              const used = Math.min(educationFunds[event.id], lump);
              educationFunds[event.id] -= used;
              lump -= used;
            }
            lifeEventsOneTimeExpense += lump;
          }
        }
        
        // Marriage/Other - recurring expenses start from event year
        if((event.type === 'marriage' || event.type === 'other') && yearsSinceEvent >= 0) {
          lifeEventsMonthlyExpense += (event.recurringMonthlyExpense || 0) * inflationFactor;
        }
      });
    }

    // car replacement lump (if due, at month 12 of the year when yearsSinceStart % carReplacementEveryYears === 0)
    let carThisMonth = 0;
    const yearsSinceStart = yearIndex;
    if(carReplacementCost > 0 && carReplacementEveryYears > 0 && yearsSinceStart > 0 && (yearsSinceStart % carReplacementEveryYears) === 0 && monthOfYear === 12){
      carThisMonth = carReplacementCost * Math.pow(1 + annualInflation, yearsSinceStart);
    }

    // education lump at end of year for children turning 18
    let educationThisMonth = 0;
    childBirthAges.forEach(birthAge => {
      const childExactAge = (startAge + yearsPassed) - birthAge;
      if(Math.floor(childExactAge + 1e-9) === 18 && monthOfYear === 12){
        educationThisMonth += childEducationLumpSumPerChild * Math.pow(1 + annualInflation, yearsSinceStart);
      }
    });

    // emergency contribution this month (cap to remaining)
    let emergencyContributionThisMonth = 0;
    if(emergencyCash < emergencyTargetAmt && emergencyMonthly > 0){
      emergencyContributionThisMonth = Math.min(emergencyMonthly, Math.max(0, emergencyTargetAmt - emergencyCash));
    }

    // Check if FI achieved this month (portfolio >= required corpus)
    // For auto-retirement (plannedRetAge = 0), we need to ensure portfolio can sustain till projectionToAge
    // Calculate corpus needed considering remaining lifespan and future inflation
    const currentYearlyExpense = baseMonthlyExpense * inflationFactor * lifestyleInflationFactor * 12;
    let requiredCorpusForAutoRetirement = currentYearlyExpense * swrMultiplier;
    
    // If plannedRetAge = 0 (auto-retirement), apply stricter check
    if(plannedRetAge === 0) {
      // Add cost of all future major goals to required corpus (no inflation - goals already in future value)
      let futureGoalsCost = 0;
      const currentSimYear = currentYear + yearIndex;
      majorGoals.forEach(goal => {
        const targetYear = goal.targetYear || 0;
        if (targetYear > currentSimYear) {
          futureGoalsCost += (goal.targetAmount || 0);
        }
      });
      requiredCorpusForAutoRetirement += futureGoalsCost;
      
      // Add sustainability buffer: increase required corpus by 25% to account for longevity risk
      // and ensure portfolio doesn't deplete before projectionToAge
      requiredCorpusForAutoRetirement *= 1.25;
    }
    
    if(fiAchievedAge === null && portfolio >= requiredCorpusForAutoRetirement) {
      fiAchievedAge = startAge + yearsPassed;
    }

    // Determine whether we are retired for THIS month
    // If plannedRetAge > 0: retire when age > plannedRetAge (retire in the year AFTER reaching retirement age)
    // If plannedRetAge = 0: retire automatically when FI is achieved
    const floatingAge = startAge + yearsPassed;
    const effectiveRetirementAge = plannedRetAge > 0 ? plannedRetAge : fiAchievedAge;
    // Planned age A means working through the month before age A.0, so retirement starts AT age A (60 months for 30 -> 35).
    // Auto (FI) retirement keeps the original rule: the month FI is detected is still a working month.
    const isRetiredThisMonth = effectiveRetirementAge !== null &&
      (plannedRetAge > 0 ? floatingAge >= effectiveRetirementAge - 1e-9 : floatingAge > effectiveRetirementAge);

    // monthly income for this month (0 if retired)
    const monthlyIncomeNow = isRetiredThisMonth ? 0 : netAnnualIncome(monthlyIncome * 12, incomeTaxMode, incomeTaxPct) / 12;

    // Total monthly expenses including new categories
    // NOTE: majorGoalsExpenseThisMonth is NOT included here because it's a direct portfolio withdrawal
    const totalMonthlyExpenses = (monthlyExpenseInflated || 0) + (monthlyChildExpense || 0) + (emergencyContributionThisMonth || 0) + 
                                (carThisMonth || 0) + (educationThisMonth || 0) + (monthlyInsuranceCost || 0) + 
                                (monthlyVacationCost || 0) + 
                                (lifeEventsMonthlyExpense || 0) + (lifeEventsOneTimeExpense || 0);

    // monthly available after all expenses (excluding major goals which come from portfolio)
    const monthlyAvailable = monthlyIncomeNow - totalMonthlyExpenses;

    // determine monthly SIP to invest
    let monthlySIPToInvest = 0;
    if(clampNumber(fixedMonthlySIP) > 0){
      // fixed SIP mode: invest fixedSIP but only while not retired; cap to available (can't invest more than available)
      if(!isRetiredThisMonth){
        monthlySIPToInvest = Math.min(sipMonthly, Math.max(0, monthlyAvailable));
      } else {
        monthlySIPToInvest = 0; // SIP stops after retirement (Option A)
      }
    } else {
      // leftover mode: invest leftover only while not retired (Option A)
      if(!isRetiredThisMonth){
        monthlySIPToInvest = Math.max(0, monthlyAvailable);
      } else {
        monthlySIPToInvest = 0;
      }
    }

    if(monthlySIPToInvest < 0) monthlySIPToInvest = 0;

    // update emergency cash first (it sits separate, grows with bank interest then we add contribution)
    emergencyCash = emergencyCash * (1 + emergencyBankMonthlyReturn) + emergencyContributionThisMonth;

    // Update portfolio: contributions enter the portfolio, then monthly growth applies
    if(monthlySIPToInvest > 0) portfolio += monthlySIPToInvest;
    portfolio = portfolio * (1 + monthlyReturn);
    portfolio += educationReleaseThisMonth;   // leftover education fund released to the portfolio

    // Deduct major goals expenses from portfolio (lump sum withdrawals)
    if(majorGoalsExpenseThisMonth > 0) {
      portfolio = Math.max(0, portfolio - majorGoalsExpenseThisMonth);
    }

    // During retirement: if expenses exceed income, withdraw deficit from portfolio
    if(monthlyAvailable < 0) {
      portfolio = Math.max(0, portfolio + monthlyAvailable); // monthlyAvailable is negative, so this subtracts
    }

    // accumulate monthly values for yearly summary
    yearSIPSum += (monthlySIPToInvest || 0);
    yearExpenseSum += (totalMonthlyExpenses || 0);
    yearMajorGoalsSum += (majorGoalsExpenseThisMonth || 0);
    yearSavingsSum += Math.max(0, monthlyIncomeNow - totalMonthlyExpenses);
    yearIncomeSum += monthlyIncomeNow;
    yearEmergencyContributionSum += (emergencyContributionThisMonth || 0);

    // end of year snapshot
    if(monthOfYear === 12){
      const ageNow = startAge + yearIndex + 1;
      
      // Calculate future major goals that still need to be funded (no inflation - goals already in future value)
      let futureGoalsCost = 0;
      const currentSimYear = currentYear + yearIndex;
      majorGoals.forEach(goal => {
        const targetYear = goal.targetYear || 0;
        if (targetYear > currentSimYear) {
          futureGoalsCost += (goal.targetAmount || 0);
        }
      });
      
      // expenses at the END of this year (same inflation incl. lifestyle drift used by the FI test inside the loop)
      const baseCorpusNeeded = baseYearlyExpense * Math.pow(1 + annualInflation, yearIndex + 1) * Math.pow(1 + lifestyleInflationRate/100, yearIndex + 1) * swrMultiplier;
      const requiredCorpus = Math.round(baseCorpusNeeded + futureGoalsCost);

      // Copy education funds for this year's snapshot
      const educationFundsCopy = {};
      Object.keys(educationFunds).forEach(key => {
        educationFundsCopy[key] = Math.round(educationFunds[key]);
      });
      
      // Check if retired for this year
      // Use effectiveRetirementAge (plannedRetAge if set, otherwise fiAchievedAge)
      const effectiveRetAgeForYear = plannedRetAge > 0 ? plannedRetAge : fiAchievedAge;
      // If FI was achieved before this year ends, zero out savings
      // ageNow is integer age at END of year (startAge + yearIndex + 1)
      // effectiveRetAgeForYear is floating age when retirement happened
      // For planned retirement: if planned age is 60, retire at 61 (so ageNow > plannedRetAge)
      // For auto retirement (FI): if FI achieved at 35.2, then age 36 onwards should show 0 savings
      const isRetiredThisYear = effectiveRetAgeForYear !== null && (ageNow > effectiveRetAgeForYear);
      
      yearlySnapshots.push({
        age: ageNow,
        portfolio: Math.round(portfolio),
        requiredCorpus,
        totalYearlyExpense: Math.round(yearExpenseSum),
        majorGoalsExpense: Math.round(yearMajorGoalsSum),
        yearlyIncome: Math.round(yearIncomeSum),
        yearlySavings: isRetiredThisYear ? 0 : Math.round(yearSavingsSum),
        emergencyCash: Math.round(emergencyCash),
        yearlySIP: isRetiredThisYear ? 0 : Math.round(yearSIPSum),
        educationFunds: educationFundsCopy
      });

      sipYearlySnapshots.push({ age: ageNow, yearlySIP: Math.round(yearSIPSum) });

      // reset yearly accumulators
      yearSIPSum = 0;
      yearExpenseSum = 0;
      yearMajorGoalsSum = 0;
      yearSavingsSum = 0;
      yearIncomeSum = 0;
      yearEmergencyContributionSum = 0;
    }
  } // end months loop

  const retirementAge = plannedRetAge > 0 ? plannedRetAge : fiAchievedAge;
  return { rows: yearlySnapshots, sipRows: sipYearlySnapshots, monthlyStart: monthlyIncome, retirementAge, fiDetectedAge: fiAchievedAge };
}
