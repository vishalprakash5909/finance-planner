// Quick-start templates (income profiles). Extracted from app.jsx so tests can sweep all of them.
export const templates = [
    // Fresh Graduate - 3 levels
    {
      id: 'fresh-grad-3.6',
      name: '🎓 Fresh Graduate - Entry (₹3.6L)',
      description: 'Tier-2 city or small company, basic expenses',
      config: {
        annualIncome: 360000, currentAge: 22, existingCorpus: 5000, projectionToAge: 90, plannedRetirementAge: 55,
        returnPct: 11, inflationPct: 6, salaryGrowthPct: 12, swrPct: 4,
        emergencyTarget: 100000, emergencyMonthlyContribution: 3000, emergencyInterestPct: 7,
        fixedMonthlySIP: 5000, sipStepUpPct: 10, healthInsurancePremium: 5000, lifeInsurancePremium: 8000,
        annualVacationBudget: 20000, lifestyleInflationRate: 0,
        expenses: [
          { id: 1, name: 'Rent', monthly: 5000 }, { id: 2, name: 'Food & Groceries', monthly: 4000 },
          { id: 3, name: 'Transport', monthly: 1500 }, { id: 4, name: 'Internet & Mobile', monthly: 800 },
          { id: 5, name: 'Entertainment', monthly: 1500 }
        ],
        majorGoals: []
      }
    },
    {
      id: 'fresh-grad-5',
      name: '🎓 Fresh Graduate - Standard (₹5L)',
      description: 'Metro city, standard fresher package',
      config: {
        annualIncome: 500000, currentAge: 22, existingCorpus: 10000, projectionToAge: 90, plannedRetirementAge: 55,
        returnPct: 11, inflationPct: 6, salaryGrowthPct: 12, swrPct: 4,
        emergencyTarget: 150000, emergencyMonthlyContribution: 5000, emergencyInterestPct: 7,
        fixedMonthlySIP: 10000, sipStepUpPct: 10, healthInsurancePremium: 8000, lifeInsurancePremium: 12000,
        annualVacationBudget: 30000, lifestyleInflationRate: 0,
        expenses: [
          { id: 1, name: 'Rent', monthly: 8000 }, { id: 2, name: 'Food & Groceries', monthly: 6000 },
          { id: 3, name: 'Transport', monthly: 2000 }, { id: 4, name: 'Internet & Mobile', monthly: 1000 },
          { id: 5, name: 'Entertainment', monthly: 2000 }
        ],
        majorGoals: []
      }
    },
    {
      id: 'fresh-grad-8',
      name: '🎓 Fresh Graduate - Premium (₹8L)',
      description: 'Top college or tech company, high package',
      config: {
        annualIncome: 800000, currentAge: 22, existingCorpus: 20000, projectionToAge: 90, plannedRetirementAge: 50,
        returnPct: 11, inflationPct: 6, salaryGrowthPct: 15, swrPct: 4,
        emergencyTarget: 200000, emergencyMonthlyContribution: 8000, emergencyInterestPct: 7,
        fixedMonthlySIP: 20000, sipStepUpPct: 12, healthInsurancePremium: 10000, lifeInsurancePremium: 15000,
        annualVacationBudget: 50000, lifestyleInflationRate: 0,
        expenses: [
          { id: 1, name: 'Rent', monthly: 12000 }, { id: 2, name: 'Food & Groceries', monthly: 8000 },
          { id: 3, name: 'Transport', monthly: 3000 }, { id: 4, name: 'Internet & Mobile', monthly: 1200 },
          { id: 5, name: 'Entertainment', monthly: 3500 }, { id: 6, name: 'Gym & Fitness', monthly: 1500 }
        ],
        majorGoals: []
      }
    },

    // Young Professional (25-28) - 4 levels
    {
      id: 'young-prof-6',
      name: '💼 Young Professional - Basic (₹6L)',
      description: '2-3 years exp, smaller company or tier-2 city',
      config: {
        annualIncome: 600000, currentAge: 26, existingCorpus: 80000, projectionToAge: 90, plannedRetirementAge: 55,
        returnPct: 11, inflationPct: 6, salaryGrowthPct: 10, swrPct: 4,
        emergencyTarget: 180000, emergencyMonthlyContribution: 0, emergencyInterestPct: 7,
        fixedMonthlySIP: 15000, sipStepUpPct: 9, healthInsurancePremium: 10000, lifeInsurancePremium: 18000,
        annualVacationBudget: 40000, lifestyleInflationRate: 0,
        expenses: [
          { id: 1, name: 'Rent/EMI', monthly: 10000 }, { id: 2, name: 'Food & Groceries', monthly: 7000 },
          { id: 3, name: 'Transport/Fuel', monthly: 2500 }, { id: 4, name: 'Internet & Mobile', monthly: 1200 },
          { id: 5, name: 'Entertainment', monthly: 3000 }
        ],
        majorGoals: []
      }
    },
    {
      id: 'young-prof-10',
      name: '💼 Young Professional - Average (₹10L)',
      description: '3-4 years exp, good company, planning marriage',
      config: {
        annualIncome: 1000000, currentAge: 27, existingCorpus: 200000, projectionToAge: 90, plannedRetirementAge: 50,
        returnPct: 11, inflationPct: 6, salaryGrowthPct: 10, swrPct: 4,
        emergencyTarget: 300000, emergencyMonthlyContribution: 0, emergencyInterestPct: 7,
        fixedMonthlySIP: 30000, sipStepUpPct: 10, healthInsurancePremium: 15000, lifeInsurancePremium: 25000,
        annualVacationBudget: 80000, lifestyleInflationRate: 0,
        expenses: [
          { id: 1, name: 'Rent/EMI', monthly: 18000 }, { id: 2, name: 'Food & Groceries', monthly: 10000 },
          { id: 3, name: 'Transport/Fuel', monthly: 4000 }, { id: 4, name: 'Internet & Mobile', monthly: 1500 },
          { id: 5, name: 'Entertainment', monthly: 5000 }, { id: 6, name: 'Gym & Fitness', monthly: 2000 }
        ],
        majorGoals: [
          { id: Date.now(), name: 'Wedding', targetAmount: 1000000, targetYear: new Date().getFullYear() + 2, category: 'Family' }
        ]
      }
    },
    {
      id: 'young-prof-15',
      name: '💼 Young Professional - High (₹15L)',
      description: '4-5 years exp, premium tech or consulting',
      config: {
        annualIncome: 1500000, currentAge: 27, existingCorpus: 400000, projectionToAge: 90, plannedRetirementAge: 48,
        returnPct: 11, inflationPct: 6, salaryGrowthPct: 12, swrPct: 4,
        emergencyTarget: 450000, emergencyMonthlyContribution: 0, emergencyInterestPct: 7,
        fixedMonthlySIP: 50000, sipStepUpPct: 12, healthInsurancePremium: 20000, lifeInsurancePremium: 35000,
        annualVacationBudget: 150000, lifestyleInflationRate: 0,
        expenses: [
          { id: 1, name: 'Rent/EMI', monthly: 25000 }, { id: 2, name: 'Food & Groceries', monthly: 12000 },
          { id: 3, name: 'Transport/Fuel', monthly: 6000 }, { id: 4, name: 'Internet & Mobile', monthly: 2000 },
          { id: 5, name: 'Entertainment', monthly: 8000 }, { id: 6, name: 'Gym & Fitness', monthly: 3000 }
        ],
        majorGoals: [
          { id: Date.now(), name: 'Wedding', targetAmount: 1500000, targetYear: new Date().getFullYear() + 2, category: 'Family' }
        ]
      }
    },
    {
      id: 'young-prof-20',
      name: '💼 Young Professional - Elite (₹20L)',
      description: '5+ years exp, senior position, aggressive saver',
      config: {
        annualIncome: 2000000, currentAge: 28, existingCorpus: 600000, projectionToAge: 90, plannedRetirementAge: 45,
        returnPct: 11, inflationPct: 6, salaryGrowthPct: 12, swrPct: 4,
        emergencyTarget: 600000, emergencyMonthlyContribution: 0, emergencyInterestPct: 7,
        fixedMonthlySIP: 70000, sipStepUpPct: 12, healthInsurancePremium: 25000, lifeInsurancePremium: 40000,
        annualVacationBudget: 200000, lifestyleInflationRate: 0,
        expenses: [
          { id: 1, name: 'Rent/EMI', monthly: 35000 }, { id: 2, name: 'Food & Groceries', monthly: 15000 },
          { id: 3, name: 'Transport/Fuel', monthly: 8000 }, { id: 4, name: 'Internet & Mobile', monthly: 2500 },
          { id: 5, name: 'Entertainment', monthly: 10000 }, { id: 6, name: 'Gym & Fitness', monthly: 4000 }
        ],
        majorGoals: [
          { id: Date.now(), name: 'Wedding', targetAmount: 2000000, targetYear: new Date().getFullYear() + 1, category: 'Family' },
          { id: Date.now() + 1, name: 'Home Down Payment', targetAmount: 2500000, targetYear: new Date().getFullYear() + 3, category: 'Property' }
        ]
      }
    },

    // Mid-Career (30-35) - 5 levels
    {
      id: 'mid-career-12',
      name: '🏢 Mid-Career - Basic (₹12L)',
      description: '6-8 years exp, married, planning stability',
      config: {
        annualIncome: 1200000, currentAge: 32, existingCorpus: 500000, projectionToAge: 90, plannedRetirementAge: 58,
        returnPct: 11, inflationPct: 6, salaryGrowthPct: 8, swrPct: 4,
        emergencyTarget: 360000, emergencyMonthlyContribution: 0, emergencyInterestPct: 7,
        fixedMonthlySIP: 35000, sipStepUpPct: 8, healthInsurancePremium: 20000, lifeInsurancePremium: 30000,
        annualVacationBudget: 80000, lifestyleInflationRate: 0,
        expenses: [
          { id: 1, name: 'Home Loan EMI', monthly: 22000 }, { id: 2, name: 'Food & Groceries', monthly: 12000 },
          { id: 3, name: 'Transport/Fuel', monthly: 5000 }, { id: 4, name: 'Utilities', monthly: 2500 },
          { id: 5, name: 'Kids Education', monthly: 8000 }, { id: 6, name: 'Entertainment', monthly: 4000 },
          { id: 7, name: 'Parents Support', monthly: 5000 }
        ],
        majorGoals: [
          { id: Date.now(), name: 'Child Education Fund', targetAmount: 1500000, targetYear: new Date().getFullYear() + 12, category: 'Education' }
        ]
      }
    },
    {
      id: 'mid-career-18',
      name: '🏢 Mid-Career - Average (₹18L)',
      description: '7-10 years exp, family, home ownership',
      config: {
        annualIncome: 1800000, currentAge: 32, existingCorpus: 800000, projectionToAge: 90, plannedRetirementAge: 55,
        returnPct: 11, inflationPct: 6, salaryGrowthPct: 9, swrPct: 4,
        emergencyTarget: 540000, emergencyMonthlyContribution: 0, emergencyInterestPct: 7,
        fixedMonthlySIP: 55000, sipStepUpPct: 10, healthInsurancePremium: 25000, lifeInsurancePremium: 40000,
        annualVacationBudget: 120000, lifestyleInflationRate: 0,
        expenses: [
          { id: 1, name: 'Home Loan EMI', monthly: 35000 }, { id: 2, name: 'Food & Groceries', monthly: 15000 },
          { id: 3, name: 'Transport/Fuel', monthly: 6000 }, { id: 4, name: 'Utilities', monthly: 3000 },
          { id: 5, name: 'Kids Education', monthly: 10000 }, { id: 6, name: 'Entertainment', monthly: 5000 },
          { id: 7, name: 'Parents Support', monthly: 8000 }
        ],
        majorGoals: [
          { id: Date.now(), name: 'Child Higher Education', targetAmount: 2000000, targetYear: new Date().getFullYear() + 15, category: 'Education' },
          { id: Date.now() + 1, name: 'Luxury Car', targetAmount: 1500000, targetYear: new Date().getFullYear() + 5, category: 'Lifestyle' }
        ]
      }
    },
    {
      id: 'mid-career-25',
      name: '🏢 Mid-Career - High (₹25L)',
      description: '8-12 years exp, senior position, aggressive wealth building',
      config: {
        annualIncome: 2500000, currentAge: 30, existingCorpus: 1200000, projectionToAge: 90, plannedRetirementAge: 0,
        returnPct: 11, inflationPct: 6, salaryGrowthPct: 10, swrPct: 4,
        emergencyTarget: 750000, emergencyMonthlyContribution: 0, emergencyInterestPct: 7,
        fixedMonthlySIP: 90000, sipStepUpPct: 12, healthInsurancePremium: 30000, lifeInsurancePremium: 50000,
        annualVacationBudget: 120000, lifestyleInflationRate: 0,
        expenses: [
          { id: 1, name: 'Home Loan EMI', monthly: 35000 }, { id: 2, name: 'Food & Groceries', monthly: 15000 },
          { id: 3, name: 'Transport/Fuel', monthly: 6000 }, { id: 4, name: 'Utilities', monthly: 3000 },
          { id: 5, name: 'Kids Education', monthly: 12000 }, { id: 6, name: 'Entertainment', monthly: 6000 },
          { id: 7, name: 'Parents Support', monthly: 8000 }, { id: 8, name: 'Help & Staff', monthly: 5000 }
        ],
        majorGoals: [
          { id: Date.now(), name: 'Child Higher Education', targetAmount: 2000000, targetYear: new Date().getFullYear() + 14, category: 'Education' },
          { id: Date.now() + 1, name: 'Premium Car', targetAmount: 1500000, targetYear: new Date().getFullYear() + 4, category: 'Lifestyle' }
        ]
      }
    },
    {
      id: 'mid-career-30',
      name: '🏢 Mid-Career - Premium (₹30L)',
      description: '10+ years exp, leadership role, multiple goals',
      config: {
        annualIncome: 3000000, currentAge: 33, existingCorpus: 1500000, projectionToAge: 90, plannedRetirementAge: 0,
        returnPct: 11, inflationPct: 6, salaryGrowthPct: 10, swrPct: 4,
        emergencyTarget: 900000, emergencyMonthlyContribution: 0, emergencyInterestPct: 7,
        fixedMonthlySIP: 110000, sipStepUpPct: 12, healthInsurancePremium: 35000, lifeInsurancePremium: 60000,
        annualVacationBudget: 180000, lifestyleInflationRate: 0,
        expenses: [
          { id: 1, name: 'Home Loan EMI', monthly: 42000 }, { id: 2, name: 'Food & Groceries', monthly: 16000 },
          { id: 3, name: 'Transport/Fuel', monthly: 8000 }, { id: 4, name: 'Utilities', monthly: 4000 },
          { id: 5, name: 'Kids Education', monthly: 16000 }, { id: 6, name: 'Entertainment', monthly: 8000 },
          { id: 7, name: 'Parents Support', monthly: 10000 }, { id: 8, name: 'Help & Staff', monthly: 6000 }
        ],
        majorGoals: [
          { id: Date.now(), name: 'Child Higher Education', targetAmount: 2500000, targetYear: new Date().getFullYear() + 13, category: 'Education' },
          { id: Date.now() + 1, name: 'Luxury Car', targetAmount: 2000000, targetYear: new Date().getFullYear() + 3, category: 'Lifestyle' }
        ]
      }
    },
    {
      id: 'mid-career-35',
      name: '🏢 Mid-Career - Elite (₹35L)',
      description: '12+ years exp, VP/Director level, early retirement target',
      config: {
        annualIncome: 3500000, currentAge: 34, existingCorpus: 2000000, projectionToAge: 90, plannedRetirementAge: 58,
        returnPct: 11, inflationPct: 6, salaryGrowthPct: 10, swrPct: 4,
        emergencyTarget: 1050000, emergencyMonthlyContribution: 0, emergencyInterestPct: 7,
        fixedMonthlySIP: 120000, sipStepUpPct: 12, healthInsurancePremium: 40000, lifeInsurancePremium: 70000,
        annualVacationBudget: 300000, lifestyleInflationRate: 0,
        expenses: [
          { id: 1, name: 'Home Loan EMI', monthly: 60000 }, { id: 2, name: 'Food & Groceries', monthly: 25000 },
          { id: 3, name: 'Transport/Fuel', monthly: 12000 }, { id: 4, name: 'Utilities', monthly: 6000 },
          { id: 5, name: 'Kids Education', monthly: 25000 }, { id: 6, name: 'Entertainment', monthly: 12000 },
          { id: 7, name: 'Parents Support', monthly: 15000 }, { id: 8, name: 'Help & Staff', monthly: 10000 }
        ],
        majorGoals: [
          { id: Date.now(), name: 'Child Higher Education', targetAmount: 3500000, targetYear: new Date().getFullYear() + 12, category: 'Education' },
          { id: Date.now() + 1, name: 'Premium Luxury Car', targetAmount: 3000000, targetYear: new Date().getFullYear() + 2, category: 'Lifestyle' },
          { id: Date.now() + 2, name: 'Investment Property', targetAmount: 5000000, targetYear: new Date().getFullYear() + 6, category: 'Property' }
        ]
      }
    },
    {
      id: 'senior-40-20',
      name: '40 yrs, ₹20L - Senior Professional',
      description: 'Age 40, ₹20L income, 15 years to retirement',
      config: {
        annualIncome: 2000000,
        currentAge: 40,
        existingCorpus: 2500000,
        projectionToAge: 85,
        plannedRetirementAge: 0,
        returnPct: 10,
        inflationPct: 6,
        salaryGrowthPct: 6,
        swrPct: 4,
        emergencyTarget: 600000,
        emergencyMonthlyContribution: 0,
        emergencyInterestPct: 7,
        fixedMonthlySIP: 60000,
        sipStepUpPct: 10,
        healthInsurancePremium: 25000,
        lifeInsurancePremium: 60000,
        annualVacationBudget: 120000,
        lifestyleInflationRate: 0,
        expenses: [
          { id: Date.now(), name: 'Home Maintenance', monthly: 18000, category: 'Housing' },
          { id: Date.now() + 1, name: 'Groceries & Food', monthly: 14000, category: 'Food' },
          { id: Date.now() + 2, name: 'Utilities', monthly: 6000, category: 'Housing' },
          { id: Date.now() + 3, name: 'Healthcare & Insurance', monthly: 20000, category: 'Healthcare' },
          { id: Date.now() + 4, name: 'Parents Healthcare', monthly: 12000, category: 'Healthcare' },
          { id: Date.now() + 5, name: 'Transport', monthly: 10000, category: 'Transport' }
        ],
        majorGoals: [
          { id: Date.now(), name: 'Child Marriage', targetAmount: 1500000, targetYear: new Date().getFullYear() + 8, category: 'Family' }
        ]
      }
    },
    {
      id: 'senior-40-30',
      name: '40 yrs, ₹30L - Senior Manager',
      description: 'Age 40, ₹30L income, established career',
      config: {
        annualIncome: 3000000,
        currentAge: 40,
        existingCorpus: 40000000,
        projectionToAge: 85,
        plannedRetirementAge: 52,
        expectedReturn: 10,
        inflationRate: 6,
        salaryGrowthRate: 7,
        monthlyEducationSIP: 25000,
        lifeInsurancePremium: 80000,
        annualVacationBudget: 300000,
        lifestyleInflationRate: 0,
        expenses: [
          { id: Date.now(), name: 'Home Maintenance', monthly: 35000, category: 'Housing' },
          { id: Date.now() + 1, name: 'Premium Lifestyle', monthly: 40000, category: 'Lifestyle' },
          { id: Date.now() + 2, name: 'Healthcare & Insurance', monthly: 35000, category: 'Healthcare' },
          { id: Date.now() + 3, name: 'Parents Care', monthly: 20000, category: 'Healthcare' },
          { id: Date.now() + 4, name: 'Utilities & Bills', monthly: 15000, category: 'Housing' }
        ],
        majorGoals: [
          { id: Date.now(), name: 'Child International Education', targetAmount: 5000000, targetYear: new Date().getFullYear() + 5, category: 'Education' },
          { id: Date.now() + 1, name: 'Vacation Home', targetAmount: 10000000, targetYear: new Date().getFullYear() + 10, category: 'Property' }
        ]
      }
    },
    {
      id: 'senior-45-25',
      name: '45 yrs, ₹25L - Experienced Professional',
      description: 'Age 45, ₹25L income, 10 years to retirement',
      config: {
        annualIncome: 2500000,
        currentAge: 45,
        existingCorpus: 5000000,
        projectionToAge: 85,
        plannedRetirementAge: 55,
        returnPct: 10,
        inflationPct: 6,
        salaryGrowthPct: 8,
        swrPct: 4,
        emergencyTarget: 750000,
        emergencyMonthlyContribution: 0,
        emergencyInterestPct: 7,
        fixedMonthlySIP: 90000,
        sipStepUpPct: 10,
        healthInsurancePremium: 30000,
        lifeInsurancePremium: 60000,
        annualVacationBudget: 100000,
        lifestyleInflationRate: 0,
        expenses: [
          { id: Date.now(), name: 'Home Maintenance', monthly: 18000, category: 'Housing' },
          { id: Date.now() + 1, name: 'Living Expenses', monthly: 22000, category: 'Lifestyle' },
          { id: Date.now() + 2, name: 'Healthcare Premium', monthly: 25000, category: 'Healthcare' },
          { id: Date.now() + 3, name: 'Parents Medical', monthly: 12000, category: 'Healthcare' },
          { id: Date.now() + 4, name: 'Utilities', monthly: 8000, category: 'Housing' }
        ],
        majorGoals: [
          { id: Date.now(), name: 'Child Wedding', targetAmount: 1800000, targetYear: new Date().getFullYear() + 5, category: 'Family' }
        ]
      }
    },
    {
      id: 'senior-45-40',
      name: '45 yrs, ₹40L - Senior Executive',
      description: 'Age 45, ₹40L income, high net worth',
      config: {
        annualIncome: 4000000,
        currentAge: 45,
        existingCorpus: 8000000,
        projectionToAge: 85,
        plannedRetirementAge: 0,
        returnPct: 10,
        inflationPct: 6,
        salaryGrowthPct: 5,
        swrPct: 4,
        emergencyTarget: 1200000,
        emergencyMonthlyContribution: 0,
        emergencyInterestPct: 7,
        fixedMonthlySIP: 130000,
        sipStepUpPct: 10,
        healthInsurancePremium: 45000,
        lifeInsurancePremium: 100000,
        annualVacationBudget: 300000,
        lifestyleInflationRate: 0,
        expenses: [
          { id: Date.now(), name: 'Premium Housing', monthly: 38000, category: 'Housing' },
          { id: Date.now() + 1, name: 'Luxury Lifestyle', monthly: 45000, category: 'Lifestyle' },
          { id: Date.now() + 2, name: 'Premium Healthcare', monthly: 38000, category: 'Healthcare' },
          { id: Date.now() + 3, name: 'Family Care', monthly: 22000, category: 'Healthcare' },
          { id: Date.now() + 4, name: 'Staff & Utilities', monthly: 18000, category: 'Housing' }
        ],
        majorGoals: [
          { id: Date.now(), name: 'Child Grand Wedding', targetAmount: 3500000, targetYear: new Date().getFullYear() + 3, category: 'Family' }
        ]
      }
    },
    {
      id: 'senior-50-30',
      name: '50 yrs, ₹30L - Pre-Retirement Phase',
      description: 'Age 50, ₹30L income, 8 years to retirement',
      config: {
        annualIncome: 3000000,
        currentAge: 50,
        existingCorpus: 10000000,
        projectionToAge: 85,
        plannedRetirementAge: 0,
        returnPct: 10,
        inflationPct: 6,
        salaryGrowthPct: 3,
        swrPct: 4,
        emergencyTarget: 900000,
        emergencyMonthlyContribution: 0,
        emergencyInterestPct: 7,
        fixedMonthlySIP: 125000,
        sipStepUpPct: 8,
        healthInsurancePremium: 35000,
        lifeInsurancePremium: 70000,
        annualVacationBudget: 100000,
        lifestyleInflationRate: 0,
        expenses: [
          { id: Date.now(), name: 'Home Maintenance', monthly: 20000, category: 'Housing' },
          { id: Date.now() + 1, name: 'Conservative Lifestyle', monthly: 24000, category: 'Lifestyle' },
          { id: Date.now() + 2, name: 'Senior Healthcare', monthly: 32000, category: 'Healthcare' },
          { id: Date.now() + 3, name: 'Parents/Elder Care', monthly: 15000, category: 'Healthcare' },
          { id: Date.now() + 4, name: 'Utilities', monthly: 9000, category: 'Housing' }
        ],
        majorGoals: [
          { id: Date.now(), name: 'Healthcare Reserve', targetAmount: 1200000, targetYear: new Date().getFullYear() + 5, category: 'Healthcare' }
        ]
      }
    },
    {
      id: 'senior-50-50',
      name: '50 yrs, ₹50L - Senior Executive',
      description: 'Age 50, ₹50L income, wealthy retirement planning',
      config: {
        annualIncome: 5000000,
        currentAge: 50,
        existingCorpus: 15000000,
        projectionToAge: 85,
        plannedRetirementAge: 0,
        returnPct: 10,
        inflationPct: 6,
        salaryGrowthPct: 3,
        swrPct: 4,
        emergencyTarget: 1500000,
        emergencyMonthlyContribution: 0,
        emergencyInterestPct: 7,
        fixedMonthlySIP: 210000,
        sipStepUpPct: 8,
        healthInsurancePremium: 55000,
        lifeInsurancePremium: 130000,
        annualVacationBudget: 250000,
        lifestyleInflationRate: 0,
        expenses: [
          { id: Date.now(), name: 'Luxury Housing', monthly: 45000, category: 'Housing' },
          { id: Date.now() + 1, name: 'Premium Lifestyle', monthly: 55000, category: 'Lifestyle' },
          { id: Date.now() + 2, name: 'Comprehensive Healthcare', monthly: 42000, category: 'Healthcare' },
          { id: Date.now() + 3, name: 'Family Support', monthly: 22000, category: 'Healthcare' },
          { id: Date.now() + 4, name: 'Staff & Maintenance', monthly: 20000, category: 'Housing' }
        ],
        majorGoals: [
          { id: Date.now(), name: 'Charitable Foundation', targetAmount: 2500000, targetYear: new Date().getFullYear() + 5, category: 'Philanthropy' }
        ]
      }
    }
  ];
