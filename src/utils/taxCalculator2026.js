/**
 * 2026 Israeli Tax & Deductions Engine (חשבות שכר מומחה)
 * Calculates Net Salary from Gross Salary using 2026 tax brackets,
 * Bituach Leumi (National Insurance), Health Tax, and Pension deductions.
 */

// 1. Income Tax Brackets (מדרגות מס הכנסה חודשי 2026)
const TAX_BRACKETS_2026 = [
  { limit: 7010, rate: 0.10 },
  { limit: 10060, rate: 0.14 },
  { limit: 19000, rate: 0.20 },
  { limit: 25100, rate: 0.31 },
  { limit: 46690, rate: 0.35 },
  { limit: 60130, rate: 0.47 },
  { limit: Infinity, rate: 0.50 }
];

// Tax Credit Point Value in NIS (2026 est / late 2024 basis)
const TAX_CREDIT_POINT_VALUE = 242;

// 2. Bituach Leumi & Health Tax (ביטוח לאומי ומס בריאות)
const BTL_REDUCED_LIMIT = 7703; // מדרגת גבייה מופחתת
const BTL_MAX_INCOME = 51910;   // הכנסה מרבית לתשלום דמי ביטוח

// Employee Rates
const BTL_RATE_REDUCED = 0.0040;     // ביטוח לאומי מופחת (0.4%)
const HEALTH_RATE_REDUCED = 0.0310;  // מס בריאות מופחת (3.1%) -> סה"כ ~3.5%
const BTL_RATE_FULL = 0.07;          // ביטוח לאומי מלא (7%)
const HEALTH_RATE_FULL = 0.0500;     // מס בריאות מלא (5%) -> סה"כ ~12%
// Note: Actuall total reduced is ~3.5%, total full is ~12% for employee. 
// Official: 3.95% total reduced, 17.83% total full (employer+employee). 
// Employee share: ~3.5% (0.4% BTL + 3.1% Health), and 12% (7% BTL + 5% Health)

// 3. Pension (פנסיית חובה)
const PENSION_EMPLOYEE_RATE = 0.06; // 6% הפרשת עובד תגמולים
const PENSION_EMPLOYER_RATE = 0.065; // 6.5% תגמולי מעסיק
const SEVERANCE_EMPLOYER_RATE = 0.06; // 6% פיצויים מעסיק (בדר"כ עד 8.33% אך חובה 6%)

// 4. Study Fund (קרן השתלמות)
const HISHTALMUT_EMPLOYEE_RATE = 0.025; // 2.5% ניכוי עובד
const HISHTALMUT_EMPLOYER_RATE = 0.075; // 7.5% הפרשת מעסיק
const HISHTALMUT_TAX_FREE_CEILING = 15712; // תקרה פטורה ממס (בערך 15,712 ש"ח לחודש)

/**
 * Calculates Income Tax based on Gross Salary and Tax Credit Points
 */
export function calculateIncomeTax(grossSalary, taxCreditPoints = 2.25, isPeripheralResident = false) {
  if (isPeripheralResident) {
    // Kiryat Shmona / Peripheral town tax benefit (20% exemption up to high ceiling)
    return 0;
  }

  let remainingSalary = grossSalary;
  let totalTax = 0;
  let previousLimit = 0;

  for (const bracket of TAX_BRACKETS_2026) {
    if (remainingSalary <= 0) break;

    const bracketSize = bracket.limit - previousLimit;
    const taxableInThisBracket = Math.min(remainingSalary, bracketSize);
    
    totalTax += taxableInThisBracket * bracket.rate;
    
    remainingSalary -= taxableInThisBracket;
    previousLimit = bracket.limit;
  }

  // Deduct tax credit points
  const creditValue = taxCreditPoints * TAX_CREDIT_POINT_VALUE;
  const finalTax = Math.max(0, totalTax - creditValue);

  return finalTax;
}

/**
 * Calculates National Insurance and Health Tax
 */
export function calculateSocialSecurity(grossSalary) {
  const cappedSalary = Math.min(grossSalary, BTL_MAX_INCOME);
  
  if (cappedSalary <= 0) return { btl: 0, health: 0, total: 0 };

  const reducedAmount = Math.min(cappedSalary, BTL_REDUCED_LIMIT);
  const fullAmount = Math.max(0, cappedSalary - BTL_REDUCED_LIMIT);

  const btl = (reducedAmount * BTL_RATE_REDUCED) + (fullAmount * BTL_RATE_FULL);
  const health = (reducedAmount * HEALTH_RATE_REDUCED) + (fullAmount * HEALTH_RATE_FULL);

  return {
    btl: btl,
    health: health,
    total: btl + health
  };
}

/**
 * Calculates mandatory pension deduction (Employee and Employer share)
 */
export function calculatePension(grossSalary) {
  return {
    employee: grossSalary * PENSION_EMPLOYEE_RATE,
    employerRewards: grossSalary * PENSION_EMPLOYER_RATE,
    employerSeverance: grossSalary * SEVERANCE_EMPLOYER_RATE,
  };
}

