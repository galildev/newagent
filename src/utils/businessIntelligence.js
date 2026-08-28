import { calculateNetSalary } from './taxCalculator2026';
import { calculateMonthly } from './salaryCalculator';

/**
 * AI Business Intelligence Engine
 * Predicts payroll costs and analyzes shift ROI for managers.
 */

// Simulates checking how much revenue an average shift brings.
// In a real system, this would come from a POS (Point of Sale) integration.
const ESTIMATED_HOURLY_REVENUE = 150; 

/**
 * Calculates the ROI (Return on Investment) for a specific shift
 * @param {Object} processedShift - The shift object returned by calculateMonthly 
 */
export function calculateShiftROI(processedShift) {
  // Estimated revenue this employee generated during the shift
  const estimatedRevenue = processedShift.totalHours * ESTIMATED_HOURLY_REVENUE;
  
  // To get exact employer cost for this specific shift, we can approximate it 
  // by using the net salary calculator (which factors in BTL, Pension, etc.)
  const netData = calculateNetSalary(parseFloat(processedShift.finalShiftPay || processedShift.totalPay), 2.25, true);
  
  const employerCost = parseFloat(netData.employerCost.totalCost);
  const profit = estimatedRevenue - employerCost;
  
  return {
    revenue: estimatedRevenue.toFixed(2),
    employerCost: employerCost.toFixed(2),
    profit: profit.toFixed(2),
    profitMargin: ((profit / estimatedRevenue) * 100).toFixed(1),
    isLoss: profit < 0
  };
}

/**
 * Forecasts the end-of-month payroll based on current data.
 * @param {Array} currentShifts - Shifts completed so far this month
 * @param {Number} baseRate - Employee's base hourly rate
 * @returns {Object} forecasted data
 */
export function forecastMonthlyPayroll(currentShifts, baseRate) {
  if (!currentShifts || currentShifts.length === 0) return null;

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  
  // Find how many days have passed in the month
  const daysPassed = now.getDate();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  
  const progressRatio = daysPassed / daysInMonth;

  // Calculate current actual cost
  const actualData = calculateMonthly(currentShifts, baseRate, true);
  const currentEmployerCost = calculateNetSalary(parseFloat(actualData.totalGrossPay), 2.25, true).employerCost.totalCost;

  // Linear projection (if they continue at this exact rate)
  const forecastedGross = parseFloat(actualData.totalGrossPay) / progressRatio;
  
  const forecastedNetData = calculateNetSalary(forecastedGross, 2.25, true);

  return {
    currentGross: actualData.totalGrossPay,
    currentEmployerCost: currentEmployerCost,
    forecastedGross: forecastedGross.toFixed(2),
    forecastedEmployerCost: forecastedNetData.employerCost.totalCost,
    projectedOvertimes: (parseFloat(actualData.totalHours) / progressRatio).toFixed(1),
    confidence: progressRatio > 0.5 ? 'High' : 'Low' // More accurate after 15th of month
  };
}
