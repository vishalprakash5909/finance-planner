import React from 'react';
import ReactDOM from 'react-dom/client';
import Chart from 'chart.js/auto';
import * as XLSX from 'xlsx';
import { templates } from './templates.mjs';
import { runProjection, toTodaysMoney, clampNumber } from './engine.mjs';

// Lets a block that uses hooks live inside JSX without breaking the rules of hooks: the hooks run in this component.
function Hooked({ render }){ return render(); }
const { useState, useEffect, useMemo, useRef } = React;

/* Utilities */
function fmtINR(v){
  if (v === null || v === undefined || Number.isNaN(v)) return '-';
  return new Intl.NumberFormat('en-IN',{ style:'currency', currency:'INR', maximumFractionDigits:0 }).format(Math.round(v));
}

// Format number in Indian style (without currency symbol) for input fields
function formatIndianNumber(v){
  if (v === null || v === undefined || v === '' || v === 0) return '';
  const num = typeof v === 'string' ? parseFloat(v.replace(/,/g, '')) : v;
  if (Number.isNaN(num) || !Number.isFinite(num)) return '';
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits:0 }).format(Math.round(num));
}

// Parse Indian formatted number back to plain number
function parseIndianNumber(v){
  if (v === null || v === undefined || v === '') return 0;
  const str = String(v).replace(/,/g, '');
  const num = parseFloat(str);
  return Number.isFinite(num) ? num : 0;
}


/* App */
function InfoTooltip({ text }) {
  return (
    <div className="tooltip-container">
      <div className="info-icon">ℹ</div>
      <div className="tooltip">{text}</div>
    </div>
  );
}

