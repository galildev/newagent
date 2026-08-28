import { calculateIncomeTax } from './taxCalculator2026';

/**
 * AI Bookkeeper for Self-Employed (Osek Patur / Osek Zair) - 2026 Rules
 */

export const OSEK_PATUR_LIMIT = 122833; // 2026 limit
export const OSEK_ZAIR_EXPENSE_RATE = 0.30; // 30% automatic expense deduction

// Self-Employed Bituach Leumi rates (2026 estimates)
const SE_BTL_REDUCED_RATE = 0.0597; // ~5.97%
const SE_BTL_FULL_RATE = 0.1783; // ~17.83%
const SE_BTL_REDUCED_LIMIT = 7703 * 12; // Yearly limit for reduced rate

export function calculateOsekZairTaxes(totalYearlyIncome) {
  // If registered as Osek Zair, 30% is automatically deducted as expenses
  const recognizedExpenses = totalYearlyIncome * OSEK_ZAIR_EXPENSE_RATE;
  const netIncomeBeforeTax = totalYearlyIncome - recognizedExpenses;

  // Calculate Yearly BTL
  let btl = 0;
  if (netIncomeBeforeTax <= SE_BTL_REDUCED_LIMIT) {
    btl = netIncomeBeforeTax * SE_BTL_REDUCED_RATE;
  } else {
    btl = (SE_BTL_REDUCED_LIMIT * SE_BTL_REDUCED_RATE) + 
          ((netIncomeBeforeTax - SE_BTL_REDUCED_LIMIT) * SE_BTL_FULL_RATE);
  }

  // Calculate Income Tax (Yearly)
  // Simplified by taking monthly and multiplying by 12
  const monthlyAvg = netIncomeBeforeTax / 12;
  const monthlyTax = calculateIncomeTax(monthlyAvg, 2.25);
  const yearlyTax = monthlyTax * 12;

  return {
    totalIncome: totalYearlyIncome,
    recognizedExpenses,
    netIncomeBeforeTax,
    estimatedBTL: btl,
    estimatedIncomeTax: yearlyTax,
    finalNetIncome: netIncomeBeforeTax - btl - yearlyTax,
    percentageToLimit: (totalYearlyIncome / OSEK_PATUR_LIMIT) * 100
  };
}

export function checkPaturLimit(currentIncome) {
  return {
    isExceeded: currentIncome > OSEK_PATUR_LIMIT,
    remainingToLimit: Math.max(0, OSEK_PATUR_LIMIT - currentIncome),
    percentage: (currentIncome / OSEK_PATUR_LIMIT) * 100
  };
}