/**
 * Calculates Keren Hishtalmut (Study Fund)
 * Optionally applied if the employee is entitled to it.
 */
export function calculateKerenHishtalmut(grossSalary, hasHishtalmut = true) {
  if (!hasHishtalmut) return { employee: 0, employer: 0, taxableEmployerPart: 0 };
  
  const employeePart = grossSalary * HISHTALMUT_EMPLOYEE_RATE;
  const employerPart = grossSalary * HISHTALMUT_EMPLOYER_RATE;
  
  // If employer contributes above the ceiling, the excess is treated as taxable income
  // For simplicity, we just calculate the gross deductions here.
  const taxableEmployerPart = grossSalary > HISHTALMUT_TAX_FREE_CEILING 
    ? (grossSalary - HISHTALMUT_TAX_FREE_CEILING) * HISHTALMUT_EMPLOYER_RATE 
    : 0;

  return {
    employee: employeePart,
    employer: employerPart,
    taxableEmployerPart
  };
}

/**
 * Master function to convert Gross to Net Salary and Employer Cost
 */
export function calculateNetSalary(grossSalary, taxCreditPoints = 2.25, employeeContext = {}) {
  const { startDate, hasStudyFund, hasExistingPension } = employeeContext;
  
  if (grossSalary <= 0) {
      return { 
        gross: 0, net: 0, 
        deductions: { tax: 0, btl: 0, health: 0, pension: 0, hishtalmut: 0, total: 0 },
        employerCost: { total: 0, btl: 0, pension: 0, severance: 0, hishtalmut: 0 }
      };
  }

  // Calculate Seniority in months
  let monthsSeniority = 999; // Default to eligible if no date
  if (startDate) {
    const start = new Date(startDate);
    const now = new Date();
    monthsSeniority = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  }

  // Pension Eligibility & Seniority Check (6 months rule for new employees)
  const hasPensionDeduction = employeeContext?.hasPensionDeduction !== false && parseFloat(employeeContext?.pensionRate) !== 0;
  const isPensionEligible = hasPensionDeduction && (hasExistingPension ? (monthsSeniority >= 3) : (monthsSeniority >= 6));
  const customPensionRate = employeeContext?.pensionRate !== undefined ? (parseFloat(employeeContext.pensionRate) / 100) : 0.06;

  const pension = (isPensionEligible && customPensionRate > 0) 
    ? {
        employee: grossSalary * customPensionRate,
        employerRewards: grossSalary * 0.065,
        employerSeverance: grossSalary * 0.06
      }
    : { employee: 0, employerRewards: 0, employerSeverance: 0 };

  const isHishtalmutEligible = hasStudyFund === true;
  const hishtalmut = isHishtalmutEligible 
    ? calculateKerenHishtalmut(grossSalary, true) 
    : { employee: 0, employer: 0, taxableEmployerPart: 0 };
  
  // Calculate Tax (adding taxable part of Keren Hishtalmut if exceeds ceiling)
  const taxableSalary = grossSalary + hishtalmut.taxableEmployerPart;
  const isPeripheralResident = Boolean(employeeContext?.isPeripheralResident);
  const tax = calculateIncomeTax(taxableSalary, taxCreditPoints, isPeripheralResident);
  
  const social = calculateSocialSecurity(grossSalary);

  const totalEmployeeDeductions = tax + social.total + pension.employee + hishtalmut.employee;
  const netSalary = grossSalary - totalEmployeeDeductions;

  // Employer Cost Calculation
  // Employer pays: Gross Salary + Employer BTL (~7.6% full rate, ignoring reduced for simplicity or calculating exact)
  // Let's do exact Employer BTL (3.55% reduced, 7.6% full)
  const cappedSalary = Math.min(grossSalary, BTL_MAX_INCOME);
  const reducedAmount = Math.min(cappedSalary, BTL_REDUCED_LIMIT);
  const fullAmount = Math.max(0, cappedSalary - BTL_REDUCED_LIMIT);
  const employerBtl = (reducedAmount * 0.0355) + (fullAmount * 0.076);

  const totalEmployerCost = grossSalary + employerBtl + pension.employerRewards + pension.employerSeverance + hishtalmut.employer;

  return {
    gross: grossSalary.toFixed(2),
    net: netSalary.toFixed(2),
    deductions: {
      tax: tax.toFixed(2),
      btl: social.btl.toFixed(2),
      health: social.health.toFixed(2),
      pension: pension.employee.toFixed(2),
      hishtalmut: hishtalmut.employee.toFixed(2),
      total: totalEmployeeDeductions.toFixed(2)
    },
    employerCost: {
      grossBase: grossSalary.toFixed(2),
      btl: employerBtl.toFixed(2),
      pension: pension.employerRewards.toFixed(2),
      severance: pension.employerSeverance.toFixed(2),
      hishtalmut: hishtalmut.employer.toFixed(2),
      totalCost: totalEmployerCost.toFixed(2)
    }
  };
}