function App(){
  // Theme
  const [dark, setDark] = useState(()=>localStorage.getItem('ff_theme')==='dark');

  // Templates
  const [selectedTemplate, setSelectedTemplate] = useState('');
  // templates imported from ./templates.mjs
  useEffect(()=>{ document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light'); localStorage.setItem('ff_theme', dark ? 'dark':'light'); },[dark]);

  // Core inputs
  const [incomeTaxMode, setIncomeTaxMode] = useState(()=>localStorage.getItem('ff_taxMode')||'none');
  const [incomeTaxPct, setIncomeTaxPct] = useState(()=>Number(localStorage.getItem('ff_taxPct')||0));
  const [realValues, setRealValues] = useState(()=>localStorage.getItem('ff_realValues')==='true');
  const [annualIncome, setAnnualIncome] = useState(()=>Number(localStorage.getItem('ff_income')||1000000));
  const [currentAge, setCurrentAge] = useState(()=>Number(localStorage.getItem('ff_age')||30));
  const [existingCorpus, setExistingCorpus] = useState(()=>Number(localStorage.getItem('ff_corpus')||0));
  const [projectionToAge, setProjectionToAge] = useState(()=>Number(localStorage.getItem('ff_toAge')||90));

  // Planned retirement age (new)
  const [plannedRetirementAge, setPlannedRetirementAge] = useState(()=>Number(localStorage.getItem('ff_plannedRetire')||0)); // 0 = not set

  // Rates
  const [returnPct, setReturnPct] = useState(()=>Number(localStorage.getItem('ff_returnPct')||12));
  const [inflationPct, setInflationPct] = useState(()=>Number(localStorage.getItem('ff_inflationPct')||5));
  const [salaryGrowthPct, setSalaryGrowthPct] = useState(()=>Number(localStorage.getItem('ff_salaryGrowthPct')||5));
  const [swrPct, setSwrPct] = useState(()=>Number(localStorage.getItem('ff_swrPct')||4));

  // Emergency
  const [emergencyTarget, setEmergencyTarget] = useState(()=>Number(localStorage.getItem('ff_emergencyTarget')||300000));
  const [emergencyMonthlyContribution, setEmergencyMonthlyContribution] = useState(()=>Number(localStorage.getItem('ff_emergencyMonthly')||5000));
  const [emergencyInterestPct, setEmergencyInterestPct] = useState(()=>Number(localStorage.getItem('ff_emergencyInterestPct')||1));

  // SIP
  const [fixedMonthlySIP, setFixedMonthlySIP] = useState(()=>Number(localStorage.getItem('ff_fixedSIP')||0));
  const [sipStepUpPct, setSipStepUpPct] = useState(()=>Number(localStorage.getItem('ff_sipStepUp')||5));

  // car & kids
  const [carReplacementCost, setCarReplacementCost] = useState(()=>Number(localStorage.getItem('ff_carCost')||0));
  const [carReplacementEveryYears, setCarReplacementEveryYears] = useState(()=>Number(localStorage.getItem('ff_carEvery')||0));
  const [hasKids, setHasKids] = useState(()=>localStorage.getItem('ff_hasKids')==='true');
  const [numberOfKids, setNumberOfKids] = useState(()=>Number(localStorage.getItem('ff_numKids')||0));
  const [yearsToKidsPlan, setYearsToKidsPlan] = useState(()=>Number(localStorage.getItem('ff_yearsToKids')||3));
  const [childAnnualExpensePerChild, setChildAnnualExpensePerChild] = useState(()=>Number(localStorage.getItem('ff_childExpense')||120000));
  const [childDependentYears, setChildDependentYears] = useState(()=>Number(localStorage.getItem('ff_childYears')||22));
  const [childEducationLumpSumPerChild, setChildEducationLumpSumPerChild] = useState(()=>Number(localStorage.getItem('ff_childLump')||500000));

  // Healthcare & Insurance
  const [healthInsurancePremium, setHealthInsurancePremium] = useState(()=>Number(localStorage.getItem('ff_healthInsurance')||50000));
  const [lifeInsurancePremium, setLifeInsurancePremium] = useState(()=>Number(localStorage.getItem('ff_lifeInsurance')||30000));

  // Travel & Lifestyle
  const [annualVacationBudget, setAnnualVacationBudget] = useState(()=>Number(localStorage.getItem('ff_vacationBudget')||100000));
  const [lifestyleInflationRate, setLifestyleInflationRate] = useState(0);

  // Investment Strategy Selection
  const [investmentStrategy, setInvestmentStrategy] = useState(()=>localStorage.getItem('ff_investmentStrategy')||'auto');

  // Mobile Menu State
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Major Life Goals
  const [majorGoals, setMajorGoals] = useState(()=>{
    try {
      const saved = localStorage.getItem('ff_majorGoals');
      if(saved) return JSON.parse(saved);
    } catch(e) {
      console.error('Error parsing majorGoals:', e);
    }
    return [];
  });

  // Life Events (house, kids, marriage, car, etc.)
  const [lifeEvents, setLifeEvents] = useState(()=>{
    try {
      const saved = localStorage.getItem('ff_lifeEvents');
      if(saved) return JSON.parse(saved);
    } catch(e) {
      console.error('Error parsing lifeEvents:', e);
    }
    return [];
  });

  // Dynamic expenses (monthly)
  const [expenses, setExpenses] = useState(()=>{
    const saved = localStorage.getItem('ff_expList');
    if(saved) return JSON.parse(saved);
    return [
      { id:1, name:'EMI / Rent', monthly: 20000 },
      { id:2, name:'Internet', monthly: 1000 },
      { id:3, name:'Fuel', monthly: 4000 },
      { id:4, name:'Food Deliveries', monthly: 3000 },
      { id:5, name:'Groceries', monthly: 8000 },
      { id:6, name:'Insurance & Term Plans', monthly: 2000 },
      { id:7, name:'Grooming', monthly: 1000 },
      { id:8, name:'Mobile Recharge', monthly: 800 },
      { id:9, name:'Gym', monthly: 1200 },
      { id:10, name:'Hobbies & Recreation', monthly: 2000 },
      { id:11, name:'Gifts', monthly: 1000 },
      { id:12, name:'Cash to Family', monthly: 0 },
      { id:13, name:'All Others', monthly: 3000 }
    ];
  });

  // persist to localStorage
  useEffect(()=> localStorage.setItem('ff_income', String(annualIncome)),[annualIncome]);
  useEffect(()=> localStorage.setItem('ff_taxMode', incomeTaxMode),[incomeTaxMode]);
  useEffect(()=> localStorage.setItem('ff_taxPct', String(incomeTaxPct)),[incomeTaxPct]);
  useEffect(()=> localStorage.setItem('ff_realValues', String(realValues)),[realValues]);
  useEffect(()=> localStorage.setItem('ff_age', String(currentAge)),[currentAge]);
  useEffect(()=> localStorage.setItem('ff_corpus', String(existingCorpus)),[existingCorpus]);
  useEffect(()=> localStorage.setItem('ff_toAge', String(projectionToAge)),[projectionToAge]);
  useEffect(()=> localStorage.setItem('ff_plannedRetire', String(plannedRetirementAge)),[plannedRetirementAge]);
  useEffect(()=> localStorage.setItem('ff_returnPct', String(returnPct)),[returnPct]);
  useEffect(()=> localStorage.setItem('ff_inflationPct', String(inflationPct)),[inflationPct]);
  useEffect(()=> localStorage.setItem('ff_salaryGrowthPct', String(salaryGrowthPct)),[salaryGrowthPct]);
  useEffect(()=> localStorage.setItem('ff_swrPct', String(swrPct)),[swrPct]);
  useEffect(()=> localStorage.setItem('ff_emergencyTarget', String(emergencyTarget)),[emergencyTarget]);
  useEffect(()=> localStorage.setItem('ff_emergencyMonthly', String(emergencyMonthlyContribution)),[emergencyMonthlyContribution]);
  useEffect(()=> localStorage.setItem('ff_emergencyInterestPct', String(emergencyInterestPct)),[emergencyInterestPct]);
  useEffect(()=> localStorage.setItem('ff_fixedSIP', String(fixedMonthlySIP)),[fixedMonthlySIP]);
  useEffect(()=> localStorage.setItem('ff_sipStepUp', String(sipStepUpPct)),[sipStepUpPct]);
  useEffect(()=> localStorage.setItem('ff_carCost', String(carReplacementCost)),[carReplacementCost]);
  useEffect(()=> localStorage.setItem('ff_carEvery', String(carReplacementEveryYears)),[carReplacementEveryYears]);
  useEffect(()=> localStorage.setItem('ff_hasKids', String(hasKids)),[hasKids]);
  useEffect(()=> localStorage.setItem('ff_numKids', String(numberOfKids)),[numberOfKids]);
  useEffect(()=> localStorage.setItem('ff_expList', JSON.stringify(expenses)),[expenses]);
  useEffect(()=> localStorage.setItem('ff_healthInsurance', String(healthInsurancePremium)),[healthInsurancePremium]);
  useEffect(()=> localStorage.setItem('ff_lifeInsurance', String(lifeInsurancePremium)),[lifeInsurancePremium]);
  useEffect(()=> localStorage.setItem('ff_vacationBudget', String(annualVacationBudget)),[annualVacationBudget]);
  useEffect(()=> localStorage.setItem('ff_majorGoals', JSON.stringify(majorGoals)),[majorGoals]);
  useEffect(()=> localStorage.setItem('ff_lifeEvents', JSON.stringify(lifeEvents)),[lifeEvents]);
  useEffect(()=> localStorage.setItem('ff_investmentStrategy', investmentStrategy),[investmentStrategy]);

  // expense helpers
  function addExpenseRow(){ setExpenses(prev => [...prev, { id: Date.now(), name:'New Expense', monthly:0 }]); }
  function removeExpenseRow(id){ setExpenses(prev => prev.filter(r => r.id !== id)); }
  function updateExpenseRow(id, field, value){ setExpenses(prev => prev.map(r => r.id===id ? ({ ...r, [field]: field==='monthly' ? Number(value) : value }) : r)); }

  // major goals helpers
  function addMajorGoal(){ setMajorGoals(prev => [...prev, { id: Date.now(), name:'New Goal', targetAmount:500000, targetYear:new Date().getFullYear()+5, category:'Lifestyle' }]); }
  function removeMajorGoal(id){ setMajorGoals(prev => prev.filter(r => r.id !== id)); }
  function updateMajorGoal(id, field, value){ 
    setMajorGoals(prev => prev.map(r => r.id===id ? ({ ...r, [field]: field==='targetAmount' || field==='targetYear' ? Number(value) : value }) : r)); 
  }

  // life events helpers
  function addLifeEvent(){ 
    setLifeEvents(prev => [...prev, { 
      id: Date.now(), 
      type:'house',
      name:'House Purchase',
      yearFromNow:5,
      downPayment:2000000,
      loanAmount:6000000,
      loanTenureYears:20,
      interestRate:8.5,
      recurringMonthlyExpense:0,
      oneTimeExpense:0,
      dependentYears:22,
      monthlyEducationSIP:0
    }]); 
  }
  function removeLifeEvent(id){ setLifeEvents(prev => prev.filter(e => e.id !== id)); }
  function updateLifeEvent(id, field, value){ 
    setLifeEvents(prev => prev.map(e => {
      if(e.id !== id) return e;
      
      let updated = { 
        ...e, 
        [field]: ['yearFromNow','downPayment','loanAmount','loanTenureYears','interestRate','recurringMonthlyExpense','oneTimeExpense','dependentYears','monthlyEducationSIP'].includes(field) ? Number(value) : value 
      };
      
      // Clear irrelevant fields when event type changes
      if(field === 'type') {
        if(value === 'marriage' || value === 'other') {
          // Marriage/Other events: clear house/car fields
          delete updated.downPayment;
          delete updated.loanAmount;
          delete updated.loanTenureYears;
          delete updated.interestRate;
          delete updated.dependentYears;
          delete updated.monthlyEducationSIP;
        } else if(value === 'house' || value === 'car') {
          // House/Car events: clear marriage/other fields
          delete updated.oneTimeExpense;
          delete updated.dependentYears;
          delete updated.monthlyEducationSIP;
        } else if(value === 'kids') {
          // Kids events: clear house/car and marriage fields
          delete updated.downPayment;
          delete updated.loanAmount;
          delete updated.loanTenureYears;
          delete updated.interestRate;
          delete updated.oneTimeExpense;
        }
      }
      
      return updated;
    })); 
  }

  // compute base monthly/yearly expense
  const baseMonthlyExpense = useMemo(()=>expenses.reduce((s,r)=> s + (Number(r.monthly)||0), 0),[expenses]);
  const baseYearlyExpense = baseMonthlyExpense * 12;

  // Projection engine (monthly sim), returns yearly rows + sipRows with correct yearly sums
  const baseProjection = useMemo(()=> runProjection({
    currentAge, projectionToAge, returnPct, inflationPct, salaryGrowthPct, swrPct, emergencyTarget,
    emergencyMonthlyContribution, emergencyInterestPct, existingCorpus, annualIncome, fixedMonthlySIP, sipStepUpPct,
    plannedRetirementAge, numberOfKids, yearsToKidsPlan, lifeEvents, baseMonthlyExpense, lifestyleInflationRate,
    healthInsurancePremium, lifeInsurancePremium, annualVacationBudget, majorGoals, carReplacementCost,
    carReplacementEveryYears, childDependentYears, childAnnualExpensePerChild, childEducationLumpSumPerChild,
    incomeTaxMode, incomeTaxPct
  }), [
    currentAge, projectionToAge, annualIncome, existingCorpus, returnPct, inflationPct,
    salaryGrowthPct, swrPct, emergencyTarget, emergencyMonthlyContribution, emergencyInterestPct,
    fixedMonthlySIP, sipStepUpPct, baseMonthlyExpense, carReplacementCost, carReplacementEveryYears,
    numberOfKids, yearsToKidsPlan, childAnnualExpensePerChild, childDependentYears, childEducationLumpSumPerChild, plannedRetirementAge,
    healthInsurancePremium, lifeInsurancePremium, annualVacationBudget, lifestyleInflationRate,
    majorGoals, lifeEvents, incomeTaxMode, incomeTaxPct
  ]);
  // Optional "today's money" view: every rupee column deflated by inflation since the start age (calculation is unchanged).
  const projectionOutput = useMemo(()=> realValues ? toTodaysMoney(baseProjection, inflationPct, clampNumber(currentAge)) : baseProjection,
    [baseProjection, realValues, inflationPct, currentAge]);
  // Year-1 cash flow from the engine: counts insurance, vacation, loans, emergency/education contributions, tax.
  const year1 = baseProjection.rows && baseProjection.rows[1];
  const year1Income = year1 ? year1.yearlyIncome : 0;
  const year1Savings = year1 ? Math.max(0, year1.yearlyIncome - year1.totalYearlyExpense) : 0;
  const year1SavingsRate = annualIncome > 0 ? (year1Savings / annualIncome * 100) : 0;

  // Charts - Multiple views for better insights
  const chartRef1 = useRef(null);
  const chartRef2 = useRef(null);
  const chartRef3 = useRef(null);
  const chartRef4 = useRef(null);
  const educationChartRef = useRef(null);
  const chartInstanceRef1 = useRef(null);
  const chartInstanceRef2 = useRef(null);
  const chartInstanceRef3 = useRef(null);
  const chartInstanceRef4 = useRef(null);
  const educationChartInstanceRef = useRef(null);

  useEffect(()=>{
    const rows = projectionOutput.rows || [];
    if(!rows.length) return;

    const labels = rows.map(r => r.age);
    const portfolioData = rows.map(r => r.portfolio / 10000000); // Convert to Crores
    const requiredData = rows.map(r => r.requiredCorpus / 10000000);
    const emergencyData = rows.map(r => r.emergencyCash / 100000); // Convert to Lakhs
    const sipData = rows.map(r => r.yearlySIP / 100000);
    const expenseData = rows.map(r => r.totalYearlyExpense / 100000);
    const savingsData = rows.map(r => r.yearlySavings / 100000);

    // Chart 1: Portfolio vs Required Corpus
    if(chartInstanceRef1.current){ chartInstanceRef1.current.destroy(); chartInstanceRef1.current = null; }
    if(chartRef1.current){
      const ctx = chartRef1.current.getContext('2d');
      chartInstanceRef1.current = new Chart(ctx, {
        type:'line',
        data:{
          labels,
          datasets:[
            { 
              label:'Portfolio Value (₹ Cr)', 
              data:portfolioData, 
              borderColor:'#10b981', 
              backgroundColor:'rgba(16, 185, 129, 0.1)',
              tension:0.3, 
              fill:true, 
              pointRadius:0,
              borderWidth: 3
            },
            { 
              label:'Required Corpus (₹ Cr)', 
              data:requiredData, 
              borderColor:'#ef4444', 
              backgroundColor:'rgba(239, 68, 68, 0.1)',
              tension:0.3, 
              fill:true, 
              pointRadius:0,
              borderWidth: 2,
              borderDash: [5, 5]
            }
          ]
        },
        options:{ 
          responsive:true, 
          maintainAspectRatio:false, 
          plugins:{ 
            legend:{ position:'top', labels: { font: { size: 13, weight: 'bold' } } },
            tooltip: {
              callbacks: {
                label: function(context) {
                  return context.dataset.label + ': ₹' + context.parsed.y.toFixed(2) + ' Cr';
                }
              }
            }
          },
          scales: {
            y: { 
              beginAtZero: true,
              ticks: { callback: function(value) { return '₹' + value + ' Cr'; } }
            }
          },
          interaction:{ mode:'index', intersect:false }
        }
      });
    }

    // Chart 2: SIP & Expenses Over Time
    if(chartInstanceRef2.current){ chartInstanceRef2.current.destroy(); chartInstanceRef2.current = null; }
    if(chartRef2.current){
      const ctx = chartRef2.current.getContext('2d');
      chartInstanceRef2.current = new Chart(ctx, {
        type:'line',
        data:{
          labels,
          datasets:[
            { 
              label:'Annual SIP (₹ L)', 
              data:sipData, 
              borderColor:'#8b5cf6', 
              backgroundColor:'rgba(139, 92, 246, 0.1)',
              tension:0.3, 
              fill:true, 
              pointRadius:0,
              borderWidth: 2
            },
            { 
              label:'Annual Expenses (₹ L)', 
              data:expenseData, 
              borderColor:'#f59e0b', 
              backgroundColor:'rgba(245, 158, 11, 0.1)',
              tension:0.3, 
              fill:true, 
              pointRadius:0,
              borderWidth: 2
            },
            { 
              label:'Annual Savings (₹ L)', 
              data:savingsData, 
              borderColor:'#06b6d4', 
              backgroundColor:'rgba(6, 182, 212, 0.1)',
              tension:0.3, 
              fill:true, 
              pointRadius:0,
              borderWidth: 2
            }
          ]
        },
        options:{ 
          responsive:true, 
          maintainAspectRatio:false, 
          plugins:{ 
            legend:{ position:'top', labels: { font: { size: 13, weight: 'bold' } } },
            tooltip: {
              callbacks: {
                label: function(context) {
                  return context.dataset.label + ': ₹' + context.parsed.y.toFixed(2) + ' L';
                }
              }
            }
          },
          scales: {
            y: { 
              beginAtZero: true,
              ticks: { callback: function(value) { return '₹' + value + ' L'; } }
            }
          },
          interaction:{ mode:'index', intersect:false }
        }
      });
    }

    // Chart 3: Emergency Fund Growth
    if(chartInstanceRef3.current){ chartInstanceRef3.current.destroy(); chartInstanceRef3.current = null; }
    if(chartRef3.current){
      const ctx = chartRef3.current.getContext('2d');
      chartInstanceRef3.current = new Chart(ctx, {
        type:'bar',
        data:{
          labels,
          datasets:[
            { 
              label:'Emergency Fund (₹ L)', 
              data:emergencyData, 
              backgroundColor:'rgba(6, 182, 212, 0.6)',
              borderColor:'#06b6d4',
              borderWidth: 1
            }
          ]
        },
        options:{ 
          responsive:true, 
          maintainAspectRatio:false, 
          plugins:{ 
            legend:{ position:'top', labels: { font: { size: 13, weight: 'bold' } } },
            tooltip: {
              callbacks: {
                label: function(context) {
                  return context.dataset.label + ': ₹' + context.parsed.y.toFixed(2) + ' L';
                }
              }
            }
          },
          scales: {
            y: { 
              beginAtZero: true,
              ticks: { callback: function(value) { return '₹' + value + ' L'; } }
            }
          }
        }
      });
    }

    // Chart 4: Portfolio Growth (standalone)
    if(chartInstanceRef4.current){ chartInstanceRef4.current.destroy(); chartInstanceRef4.current = null; }
    if(chartRef4.current){
      const ctx = chartRef4.current.getContext('2d');
      chartInstanceRef4.current = new Chart(ctx, {
        type:'line',
        data:{
          labels,
          datasets:[
            { 
              label:'Portfolio (₹ Cr)', 
              data:portfolioData, 
              borderColor:'#ec4899', 
              backgroundColor:'rgba(236, 72, 153, 0.1)',
              tension:0.3, 
              fill:true, 
              pointRadius:2,
              pointHoverRadius:4,
              borderWidth: 3
            }
          ]
        },
        options:{ 
          responsive:true, 
          maintainAspectRatio:false,
          interaction: {
            mode: 'nearest',
            axis: 'x',
            intersect: false
          },
          plugins:{ 
            legend:{ position:'top', labels: { font: { size: 13, weight: 'bold' } } },
            tooltip: {
              enabled: true,
              mode: 'index',
              callbacks: {
                label: function(context) {
                  return context.dataset.label + ': ₹' + context.parsed.y.toFixed(2) + ' Cr';
                }
              }
            }
          },
          scales: {
            y: { 
              beginAtZero: true,
              ticks: { callback: function(value) { return '₹' + value + ' Cr'; } }
            }
          }
        }
      });
    }
  }, [projectionOutput]);

  // Education Fund Chart
  useEffect(() => {
    const rows = projectionOutput.rows || [];
    if(!rows.length || !educationChartRef.current) return;
    
    // Check if any kids have education SIP
    const kidsWithEducation = lifeEvents.filter(e => e.type === 'kids' && e.monthlyEducationSIP > 0);
    if(kidsWithEducation.length === 0) return;
    
    // Extract education fund data
    const datasets = kidsWithEducation.map((kid, idx) => {
      const colors = ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899'];
      const color = colors[idx % colors.length];
      
      const childBirthAge = currentAge + (kid.yearFromNow || 0);
      const dependentYears = kid.dependentYears || 22;
      const data = rows
        .filter(row => row.age >= childBirthAge && row.age <= childBirthAge + dependentYears)
        .map(row => ({
          x: row.age - childBirthAge, // Child's age
          y: row.educationFunds && row.educationFunds[kid.id] ? row.educationFunds[kid.id] / 100000 : 0
        }));
      
      return {
        label: kid.name + ' Education Fund',
        data: data,
        borderColor: color,
        backgroundColor: color + '20',
        borderWidth: 3,
        fill: true,
        tension: 0.4,
        pointRadius: 3,
        pointHoverRadius: 6
      };
    });
    
    if(educationChartInstanceRef.current) {
      educationChartInstanceRef.current.destroy();
    }
    
    const ctx = educationChartRef.current.getContext('2d');
    educationChartInstanceRef.current = new Chart(ctx, {
      type: 'line',
      data: { datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { font: { size: 12, weight: 'bold' } } },
          title: { display: true, text: '🎓 Education Fund Growth (12% Returns)', font: { size: 14, weight: 'bold' } },
          tooltip: {
            callbacks: {
              title: function(context) {
                return 'Age: ' + context[0].parsed.x + ' years';
              },
              label: function(context) {
                return context.dataset.label + ': ₹' + context.parsed.y.toFixed(2) + ' L';
              }
            }
          }
        },
        scales: {
          x: {
            type: 'linear',
            title: { display: true, text: "Child's Age (Years)", font: { size: 12, weight: 'bold' } },
            ticks: { stepSize: 2 }
          },
          y: {
            beginAtZero: true,
            title: { display: true, text: 'Corpus (Lakhs)', font: { size: 12, weight: 'bold' } },
            ticks: { callback: function(value) { return '₹' + value + ' L'; } }
          }
        }
      }
    });
  }, [projectionOutput, lifeEvents, currentAge]);

  // Exports
  function exportCSV(){
    const rows = projectionOutput.rows || [];
    if(!rows.length) return alert('No data to export');
    const header = ['Age','Portfolio','RequiredCorpus','TotalYearlyExpense','MajorGoalsExpense','YearlySavings','EmergencyCash','YearlySIP'];
    const csvRows = [header.join(',')].concat(rows.map(r => [r.age,r.portfolio,r.requiredCorpus,r.totalYearlyExpense,r.majorGoalsExpense,r.yearlySavings,r.emergencyCash,r.yearlySIP].join(',')));
    const blob = new Blob([csvRows.join('\n')], { type:'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = 'ffc_projection.csv'; a.click(); URL.revokeObjectURL(url);
  }
  function exportXLSX(){
    const rows = projectionOutput.rows || [];
    if(!rows.length) return alert('No data to export');
    const ws_data = [
      ['Age','Portfolio','RequiredCorpus','TotalYearlyExpense','MajorGoalsExpense','YearlySavings','EmergencyCash','YearlySIP'],
      ...rows.map(r => [r.age, r.portfolio, r.requiredCorpus, r.totalYearlyExpense, r.majorGoalsExpense, r.yearlySavings, r.emergencyCash, r.yearlySIP])
    ];
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(ws_data);
    XLSX.utils.book_append_sheet(wb, ws, 'Projection');
    XLSX.writeFile(wb, 'ffc_projection.xlsx');
  }

  // Helpers for rendering
  const rows = projectionOutput.rows || [];
  const sipRows = projectionOutput.sipRows || [];
  const monthlyStart = projectionOutput.monthlyStart || (annualIncome / 12);

  // Reset
  function resetAll(){ if(confirm('Clear saved data and reload?')){ localStorage.clear(); location.reload(); } }

  // Export All Settings
  function exportSettings() {
    const settings = {
      version: '1.0',
      timestamp: new Date().toISOString(),
      data: {
        annualIncome, currentAge, existingCorpus, projectionToAge, plannedRetirementAge,
        returnPct, inflationPct, salaryGrowthPct, swrPct,
        emergencyTarget, emergencyMonthlyContribution, emergencyInterestPct,
        fixedMonthlySIP, sipStepUpPct,
        carReplacementCost, carReplacementEveryYears,
        hasKids, numberOfKids, yearsToKidsPlan, childAnnualExpensePerChild, childDependentYears, childEducationLumpSumPerChild,
        healthInsurancePremium, lifeInsurancePremium, annualVacationBudget, lifestyleInflationRate,
        incomeTaxMode, incomeTaxPct,
        expenses: expenses.map(e => ({...e})),
        majorGoals: majorGoals.map(g => ({...g})),
        lifeEvents: lifeEvents.map(e => ({...e}))
      }
    };
    
    const json = JSON.stringify(settings, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `financial-plan-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Import All Settings
  function importSettings() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const settings = JSON.parse(event.target.result);
          if (!settings.data) throw new Error('Invalid file format');
          
          const d = settings.data;
          setAnnualIncome(d.annualIncome || 0);
          setCurrentAge(d.currentAge || 25);
          setExistingCorpus(d.existingCorpus || 0);
          setProjectionToAge(d.projectionToAge || 90);
          setPlannedRetirementAge(d.plannedRetirementAge || 0);
          setReturnPct((d.returnPct !== null && d.returnPct !== undefined) ? d.returnPct : 12);
          setInflationPct((d.inflationPct !== null && d.inflationPct !== undefined) ? d.inflationPct : 6);
          setSalaryGrowthPct((d.salaryGrowthPct !== null && d.salaryGrowthPct !== undefined) ? d.salaryGrowthPct : 8);
          setSwrPct((d.swrPct !== null && d.swrPct !== undefined) ? d.swrPct : 4);
          setEmergencyTarget((d.emergencyTarget !== null && d.emergencyTarget !== undefined) ? d.emergencyTarget : 0);
          setEmergencyMonthlyContribution((d.emergencyMonthlyContribution !== null && d.emergencyMonthlyContribution !== undefined) ? d.emergencyMonthlyContribution : 0);
          setEmergencyInterestPct((d.emergencyInterestPct !== null && d.emergencyInterestPct !== undefined) ? d.emergencyInterestPct : 7);
          setFixedMonthlySIP((d.fixedMonthlySIP !== null && d.fixedMonthlySIP !== undefined) ? d.fixedMonthlySIP : 0);
          setSipStepUpPct((d.sipStepUpPct !== null && d.sipStepUpPct !== undefined) ? d.sipStepUpPct : 0);
          setCarReplacementCost((d.carReplacementCost !== null && d.carReplacementCost !== undefined) ? d.carReplacementCost : 0);
          setCarReplacementEveryYears((d.carReplacementEveryYears !== null && d.carReplacementEveryYears !== undefined) ? d.carReplacementEveryYears : 0);
          setHasKids((d.hasKids !== null && d.hasKids !== undefined) ? d.hasKids : false);
          setNumberOfKids((d.numberOfKids !== null && d.numberOfKids !== undefined) ? d.numberOfKids : 0);
          setYearsToKidsPlan((d.yearsToKidsPlan !== null && d.yearsToKidsPlan !== undefined) ? d.yearsToKidsPlan : 0);
          setChildAnnualExpensePerChild((d.childAnnualExpensePerChild !== null && d.childAnnualExpensePerChild !== undefined) ? d.childAnnualExpensePerChild : 0);
          setChildDependentYears((d.childDependentYears !== null && d.childDependentYears !== undefined) ? d.childDependentYears : 22);
          setChildEducationLumpSumPerChild((d.childEducationLumpSumPerChild !== null && d.childEducationLumpSumPerChild !== undefined) ? d.childEducationLumpSumPerChild : 0);
          setHealthInsurancePremium((d.healthInsurancePremium !== null && d.healthInsurancePremium !== undefined) ? d.healthInsurancePremium : 0);
          setLifeInsurancePremium((d.lifeInsurancePremium !== null && d.lifeInsurancePremium !== undefined) ? d.lifeInsurancePremium : 0);
          setAnnualVacationBudget((d.annualVacationBudget !== null && d.annualVacationBudget !== undefined) ? d.annualVacationBudget : 0);
          setLifestyleInflationRate((d.lifestyleInflationRate !== null && d.lifestyleInflationRate !== undefined) ? d.lifestyleInflationRate : 0);
          setIncomeTaxMode(['none','flat','india'].includes(d.incomeTaxMode) ? d.incomeTaxMode : 'none');
          setIncomeTaxPct(d.incomeTaxPct || 0);
          
          if (d.expenses) setExpenses(d.expenses.map((e, i) => ({...e, id: Date.now() + i})));
          if (d.majorGoals) setMajorGoals(d.majorGoals.map((g, i) => ({...g, id: Date.now() + 1000 + i})));
          if (d.lifeEvents) setLifeEvents(d.lifeEvents.map((e, i) => ({...e, id: Date.now() + 2000 + i})));
          
          alert('✅ Settings imported successfully!');
        } catch (err) {
          alert('❌ Error importing settings: ' + err.message);
        }
      };
      reader.readAsText(file);
    };
    input.click();
  }

  // Apply Template
  function applyTemplate(templateId) {
    if (!templateId) return;
    const template = templates.find(t => t.id === templateId);
    if (!template) return;
    
    const config = template.config;
    setAnnualIncome(config.annualIncome);
    setCurrentAge(config.currentAge);
    setExistingCorpus(config.existingCorpus);
    setProjectionToAge(config.projectionToAge);
    setPlannedRetirementAge(config.plannedRetirementAge);
    setReturnPct(config.returnPct);
    setInflationPct(config.inflationPct);
    setSalaryGrowthPct(config.salaryGrowthPct);
    setSwrPct(config.swrPct);
    setEmergencyTarget(config.emergencyTarget);
    setEmergencyMonthlyContribution(config.emergencyMonthlyContribution);
    setEmergencyInterestPct(config.emergencyInterestPct);
    setFixedMonthlySIP(config.fixedMonthlySIP);
    setSipStepUpPct(config.sipStepUpPct);
    setHealthInsurancePremium(config.healthInsurancePremium);
    setLifeInsurancePremium(config.lifeInsurancePremium);
    setAnnualVacationBudget(config.annualVacationBudget);
    setLifestyleInflationRate(config.lifestyleInflationRate);
    // A template describes the whole plan: clear anything an earlier edit left behind that the template doesn't set.
    setCarReplacementCost(config.carReplacementCost || 0);
    setCarReplacementEveryYears(config.carReplacementEveryYears || 0);
    setHasKids(false); setNumberOfKids(0);
    setLifeEvents(config.lifeEvents ? config.lifeEvents.map((e, idx) => ({ ...e, id: Date.now() + 2000 + idx })) : []);
    setExpenses(config.expenses.map((exp, idx) => ({ ...exp, id: Date.now() + idx })));
    setMajorGoals(config.majorGoals.map((goal, idx) => ({ ...goal, id: Date.now() + 1000 + idx })));
  }

  // Mobile popup state
  const [showMobilePopup, setShowMobilePopup] = React.useState(false);
  
  // Check if on mobile and show popup on first load
  React.useEffect(() => {
    const isMobile = window.innerWidth <= 768;
    const hasSeenPopup = localStorage.getItem('hasSeenMobilePopup');
    
    if (isMobile && !hasSeenPopup) {
      setShowMobilePopup(true);
    }
  }, []);
  
  const handleMobilePopupClose = () => {
    localStorage.setItem('hasSeenMobilePopup', 'true');
    setShowMobilePopup(false);
  };

  return (
    <div className="max-w-8xl mx-auto">
      {/* Mobile Popup */}
      {showMobilePopup && (
        <>
          <div 
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0, 0, 0, 0.7)',
              zIndex: 9999,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px'
            }}
            onClick={handleMobilePopupClose}
          >
            <div 
              style={{
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                borderRadius: '16px',
                padding: '24px',
                maxWidth: '400px',
                width: '100%',
                boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)',
                color: 'white',
                textAlign: 'center'
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{fontSize: '48px', marginBottom: '16px'}}>💻</div>
              <h2 style={{fontSize: '20px', fontWeight: '700', margin: '0 0 12px 0'}}>
                Best Viewing Experience
              </h2>
              <p style={{fontSize: '14px', lineHeight: '1.6', opacity: '0.95', margin: '0 0 16px 0'}}>
                For the best visibility and experience, we recommend using a <strong>Tablet or Laptop</strong> to view this Financial Planner.
              </p>
              <p style={{fontSize: '13px', lineHeight: '1.5', opacity: '0.9', margin: '0 0 12px 0', background: 'rgba(255, 255, 255, 0.1)', padding: '12px', borderRadius: '8px'}}>
                📱 You can continue on mobile, but some tables may require horizontal scrolling.
              </p>
              <p style={{fontSize: '13px', lineHeight: '1.5', opacity: '0.95', margin: '0 0 24px 0', background: 'rgba(34, 197, 94, 0.2)', padding: '12px', borderRadius: '8px', border: '1px solid rgba(34, 197, 94, 0.3)'}}>
                💾 <strong>Pro Tip:</strong> If you create a custom template, use the <strong>"Export All"</strong> button to save your data. Keep the file on your mobile so you can <strong>"Import"</strong> your calculations anytime!
              </p>
              <button
                onClick={handleMobilePopupClose}
                style={{
                  width: '100%',
                  padding: '14px',
                  background: 'white',
                  color: '#667eea',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '16px',
                  fontWeight: '700',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.2)',
                  transition: 'transform 0.2s'
                }}
                onMouseDown={(e) => e.currentTarget.style.transform = 'scale(0.98)'}
                onMouseUp={(e) => e.currentTarget.style.transform = 'scale(1)'}
                onTouchStart={(e) => e.currentTarget.style.transform = 'scale(0.98)'}
                onTouchEnd={(e) => e.currentTarget.style.transform = 'scale(1)'}
              >
                OK, Continue on Mobile
              </button>
            </div>
          </div>
        </>
      )}
      
      <div className="card mb-6" style={{background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', boxShadow: '0 8px 25px rgba(102, 126, 234, 0.3)'}}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:'16px'}}>
          <div>
            <h1 style={{fontSize:'28px', fontWeight:'700', margin:'0', textShadow:'0 2px 4px rgba(0,0,0,0.2)'}}>
              💰 Financial Journey With Vishal
            </h1>
            <div style={{fontSize:'14px', marginTop:'8px', opacity:'0.9', fontWeight:'400'}}>
              🎯 Monthly simulation • 📈 SIP planning • 📊 Annual step-up • 🚨 Emergency fund tracking • 📋 Export ready
            </div>
          </div>

          {/* Desktop Controls */}
          <div className="controls desktop-controls" style={{flexShrink:0, display:'flex', gap:'8px', flexWrap:'wrap', justifyContent:'center'}}>
            <button className="mini" onClick={exportCSV} style={{background:'rgba(255,255,255,0.2)', color:'white', border:'1px solid rgba(255,255,255,0.3)', fontWeight:'500', whiteSpace:'nowrap'}}>
              📊 CSV
            </button>
            <button className="mini" onClick={exportXLSX} style={{background:'rgba(255,255,255,0.2)', color:'white', border:'1px solid rgba(255,255,255,0.3)', fontWeight:'500', whiteSpace:'nowrap'}}>
              📈 XLSX
            </button>
            <button className="mini" onClick={exportSettings} style={{background:'rgba(34,197,94,0.3)', color:'white', border:'1px solid rgba(255,255,255,0.4)', fontWeight:'600', whiteSpace:'nowrap'}}>
              💾 Export All
            </button>
            <button className="mini" onClick={importSettings} style={{background:'rgba(59,130,246,0.3)', color:'white', border:'1px solid rgba(255,255,255,0.4)', fontWeight:'600', whiteSpace:'nowrap'}}>
              📥 Import
            </button>
            <button className="mini" onClick={resetAll} style={{background:'rgba(255,255,255,0.15)', color:'white', border:'1px solid rgba(255,255,255,0.3)', fontWeight:'500', whiteSpace:'nowrap'}}>
              🔄 Reset
            </button>
          </div>

          {/* Mobile Hamburger Button */}
          <button className="mobile-menu-btn" onClick={() => setMobileMenuOpen(true)}>
            ☰
          </button>
        </div>
      </div>

      {/* Mobile Menu Overlay */}
      <div className={`mobile-menu-overlay ${mobileMenuOpen ? 'open' : ''}`} onClick={() => setMobileMenuOpen(false)}></div>

      {/* Mobile Menu */}
      <div className={`mobile-menu ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="mobile-menu-header">
          <div style={{color:'white', fontSize:'18px', fontWeight:'700'}}>Menu</div>
          <button className="mobile-menu-close" onClick={() => setMobileMenuOpen(false)}>×</button>
        </div>
        <button onClick={() => { exportCSV(); setMobileMenuOpen(false); }}>
          📊 Export CSV
        </button>
        <button onClick={() => { exportXLSX(); setMobileMenuOpen(false); }}>
          📈 Export XLSX
        </button>
        <button onClick={() => { exportSettings(); setMobileMenuOpen(false); }}>
          💾 Export All Settings
        </button>
        <button onClick={() => { importSettings(); setMobileMenuOpen(false); }}>
          📥 Import Settings
        </button>
        <button onClick={() => { resetAll(); }}>
          🔄 Reset All Data
        </button>
      </div>

      {/* Collapsible Info Notice */}
      <Hooked render={() => {
        const [showGuide, setShowGuide] = React.useState(false);
        
        return (
          <div className="card mb-6" style={{background:'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)', border:'2px solid #fbbf24', boxShadow:'0 2px 10px rgba(251, 191, 36, 0.2)'}}>
            <div 
              onClick={() => setShowGuide(!showGuide)}
              style={{
                display:'flex', 
                alignItems:'center', 
                justifyContent:'space-between',
                cursor:'pointer',
                userSelect:'none'
              }}
            >
              <div style={{display:'flex', alignItems:'center', gap:'12px'}}>
                <div style={{fontSize:'28px', flexShrink:0}}>💡</div>
                <div style={{fontSize:'15px', fontWeight:'700', color:'#78350f'}}>
                  Getting Started Guide
                </div>
              </div>
              <button 
                style={{
                  background:'rgba(120, 53, 15, 0.2)',
                  border:'none',
                  borderRadius:'6px',
                  padding:'6px 12px',
                  color:'#78350f',
                  fontWeight:'600',
                  fontSize:'14px',
                  cursor:'pointer',
                  transition:'all 0.2s'
                }}
                onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(120, 53, 15, 0.3)'}
                onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(120, 53, 15, 0.2)'}
              >
                {showGuide ? '▲ Hide' : '▼ Show'}
              </button>
            </div>
            
            {showGuide && (
              <div style={{marginTop:'12px', paddingTop:'12px', borderTop:'2px solid rgba(251, 191, 36, 0.3)'}}>
                <div style={{fontSize:'13px', color:'#92400e', lineHeight:'1.6'}}>
                  <strong>Pre-filled sample data is provided to help you understand how the system works.</strong> Feel free to modify any values to match your personal financial situation. 
                  You can also use the <strong>Quick Start Templates</strong> below to automatically populate fields with realistic scenarios based on your income level and life stage, making it easier to get started quickly.
                </div>
              </div>
            )}
          </div>
        );
      }} />

      {/* Template Selector */}
      <div className="card mb-6" style={{background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', border: 'none', boxShadow: '0 8px 25px rgba(102, 126, 234, 0.3)'}}>
        <div style={{marginBottom: '12px'}}>
          <label style={{fontSize:'16px', fontWeight:'600', display:'block', marginBottom:'8px'}}>
            ✨ Quick Start Templates
          </label>
          <div style={{fontSize:'13px', opacity:'0.9', marginBottom:'12px'}}>
            Select a template to auto-fill all fields with realistic values for your situation
          </div>
        </div>
        <div style={{display:'flex', gap:'12px', alignItems:'center', flexWrap:'wrap'}}>
          <select 
            value={selectedTemplate}
            onChange={(e) => {
              setSelectedTemplate(e.target.value);
              applyTemplate(e.target.value);
            }}
            style={{
              flex: '1',
              minWidth: '250px',
              padding:'12px 16px', 
              borderRadius:'8px', 
              border:'2px solid rgba(255,255,255,0.3)', 
              fontSize:'14px',
              background: 'rgba(255,255,255,0.95)',
              color: '#1f2937',
              fontWeight: '500',
              cursor: 'pointer'
            }}
          >
            <option value="">-- Select a template to get started --</option>
            {templates.map(t => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          {selectedTemplate && (
            <div style={{flex:'1', minWidth:'300px', padding:'10px 14px', background:'rgba(255,255,255,0.15)', borderRadius:'8px', border:'1px solid rgba(255,255,255,0.3)', fontSize:'13px'}}>
              {templates.find(t => t.id === selectedTemplate)?.description}
            </div>
          )}
        </div>
      </div>

      {/* Summary Dashboard */}
      {rows.length > 0 && (() => {
        const fiAge = rows.find(r => r.portfolio >= r.requiredCorpus)?.age;
        // Auto-retirement uses the engine's own rule (FI with goals + 25% safety buffer), so it can be later than the plain FI age.
        const yearsToRetirement = plannedRetirementAge > 0 ? Math.max(0, plannedRetirementAge - currentAge)
          : (baseProjection.retirementAge != null ? Math.max(0, Math.ceil(baseProjection.retirementAge - currentAge)) : 0);
        const monthlySavings = year1Savings / 12;
        const savingsRate = year1SavingsRate;
        const totalLifeEventsCost = lifeEvents.reduce((sum, e) => sum + (e.downPayment || 0) + (e.oneTimeExpense || 0), 0);
        const currentRow = rows[0];
        const portfolioHealth = currentRow && currentRow.requiredCorpus > 0 ? (currentRow.portfolio / currentRow.requiredCorpus * 100) : 0;
        
        return (
          <div className="card mb-6" style={{background:'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)', border:'3px solid #0ea5e9', boxShadow:'0 4px 15px rgba(14, 165, 233, 0.3)'}}>
            <h3 style={{margin:'0 0 16px 0', fontSize:'18px', fontWeight:'700', color:'#0c4a6e', display:'flex', alignItems:'center', gap:'8px'}}>
              📊 Financial Health Dashboard
              <label style={{marginLeft:'auto', fontSize:'12px', fontWeight:'600', color:'#0369a1', display:'flex', alignItems:'center', gap:'6px', cursor:'pointer'}}>
                <input type="checkbox" checked={realValues} onChange={e=>setRealValues(e.target.checked)} style={{width:'auto'}} />
                Show tables &amp; charts in today's money
              </label>
            </h3>
            <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(200px, 1fr))', gap:'16px'}}>
              <div style={{padding:'16px', background:'white', borderRadius:'12px', border:'2px solid #7dd3fc', boxShadow:'0 2px 8px rgba(14, 165, 233, 0.1)'}}>
                <div style={{fontSize:'12px', color:'#0369a1', fontWeight:'600', marginBottom:'8px'}}>🎯 FINANCIAL INDEPENDENCE</div>
                <div style={{fontSize:'28px', fontWeight:'700', color: fiAge ? '#16a34a' : '#dc2626', marginBottom:'4px'}}>
                  {fiAge ? `Age ${fiAge}` : 'Not Yet'}
                </div>
                <div style={{fontSize:'11px', color:'#64748b'}}>
                  {fiAge ? `${Math.max(0, fiAge - currentAge)} years away` : 'Increase savings or returns'}
                </div>
              </div>
              
              <div style={{padding:'16px', background:'white', borderRadius:'12px', border:'2px solid #7dd3fc', boxShadow:'0 2px 8px rgba(14, 165, 233, 0.1)'}}>
                <div style={{fontSize:'12px', color:'#0369a1', fontWeight:'600', marginBottom:'8px'}}>🏖️ RETIREMENT TIMELINE</div>
                <div style={{fontSize:'28px', fontWeight:'700', color:'#8b5cf6', marginBottom:'4px'}}>
                  {yearsToRetirement} Years
                </div>
                <div style={{fontSize:'11px', color:'#64748b'}}>
                  {plannedRetirementAge > 0 ? `Target age: ${plannedRetirementAge}` : (baseProjection.retirementAge != null ? `Auto: age ${Math.ceil(baseProjection.retirementAge)} (FI + 25% buffer)` : 'Not reached in projection')}
                </div>
              </div>
              
              <div style={{padding:'16px', background:'white', borderRadius:'12px', border:'2px solid #7dd3fc', boxShadow:'0 2px 8px rgba(14, 165, 233, 0.1)'}}>
                <div style={{fontSize:'12px', color:'#0369a1', fontWeight:'600', marginBottom:'8px'}}>💰 SAVINGS RATE</div>
                <div style={{fontSize:'28px', fontWeight:'700', color: savingsRate >= 30 ? '#16a34a' : savingsRate >= 20 ? '#f59e0b' : '#dc2626', marginBottom:'4px'}}>
                  {savingsRate.toFixed(1)}%
                </div>
                <div style={{fontSize:'11px', color:'#64748b'}}>
                  {fmtINR(monthlySavings)}/month
                </div>
              </div>
              
              <div style={{padding:'16px', background:'white', borderRadius:'12px', border:'2px solid #7dd3fc', boxShadow:'0 2px 8px rgba(14, 165, 233, 0.1)'}}>
                <div style={{fontSize:'12px', color:'#0369a1', fontWeight:'600', marginBottom:'8px'}}>📅 LIFE EVENTS</div>
                <div style={{fontSize:'28px', fontWeight:'700', color:'#f59e0b', marginBottom:'4px'}}>
                  {lifeEvents.length}
                </div>
                <div style={{fontSize:'11px', color:'#64748b'}}>
                  Total cost: {fmtINR(totalLifeEventsCost)}
                </div>
              </div>
              
              <div style={{padding:'16px', background:'white', borderRadius:'12px', border:'2px solid #7dd3fc', boxShadow:'0 2px 8px rgba(14, 165, 233, 0.1)'}}>
                <div style={{fontSize:'12px', color:'#0369a1', fontWeight:'600', marginBottom:'8px'}}>❤️ PORTFOLIO HEALTH</div>
                <div style={{fontSize:'28px', fontWeight:'700', color: portfolioHealth >= 100 ? '#16a34a' : portfolioHealth >= 50 ? '#f59e0b' : '#dc2626', marginBottom:'4px'}}>
                  {portfolioHealth.toFixed(0)}%
                </div>
                <div style={{fontSize:'11px', color:'#64748b'}}>
                  {portfolioHealth >= 100 ? '✓ On track' : portfolioHealth >= 50 ? '⚠ Building up' : '📈 Early stage'}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Investment Allocation Recommendation */}
      <div className="card mb-6" style={{background:'linear-gradient(135deg, rgba(99,102,241,0.1) 0%, rgba(168,85,247,0.1) 100%)', border:'2px solid rgba(99,102,241,0.3)'}}>
        <h3 style={{margin:'0 0 8px 0', fontSize:'16px', fontWeight:'700', color:'#6366f1'}}>
          📊 Investment Allocation Recommendation - Age {currentAge}, {plannedRetirementAge ? (plannedRetirementAge - currentAge) + 'yrs to retire' : 'No retirement set'}
        </h3>
        
        <Hooked render={() => {
          const [showDisclaimer, setShowDisclaimer] = React.useState(false);
          
          return (
            <div style={{marginBottom:'12px', padding:'10px 12px', background:'rgba(239, 68, 68, 0.1)', border:'1px solid rgba(239, 68, 68, 0.3)', borderRadius:'6px', fontSize:'12px', color:'#dc2626', lineHeight:'1.6'}}>
              <div 
                onClick={() => setShowDisclaimer(!showDisclaimer)}
                style={{
                  display:'flex',
                  justifyContent:'space-between',
                  alignItems:'center',
                  cursor:'pointer',
                  userSelect:'none'
                }}
              >
                <div style={{fontWeight:'600'}}>
                  ⚠️ Disclaimer: Market Risks & Investment Guidelines
                </div>
                <button 
                  style={{
                    background:'rgba(220, 38, 38, 0.2)',
                    border:'none',
                    borderRadius:'4px',
                    padding:'4px 8px',
                    color:'#dc2626',
                    fontWeight:'600',
                    fontSize:'11px',
                    cursor:'pointer',
                    whiteSpace:'nowrap'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(220, 38, 38, 0.3)'}
                  onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(220, 38, 38, 0.2)'}
                >
                  {showDisclaimer ? '▲ Hide' : '▼ Show'}
                </button>
              </div>
              
              {showDisclaimer && (
                <div style={{marginTop:'8px', paddingTop:'8px', borderTop:'1px solid rgba(239, 68, 68, 0.2)'}}>
                  This allocation is a guideline based on your risk profile and financial situation. All investments are subject to market risks and may not always perform as planned. Past performance does not guarantee future returns. Please consult a certified financial advisor before making investment decisions.
                </div>
              )}
            </div>
          );
        }} />
        
        {/* Investment Strategy Selector */}
        <div style={{marginBottom:'16px', padding:'12px', background:'rgba(99,102,241,0.1)', borderRadius:'8px'}}>
          <label style={{display:'block', marginBottom:'6px', fontSize:'13px', fontWeight:'600', color:'#4338ca'}}>
            🎯 Investment Strategy
          </label>
          <select 
            value={investmentStrategy} 
            onChange={e=>setInvestmentStrategy(e.target.value)}
            style={{
              width:'100%',
              padding:'10px 12px',
              fontSize:'14px',
              border:'2px solid #6366f1',
              borderRadius:'6px',
              background:'white',
              color:'#1e293b',
              cursor:'pointer',
              fontWeight:'500'
            }}
          >
            <option value="auto">🤖 Auto (Based on Age & Risk Profile)</option>
            <option value="balanced">⚖️ Balanced (7-10% returns)</option>
            <option value="moderate">📊 Moderate (11-13% returns)</option>
            <option value="moderate-aggressive">📈 Moderate-Aggressive (14-18% returns)</option>
            <option value="aggressive">🚀 Aggressive (&gt;18% returns)</option>
          </select>
          <div style={{marginTop:'6px', fontSize:'11px', color:'#6366f1'}}>
            💡 Select your preferred investment strategy to generate target XIRR-based allocations
          </div>
        </div>
        
        <Hooked render={() => {
          const yearsToRetire = plannedRetirementAge ? plannedRetirementAge - currentAge : 0;
          const savingsRate = year1SavingsRate;
          let score = 0;
          
          // Years to retirement is PRIMARY factor (40 points)
          if (yearsToRetire >= 20) score += 40;
          else if (yearsToRetire >= 15) score += 32;
          else if (yearsToRetire >= 10) score += 25;
          else if (yearsToRetire >= 7) score += 18;
          else if (yearsToRetire >= 5) score += 12;
          else if (yearsToRetire >= 3) score += 6;
          else score += 0; // <3 years = retirement mode
          
          // Savings rate (30 points)
          if (savingsRate >= 40) score += 30;
          else if (savingsRate >= 30) score += 24;
          else if (savingsRate >= 20) score += 18;
          else if (savingsRate >= 10) score += 10;
          else score += 5;
          
          // Income level (20 points)
          if (annualIncome >= 5000000) score += 20;
          else if (annualIncome >= 3000000) score += 16;
          else if (annualIncome >= 1500000) score += 12;
          else if (annualIncome >= 800000) score += 8;
          else score += 4;
          
          // Age factor (10 points) - less important than years to retire
          if (currentAge <= 30) score += 10;
          else if (currentAge <= 40) score += 8;
          else if (currentAge <= 50) score += 6;
          else score += 4;
          
          let riskProfile = '';
          let riskColor = '';
          let allocation = [];
          
          // Override with manual strategy selection if not 'auto'
          if (investmentStrategy !== 'auto') {
            if (investmentStrategy === 'aggressive') {
              // Aggressive: >18% returns
              riskProfile = 'Aggressive (Manual)';
              riskColor = '#dc2626';
              allocation = [
                {asset: 'Large Cap Equity MF', pct: 18, color: '#3b82f6'},
                {asset: 'Mid Cap Equity MF', pct: 20, color: '#f97316'},
                {asset: 'Small Cap Equity MF', pct: 18, color: '#ef4444'},
                {asset: 'Micro Cap Equity MF', pct: 10, color: '#dc2626'},
                {asset: 'Stocks (Growth)', pct: 15, color: '#1e40af'},
                {asset: 'Flexi Cap MF', pct: 12, color: '#8b5cf6'},
                {asset: 'Gold/Silver', pct: 5, color: '#eab308'},
                {asset: 'Real Estate', pct: 2, color: '#84cc16'}
              ];
            } else if (investmentStrategy === 'moderate-aggressive') {
              // Moderate-Aggressive: 14-18% returns
              riskProfile = 'Moderate-Aggressive (Manual)';
              riskColor = '#f97316';
              allocation = [
                {asset: 'Large Cap Equity MF', pct: 22, color: '#3b82f6'},
                {asset: 'Mid Cap Equity MF', pct: 18, color: '#f97316'},
                {asset: 'Small Cap Equity MF', pct: 12, color: '#ef4444'},
                {asset: 'Stocks (Mix)', pct: 10, color: '#1e40af'},
                {asset: 'Flexi Cap MF', pct: 14, color: '#8b5cf6'},
                {asset: 'Multi-Asset MF', pct: 8, color: '#06b6d4'},
                {asset: 'Gold/Silver', pct: 10, color: '#eab308'},
                {asset: 'Real Estate', pct: 6, color: '#84cc16'}
              ];
            } else if (investmentStrategy === 'moderate') {
              // Moderate: 11-13% returns
              riskProfile = 'Moderate (Manual)';
              riskColor = '#eab308';
              allocation = [
                {asset: 'Large Cap Equity MF', pct: 28, color: '#3b82f6'},
                {asset: 'Mid Cap Equity MF', pct: 12, color: '#f97316'},
                {asset: 'Small Cap Equity MF', pct: 5, color: '#ef4444'},
                {asset: 'Stocks (Blue Chip)', pct: 8, color: '#1e40af'},
                {asset: 'Flexi Cap MF', pct: 10, color: '#8b5cf6'},
                {asset: 'Multi-Asset MF', pct: 12, color: '#06b6d4'},
                {asset: 'Debt MF', pct: 8, color: '#10b981'},
                {asset: 'Gold/Silver', pct: 10, color: '#eab308'},
                {asset: 'Real Estate', pct: 5, color: '#84cc16'},
                {asset: 'PPF/NPS', pct: 2, color: '#0891b2'}
              ];
            } else if (investmentStrategy === 'balanced') {
              // Balanced: 7-10% returns
              riskProfile = 'Balanced (Manual)';
              riskColor = '#10b981';
              allocation = [
                {asset: 'Large Cap Equity MF', pct: 20, color: '#3b82f6'},
                {asset: 'Mid Cap Equity MF', pct: 8, color: '#f97316'},
                {asset: 'Stocks (Blue Chip)', pct: 5, color: '#1e40af'},
                {asset: 'Multi-Asset MF', pct: 12, color: '#06b6d4'},
                {asset: 'Debt MF', pct: 18, color: '#10b981'},
                {asset: 'Arbitrage MF', pct: 10, color: '#14b8a6'},
                {asset: 'Gold/Silver', pct: 10, color: '#eab308'},
                {asset: 'Corporate Bonds', pct: 10, color: '#6366f1'},
                {asset: 'PPF/NPS', pct: 7, color: '#0891b2'}
              ];
            }
          } else if (yearsToRetire <= 2) {
            // RETIREMENT PORTFOLIO - Conservative income-focused
            riskProfile = 'Retirement Portfolio';
            riskColor = '#8b5cf6';
            allocation = [
              {asset: 'Large Cap Equity MF', pct: 8, color: '#3b82f6'},
              {asset: 'Stocks (Blue Chip)', pct: 5, color: '#1e40af'},
              {asset: 'Debt MF', pct: 30, color: '#10b981'},
              {asset: 'Arbitrage MF', pct: 15, color: '#14b8a6'},
              {asset: 'Gold/Silver', pct: 10, color: '#eab308'},
              {asset: 'Corporate Bonds', pct: 18, color: '#6366f1'},
              {asset: 'FD/Debt Instruments', pct: 10, color: '#059669'},
              {asset: 'PPF/NPS', pct: 4, color: '#0891b2'}
            ];
          } else if (score >= 75) {
            riskProfile = 'Aggressive';
            riskColor = '#ef4444';
            allocation = [
              {asset: 'Large Cap Equity MF', pct: 20, color: '#3b82f6'},
              {asset: 'Mid Cap Equity MF', pct: 18, color: '#f97316'},
              {asset: 'Small Cap Equity MF', pct: 12, color: '#ef4444'},
              {asset: 'Micro Cap Equity MF', pct: 8, color: '#dc2626'},
              {asset: 'Stocks (Growth)', pct: 10, color: '#1e40af'},
              {asset: 'Flexi Cap MF', pct: 12, color: '#8b5cf6'},
              {asset: 'Gold/Silver', pct: 10, color: '#eab308'},
              {asset: 'Real Estate', pct: 10, color: '#84cc16'}
            ];
          } else if (score >= 55) {
            riskProfile = 'Moderately Aggressive';
            riskColor = '#f97316';
            allocation = [
              {asset: 'Large Cap Equity MF', pct: 25, color: '#3b82f6'},
              {asset: 'Mid Cap Equity MF', pct: 15, color: '#f97316'},
              {asset: 'Small Cap Equity MF', pct: 8, color: '#ef4444'},
              {asset: 'Stocks (Mix)', pct: 10, color: '#1e40af'},
              {asset: 'Flexi Cap MF', pct: 12, color: '#8b5cf6'},
              {asset: 'Multi-Asset MF', pct: 8, color: '#06b6d4'},
              {asset: 'Gold/Silver', pct: 10, color: '#eab308'},
              {asset: 'Real Estate', pct: 8, color: '#84cc16'},
              {asset: 'PPF/NPS', pct: 4, color: '#0891b2'}
            ];
          } else if (score >= 35) {
            riskProfile = 'Balanced';
            riskColor = '#eab308';
            allocation = [
              {asset: 'Large Cap Equity MF', pct: 25, color: '#3b82f6'},
              {asset: 'Mid Cap Equity MF', pct: 8, color: '#f97316'},
              {asset: 'Stocks (Blue Chip)', pct: 7, color: '#1e40af'},
              {asset: 'Multi-Asset MF', pct: 12, color: '#06b6d4'},
              {asset: 'Debt MF', pct: 15, color: '#10b981'},
              {asset: 'Gold/Silver', pct: 10, color: '#eab308'},
              {asset: 'Corporate Bonds', pct: 10, color: '#6366f1'},
              {asset: 'Real Estate', pct: 5, color: '#84cc16'},
              {asset: 'PPF/NPS', pct: 8, color: '#0891b2'}
            ];
          } else {
            riskProfile = 'Conservative';
            riskColor = '#3b82f6';
            allocation = [
              {asset: 'Large Cap Equity MF', pct: 18, color: '#3b82f6'},
              {asset: 'Stocks (Blue Chip)', pct: 5, color: '#1e40af'},
              {asset: 'Multi-Asset MF', pct: 12, color: '#06b6d4'},
              {asset: 'Debt MF', pct: 20, color: '#10b981'},
              {asset: 'Arbitrage MF', pct: 10, color: '#14b8a6'},
              {asset: 'Gold/Silver', pct: 10, color: '#eab308'},
              {asset: 'Corporate Bonds', pct: 15, color: '#6366f1'},
              {asset: 'PPF/NPS', pct: 10, color: '#0891b2'}
            ];
          }
          
          // Master list of all possible investment options with expected returns
          const allInvestmentOptions = [
            {name: 'Large Cap Equity MF', color: '#3b82f6', cagrMin: 10, cagrMax: 13, xirrMin: 11, xirrMax: 14},
            {name: 'Mid Cap Equity MF', color: '#f97316', cagrMin: 12, cagrMax: 16, xirrMin: 13, xirrMax: 17},
            {name: 'Small Cap Equity MF', color: '#ef4444', cagrMin: 14, cagrMax: 20, xirrMin: 15, xirrMax: 22},
            {name: 'Micro Cap Equity MF', color: '#dc2626', cagrMin: 15, cagrMax: 25, xirrMin: 16, xirrMax: 28},
            {name: 'Flexi Cap MF', color: '#8b5cf6', cagrMin: 11, cagrMax: 14, xirrMin: 12, xirrMax: 15},
            {name: 'Multi-Asset MF', color: '#06b6d4', cagrMin: 9, cagrMax: 12, xirrMin: 10, xirrMax: 13},
            {name: 'Debt MF', color: '#10b981', cagrMin: 6, cagrMax: 8, xirrMin: 6.5, xirrMax: 8.5},
            {name: 'Arbitrage MF', color: '#14b8a6', cagrMin: 5, cagrMax: 7, xirrMin: 5.5, xirrMax: 7.5},
            {name: 'Stocks (Blue Chip)', color: '#1e40af', cagrMin: 11, cagrMax: 15, xirrMin: 12, xirrMax: 16},
            {name: 'Stocks (Growth)', color: '#1e40af', cagrMin: 13, cagrMax: 18, xirrMin: 14, xirrMax: 20},
            {name: 'Stocks (Mix)', color: '#1e40af', cagrMin: 12, cagrMax: 16, xirrMin: 13, xirrMax: 17},
            {name: 'Gold/Silver', color: '#eab308', cagrMin: 7, cagrMax: 10, xirrMin: 7.5, xirrMax: 10.5},
            {name: 'Real Estate', color: '#84cc16', cagrMin: 8, cagrMax: 12, xirrMin: 8.5, xirrMax: 13},
            {name: 'Corporate Bonds', color: '#6366f1', cagrMin: 7, cagrMax: 9, xirrMin: 7.5, xirrMax: 9.5},
            {name: 'FD/Debt Instruments', color: '#059669', cagrMin: 5.5, cagrMax: 7.5, xirrMin: 6, xirrMax: 8},
            {name: 'PPF/NPS', color: '#0891b2', cagrMin: 7, cagrMax: 8.5, xirrMin: 7.5, xirrMax: 9}
          ];
          
          // State for custom investments
          const [customInvestments, setCustomInvestments] = React.useState([]);
          const [newInvestmentName, setNewInvestmentName] = React.useState('');
          const [newInvestmentPercent, setNewInvestmentPercent] = React.useState('5');
          const [showAddInvestment, setShowAddInvestment] = React.useState(false);
          const [showDropdown, setShowDropdown] = React.useState(false);
          const dropdownRef = React.useRef(null);
          
          // Close dropdown when clicking outside
          React.useEffect(() => {
            const handleClickOutside = (event) => {
              if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setShowDropdown(false);
              }
            };
            
            document.addEventListener('mousedown', handleClickOutside);
            return () => document.removeEventListener('mousedown', handleClickOutside);
          }, []);
          
          // Combine all investment options
          const allOptions = [...allInvestmentOptions, ...customInvestments];
          
          // State for dynamic allocation (can be modified by user)
          const [currentAllocation, setCurrentAllocation] = React.useState(allocation);
          
          // Update currentAllocation when strategy changes
          React.useEffect(() => {
            setCurrentAllocation(allocation);
            // Also reset enabled state for new allocation
            const initial = {};
            allocation.forEach(item => {
              initial[item.asset] = true;
            });
            setAssetEnabled(initial);
          }, [investmentStrategy, score, yearsToRetire]);
          
          // Initialize enabled state for all assets
          const [assetEnabled, setAssetEnabled] = React.useState(() => {
            const initial = {};
            allocation.forEach(item => {
              initial[item.asset] = true;
            });
            return initial;
          });
          
          // Calculate rebalanced allocation based on enabled assets
          const rebalancedAllocation = React.useMemo(() => {
            const enabledItems = currentAllocation.filter(item => assetEnabled[item.asset]);
            if (enabledItems.length === 0) return [];
            
            const totalEnabledPct = enabledItems.reduce((sum, item) => sum + item.pct, 0);
            return enabledItems.map(item => ({
              ...item,
              pct: Math.round((item.pct / totalEnabledPct) * 100)
            }));
          }, [assetEnabled, currentAllocation]);
          
          // Calculate overall portfolio XIRR and CAGR
          const portfolioReturns = React.useMemo(() => {
            if (rebalancedAllocation.length === 0) return {cagrMin: 0, cagrMax: 0, xirrMin: 0, xirrMax: 0};
            
            let cagrMin = 0, cagrMax = 0, xirrMin = 0, xirrMax = 0;
            
            rebalancedAllocation.forEach(item => {
              const investmentData = [...allInvestmentOptions, ...customInvestments].find(opt => opt.name === item.asset);
              if (investmentData) {
                const weight = item.pct / 100;
                cagrMin += investmentData.cagrMin * weight;
                cagrMax += investmentData.cagrMax * weight;
                xirrMin += investmentData.xirrMin * weight;
                xirrMax += investmentData.xirrMax * weight;
              }
            });
            
            return {
              cagrMin: cagrMin.toFixed(1),
              cagrMax: cagrMax.toFixed(1),
              xirrMin: xirrMin.toFixed(1),
              xirrMax: xirrMax.toFixed(1)
            };
          }, [rebalancedAllocation]);
          
          // Add investment from dropdown to allocation
          const addInvestmentToAllocation = (investmentName, investmentColor) => {
            // Check if already exists in allocation
            const exists = currentAllocation.some(item => item.asset === investmentName);
            if (exists) {
              // If unchecked, enable it
              if (!assetEnabled[investmentName]) {
                setAssetEnabled(prev => ({...prev, [investmentName]: true}));
              }
              return;
            }
            
            // Add new investment with 5% initial allocation
            const newItem = {
              asset: investmentName,
              pct: 5,
              color: investmentColor
            };
            
            setCurrentAllocation(prev => [...prev, newItem]);
            setAssetEnabled(prev => ({...prev, [investmentName]: true}));
          };
          
          // Add custom investment to allocation
          const addCustomInvestment = () => {
            if (!newInvestmentName.trim()) return;
            
            const percentage = parseFloat(newInvestmentPercent) || 5;
            if (percentage <= 0 || percentage > 100) {
              alert('Please enter a valid percentage between 1 and 100');
              return;
            }
            
            const customOption = {
              name: newInvestmentName.trim(),
              color: '#9333ea',
              cagrMin: 8,
              cagrMax: 12,
              xirrMin: 8.5,
              xirrMax: 13
            };
            
            setCustomInvestments(prev => [...prev, customOption]);
            
            // Add to allocation immediately with user-specified percentage
            const newItem = {
              asset: newInvestmentName.trim(),
              pct: percentage,
              color: '#9333ea'
            };
            setCurrentAllocation(prev => [...prev, newItem]);
            setAssetEnabled(prev => ({...prev, [newInvestmentName.trim()]: true}));
            
            setNewInvestmentName('');
            setNewInvestmentPercent('5');
            setShowAddInvestment(false);
          };
          
          return (
            <>
              <div style={{display:'flex', gap:'12px', marginBottom:'12px', alignItems:'flex-start', flexWrap:'wrap'}}>
                <div style={{padding:'8px 16px', background:'white', borderRadius:'6px', border:'2px solid ' + riskColor}}>
                  <div style={{fontSize:'12px', fontWeight:'700', color:riskColor}}>{riskProfile}</div>
                  <div style={{fontSize:'11px', color:'#6b7280', marginTop:'4px'}}>• Savings: {savingsRate.toFixed(0)}%</div>
                </div>
                
                {/* Expected Returns */}
                <div style={{padding:'8px 16px', background:'white', borderRadius:'6px', border:'2px solid #10b981'}}>
                  <div style={{fontSize:'10px', color:'#6b7280', marginBottom:'2px'}}>Expected CAGR</div>
                  <span style={{fontSize:'12px', fontWeight:'700', color:'#10b981'}}>{portfolioReturns.cagrMin}% - {portfolioReturns.cagrMax}%</span>
                </div>
                
                <div style={{padding:'8px 16px', background:'white', borderRadius:'6px', border:'2px solid #8b5cf6'}}>
                  <div style={{fontSize:'10px', color:'#6b7280', marginBottom:'2px'}}>Expected XIRR</div>
                  <span style={{fontSize:'12px', fontWeight:'700', color:'#8b5cf6'}}>{portfolioReturns.xirrMin}% - {portfolioReturns.xirrMax}%</span>
                </div>
                
                {/* Investment Options Dropdown */}
                <div style={{position:'relative'}} ref={dropdownRef}>
                  <div 
                    onClick={() => setShowDropdown(!showDropdown)}
                    style={{
                      background:'white', 
                      borderRadius:'6px', 
                      border:'2px solid #6366f1', 
                      padding:'8px 16px', 
                      cursor:'pointer',
                      userSelect:'none'
                    }}
                  >
                    <span style={{fontSize:'12px', fontWeight:'600', color:'#6366f1'}}>
                      📋 All Investment Options ({allOptions.length})
                    </span>
                  </div>
                  
                  {showDropdown && (
                    <div style={{
                      position:'absolute',
                      top:'100%',
                      left:0,
                      marginTop:'8px',
                      background:'white',
                      border:'2px solid #6366f1',
                      borderRadius:'8px',
                      padding:'12px',
                      minWidth:'280px',
                      maxHeight:'400px',
                      overflowY:'auto',
                      boxShadow:'0 4px 20px rgba(99,102,241,0.2)',
                      zIndex:1000
                    }}>
                      <div style={{fontSize:'11px', fontWeight:'600', color:'#6366f1', marginBottom:'8px', textTransform:'uppercase'}}>
                        Standard Options (Click to Add)
                      </div>
                      {allInvestmentOptions.map(opt => {
                        const isInAllocation = currentAllocation.some(item => item.asset === opt.name);
                        const isEnabled = assetEnabled[opt.name];
                        
                        return (
                          <div 
                            key={opt.name} 
                            onClick={() => addInvestmentToAllocation(opt.name, opt.color)}
                            style={{
                              padding:'8px',
                              fontSize:'12px',
                              color: isInAllocation && isEnabled ? '#10b981' : '#374151',
                              borderBottom:'1px solid #f3f4f6',
                              cursor:'pointer',
                              background: isInAllocation && isEnabled ? 'rgba(16, 185, 129, 0.1)' : 'transparent',
                              transition: 'background 0.2s'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(99, 102, 241, 0.1)'}
                            onMouseLeave={(e) => e.currentTarget.style.background = isInAllocation && isEnabled ? 'rgba(16, 185, 129, 0.1)' : 'transparent'}
                          >
                            <div style={{display:'flex', alignItems:'center', gap:'8px', marginBottom:'4px'}}>
                              <span style={{width:'12px', height:'12px', borderRadius:'2px', background:opt.color}}></span>
                              <span style={{flex:1, fontWeight:'500'}}>{opt.name}</span>
                              {isInAllocation && isEnabled && <span style={{fontSize:'10px', fontWeight:'600'}}>✓</span>}
                            </div>
                            <div style={{fontSize:'10px', color:'#6b7280', marginLeft:'20px'}}>
                              CAGR: {opt.cagrMin}-{opt.cagrMax}% • XIRR: {opt.xirrMin}-{opt.xirrMax}%
                            </div>
                          </div>
                        );
                      })}
                      
                      {customInvestments.length > 0 && (
                        <>
                          <div style={{fontSize:'11px', fontWeight:'600', color:'#9333ea', marginTop:'12px', marginBottom:'8px', textTransform:'uppercase'}}>
                            Custom Options (Click to Add)
                          </div>
                          {customInvestments.map((opt, idx) => {
                            const isInAllocation = currentAllocation.some(item => item.asset === opt.name);
                            const isEnabled = assetEnabled[opt.name];
                            
                            return (
                              <div key={idx} style={{
                                padding:'6px 8px',
                                fontSize:'12px',
                                color: isInAllocation && isEnabled ? '#10b981' : '#374151',
                                borderBottom:'1px solid #f3f4f6',
                                display:'flex',
                                alignItems:'center',
                                gap:'8px',
                                justifyContent:'space-between',
                                background: isInAllocation && isEnabled ? 'rgba(16, 185, 129, 0.1)' : 'transparent'
                              }}>
                                <div 
                                  onClick={() => addInvestmentToAllocation(opt.name, opt.color)}
                                  style={{
                                    display:'flex', 
                                    alignItems:'center', 
                                    gap:'8px',
                                    cursor:'pointer',
                                    flex: 1
                                  }}
                                >
                                  <span style={{width:'12px', height:'12px', borderRadius:'2px', background:opt.color}}></span>
                                  {opt.name}
                                  {isInAllocation && isEnabled && <span style={{marginLeft:'auto', fontSize:'10px', fontWeight:'600'}}>✓</span>}
                                </div>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setCustomInvestments(prev => prev.filter((_, i) => i !== idx));
                                  }}
                                  style={{
                                    background:'#ef4444',
                                    color:'white',
                                    border:'none',
                                    borderRadius:'4px',
                                    padding:'2px 6px',
                                    fontSize:'10px',
                                    cursor:'pointer'
                                  }}
                                >
                                  Remove
                                </button>
                              </div>
                            );
                          })}
                        </>
                      )}
                      
                      <div style={{marginTop:'12px', paddingTop:'12px', borderTop:'2px solid #e5e7eb'}}>
                        {!showAddInvestment ? (
                          <button
                            onClick={() => setShowAddInvestment(true)}
                            style={{
                              background:'#6366f1',
                              color:'white',
                              border:'none',
                              borderRadius:'6px',
                              padding:'8px 12px',
                              fontSize:'12px',
                              fontWeight:'600',
                              cursor:'pointer',
                              width:'100%'
                            }}
                          >
                            ➕ Add Custom Investment
                          </button>
                        ) : (
                          <div style={{display:'flex', flexDirection:'column', gap:'8px'}}>
                            <input
                              type="text"
                              value={newInvestmentName}
                              onChange={(e) => setNewInvestmentName(e.target.value)}
                              placeholder="Investment name (e.g., Crypto)"
                              style={{
                                padding:'8px',
                                border:'2px solid #6366f1',
                                borderRadius:'4px',
                                fontSize:'12px'
                              }}
                            />
                            <input
                              type="number"
                              value={newInvestmentPercent}
                              onChange={(e) => setNewInvestmentPercent(e.target.value)}
                              placeholder="Allocation %"
                              min="1"
                              max="100"
                              style={{
                                padding:'8px',
                                border:'2px solid #6366f1',
                                borderRadius:'4px',
                                fontSize:'12px'
                              }}
                              onKeyPress={(e) => e.key === 'Enter' && addCustomInvestment()}
                            />
                            <div style={{fontSize:'10px', color:'#6b7280', fontStyle:'italic'}}>
                              Default CAGR: 8-12% • XIRR: 8.5-13%
                            </div>
                            <div style={{display:'flex', gap:'6px'}}>
                              <button
                                onClick={addCustomInvestment}
                                style={{
                                  flex:1,
                                  background:'#10b981',
                                  color:'white',
                                  border:'none',
                                  borderRadius:'4px',
                                  padding:'6px',
                                  fontSize:'11px',
                                  fontWeight:'600',
                                  cursor:'pointer'
                                }}
                              >
                                Add
                              </button>
                              <button
                                onClick={() => {
                                  setShowAddInvestment(false);
                                  setNewInvestmentName('');
                                  setNewInvestmentPercent('5');
                                }}
                                style={{
                                  flex:1,
                                  background:'#6b7280',
                                  color:'white',
                                  border:'none',
                                  borderRadius:'4px',
                                  padding:'6px',
                                  fontSize:'11px',
                                  fontWeight:'600',
                                  cursor:'pointer'
                                }}
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
              
              <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', gap:'12px', marginBottom:'10px', flexWrap:'wrap'}}>
                <div style={{flex:1, padding:'8px 12px', background:'rgba(99,102,241,0.1)', borderRadius:'4px', fontSize:'12px', color:'#6366f1', fontWeight:'500'}}>
                  ✓ Check/Uncheck assets to customize • Click dropdown to add missing investments • Percentages auto-rebalance
                </div>
                <div style={{display:'flex', gap:'8px', flexWrap:'wrap'}}>
                  <button
                    onClick={() => {
                      const swpSection = document.getElementById('swp-calculator-section');
                      if (swpSection) {
                        swpSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        swpSection.style.boxShadow = '0 0 0 3px rgba(16, 185, 129, 0.4)';
                        setTimeout(() => {
                          swpSection.style.boxShadow = '';
                        }, 2000);
                      }
                    }}
                    style={{
                      padding:'8px 16px',
                      background:'linear-gradient(135deg, #10b981, #059669)',
                      color:'white',
                      border:'none',
                      borderRadius:'6px',
                      fontSize:'12px',
                      fontWeight:'600',
                      cursor:'pointer',
                      whiteSpace:'nowrap',
                      boxShadow:'0 2px 6px rgba(16, 185, 129, 0.3)',
                      transition:'transform 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
                    onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                  >
                    🧮 SWP Calculator ↓
                  </button>
                  <button
                    onClick={() => window.open('https://www.etmoney.com/tools-and-calculators', '_blank')}
                    style={{
                      padding:'8px 16px',
                      background:'linear-gradient(135deg, #6366f1, #4f46e5)',
                      color:'white',
                      border:'none',
                      borderRadius:'6px',
                      fontSize:'12px',
                      fontWeight:'600',
                      cursor:'pointer',
                      whiteSpace:'nowrap',
                      boxShadow:'0 2px 6px rgba(99, 102, 241, 0.3)',
                      transition:'transform 0.2s'
                    }}
                    onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
                    onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                  >
                    📊 ET Money Calculators
                  </button>
                </div>
              </div>
              
              <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fill, minmax(220px, 1fr))', gap:'8px'}}>
                {currentAllocation.map(({asset, pct, color}) => {
                  const enabled = assetEnabled[asset];
                  const rebalancedItem = rebalancedAllocation.find(item => item.asset === asset);
                  const displayPct = rebalancedItem ? rebalancedItem.pct : pct;
                  
                  return (
                    <div 
                      key={asset} 
                      style={{
                        background: enabled ? 'white' : 'rgba(0,0,0,0.05)', 
                        padding:'10px 12px', 
                        borderRadius:'6px', 
                        display:'flex', 
                        alignItems:'center', 
                        gap:'10px',
                        border: enabled ? '2px solid ' + color : '2px solid #e5e7eb',
                        opacity: enabled ? 1 : 0.5,
                        transition: 'all 0.2s ease'
                      }}
                    >
                      <input 
                        type="checkbox" 
                        checked={enabled}
                        onChange={() => setAssetEnabled(prev => ({...prev, [asset]: !prev[asset]}))}
                        style={{
                          width:'18px', 
                          height:'18px', 
                          cursor:'pointer',
                          accentColor: color
                        }}
                      />
                      <span style={{fontSize:'12px', fontWeight:'500', color: enabled ? '#374151' : '#9ca3af', flex:1}}>{asset}</span>
                      <span style={{fontSize:'14px', fontWeight:'700', color: enabled ? color : '#9ca3af', minWidth:'40px', textAlign:'right'}}>
                        {enabled ? displayPct + '%' : '—'}
                      </span>
                    </div>
                  );
                })}
              </div>
              
              <div style={{marginTop:'10px', padding:'8px 12px', background:'rgba(255,255,255,0.5)', borderRadius:'4px', fontSize:'11px', color:'#6b7280'}}>
                <strong>Note:</strong> Guideline only. {yearsToRetire <= 2 ? 'Focus on capital preservation & income generation for retirement.' : 'Consult financial advisor for personalized advice.'}
              </div>
            </>
          );
        }} />
      </div>

      <div className="grid-3 mb-6">
        {/* Column 1 */}
        <div className="card" style={{borderLeft:'4px solid #10b981'}}>
          <h3 style={{margin:'0 0 16px 0', fontSize:'16px', fontWeight:'600', color:'#10b981', display:'flex', alignItems:'center', gap:'6px'}}>
            👤 Personal Details
          </h3>
          
          <div style={{marginBottom:'16px'}}>
            <div className="field-label-container">
              <label className="small-text" style={{fontWeight:'500'}}>💰 Annual Income (₹)</label>
              <InfoTooltip text="Your annual salary. Used exactly as entered unless you pick a tax option below. This is used to calculate monthly savings capacity and will grow annually based on the salary growth rate you set. Higher income means more money available for SIP investments and faster wealth accumulation." />
            </div>
            <input 
              type="text" 
              value={formatIndianNumber(annualIncome)} 
              onChange={e=>setAnnualIncome(parseIndianNumber(e.target.value))} 
              style={{padding:'10px', borderRadius:'8px', border:'2px solid #e5e7eb', fontSize:'14px'}} 
              placeholder="e.g., 10,00,000"
            />
            <div style={{display:'flex', gap:'8px', marginTop:'8px', alignItems:'center', flexWrap:'wrap'}}>
              <label className="small-text" style={{fontWeight:'500'}}>🧾 Tax treatment</label>
              <select value={incomeTaxMode} onChange={e=>setIncomeTaxMode(e.target.value)} style={{width:'auto', padding:'6px'}}>
                <option value="none">None (income used as entered)</option>
                <option value="flat">Flat % of income</option>
                <option value="india">India new regime (FY25-26, approx.)</option>
              </select>
              {incomeTaxMode === 'flat' && (
                <input type="number" min="0" max="60" value={incomeTaxPct} onChange={e=>setIncomeTaxPct(clampNumber(e.target.value))} style={{width:'90px', padding:'6px'}} aria-label="Flat tax percent" />
              )}
            </div>
            <div className="small-text" style={{marginTop:'4px'}}>
              {incomeTaxMode === 'india' ? 'Salaried, ₹75k standard deduction, no other deductions; slabs not indexed to future pay.' : incomeTaxMode === 'flat' ? 'Take-home = income × (1 − tax %).' : 'Pick a tax option to plan on take-home pay instead of gross.'}
            </div>
          </div>

          <div style={{marginBottom:'16px'}}>
            <div className="field-label-container">
              <label className="small-text" style={{fontWeight:'500'}}>🎂 Current Age</label>
              <InfoTooltip text="Your current age in years. This is the starting point for all financial projections. The simulation will calculate your portfolio growth from this age to your target projection age, considering inflation, salary growth, and investment returns over time." />
            </div>
            <input type="number" value={currentAge} onChange={e=>setCurrentAge(clampNumber(e.target.value))} style={{padding:'10px', borderRadius:'8px', border:'2px solid #e5e7eb', fontSize:'14px'}} />
          </div>

          <div style={{marginBottom:'16px'}}>
            <div className="field-label-container">
              <label className="small-text" style={{fontWeight:'500'}}>💎 Existing Invested Corpus (₹)</label>
              <InfoTooltip text="The total amount you've already invested in mutual funds, stocks, or other growth assets. This money will grow at your expected annual return rate. Having a larger existing corpus significantly accelerates your path to financial independence through compounding." />
            </div>
            <input 
              type="text" 
              value={formatIndianNumber(existingCorpus)} 
              onChange={e=>setExistingCorpus(parseIndianNumber(e.target.value))} 
              style={{padding:'10px', borderRadius:'8px', border:'2px solid #e5e7eb', fontSize:'14px'}} 
              placeholder="e.g., 50,00,000"
            />
          </div>

          <div style={{marginBottom:'16px'}}>
            <div className="field-label-container">
              <label className="small-text" style={{fontWeight:'500'}}>📅 Projection to age</label>
              <InfoTooltip text="The maximum age until which you want to see financial projections. This should be beyond your expected retirement age to ensure you have enough corpus for your entire lifetime. The simulation will show yearly data from your current age to this age." />
            </div>
            <input type="number" value={projectionToAge} onChange={e=>setProjectionToAge(clampNumber(e.target.value))} style={{padding:'10px', borderRadius:'8px', border:'2px solid #e5e7eb', fontSize:'14px'}} />
          </div>

          <div style={{marginBottom:'8px'}}>
            <div className="field-label-container">
              <label className="small-text" style={{fontWeight:'500'}}>🏖️ Planned Retirement Age (optional) u'll work that year</label>
              <InfoTooltip text="The age at which you plan to stop working, regardless of financial readiness. If you achieve FI before this age, you can retire early. If you reach this age without sufficient corpus, you'll enter 'Forced Retirement'. Leave empty for automatic retirement when FI is achieved." />
            </div>
            <input type="number" value={plannedRetirementAge} onChange={e=>setPlannedRetirementAge(clampNumber(e.target.value))} style={{padding:'10px', borderRadius:'8px', border:'2px solid #e5e7eb', fontSize:'14px'}} />
          </div>
          <div className="small-text" style={{marginTop:6, padding:'8px', background:'rgba(16, 185, 129, 0.1)', borderRadius:'6px', fontSize:'12px'}}>
            💡 If set, salary & SIP contributions stop from that age (inclusive).
          </div>
        </div>

        {/* Column 2 */}
        <div className="card" style={{borderLeft:'4px solid #f59e0b'}}>
          <h3 style={{margin:'0 0 16px 0', fontSize:'16px', fontWeight:'600', color:'#f59e0b', display:'flex', alignItems:'center', gap:'6px'}}>
            📊 Financial Parameters
          </h3>
          
          <div style={{marginBottom:'16px'}}>
            <div className="field-label-container">
              <label className="small-text" style={{fontWeight:'500'}}>📈 Expected Annual Return (%)</label>
              <InfoTooltip text="The expected annual growth rate of your investments (e.g., equity mutual funds typically return 10-12% long-term). This directly impacts how fast your money grows. A 1% difference can significantly change your FI timeline due to compounding. Be realistic - higher isn't always better if it involves more risk." />
            </div>
            <input type="number" step="0.01" value={returnPct} onChange={e=>setReturnPct(clampNumber(e.target.value))} style={{padding:'10px', borderRadius:'8px', border:'2px solid #e5e7eb', fontSize:'14px'}} />
          </div>

          <div style={{marginBottom:'16px'}}>
            <div className="field-label-container">
              <label className="small-text" style={{fontWeight:'500'}}>📉 Inflation (%)</label>
              <InfoTooltip text="The rate at which cost of living increases annually (India averages 5-6%). Inflation reduces purchasing power over time, so your expenses will grow by this rate. Your required corpus for FI also increases with inflation. Higher inflation means you need a larger corpus to maintain the same lifestyle." />
            </div>
            <input type="number" step="0.01" value={inflationPct} onChange={e=>setInflationPct(clampNumber(e.target.value))} style={{padding:'10px', borderRadius:'8px', border:'2px solid #e5e7eb', fontSize:'14px'}} />
          </div>

          <div style={{marginBottom:'16px'}}>
            <div className="field-label-container">
              <label className="small-text" style={{fontWeight:'500'}}>💼 Salary Growth (%)</label>
              <InfoTooltip text="Annual increase in your salary (typically 8-15% in India including promotions). This increases your earning capacity over time, allowing for higher SIP contributions. Conservative estimates are better as salary growth may slow down in later career stages." />
            </div>
            <input type="number" step="0.01" value={salaryGrowthPct} onChange={e=>setSalaryGrowthPct(clampNumber(e.target.value))} style={{padding:'10px', borderRadius:'8px', border:'2px solid #e5e7eb', fontSize:'14px'}} />
          </div>

          <div style={{marginBottom:'8px'}}>
            <div className="field-label-container">
              <label className="small-text" style={{fontWeight:'500'}}>🎯 Safe Withdrawal Rate (%)</label>
              <InfoTooltip text="The percentage of your corpus you can withdraw annually without depleting it (4% is the global standard). This determines your required FI corpus: if you need ₹10L/year, you need ₹2.5Cr corpus (10L ÷ 0.04). Lower rates mean larger corpus needed but more safety." />
            </div>
            <input type="number" step="0.01" value={swrPct} onChange={e=>setSwrPct(clampNumber(e.target.value))} style={{padding:'10px', borderRadius:'8px', border:'2px solid #e5e7eb', fontSize:'14px'}} />
          </div>
        </div>

        {/* Column 3 */}
        <div className="card" style={{borderLeft:'4px solid #8b5cf6'}}>
          <h3 style={{margin:'0 0 16px 0', fontSize:'16px', fontWeight:'600', color:'#8b5cf6', display:'flex', alignItems:'center', gap:'6px'}}>
            🚨 Emergency & SIP
          </h3>
          
          <div style={{marginBottom:'16px'}}>
            <div className="field-label-container">
              <label className="small-text" style={{fontWeight:'500'}}>🛡️ Emergency Target (₹)</label>
              <InfoTooltip text="Total emergency fund needed (typically 6-12 months of expenses). This money is kept in liquid, low-risk instruments separate from your investment portfolio. It protects you from having to break investments during emergencies like job loss or medical expenses." />
            </div>
            <input 
              type="text" 
              value={formatIndianNumber(emergencyTarget)} 
              onChange={e=>setEmergencyTarget(parseIndianNumber(e.target.value))} 
              style={{padding:'10px', borderRadius:'8px', border:'2px solid #e5e7eb', fontSize:'14px'}} 
              placeholder="e.g., 3,00,000"
            />
          </div>

          <div style={{marginBottom:'16px'}}>
            <div className="field-label-container">
              <label className="small-text" style={{fontWeight:'500'}}>💳 Emergency Monthly Contribution (₹)</label>
              <InfoTooltip text="How much you contribute monthly to build your emergency fund until you reach the target. Once the emergency target is reached, this money becomes available for SIP investments, accelerating your wealth building." />
            </div>
            <input 
              type="text" 
              value={formatIndianNumber(emergencyMonthlyContribution)} 
              onChange={e=>setEmergencyMonthlyContribution(parseIndianNumber(e.target.value))} 
              style={{padding:'10px', borderRadius:'8px', border:'2px solid #e5e7eb', fontSize:'14px'}} 
              placeholder="e.g., 5,000"
            />
          </div>

          <div style={{marginBottom:'16px'}}>
            <label className="small-text" style={{fontWeight:'500', marginBottom:'4px', display:'block'}}>🏦 Emergency Bank Interest (%)</label>
            <input type="number" step="0.01" value={emergencyInterestPct} onChange={e=>setEmergencyInterestPct(clampNumber(e.target.value))} style={{padding:'10px', borderRadius:'8px', border:'2px solid #e5e7eb', fontSize:'14px'}} />
          </div>

          <hr style={{margin:'16px 0', border:'none', height:'1px', background:'linear-gradient(90deg, transparent, #e5e7eb, transparent)'}} />

          <div style={{marginBottom:'16px'}}>
            <div className="field-label-container">
              <label className="small-text" style={{fontWeight:'500'}}>💰 Fixed Monthly SIP (₹)</label>
              <InfoTooltip text="Fixed amount you invest monthly in mutual funds/equities. If set to 0, the system will automatically invest all leftover money after expenses. Fixed SIP provides disciplined investing but may not maximize investment potential during income growth phases." />
            </div>
            <input 
              type="text" 
              value={formatIndianNumber(fixedMonthlySIP)} 
              onChange={e=>setFixedMonthlySIP(parseIndianNumber(e.target.value))} 
              style={{padding:'10px', borderRadius:'8px', border:'2px solid #e5e7eb', fontSize:'14px'}} 
              placeholder="e.g., 50,000"
            />
            <div className="small-text" style={{marginTop:4, padding:'6px', background:'rgba(139, 92, 246, 0.1)', borderRadius:'4px', fontSize:'11px'}}>
              💡 Set 0 to use leftover automatically
            </div>
          </div>

          <div style={{marginBottom:'8px'}}>
            <div className="field-label-container">
              <label className="small-text" style={{fontWeight:'500'}}>📊 SIP Annual Step-Up (%)</label>
              <InfoTooltip text="Annual increase in your fixed SIP amount (only applies if Fixed Monthly SIP > 0). As your salary grows, increasing SIP helps maintain or improve your savings rate. Typical step-ups range from 5-15%. Higher step-ups significantly accelerate wealth building through increased contributions." />
            </div>
            <input type="number" value={sipStepUpPct} onChange={e=>setSipStepUpPct(clampNumber(e.target.value))} style={{padding:'10px', borderRadius:'8px', border:'2px solid #e5e7eb', fontSize:'14px'}} />
            <div className="small-text" style={{marginTop:4, padding:'6px', background:'rgba(139, 92, 246, 0.1)', borderRadius:'4px', fontSize:'11px'}}>
              💡 Applied to fixed SIP only (while working)
            </div>
          </div>
        </div>
      </div>

      {/* Advanced Financial Planning */}
      <div className="grid-3 mb-6">
        {/* Healthcare & Insurance */}
        <div className="card" style={{borderLeft:'4px solid #dc2626'}}>
          <h3 style={{margin:'0 0 16px 0', fontSize:'16px', fontWeight:'600', color:'#dc2626', display:'flex', alignItems:'center', gap:'6px'}}>
            🏥 Healthcare & Insurance
          </h3>
          
          <div style={{marginBottom:'16px'}}>
            <label className="small-text" style={{fontWeight:'500', marginBottom:'4px', display:'block'}}>🩺 Health Insurance Premium (Annual)</label>
            <input 
              type="text" 
              value={formatIndianNumber(healthInsurancePremium)} 
              onChange={e=>setHealthInsurancePremium(parseIndianNumber(e.target.value))} 
              style={{padding:'10px', borderRadius:'8px', border:'2px solid #e5e7eb', fontSize:'14px'}} 
              placeholder="e.g., 25,000"
            />
          </div>

          <div style={{marginBottom:'8px'}}>
            <label className="small-text" style={{fontWeight:'500', marginBottom:'4px', display:'block'}}>🛡️ Life Insurance Premium (Annual)</label>
            <input 
              type="text" 
              value={formatIndianNumber(lifeInsurancePremium)} 
              onChange={e=>setLifeInsurancePremium(parseIndianNumber(e.target.value))} 
              style={{padding:'10px', borderRadius:'8px', border:'2px solid #e5e7eb', fontSize:'14px'}} 
              placeholder="e.g., 30,000"
            />
          </div>
        </div>

        {/* Lifestyle & Travel */}
        <div className="card" style={{borderLeft:'4px solid #0891b2'}}>
          <h3 style={{margin:'0 0 16px 0', fontSize:'16px', fontWeight:'600', color:'#0891b2', display:'flex', alignItems:'center', gap:'6px'}}>
            🌴 Lifestyle & Travel
          </h3>
          
          <div style={{marginBottom:'16px'}}>
            <label className="small-text" style={{fontWeight:'500', marginBottom:'4px', display:'block'}}>✈️ Annual Vacation Budget</label>
            <input 
              type="text" 
              value={formatIndianNumber(annualVacationBudget)} 
              onChange={e=>setAnnualVacationBudget(parseIndianNumber(e.target.value))} 
              style={{padding:'10px', borderRadius:'8px', border:'2px solid #e5e7eb', fontSize:'14px'}} 
              placeholder="e.g., 2,00,000"
            />
            <br /><p> (This affects SIP Summary)</p>
          </div>
        </div>
      </div>

      {/* Life Events Planner */}
      <div className="card mb-6" style={{borderLeft:'4px solid #f59e0b', background:'linear-gradient(135deg, #ffffff 0%, #fffbeb 100%)'}}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'16px'}}>
          <div>
            <h3 style={{margin:'0', fontSize:'18px', fontWeight:'700', color:'#f59e0b', display:'flex', alignItems:'center', gap:'8px'}}>
              🏠 Life Events Planner
            </h3>
            <p style={{margin:'4px 0 0 0', fontSize:'12px', color:'#92400e', fontWeight:'500'}}>
              Plan for house, kids, marriage, car - automatically adjusts EMIs, expenses & retirement projections
            </p>
          </div>
          <button className="mini" onClick={addLifeEvent} style={{background:'#f59e0b', color:'white', border:'1px solid #f59e0b', fontWeight:'600', padding:'10px 16px'}}>
            ➕ Add Life Event
          </button>
        </div>

        {/* Mobile scroll hint for life events */}
        <div style={{
          display:'none',
          padding:'6px 10px',
          background:'rgba(245, 158, 11, 0.1)',
          borderRadius:'6px',
          fontSize:'11px',
          color:'#f59e0b',
          fontWeight:'500',
          textAlign:'center',
          marginBottom:'12px',
          border:'1px solid rgba(245, 158, 11, 0.3)'
        }} className="mobile-scroll-hint">
          👉 Swipe left/right to see all fields in each event
        </div>

        {lifeEvents.length === 0 ? (
          <div style={{padding:'24px', textAlign:'center', background:'rgba(245, 158, 11, 0.05)', borderRadius:'8px', border:'2px dashed #f59e0b'}}>
            🎯 No life events planned yet. Click "Add Life Event" to plan for house, kids, marriage, or other major milestones!
          </div>
        ) : (
          <div style={{display:'flex', flexDirection:'column', gap:'16px', overflowX:'auto'}}>
            {lifeEvents.map((event, idx) => {
              const emi = event.loanAmount && event.loanTenureYears && event.interestRate ? 
                event.loanAmount * (event.interestRate/100/12) * Math.pow(1 + event.interestRate/100/12, event.loanTenureYears*12) / (Math.pow(1 + event.interestRate/100/12, event.loanTenureYears*12) - 1) : 0;
              
              return (
                <div key={event.id} style={{padding:'16px', background:'white', borderRadius:'12px', border:'2px solid #fef3c7', boxShadow:'0 2px 8px rgba(245, 158, 11, 0.1)', minWidth:'700px'}}>
                  <div style={{display:'grid', gridTemplateColumns:'200px 1fr', gap:'16px', minWidth:'650px'}}>
                    <div>
                      <label style={{fontSize:'13px', fontWeight:'600', color:'#92400e', marginBottom:'6px', display:'block'}}>Event Type</label>
                      <select 
                        value={event.type} 
                        onChange={e=>updateLifeEvent(event.id,'type',e.target.value)}
                        style={{width:'100%', padding:'10px', borderRadius:'8px', border:'2px solid #fbbf24', fontSize:'14px', fontWeight:'600', background:'#fffbeb'}}
                      >
                        <option value="house">🏠 Buy House</option>
                        <option value="kids">👶 Having Kids</option>
                        <option value="marriage">💍 Marriage</option>
                        <option value="car">🚗 Buy Car</option>
                        <option value="other">🎯 Other Event</option>
                      </select>
                    </div>

                    <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(180px, 1fr))', gap:'12px'}}>
                      <div>
                        <label style={{fontSize:'11px', fontWeight:'600', color:'#92400e', marginBottom:'4px', display:'block'}}>Event Name</label>
                        <input 
                          type="text" 
                          value={event.name} 
                          onChange={e=>updateLifeEvent(event.id,'name',e.target.value)}
                          style={{width:'100%', padding:'8px', borderRadius:'6px', border:'1px solid #fbbf24', fontSize:'13px'}}
                          placeholder="e.g., 3BHK in Mumbai"
                        />
                      </div>

                      <div>
                        <label style={{fontSize:'11px', fontWeight:'600', color:'#92400e', marginBottom:'4px', display:'block'}}>Years from Now</label>
                        <input 
                          type="number" 
                          value={event.yearFromNow} 
                          onChange={e=>updateLifeEvent(event.id,'yearFromNow',e.target.value)}
                          style={{width:'100%', padding:'8px', borderRadius:'6px', border:'1px solid #fbbf24', fontSize:'13px'}}
                        />
                      </div>

                      {(event.type === 'house' || event.type === 'car') && (
                        <>
                          <div>
                            <label style={{fontSize:'11px', fontWeight:'600', color:'#92400e', marginBottom:'4px', display:'block'}}>Down Payment (₹)</label>
                            <input 
                              type="text" 
                              value={formatIndianNumber(event.downPayment)} 
                              onChange={e=>updateLifeEvent(event.id,'downPayment',parseIndianNumber(e.target.value))}
                              style={{width:'100%', padding:'8px', borderRadius:'6px', border:'1px solid #fbbf24', fontSize:'13px'}}
                              placeholder="e.g., 20,00,000"
                            />
                          </div>

                          <div>
                            <label style={{fontSize:'11px', fontWeight:'600', color:'#92400e', marginBottom:'4px', display:'block'}}>Loan Amount (₹)</label>
                            <input 
                              type="text" 
                              value={formatIndianNumber(event.loanAmount)} 
                              onChange={e=>updateLifeEvent(event.id,'loanAmount',parseIndianNumber(e.target.value))}
                              style={{width:'100%', padding:'8px', borderRadius:'6px', border:'1px solid #fbbf24', fontSize:'13px'}}
                              placeholder="e.g., 50,00,000"
                            />
                          </div>

                          <div>
                            <label style={{fontSize:'11px', fontWeight:'600', color:'#92400e', marginBottom:'4px', display:'block'}}>Loan Tenure (Years)</label>
                            <input 
                              type="number" 
                              value={event.loanTenureYears} 
                              onChange={e=>updateLifeEvent(event.id,'loanTenureYears',e.target.value)}
                              style={{width:'100%', padding:'8px', borderRadius:'6px', border:'1px solid #fbbf24', fontSize:'13px'}}
                            />
                          </div>

                          <div>
                            <label style={{fontSize:'11px', fontWeight:'600', color:'#92400e', marginBottom:'4px', display:'block'}}>Interest Rate (%)</label>
                            <input 
                              type="number" 
                              step="0.1"
                              value={event.interestRate} 
                              onChange={e=>updateLifeEvent(event.id,'interestRate',e.target.value)}
                              style={{width:'100%', padding:'8px', borderRadius:'6px', border:'1px solid #fbbf24', fontSize:'13px'}}
                            />
                          </div>
                        </>
                      )}

                      {event.type === 'kids' && (
                        <>
                          <div>
                            <label style={{fontSize:'11px', fontWeight:'600', color:'#92400e', marginBottom:'4px', display:'block'}}>Monthly Expense (₹)</label>
                            <input 
                              type="text" 
                              value={formatIndianNumber(event.recurringMonthlyExpense)} 
                              onChange={e=>updateLifeEvent(event.id,'recurringMonthlyExpense',parseIndianNumber(e.target.value))}
                              style={{width:'100%', padding:'8px', borderRadius:'6px', border:'1px solid #fbbf24', fontSize:'13px'}}
                              placeholder="e.g., 15,000"
                            />
                          </div>

                          <div>
                            <label style={{fontSize:'11px', fontWeight:'600', color:'#92400e', marginBottom:'4px', display:'block'}}>Monthly Education SIP (₹)</label>
                            <div style={{fontSize:'10px', color:'#92400e', marginBottom:'2px'}}>12% returns</div>
                            <input 
                              type="text" 
                              value={formatIndianNumber(event.monthlyEducationSIP || 0)} 
                              onChange={e=>updateLifeEvent(event.id,'monthlyEducationSIP',parseIndianNumber(e.target.value))}
                              style={{width:'100%', padding:'8px', borderRadius:'6px', border:'1px solid #fbbf24', fontSize:'13px'}}
                              placeholder="e.g., 10,000"
                            />
                          </div>

                          <div>
                            <label style={{fontSize:'11px', fontWeight:'600', color:'#92400e', marginBottom:'4px', display:'block'}}>Dependent Years</label>
                            <input 
                              type="number" 
                              value={event.dependentYears || 22} 
                              onChange={e=>updateLifeEvent(event.id,'dependentYears',e.target.value)}
                              style={{width:'100%', padding:'8px', borderRadius:'6px', border:'1px solid #fbbf24', fontSize:'13px'}}
                            />
                          </div>
                        </>
                      )}

                      {(event.type === 'marriage' || event.type === 'other') && (
                        <>
                          <div>
                            <label style={{fontSize:'11px', fontWeight:'600', color:'#92400e', marginBottom:'4px', display:'block'}}>One-time Cost (₹)</label>
                            <input 
                              type="text" 
                              value={formatIndianNumber(event.oneTimeExpense)} 
                              onChange={e=>updateLifeEvent(event.id,'oneTimeExpense',parseIndianNumber(e.target.value))}
                              style={{width:'100%', padding:'8px', borderRadius:'6px', border:'1px solid #fbbf24', fontSize:'13px'}}
                              placeholder="e.g., 5,00,000"
                            />
                          </div>

                          <div>
                            <label style={{fontSize:'11px', fontWeight:'600', color:'#92400e', marginBottom:'4px', display:'block'}}>Monthly Expense (₹)</label>
                            <input 
                              type="number" 
                              value={event.recurringMonthlyExpense} 
                              onChange={e=>updateLifeEvent(event.id,'recurringMonthlyExpense',e.target.value)}
                              style={{width:'100%', padding:'8px', borderRadius:'6px', border:'1px solid #fbbf24', fontSize:'13px'}}
                            />
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div style={{marginTop:'12px', padding:'12px', background:'#fffbeb', borderRadius:'8px', border:'1px solid #fbbf24', display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:'12px'}}>
                    <div style={{display:'flex', gap:'24px', flexWrap:'wrap', flex:'1', minWidth:'300px'}}>
                      {emi > 0 && (
                        <div>
                          <div style={{fontSize:'10px', color:'#92400e', fontWeight:'600'}}>Monthly EMI</div>
                          <div style={{fontSize:'16px', fontWeight:'700', color:'#f59e0b'}}>{fmtINR(emi)}</div>
                        </div>
                      )}
                      {event.downPayment > 0 && (
                        <div>
                          <div style={{fontSize:'10px', color:'#92400e', fontWeight:'600'}}>Down Payment</div>
                          <div style={{fontSize:'16px', fontWeight:'700', color:'#dc2626'}}>{fmtINR(event.downPayment)}</div>
                        </div>
                      )}
                      {event.recurringMonthlyExpense > 0 && (
                        <div>
                          <div style={{fontSize:'10px', color:'#92400e', fontWeight:'600'}}>Monthly Expense</div>
                          <div style={{fontSize:'16px', fontWeight:'700', color:'#f59e0b'}}>{fmtINR(event.recurringMonthlyExpense)}</div>
                        </div>
                      )}
                      {event.type === 'kids' && event.monthlyEducationSIP > 0 && (() => {
                        const monthlyRate = Math.pow(1.12, 1/12) - 1;
                        const dependentYears = event.dependentYears || 22;
                        const months = dependentYears * 12;
                        const futureValue = event.monthlyEducationSIP * (((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate) * (1 + monthlyRate));
                        return (
                          <div>
                            <div style={{fontSize:'10px', color:'#92400e', fontWeight:'600'}}>Education Corpus @ {dependentYears}</div>
                            <div style={{fontSize:'16px', fontWeight:'700', color:'#16a34a'}}>₹{(futureValue / 100000).toFixed(2)}L</div>
                          </div>
                        );
                      })()}
                      <div>
                        <div style={{fontSize:'10px', color:'#92400e', fontWeight:'600'}}>Event Year</div>
                        <div style={{fontSize:'16px', fontWeight:'700', color:'#7c3aed'}}>{new Date().getFullYear() + (event.yearFromNow || 0)}</div>
                      </div>
                    </div>
                    
                    <button 
                      onClick={()=>removeLifeEvent(event.id)}
                      style={{padding:'8px 16px', background:'#fee2e2', color:'#dc2626', border:'1px solid #fca5a5', borderRadius:'6px', fontSize:'13px', fontWeight:'600', cursor:'pointer', whiteSpace:'nowrap'}}
                    >
                      🗑️ Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <Hooked render={() => {
          const [showLifeEventsGuide, setShowLifeEventsGuide] = React.useState(false);
          
          return (
            <div style={{marginTop:'16px', padding:'12px', background:'rgba(245, 158, 11, 0.1)', borderRadius:'8px', fontSize:'12px', color:'#92400e', lineHeight:'1.6'}}>
              <div 
                onClick={() => setShowLifeEventsGuide(!showLifeEventsGuide)}
                style={{
                  display:'flex',
                  justifyContent:'space-between',
                  alignItems:'center',
                  cursor:'pointer',
                  userSelect:'none'
                }}
              >
                <div>
                  💡 <strong>How it works:</strong> Life events automatically adjust your cash flow projections
                </div>
                <button 
                  style={{
                    background:'rgba(146, 64, 14, 0.2)',
                    border:'none',
                    borderRadius:'4px',
                    padding:'4px 8px',
                    color:'#92400e',
                    fontWeight:'600',
                    fontSize:'11px',
                    cursor:'pointer',
                    whiteSpace:'nowrap'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(146, 64, 14, 0.3)'}
                  onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(146, 64, 14, 0.2)'}
                >
                  {showLifeEventsGuide ? '▲ Hide' : '▼ Show'}
                </button>
              </div>
              
              {showLifeEventsGuide && (
                <ul style={{margin:'8px 0 0 0', paddingLeft:'20px'}}>
                  <li><strong>House/Car:</strong> Down payment paid in event year. EMI calculated and added to monthly expenses for loan tenure.</li>
                  <li><strong>Kids:</strong> Monthly recurring expenses from birth until dependent years. Education fund as lumpsum at age 18.</li>
                  <li><strong>Marriage/Other:</strong> One-time cost in event year. Optional recurring monthly expenses.</li>
                  <li><strong>All values are inflation-adjusted</strong> in projections to give realistic future estimates!</li>
                </ul>
              )}
            </div>
          );
        }} />
      </div>

      {/* Major Life Goals */}
      <div className="card mb-6" style={{borderLeft:'4px solid #7c3aed'}}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'16px'}}>
          <h3 style={{margin:'0', fontSize:'16px', fontWeight:'600', color:'#7c3aed', display:'flex', alignItems:'center', gap:'6px'}}>
            🎯 Major Life Goals & Aspirations
          </h3>
          <button className="mini" onClick={addMajorGoal} style={{background:'#7c3aed', color:'white', border:'1px solid #7c3aed', fontWeight:'500'}}>
            ➕ Add Goal
          </button>
        </div>

        <div style={{marginBottom:'12px', fontSize:'12px', color:'#6b7280', padding:'8px', background:'rgba(124, 58, 237, 0.1)', borderRadius:'6px'}}>
          💡 Plan for major expenses like wedding, world travel, home down payment, business investment, etc.
        </div>

        {/* Mobile scroll hint for goals */}
        <div style={{
          display:'none',
          padding:'6px 10px',
          background:'rgba(124, 58, 237, 0.1)',
          borderRadius:'6px',
          fontSize:'11px',
          color:'#7c3aed',
          fontWeight:'500',
          textAlign:'center',
          marginBottom:'10px',
          border:'1px solid rgba(124, 58, 237, 0.2)'
        }} className="mobile-scroll-hint">
          👉 Swipe left/right to see all fields
        </div>

        {majorGoals.length === 0 ? (
          <div style={{textAlign:'center', padding:'20px', color:'#6b7280', fontSize:'14px'}}>
            🎯 No major goals added yet. Click "Add Goal" to start planning for your dreams!
          </div>
        ) : (
          <div style={{maxHeight:'300px', overflowY:'auto', overflowX:'auto'}}>
            {majorGoals.map((goal, idx) => (
              <div key={goal.id} style={{marginBottom:'12px', padding:'12px', background:idx%2 ? '#fafafa' : 'white', borderRadius:'8px', border:'1px solid #f1f5f9', minWidth:'700px'}}>
                <div style={{display:'grid', gridTemplateColumns:'2fr 1fr 1fr 1fr auto', gap:'12px', alignItems:'center'}}>
                  <input 
                    type="text" 
                    value={goal.name} 
                    onChange={e=>updateMajorGoal(goal.id,'name',e.target.value)} 
                    style={{padding:'8px 12px', borderRadius:'6px', border:'2px solid #e2e8f0', fontSize:'14px', minWidth:'180px'}} 
                    placeholder="Goal name (e.g., Wedding, World Tour)"
                  />
                  <input 
                    type="text" 
                    value={formatIndianNumber(goal.targetAmount)} 
                    onChange={e=>updateMajorGoal(goal.id,'targetAmount',parseIndianNumber(e.target.value))} 
                    style={{padding:'8px 12px', borderRadius:'6px', border:'2px solid #e2e8f0', fontSize:'14px', minWidth:'120px'}} 
                    placeholder="e.g., 10,00,000"
                  />
                  <input 
                    type="number" 
                    value={goal.targetYear} 
                    onChange={e=>updateMajorGoal(goal.id,'targetYear',e.target.value)} 
                    style={{padding:'8px 12px', borderRadius:'6px', border:'2px solid #e2e8f0', fontSize:'14px', minWidth:'100px'}} 
                    placeholder="Target Year"
                  />
                  <select 
                    value={goal.category} 
                    onChange={e=>updateMajorGoal(goal.id,'category',e.target.value)}
                    style={{padding:'8px 12px', borderRadius:'6px', border:'2px solid #e2e8f0', fontSize:'14px', minWidth:'120px'}}
                  >
                    <option value="Lifestyle">🌟 Lifestyle</option>
                    <option value="Travel">✈️ Travel</option>
                    <option value="Education">🎓 Education</option>
                    <option value="Business">💼 Business</option>
                    <option value="Property">🏠 Property</option>
                    <option value="Family">👨‍👩‍👧‍👦 Family</option>
                    <option value="Other">🎯 Other</option>
                  </select>
                  <button 
                    className="mini" 
                    onClick={()=>removeMajorGoal(goal.id)}
                    style={{background:'#fee2e2', color:'#dc2626', border:'1px solid #fecaca', padding:'8px 12px', borderRadius:'6px', fontSize:'12px', fontWeight:'500', whiteSpace:'nowrap'}}
                  >
                    🗑️
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Expenses */}
      <div className="card mb-6" style={{borderLeft:'4px solid #ef4444'}}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'16px', flexWrap:'wrap', gap:'12px'}}>
          <h3 style={{margin:'0', fontSize:'16px', fontWeight:'600', color:'#ef4444', display:'flex', alignItems:'center', gap:'6px'}}>
            💸 Monthly Expenses
          </h3>
          <div style={{display:'flex', alignItems:'center', gap:'12px', flexWrap:'wrap'}}>
            <button onClick={addExpenseRow} style={{padding:'8px 16px', background:'#10b981', color:'white', border:'none', borderRadius:'8px', fontSize:'14px', fontWeight:'600', cursor:'pointer', boxShadow:'0 2px 8px rgba(16, 185, 129, 0.3)', transition:'all 0.2s'}}>
              ➕ Add Expense
            </button>
            <div style={{padding:'8px 16px', background:'linear-gradient(135deg, #ef4444, #dc2626)', color:'white', borderRadius:'20px', fontSize:'14px', fontWeight:'600', boxShadow:'0 2px 8px rgba(239, 68, 68, 0.3)'}}>
              Total: {fmtINR(baseMonthlyExpense)}
            </div>
          </div>
        </div>

        <div style={{background:'#fef2f2', borderRadius:'8px', padding:'12px', marginBottom:'16px'}}>
          <div style={{display:'grid', gridTemplateColumns:'1fr auto auto', gap:'12px', alignItems:'center', fontSize:'12px', fontWeight:'600', color:'#7f1d1d', marginBottom:'8px'}}>
            <div>📋 Expense Category</div>
            <div>💰 Monthly Amount</div>
            <div>🗑️ Action</div>
          </div>
        </div>

        <div style={{maxHeight:'400px', overflowY:'auto'}}>
          {expenses.map((r, idx) => (
            <div key={r.id} className="expense-row" style={{marginBottom:'12px', padding:'12px', background:idx%2 ? '#fafafa' : 'white', borderRadius:'8px', border:'1px solid #f1f5f9'}}>
              <input 
                type="text" 
                value={r.name} 
                onChange={e=>updateExpenseRow(r.id,'name',e.target.value)} 
                style={{flex:'1 1 60%', padding:'8px 12px', borderRadius:'6px', border:'2px solid #e2e8f0', fontSize:'14px', marginRight:'12px'}} 
                placeholder="Enter expense name"
              />
              <input 
                type="text" 
                value={formatIndianNumber(r.monthly)} 
                onChange={e=>updateExpenseRow(r.id,'monthly',parseIndianNumber(e.target.value))} 
                style={{width:'120px', padding:'8px 12px', borderRadius:'6px', border:'2px solid #e2e8f0', fontSize:'14px', marginRight:'12px'}} 
                placeholder="e.g., 15,000"
              />
              <button 
                className="mini" 
                onClick={()=>removeExpenseRow(r.id)}
                style={{background:'#fee2e2', color:'#dc2626', border:'1px solid #fecaca', padding:'8px 12px', borderRadius:'6px', fontSize:'12px', fontWeight:'500'}}
              >
                🗑️ Remove
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Enhanced Multi-Chart Visualization */}
      <div className="card mb-6" style={{borderLeft:'4px solid #8b5cf6'}}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:'16px'}}>
          <h2 style={{margin:'0', fontSize:'20px', fontWeight:'700', color:'#8b5cf6', display:'flex', alignItems:'center', gap:'8px'}}>
            📊 Financial Growth Visualization
          </h2>
          <div style={{padding:'8px 16px', background:'rgba(139, 92, 246, 0.1)', borderRadius:'8px', fontSize:'13px', fontWeight:'600'}}>
            💰 Current Monthly Income: {fmtINR(monthlyStart)}
          </div>
        </div>

        {/* Main Portfolio Chart - Full Width */}
        <div style={{marginBottom:'24px', padding:'16px', background:'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)', borderRadius:'12px', border:'2px solid #e2e8f0'}}>
          <h3 style={{margin:'0 0 12px 0', fontSize:'16px', fontWeight:'600', color:'#10b981', display:'flex', alignItems:'center', gap:'6px'}}>
            🎯 Portfolio vs Required Corpus (Retirement Planning)
          </h3>
          <div style={{height:400, position:'relative'}}><canvas ref={chartRef1}></canvas></div>
          <div style={{marginTop:12, display:'flex', gap:16, flexWrap:'wrap'}}>
            <div style={{padding:'8px 12px', background:'rgba(16, 185, 129, 0.1)', borderRadius:'6px', fontSize:'12px', fontWeight:'500', border:'1px solid rgba(16, 185, 129, 0.2)'}}>
              ✅ Green Area = Safe Zone (Portfolio exceeds requirement)
            </div>
            <div style={{padding:'8px 12px', background:'rgba(239, 68, 68, 0.1)', borderRadius:'6px', fontSize:'12px', fontWeight:'500', border:'1px solid rgba(239, 68, 68, 0.2)'}}>
              🎯 Red Dotted Line = Retirement Corpus Target
            </div>
          </div>
        </div>

        {/* Two Column Charts */}
        <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(300px, 1fr))', gap:'20px'}}>
          {/* Chart 2: Cash Flow Analysis */}
          <div style={{padding:'16px', background:'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)', borderRadius:'12px', border:'2px solid #e2e8f0'}}>
            <h3 style={{margin:'0 0 12px 0', fontSize:'16px', fontWeight:'600', color:'#8b5cf6', display:'flex', alignItems:'center', gap:'6px'}}>
              💸 Annual Cash Flow Analysis
            </h3>
            <div style={{height:300, position:'relative'}}><canvas ref={chartRef2}></canvas></div>
            <div style={{marginTop:12, fontSize:'11px', color:'#64748b', padding:'8px', background:'rgba(139, 92, 246, 0.05)', borderRadius:'6px'}}>
              📈 Track your SIP contributions, expenses, and net savings over the years
            </div>
          </div>

          {/* Chart 3: Emergency Fund */}
          <div style={{padding:'16px', background:'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)', borderRadius:'12px', border:'2px solid #e2e8f0'}}>
            <h3 style={{margin:'0 0 12px 0', fontSize:'16px', fontWeight:'600', color:'#06b6d4', display:'flex', alignItems:'center', gap:'6px'}}>
              � Emergency Fund Growth
            </h3>
            <div style={{height:300, position:'relative'}}><canvas ref={chartRef3}></canvas></div>
            <div style={{marginTop:12, fontSize:'11px', color:'#64748b', padding:'8px', background:'rgba(6, 182, 212, 0.05)', borderRadius:'6px'}}>
              💰 Your safety net growing over time with compound interest
            </div>
          </div>
        </div>

        {/* Education Fund Section */}
        {lifeEvents.some(e => e.type === 'kids' && e.monthlyEducationSIP > 0) && (
          <div style={{marginTop:'20px', padding:'16px', background:'linear-gradient(135deg, #f0fdf4 0%, #dcfce7 100%)', borderRadius:'12px', border:'2px solid #86efac'}}>
            <h3 style={{margin:'0 0 12px 0', fontSize:'16px', fontWeight:'600', color:'#16a34a', display:'flex', alignItems:'center', gap:'6px'}}>
              🎓 Education Fund Tracking (12% Returns)
            </h3>
            <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(300px, 1fr))', gap:'16px'}}>
              <div style={{height:300, position:'relative', minWidth:0}}><canvas ref={educationChartRef}></canvas></div>
              <div style={{maxHeight:300, overflowY:'auto', background:'white', borderRadius:'8px', padding:'12px', border:'1px solid #86efac'}}>
                <div style={{fontSize:'13px', fontWeight:'600', color:'#16a34a', marginBottom:'8px'}}>📊 Year-by-Year Corpus</div>
                {lifeEvents.filter(e => e.type === 'kids' && e.monthlyEducationSIP > 0).map(kid => {
                  const childBirthAge = currentAge + (kid.yearFromNow || 0);
                  const dependentYears = kid.dependentYears || 22;
                  const relevantRows = projectionOutput.rows.filter(row => 
                    row.age >= childBirthAge && row.age <= childBirthAge + dependentYears
                  );
                  
                  return (
                    <div key={kid.id} style={{marginBottom:'12px'}}>
                      <div style={{fontSize:'12px', fontWeight:'700', color:'#059669', marginBottom:'4px'}}>
                        {kid.name} (SIP till age {dependentYears})
                      </div>
                      <table style={{width:'100%', fontSize:'11px', borderCollapse:'collapse'}}>
                        <thead>
                          <tr style={{background:'#f0fdf4', borderBottom:'1px solid #86efac'}}>
                            <th style={{padding:'4px', textAlign:'left'}}>Age</th>
                            <th style={{padding:'4px', textAlign:'right'}}>Corpus (₹L)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {relevantRows.filter((_, idx) => idx % 2 === 0 || (childBirthAge + idx) === (childBirthAge + dependentYears)).map(row => {
                            const childAge = row.age - childBirthAge;
                            const corpus = row.educationFunds && row.educationFunds[kid.id] ? row.educationFunds[kid.id] / 100000 : 0;
                            const isGoalAge = childAge === dependentYears;
                            return (
                              <tr key={row.age} style={{borderBottom:'1px solid #f0fdf4', background: isGoalAge ? '#d1fae5' : 'transparent'}}>
                                <td style={{padding:'4px', fontWeight: isGoalAge ? '700' : '400'}}>{childAge} yrs</td>
                                <td style={{padding:'4px', textAlign:'right', fontWeight: isGoalAge ? '700' : '400', color: isGoalAge ? '#059669' : 'inherit'}}>
                                  ₹{corpus.toFixed(2)}L
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  );
                })}
              </div>
            </div>
            <div style={{marginTop:12, fontSize:'11px', color:'#166534', padding:'8px', background:'rgba(22, 163, 74, 0.1)', borderRadius:'6px'}}>
              💡 Monthly SIP invested from birth until dependent years. Corpus grows at 12% annual returns (compounded monthly).
            </div>
          </div>
        )}
      </div>

      {/* SIP Summary & Portfolio Growth - Side by Side */}
      <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(300px, 1fr))', gap:20, marginBottom:20}}>
        {/* SIP Summary Card */}
        <div className="card" style={{borderLeft:'4px solid #10b981'}}>
          <h3 style={{margin:'0 0 16px 0', fontSize:'16px', fontWeight:'600', color:'#10b981', display:'flex', alignItems:'center', gap:'6px'}}>
            💰 SIP Summary
          </h3>
          <div style={{fontSize:'12px', color:'#6b7280', marginBottom:'12px', padding:'8px', background:'rgba(16, 185, 129, 0.1)', borderRadius:'6px'}}>
            📊 Yearly SIP contributions with step-up (while working)
          </div>
          <div style={{maxHeight:280, overflowY:'auto', background:'#f8fafc', borderRadius:'8px', padding:'4px'}}>
            <table className="full" style={{fontSize:'12px'}}>
              <thead>
                <tr style={{background:'#e2e8f0'}}>
                  <th style={{padding:'8px', fontWeight:'600'}}>🎂 Age</th>
                  <th className="table-number" style={{padding:'8px', fontWeight:'600'}}>💰 Yearly SIP</th>
                </tr>
              </thead>
              <tbody>
                {sipRows.map((s,i)=>(
                  <tr key={i} style={{background: i%2 ? 'white' : '#f1f5f9'}}>
                    <td className="truncate-cell" style={{padding:'6px 8px', fontWeight:'500'}}>{s.age}</td>
                    <td className="table-number small-num" style={{padding:'6px 8px'}}>
                      {fixedMonthlySIP > 0 ? fmtINR(s.yearlySIP) : (s.yearlySIP > 0 ? fmtINR(s.yearlySIP) : '💡 Leftover')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Portfolio Growth Chart */}
        <div className="card" style={{borderLeft:'4px solid #ec4899'}}>
          <h3 style={{margin:'0 0 16px 0', fontSize:'16px', fontWeight:'600', color:'#ec4899', display:'flex', alignItems:'center', gap:'6px'}}>
            📈 Portfolio Growth
          </h3>
          <div style={{fontSize:'12px', color:'#6b7280', marginBottom:'12px', padding:'8px', background:'rgba(236, 72, 153, 0.1)', borderRadius:'6px'}}>
            💰 Your wealth accumulation over time
          </div>
          <div style={{height:280, position:'relative'}}>
            <canvas ref={chartRef4}></canvas>
          </div>
        </div>
      </div>

      {/* Projection table */}
      <div className="card mb-8" style={{borderLeft:'4px solid #7c3aed'}}>
        <div style={{display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:'12px', marginBottom:'16px'}}>
          <h3 style={{margin:'0', fontSize:'18px', fontWeight:'600', color:'#7c3aed', display:'flex', alignItems:'center', gap:'8px'}}>
            📊 Yearly Financial Projection (to age {projectionToAge})
          </h3>
          <div style={{fontSize:'12px', padding:'8px 12px', background:'rgba(124, 58, 237, 0.1)', borderRadius:'20px', color:'#7c3aed', fontWeight:'500'}}>
            💡 Planned retirement stops salary & SIP contributions
          </div>
        </div>
        
        {/* Color Legend */}
        <div style={{display:'flex', gap:16, marginBottom:16, flexWrap:'wrap', alignItems:'center', padding:'12px', background:'#f8fafc', borderRadius:'8px', border:'1px solid #e2e8f0'}}>
          <div style={{fontSize:'12px', fontWeight:'600', color:'#64748b'}}>🎨 Legend:</div>
          <div style={{display:'flex', alignItems:'center', gap:6}}>
            <div style={{width:18, height:18, backgroundColor:'rgba(34,197,94,0.4)', borderRadius:6, border:'1px solid rgba(34,197,94,0.6)'}}></div>
            <span style={{fontSize:'12px', fontWeight:'500'}}>🎯 Financial Independence Achieved</span>
          </div>
          <div style={{display:'flex', alignItems:'center', gap:6}}>
            <div style={{width:18, height:18, backgroundColor:'rgba(253,230,138,0.6)', borderRadius:6, border:'1px solid rgba(245,158,11,0.6)'}}></div>
            <span style={{fontSize:'12px', fontWeight:'500'}}>📈 Approaching FI (80%+)</span>
          </div>
          {plannedRetirementAge > 0 && (
            <>
              <div style={{display:'flex', alignItems:'center', gap:6}}>
                <div style={{width:18, height:18, backgroundColor:'rgba(147,197,253,0.4)', borderRadius:6, border:'1px solid rgba(59,130,246,0.6)'}}></div>
                <span style={{fontSize:'12px', fontWeight:'500'}}>🏖️ Successful Retirement</span>
              </div>
              <div style={{display:'flex', alignItems:'center', gap:6}}>
                <div style={{width:18, height:18, backgroundColor:'rgba(239,68,68,0.3)', borderRadius:6, border:'1px solid rgba(239,68,68,0.6)'}}></div>
                <span style={{fontSize:'12px', fontWeight:'500'}}>⚠️ Forced Retirement (Insufficient Funds)</span>
              </div>
            </>
          )}
        </div>

        {/* Mobile scroll hint */}
        <div style={{
          display:'none',
          padding:'8px 12px',
          background:'rgba(99, 102, 241, 0.1)',
          borderRadius:'6px',
          fontSize:'11px',
          color:'#6366f1',
          fontWeight:'500',
          textAlign:'center',
          marginTop:'12px',
          border:'1px solid rgba(99, 102, 241, 0.2)'
        }} className="mobile-scroll-hint">
          👆 Swipe left/right to see all columns • Scroll down to see all years
        </div>

        <div style={{marginTop:12, maxHeight:'600px', overflowX:'auto', overflowY:'auto', WebkitOverflowScrolling:'touch', border:'1px solid #e2e8f0', borderRadius:'8px'}}>
          <table className="full" id="results-table" style={{minWidth:'900px'}}>
            <thead style={{position:'sticky', top:0, zIndex:10}}>
              <tr>
                <th style={{width:'6%', minWidth:'60px', position:'sticky', top:0, background:'#f8fafc', boxShadow:'0 2px 4px rgba(0,0,0,0.1)'}}><center>Age</center></th>
                <th style={{width:'10%', minWidth:'100px', position:'sticky', top:0, background:'#f8fafc', boxShadow:'0 2px 4px rgba(0,0,0,0.1)'}}><center>Status</center></th>
                <th style={{width:'16%', minWidth:'140px', position:'sticky', top:0, background:'#f8fafc', boxShadow:'0 2px 4px rgba(0,0,0,0.1)'}} className="table-number"><center>Portfolio</center></th>
                <th style={{width:'16%', minWidth:'140px', position:'sticky', top:0, background:'#f8fafc', boxShadow:'0 2px 4px rgba(0,0,0,0.1)'}} className="table-number"><center>Required Corpus</center></th>
                <th style={{width:'14%', minWidth:'130px', position:'sticky', top:0, background:'#f8fafc', boxShadow:'0 2px 4px rgba(0,0,0,0.1)'}} className="table-number"><center>Yearly Expense</center></th>
                <th style={{width:'14%', minWidth:'130px', position:'sticky', top:0, background:'#f8fafc', boxShadow:'0 2px 4px rgba(0,0,0,0.1)'}} className="table-number"><center>Monthly Expense</center></th>
                <th style={{width:'14%', minWidth:'130px', position:'sticky', top:0, background:'#f8fafc', boxShadow:'0 2px 4px rgba(0,0,0,0.1)'}} className="table-number"><center>Yearly Savings</center></th>
                <th style={{width:'10%', minWidth:'120px', position:'sticky', top:0, background:'#f8fafc', boxShadow:'0 2px 4px rgba(0,0,0,0.1)'}} className="table-number"><center>Emergency Cash</center></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, idx) => {
                // Determine row background color based on retirement status and financial readiness
                let bgColor = idx%2 ? '#fbfbfb' : '#fff'; // default alternating
                const plannedRetAge = clampNumber(plannedRetirementAge);
                const hasFinancialIndependence = r.portfolio >= r.requiredCorpus;
                
                // Determine effective retirement age (planned or automatic FI age)
                const fiAge = rows.find(row => row.portfolio >= row.requiredCorpus)?.age;
                const effectiveRetAge = plannedRetAge > 0 ? plannedRetAge : fiAge;
                // For planned retirement: if retirement age is 60, you retire in the year AFTER (at 61)
                const hasReachedPlannedRetirement = effectiveRetAge && r.age > effectiveRetAge;
                
                if (hasFinancialIndependence && hasReachedPlannedRetirement) {
                  // Successfully retired (both financially ready AND reached planned age)
                  bgColor = 'rgba(147,197,253,0.4)'; // light blue for successful retirement
                } else if (hasFinancialIndependence) {
                  // Financially independent (can retire anytime)
                  bgColor = 'rgba(34,197,94,0.4)'; // light green for FI achieved
                } else if (hasReachedPlannedRetirement) {
                  // Reached retirement age but not financially ready - WARNING!
                  bgColor = 'rgba(239,68,68,0.3)'; // light red for forced retirement warning
                } else if (r.portfolio >= r.requiredCorpus * 0.8) {
                  // Close to financial independence (80%+ of required corpus)
                  bgColor = 'rgba(253,230,138,0.6)'; // light yellow for approaching FI
                }

                // Determine status text and progress
                let status = 'Working';
                let statusIcon = '💼';
                const fiProgress = Math.min(100, Math.round((r.portfolio / r.requiredCorpus) * 100));
                
                if (hasFinancialIndependence && hasReachedPlannedRetirement) {
                  // Both financially ready AND reached planned retirement age
                  status = 'Retired';
                  statusIcon = '🏖️';
                } else if (hasFinancialIndependence) {
                  // Financially ready but may not have reached planned retirement age
                  status = 'FI Ready';
                  statusIcon = '🎯';
                } else if (hasReachedPlannedRetirement) {
                  // Reached planned retirement age but not financially ready - WARNING!
                  status = 'Forced Retirement';
                  statusIcon = '⚠️';
                } else if (r.portfolio >= r.requiredCorpus * 0.8) {
                  // Getting close to financial independence
                  status = 'Near FI';
                  statusIcon = '📈';
                }

                // Calculate monthly expense for this year
                const monthlyExpenseForYear = Math.round(r.totalYearlyExpense / 12);

                // Check if this year has major goals (based on actual expense, not just scheduled goals)
                const hasMajorGoalsExpense = r.majorGoalsExpense > 0;

                return (
                  <tr key={idx} style={{background: bgColor}}>
                    <td className="truncate-cell"><center>{r.age}</center></td>
                    <td className="truncate-cell small-num">
                      <center>
                        <div>{statusIcon} {status}</div>
                        <div style={{fontSize:'10px', color:'var(--muted)'}}>{fiProgress}% FI</div>
                        {hasMajorGoalsExpense && <div style={{fontSize:'9px', color:'#7c3aed', fontWeight:'bold'}}>🎯 Goals</div>}
                      </center>
                    </td>
                    <td className="table-number small-num">
                      <center>
                        {fmtINR(r.portfolio)}
                        {hasMajorGoalsExpense && <div style={{fontSize:'9px', color:'#dc2626'}}>-Goals: {fmtINR(r.majorGoalsExpense)}</div>}
                      </center>
                    </td>
                    <td className="table-number small-num"><center>{fmtINR(r.requiredCorpus)}</center></td>
                    <td className="table-number small-num">
                      <center>
                        {fmtINR(r.totalYearlyExpense)}
                        {hasMajorGoalsExpense && <div style={{fontSize:'9px', color:'#7c3aed'}}>+Goals: {fmtINR(r.majorGoalsExpense)}</div>}
                      </center>
                    </td>
                    <td className="table-number small-num"><center>{fmtINR(monthlyExpenseForYear)}</center></td>
                    <td className="table-number small-num"><center>{fmtINR(r.yearlySavings)}</center></td>
                    <td className="table-number small-num"><center>{fmtINR(r.emergencyCash)}</center></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer metrics */}
      <div className="card" style={{background:'linear-gradient(135deg, #f1f5f9, #e2e8f0)', border:'1px solid #cbd5e1'}}>
        <h3 style={{margin:'0 0 16px 0', fontSize:'16px', fontWeight:'600', color:'#475569', textAlign:'center'}}>
          📊 Quick Financial Overview
        </h3>
        <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(200px, 1fr))', gap:16}}>
          <div style={{textAlign:'center', padding:'16px', background:'white', borderRadius:'8px', border:'1px solid #e2e8f0'}}>
            <div style={{fontSize:'12px', color:'#64748b', fontWeight:'500', marginBottom:'4px'}}>💸 Current Yearly Expense</div>
            <div style={{fontSize:'18px', fontWeight:'700', color:'#dc2626'}}>{fmtINR(baseYearlyExpense)}</div>
          </div>
          <div style={{textAlign:'center', padding:'16px', background:'white', borderRadius:'8px', border:'1px solid #e2e8f0'}}>
            <div style={{fontSize:'12px', color:'#64748b', fontWeight:'500', marginBottom:'4px'}}>💰 Monthly Savings (approx)</div>
            <div style={{fontSize:'18px', fontWeight:'700', color:'#059669'}}>{fmtINR(year1Savings/12)}</div>
          </div>
          <div style={{textAlign:'center', padding:'16px', background:'white', borderRadius:'8px', border:'1px solid #e2e8f0'}}>
            <div style={{fontSize:'12px', color:'#64748b', fontWeight:'500', marginBottom:'4px'}}>🎯 Projected Retirement Age</div>
            <div style={{fontSize:'18px', fontWeight:'700', color:'#7c3aed'}}>
              { (() => {
                  // If user provided planned retirement age show that; otherwise show automatic age where portfolio >= required corpus
                  if(clampNumber(plannedRetirementAge) > 0) return plannedRetirementAge;
                  const found = rows.find(r => r.portfolio >= r.requiredCorpus);
                  return found ? found.age : 'Not reached by ' + projectionToAge;
              })() }
            </div>
          </div>
          <div style={{textAlign:'center', padding:'16px', background:'white', borderRadius:'8px', border:'1px solid #e2e8f0'}}>
            <div style={{fontSize:'12px', color:'#64748b', fontWeight:'500', marginBottom:'4px'}}>🔢 Safe Withdrawal Multiplier</div>
            <div style={{fontSize:'18px', fontWeight:'700', color:'#0891b2'}}>{ Math.round(1/(clampNumber(swrPct)/100 || 0.04)) }x</div>
          </div>
        </div>
      </div>

      {/* Annual Expense Breakdown */}
      <div className="card mb-6" style={{borderLeft:'4px solid #f59e0b'}}>
        <h3 style={{margin:'0 0 16px 0', fontSize:'16px', fontWeight:'600', color:'#f59e0b', display:'flex', alignItems:'center', gap:'6px'}}>
          📊 Annual Expense Breakdown (Current Year)
        </h3>
        
        {useMemo(() => {
          // Calculate major goals for current year
          const currentYear = new Date().getFullYear();
          const majorGoalsThisYear = (majorGoals || []).reduce((sum, goal) => {
            if(goal.targetYear === currentYear) {
              return sum + (goal.targetAmount || 0);
            }
            return sum;
          }, 0);

          const currentYearExpenses = {
            basicExpenses: baseYearlyExpense || 0,
            healthInsurance: healthInsurancePremium || 0,
            lifeInsurance: lifeInsurancePremium || 0,
            vacation: annualVacationBudget || 0,
            emergencyContribution: (emergencyMonthlyContribution || 0) * 12,
            majorGoals: majorGoalsThisYear
          };
          
          const totalAnnualExpenses = Object.values(currentYearExpenses).reduce((sum, val) => sum + (val || 0), 0);
          const remainingForSIP = Math.max(0, (year1Income || 0) - totalAnnualExpenses);

          return (
            <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(200px, 1fr))', gap:12}}>
              <div style={{padding:'12px', background:'white', borderRadius:'8px', border:'1px solid #e2e8f0'}}>
                <div style={{fontSize:'12px', color:'#64748b', fontWeight:'500'}}>💸 Basic Living Expenses</div>
                <div style={{fontSize:'16px', fontWeight:'600', color:'#dc2626'}}>{fmtINR(currentYearExpenses.basicExpenses)}</div>
                <div style={{fontSize:'10px', color:'#6b7280'}}>{totalAnnualExpenses > 0 ? Math.round((currentYearExpenses.basicExpenses/totalAnnualExpenses)*100) : 0}% of total</div>
              </div>
              
              <div style={{padding:'12px', background:'white', borderRadius:'8px', border:'1px solid #e2e8f0'}}>
                <div style={{fontSize:'12px', color:'#64748b', fontWeight:'500'}}>🩺 Insurance Premiums</div>
                <div style={{fontSize:'16px', fontWeight:'600', color:'#dc2626'}}>{fmtINR(currentYearExpenses.healthInsurance + currentYearExpenses.lifeInsurance)}</div>
                <div style={{fontSize:'10px', color:'#6b7280'}}>{totalAnnualExpenses > 0 ? Math.round(((currentYearExpenses.healthInsurance + currentYearExpenses.lifeInsurance)/totalAnnualExpenses)*100) : 0}% of total</div>
              </div>
              
              <div style={{padding:'12px', background:'white', borderRadius:'8px', border:'1px solid #e2e8f0'}}>
                <div style={{fontSize:'12px', color:'#64748b', fontWeight:'500'}}>🛡️ Emergency Fund</div>
                <div style={{fontSize:'16px', fontWeight:'600', color:'#f59e0b'}}>{fmtINR(currentYearExpenses.emergencyContribution)}</div>
                <div style={{fontSize:'10px', color:'#6b7280'}}>{totalAnnualExpenses > 0 ? Math.round((currentYearExpenses.emergencyContribution/totalAnnualExpenses)*100) : 0}% of total</div>
              </div>
              
              <div style={{padding:'12px', background:'white', borderRadius:'8px', border:'1px solid #e2e8f0'}}>
                <div style={{fontSize:'12px', color:'#64748b', fontWeight:'500'}}>💰 Tax Savings</div>
                <div style={{fontSize:'16px', fontWeight:'600', color:'#10b981'}}>{fmtINR(currentYearExpenses.taxSaving)}</div>
                <div style={{fontSize:'10px', color:'#6b7280'}}>{totalAnnualExpenses > 0 ? Math.round((currentYearExpenses.taxSaving/totalAnnualExpenses)*100) : 0}% of total</div>
              </div>
              
              <div style={{padding:'12px', background:'white', borderRadius:'8px', border:'1px solid #e2e8f0'}}>
                <div style={{fontSize:'12px', color:'#64748b', fontWeight:'500'}}>✈️ Lifestyle & Travel</div>
                <div style={{fontSize:'16px', fontWeight:'600', color:'#8b5cf6'}}>{fmtINR(currentYearExpenses.vacation)}</div>
                <div style={{fontSize:'10px', color:'#6b7280'}}>{totalAnnualExpenses > 0 ? Math.round((currentYearExpenses.vacation/totalAnnualExpenses)*100) : 0}% of total</div>
              </div>
              
              {currentYearExpenses.majorGoals > 0 && (
                <div style={{padding:'12px', background:'white', borderRadius:'8px', border:'1px solid #e2e8f0'}}>
                  <div style={{fontSize:'12px', color:'#64748b', fontWeight:'500'}}>🎯 Major Goals (This Year)</div>
                  <div style={{fontSize:'16px', fontWeight:'600', color:'#7c3aed'}}>{fmtINR(currentYearExpenses.majorGoals)}</div>
                  <div style={{fontSize:'10px', color:'#6b7280'}}>{totalAnnualExpenses > 0 ? Math.round((currentYearExpenses.majorGoals/totalAnnualExpenses)*100) : 0}% of total</div>
                </div>
              )}
              
              <div style={{padding:'12px', background:'white', borderRadius:'8px', border:'1px solid #e2e8f0'}}>
                <div style={{fontSize:'12px', color:'#64748b', fontWeight:'500'}}>📈 Available for SIP</div>
                <div style={{fontSize:'16px', fontWeight:'600', color:'#059669'}}>{fmtINR(remainingForSIP)}</div>
                <div style={{fontSize:'10px', color:'#6b7280'}}>{annualIncome > 0 ? Math.round((remainingForSIP/annualIncome)*100) : 0}% of income</div>
              </div>
            </div>
          );
        }, [baseYearlyExpense, healthInsurancePremium, lifeInsurancePremium, annualVacationBudget, emergencyMonthlyContribution, year1Income, majorGoals])}
      </div>

      <div className="card mb-8">
        <h3 className="font-semibold">Retirement Summary & Key Milestones</h3>
        {(() => {
            // If plannedRetirementAge set, use that. Otherwise use the first found age where portfolio >= requiredCorpus.
            const planned = clampNumber(plannedRetirementAge);
            let retireAge = 0;
            let row = null;
            if(planned > 0){
              retireAge = planned;
              row = rows.find(r => r.age === retireAge);
            } else {
              const found = rows.find(r => r.portfolio >= r.requiredCorpus);
              if(found){ retireAge = found.age; row = found; }
            }

            // Find key milestones
            const fiAchievedAge = rows.find(r => r.portfolio >= r.requiredCorpus)?.age;
            const nearFiAge = rows.find(r => r.portfolio >= rows[rows.length-1]?.requiredCorpus * 0.8)?.age;

            if(!row) return <div className="small-text">Retirement age not in simulation (increase projection range or adjust inputs).</div>;

            const swpMonthly = (row.portfolio * (swrPct/100)) / 12;
            const yearsToRetirement = retireAge - currentAge;

            return (
            <div className="mt-3">
              <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(200px, 1fr))', gap:12, marginBottom:12}}>
                <div className="small-text">
                  <div style={{color:'var(--muted)', fontSize:'11px'}}>RETIREMENT PLAN</div>
                  <div><strong>Age:</strong> {retireAge} ({yearsToRetirement > 0 ? `${yearsToRetirement} years away` : 'Now possible'})</div>
                  <div><strong>Corpus:</strong> {fmtINR(row.portfolio)}</div>
                  <div><strong>Monthly SWP:</strong> {fmtINR(swpMonthly)} ({swrPct}% SWR)</div>
                </div>
                
                {fiAchievedAge && (
                  <div className="small-text">
                    <div style={{color:'var(--muted)', fontSize:'11px'}}>FINANCIAL INDEPENDENCE</div>
                    <div><strong>FI Achieved at:</strong> {fiAchievedAge}</div>
                    <div><strong>Years to FI:</strong> {Math.max(0, fiAchievedAge - currentAge)} years</div>
                    {planned > 0 && fiAchievedAge < planned && (
                      <div style={{color:'#10b981'}}><strong>✓ FI before planned retirement!</strong></div>
                    )}
                  </div>
                )}

                {majorGoals && majorGoals.length > 0 && (
                  <div className="small-text">
                    <div style={{color:'var(--muted)', fontSize:'11px'}}>MAJOR GOALS IMPACT</div>
                    <div><strong>Total Goals:</strong> {majorGoals.length} planned</div>
                    <div><strong>Total Amount:</strong> {fmtINR(majorGoals.reduce((sum, g) => sum + (g.targetAmount || 0), 0))}</div>
                    <div style={{color:'#dc2626', fontSize:'11px'}}>⚠️ Goals will reduce portfolio when they occur</div>
                  </div>
                )}

                <div className="small-text">
                  <div style={{color:'var(--muted)', fontSize:'11px'}}>CURRENT POSITION</div>
                  <div><strong>Age:</strong> {currentAge}</div>
                  <div><strong>Current Corpus:</strong> {fmtINR(existingCorpus)}</div>
                  <div><strong>Monthly Savings:</strong> {fmtINR(year1Savings/12)}</div>
                </div>
              </div>
            </div>
            );
        })()}
      </div>

      {/* Quick Calculators Section */}
      <div className="card mb-6" style={{borderLeft:'4px solid #f59e0b'}}>
        <h3 style={{margin:'0 0 16px 0', fontSize:'18px', fontWeight:'600', color:'#f59e0b', display:'flex', alignItems:'center', gap:'8px'}}>
          🧮 Quick Calculators
        </h3>
        
        <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(280px, 1fr))', gap:'16px', marginBottom:'16px'}}>
          {/* SIP Calculator */}
          <SIPCalculator />
          
          {/* Step-up SIP Calculator */}
          <StepUpCalculator />
          
          {/* Lumpsum Calculator */}
          <LumpsumCalculator />
          
          {/* SWP Calculator */}
          <SWPCalculator />
        </div>
      </div>

      {/* Quick Notes */}
      <div className="card mb-6" style={{borderLeft:'4px solid #8b5cf6'}}>
        <h3 style={{margin:'0 0 12px 0', fontSize:'16px', fontWeight:'600', color:'#8b5cf6', display:'flex', alignItems:'center', gap:'6px'}}>
          📝 Quick Notes
        </h3>
        <QuickNotes />
      </div>

      <div style={{height:40}}></div>
    </div>
  );
}

/* Calculator Components */
function SIPCalculator() {
  const [monthly, setMonthly] = React.useState(10000);
  const [years, setYears] = React.useState(10);
  const [returnRate, setReturnRate] = React.useState(12);
  
  const months = years * 12;
  const monthlyRate = Math.pow(1 + returnRate/100, 1/12) - 1;
  const futureValue = monthly * (((Math.pow(1 + monthlyRate, months) - 1) / monthlyRate) * (1 + monthlyRate));
  const invested = monthly * months;
  const gains = futureValue - invested;
  
  return (
    <div style={{padding:'16px', background:'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)', borderRadius:'8px', border:'1px solid #fbbf24'}}>
      <h4 style={{margin:'0 0 12px 0', fontSize:'14px', fontWeight:'600', color:'#92400e'}}>💰 SIP Calculator</h4>
      <div style={{display:'flex', flexDirection:'column', gap:'10px'}}>
        <div>
          <label style={{fontSize:'11px', fontWeight:'600', color:'#92400e', display:'block', marginBottom:'4px'}}>Monthly SIP (₹)</label>
          <input type="text" value={formatIndianNumber(monthly)} onChange={e=>setMonthly(parseIndianNumber(e.target.value))} style={{width:'100%', padding:'6px', borderRadius:'4px', border:'1px solid #fbbf24', fontSize:'12px'}} placeholder="e.g., 10,000" />
        </div>
        <div>
          <label style={{fontSize:'11px', fontWeight:'600', color:'#92400e', display:'block', marginBottom:'4px'}}>Time Period (Years)</label>
          <input type="number" value={years} onChange={e=>setYears(Number(e.target.value))} style={{width:'100%', padding:'6px', borderRadius:'4px', border:'1px solid #fbbf24', fontSize:'12px'}} />
        </div>
        <div>
          <label style={{fontSize:'11px', fontWeight:'600', color:'#92400e', display:'block', marginBottom:'4px'}}>Expected Return (%)</label>
          <input type="number" value={returnRate} onChange={e=>setReturnRate(Number(e.target.value))} style={{width:'100%', padding:'6px', borderRadius:'4px', border:'1px solid #fbbf24', fontSize:'12px'}} />
        </div>
        <div style={{marginTop:'8px', padding:'10px', background:'white', borderRadius:'6px', border:'1px solid #fbbf24'}}>
          <div style={{fontSize:'11px', color:'#92400e', marginBottom:'4px'}}>Future Value</div>
          <div style={{fontSize:'18px', fontWeight:'700', color:'#16a34a'}}>₹{(futureValue/100000).toFixed(2)}L</div>
          <div style={{fontSize:'10px', color:'#92400e', marginTop:'6px'}}>Invested: ₹{(invested/100000).toFixed(2)}L</div>
          <div style={{fontSize:'10px', color:'#16a34a'}}>Gains: ₹{(gains/100000).toFixed(2)}L</div>
        </div>
      </div>
    </div>
  );
}

function StepUpCalculator() {
  const [monthly, setMonthly] = React.useState(10000);
  const [years, setYears] = React.useState(10);
  const [returnRate, setReturnRate] = React.useState(12);
  const [stepUp, setStepUp] = React.useState(10);
  
  let corpus = 0;
  let totalInvested = 0;
  let currentSIP = monthly;
  const monthlyRate = Math.pow(1 + returnRate/100, 1/12) - 1;
  
  for(let year = 0; year < years; year++) {
    for(let month = 0; month < 12; month++) {
      corpus = corpus * (1 + monthlyRate) + currentSIP;
      totalInvested += currentSIP;
    }
    currentSIP = currentSIP * (1 + stepUp/100);
  }
  
  const gains = corpus - totalInvested;
  
  return (
    <div style={{padding:'16px', background:'linear-gradient(135deg, #ddd6fe 0%, #c4b5fd 100%)', borderRadius:'8px', border:'1px solid #a78bfa'}}>
      <h4 style={{margin:'0 0 12px 0', fontSize:'14px', fontWeight:'600', color:'#5b21b6'}}>📈 Step-up SIP Calculator</h4>
      <div style={{display:'flex', flexDirection:'column', gap:'10px'}}>
        <div>
          <label style={{fontSize:'11px', fontWeight:'600', color:'#5b21b6', display:'block', marginBottom:'4px'}}>Initial Monthly SIP (₹)</label>
          <input type="text" value={formatIndianNumber(monthly)} onChange={e=>setMonthly(parseIndianNumber(e.target.value))} style={{width:'100%', padding:'6px', borderRadius:'4px', border:'1px solid #a78bfa', fontSize:'12px'}} placeholder="e.g., 10,000" />
        </div>
        <div>
          <label style={{fontSize:'11px', fontWeight:'600', color:'#5b21b6', display:'block', marginBottom:'4px'}}>Annual Step-up (%)</label>
          <input type="number" value={stepUp} onChange={e=>setStepUp(Number(e.target.value))} style={{width:'100%', padding:'6px', borderRadius:'4px', border:'1px solid #a78bfa', fontSize:'12px'}} />
        </div>
        <div>
          <label style={{fontSize:'11px', fontWeight:'600', color:'#5b21b6', display:'block', marginBottom:'4px'}}>Time Period (Years)</label>
          <input type="number" value={years} onChange={e=>setYears(Number(e.target.value))} style={{width:'100%', padding:'6px', borderRadius:'4px', border:'1px solid #a78bfa', fontSize:'12px'}} />
        </div>
        <div>
          <label style={{fontSize:'11px', fontWeight:'600', color:'#5b21b6', display:'block', marginBottom:'4px'}}>Expected Return (%)</label>
          <input type="number" value={returnRate} onChange={e=>setReturnRate(Number(e.target.value))} style={{width:'100%', padding:'6px', borderRadius:'4px', border:'1px solid #a78bfa', fontSize:'12px'}} />
        </div>
        <div style={{marginTop:'8px', padding:'10px', background:'white', borderRadius:'6px', border:'1px solid #a78bfa'}}>
          <div style={{fontSize:'11px', color:'#5b21b6', marginBottom:'4px'}}>Future Value</div>
          <div style={{fontSize:'18px', fontWeight:'700', color:'#16a34a'}}>₹{(corpus/100000).toFixed(2)}L</div>
          <div style={{fontSize:'10px', color:'#5b21b6', marginTop:'6px'}}>Invested: ₹{(totalInvested/100000).toFixed(2)}L</div>
          <div style={{fontSize:'10px', color:'#16a34a'}}>Gains: ₹{(gains/100000).toFixed(2)}L</div>
        </div>
      </div>
    </div>
  );
}

function LumpsumCalculator() {
  const [principal, setPrincipal] = React.useState(100000);
  const [years, setYears] = React.useState(10);
  const [returnRate, setReturnRate] = React.useState(12);
  
  const futureValue = principal * Math.pow(1 + returnRate/100, years);
  const gains = futureValue - principal;
  
  return (
    <div style={{padding:'16px', background:'linear-gradient(135deg, #bfdbfe 0%, #93c5fd 100%)', borderRadius:'8px', border:'1px solid #60a5fa'}}>
      <h4 style={{margin:'0 0 12px 0', fontSize:'14px', fontWeight:'600', color:'#1e3a8a'}}>💎 Lumpsum Calculator</h4>
      <div style={{display:'flex', flexDirection:'column', gap:'10px'}}>
        <div>
          <label style={{fontSize:'11px', fontWeight:'600', color:'#1e3a8a', display:'block', marginBottom:'4px'}}>Investment Amount (₹)</label>
          <input type="text" value={formatIndianNumber(principal)} onChange={e=>setPrincipal(parseIndianNumber(e.target.value))} style={{width:'100%', padding:'6px', borderRadius:'4px', border:'1px solid #60a5fa', fontSize:'12px'}} placeholder="e.g., 1,00,000" />
        </div>
        <div>
          <label style={{fontSize:'11px', fontWeight:'600', color:'#1e3a8a', display:'block', marginBottom:'4px'}}>Time Period (Years)</label>
          <input type="number" value={years} onChange={e=>setYears(Number(e.target.value))} style={{width:'100%', padding:'6px', borderRadius:'4px', border:'1px solid #60a5fa', fontSize:'12px'}} />
        </div>
        <div>
          <label style={{fontSize:'11px', fontWeight:'600', color:'#1e3a8a', display:'block', marginBottom:'4px'}}>Expected Return (%)</label>
          <input type="number" value={returnRate} onChange={e=>setReturnRate(Number(e.target.value))} style={{width:'100%', padding:'6px', borderRadius:'4px', border:'1px solid #60a5fa', fontSize:'12px'}} />
        </div>
        <div style={{marginTop:'8px', padding:'10px', background:'white', borderRadius:'6px', border:'1px solid #60a5fa'}}>
          <div style={{fontSize:'11px', color:'#1e3a8a', marginBottom:'4px'}}>Future Value</div>
          <div style={{fontSize:'18px', fontWeight:'700', color:'#16a34a'}}>₹{(futureValue/100000).toFixed(2)}L</div>
          <div style={{fontSize:'10px', color:'#1e3a8a', marginTop:'6px'}}>Principal: ₹{(principal/100000).toFixed(2)}L</div>
          <div style={{fontSize:'10px', color:'#16a34a'}}>Gains: ₹{(gains/100000).toFixed(2)}L</div>
        </div>
      </div>
    </div>
  );
}

function SWPCalculator() {
  const [corpus, setCorpus] = React.useState(10000000);
  const [monthlyWithdrawal, setMonthlyWithdrawal] = React.useState(40000);
  const [returnRate, setReturnRate] = React.useState(8);
  const [stepUp, setStepUp] = React.useState(0);
  const [targetYears, setTargetYears] = React.useState('');
  
  const monthlyRate = Math.pow(1 + returnRate/100, 1/12) - 1;
  const annualWithdrawal = monthlyWithdrawal * 12;
  const swrPct = (annualWithdrawal / corpus) * 100;
  
  // Calculate how long corpus lasts with step-up
  let remaining = corpus;
  let currentMonthlyWithdrawal = monthlyWithdrawal;
  let months = 0;
  const maxYears = 100;
  let balanceAtTarget = null;
  const targetMonths = targetYears ? Number(targetYears) * 12 : 0;
  
  while(remaining > 0 && months < maxYears * 12) {
    // At the start of each year (except first month), increase withdrawal
    if(months > 0 && months % 12 === 0 && stepUp > 0) {
      currentMonthlyWithdrawal = currentMonthlyWithdrawal * (1 + stepUp/100);
    }
    
    remaining = remaining * (1 + monthlyRate) - currentMonthlyWithdrawal;
    months++;
    
    // Capture balance at target years
    if(targetMonths > 0 && months === targetMonths) {
      balanceAtTarget = remaining;
    }
    
    if(remaining <= 0) break;
  }
  
  const years = months / 12;
  const finalCorpus = Math.max(0, remaining);
  const isInfinite = months >= maxYears * 12 && remaining > 0;
  
  return (
    <div id="swp-calculator-section" style={{padding:'16px', background:'linear-gradient(135deg, #fecaca 0%, #fca5a5 100%)', borderRadius:'8px', border:'1px solid #f87171'}}>
      <h4 style={{margin:'0 0 12px 0', fontSize:'14px', fontWeight:'600', color:'#7f1d1d'}}>💸 SWP Calculator</h4>
      <div style={{display:'flex', flexDirection:'column', gap:'10px'}}>
        <div>
          <label style={{fontSize:'11px', fontWeight:'600', color:'#7f1d1d', display:'block', marginBottom:'4px'}}>Total Corpus (₹)</label>
          <input type="text" value={formatIndianNumber(corpus)} onChange={e=>setCorpus(parseIndianNumber(e.target.value))} style={{width:'100%', padding:'6px', borderRadius:'4px', border:'1px solid #f87171', fontSize:'12px'}} placeholder="e.g., 1,00,00,000" />
        </div>
        <div>
          <label style={{fontSize:'11px', fontWeight:'600', color:'#7f1d1d', display:'block', marginBottom:'4px'}}>Initial Monthly Withdrawal (₹)</label>
          <input type="text" value={formatIndianNumber(monthlyWithdrawal)} onChange={e=>setMonthlyWithdrawal(parseIndianNumber(e.target.value))} style={{width:'100%', padding:'6px', borderRadius:'4px', border:'1px solid #f87171', fontSize:'12px'}} placeholder="e.g., 40,000" />
        </div>
        <div>
          <label style={{fontSize:'11px', fontWeight:'600', color:'#7f1d1d', display:'block', marginBottom:'4px'}}>Annual Step-up (%)</label>
          <input type="number" value={stepUp} onChange={e=>setStepUp(Number(e.target.value))} style={{width:'100%', padding:'6px', borderRadius:'4px', border:'1px solid #f87171', fontSize:'12px'}} placeholder="0 for fixed" />
        </div>
        <div>
          <label style={{fontSize:'11px', fontWeight:'600', color:'#7f1d1d', display:'block', marginBottom:'4px'}}>Expected Return (%)</label>
          <input type="number" value={returnRate} onChange={e=>setReturnRate(Number(e.target.value))} style={{width:'100%', padding:'6px', borderRadius:'4px', border:'1px solid #f87171', fontSize:'12px'}} />
        </div>
        <div>
          <label style={{fontSize:'11px', fontWeight:'600', color:'#7f1d1d', display:'block', marginBottom:'4px'}}>Check Balance After (Years)</label>
          <input type="number" value={targetYears} onChange={e=>setTargetYears(e.target.value)} style={{width:'100%', padding:'6px', borderRadius:'4px', border:'1px solid #f87171', fontSize:'12px'}} placeholder="Optional" />
        </div>
        <div style={{marginTop:'8px', padding:'10px', background:'white', borderRadius:'6px', border:'1px solid #f87171'}}>
          <div style={{fontSize:'11px', color:'#7f1d1d', marginBottom:'4px'}}>Initial SWR Rate</div>
          <div style={{fontSize:'18px', fontWeight:'700', color: swrPct > 4 ? '#dc2626' : '#16a34a'}}>{swrPct.toFixed(2)}%</div>
          <div style={{fontSize:'10px', color:'#7f1d1d', marginTop:'6px'}}>
            Corpus lasts: {isInfinite ? '∞ (Perpetual)' : `${years.toFixed(1)} years`}
          </div>
          {!isInfinite && (
            <div style={{fontSize:'10px', color:'#7f1d1d'}}>
              Final balance: ₹{(finalCorpus/100000).toFixed(2)}L
            </div>
          )}
          {balanceAtTarget !== null && (
            <div style={{fontSize:'10px', color: balanceAtTarget > 0 ? '#16a34a' : '#dc2626', marginTop:'4px', fontWeight:'600'}}>
              Balance after {targetYears} years: ₹{(Math.max(0, balanceAtTarget)/100000).toFixed(2)}L
            </div>
          )}
          <div style={{fontSize:'10px', color: swrPct > 4 ? '#dc2626' : '#16a34a', marginTop:'4px'}}>
            {swrPct > 4 ? '⚠️ High withdrawal rate' : '✓ Sustainable rate'}
          </div>
          {stepUp > 0 && (
            <div style={{fontSize:'10px', color:'#ea580c', marginTop:'4px'}}>
              📈 Withdrawal increases {stepUp}% annually
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function QuickNotes() {
  const [notes, setNotes] = React.useState(() => {
    try {
      return localStorage.getItem('ff_quickNotes') || '';
    } catch(e) {
      return '';
    }
  });
  
  React.useEffect(() => {
    localStorage.setItem('ff_quickNotes', notes);
  }, [notes]);
  
  return (
    <textarea 
      value={notes}
      onChange={e => setNotes(e.target.value)}
      placeholder="Type your quick notes here... (auto-saved)"
      style={{
        width: '100%',
        minHeight: '150px',
        padding: '12px',
        borderRadius: '8px',
        border: '1px solid #c4b5fd',
        fontSize: '13px',
        fontFamily: 'monospace',
        lineHeight: '1.6',
        resize: 'vertical'
      }}
    />
  );
}

/* Render */
ReactDOM.createRoot(document.getElementById('root')).render(<App />);
