import { differenceInMinutes, getDay, getHours, startOfWeek, isSameWeek } from 'date-fns';
import { calculateNetSalary } from './taxCalculator2026';

/**
 * AI Wage & Shift Protector - Israeli Labor Law Salary Engine (40-Year Expert Edition)
 * This engine calculates shift compensation based on strict 2026 Israeli laws.
 */

const SHABBAT_START_HOUR_SUMMER = 19; // More dynamic sunset approach could be added
const SHABBAT_START_HOUR_WINTER = 16;
const SHABBAT_END_HOUR_SUMMER = 20;
const SHABBAT_END_HOUR_WINTER = 17;
const DAILY_TRAVEL_ALLOWANCE = 22.60;
const WEEKLY_HOURS_LIMIT = 42;

function getSeason(date) {
  const month = date.getMonth();
  // Simplified: April(3) to October(9) is Summer
  return (month >= 3 && month <= 9) ? 'summer' : 'winter';
}

/**
 * Checks if a time falls on Shabbat.
 * Prioritizes dynamic Hebcal API data from localStorage, falls back to static heuristic.
 */
function isShabbat(date) {
  try {
    const cachedMap = localStorage.getItem('current_shabbat_map');
    if (cachedMap) {
      const shabbatMap = JSON.parse(cachedMap);
      
      const day = getDay(date);
      let fridayStr = null;
      
      if (day === 5) { // Friday
        // format is already imported from date-fns in this file?
        // Wait, format might not be imported. Let's write a simple local formatter:
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        fridayStr = `${year}-${month}-${d}`;
      } else if (day === 6) { // Saturday
        const yesterday = new Date(date);
        yesterday.setDate(yesterday.getDate() - 1);
        const year = yesterday.getFullYear();
        const month = String(yesterday.getMonth() + 1).padStart(2, '0');
        const d = String(yesterday.getDate()).padStart(2, '0');
        fridayStr = `${year}-${month}-${d}`;
      }
      
      if (fridayStr && shabbatMap[fridayStr]) {
        const startShabbat = new Date(shabbatMap[fridayStr].start);
        const endShabbat = new Date(shabbatMap[fridayStr].end);
        
        if (date >= startShabbat && date <= endShabbat) {
          return true;
        }
        if (day === 5 || day === 6) {
          return false; // Safely definitively say it's not Shabbat based on API
        }
      }
    }
  } catch (e) {
    console.error("Error parsing Shabbat times from cache", e);
  }

  // Fallback to static heuristic if API data is missing
  const day = getDay(date);
  const hour = getHours(date);
  const season = getSeason(date);

  const startHour = season === 'summer' ? SHABBAT_START_HOUR_SUMMER : SHABBAT_START_HOUR_WINTER;
  const endHour = season === 'summer' ? SHABBAT_END_HOUR_SUMMER : SHABBAT_END_HOUR_WINTER;

  if (day === 5 && hour >= startHour) return true; // Friday evening
  if (day === 6 && hour < endHour) return true; // Saturday until evening
  return false;
}

/**
 * Checks if a shift is considered a "Night Shift".
 * A night shift is defined as any shift where at least 2 hours fall between 22:00 and 06:00.
 * In a night shift, a standard workday is 7 hours instead of 8.
 */
function isNightShift(start, end) {
  const startHour = getHours(start);
  const endHour = getHours(end);
  
  if (startHour >= 22 || startHour <= 4) return true;
  if (endHour <= 6 && endHour >= 2) return true;
  
  return false;
}

/**
 * Calculates the breakdown of hours and pay for a single shift.
 */
export function calculateShift(startTime, endTime, baseRate, receivesTravel, breakMinutes = 0, customTravelPay = null, customStandardLimit = 8) {
  const start = new Date(startTime);
  const end = new Date(endTime);
  const totalMinutes = differenceInMinutes(end, start);
  const totalHours = Math.max(0, (totalMinutes - (breakMinutes || 0)) / 60);

  if (totalHours <= 0) return {
    totalHours: 0,
    standardHours: 0,
    overtime125: 0,
    overtime150: 0,
    isShabbat: false,
    isNightShift: false,
    standardPay: 0,
    ot125Pay: 0,
    ot150Pay: 0,
    travelPay: 0,
    totalPay: 0
  };

  // Calculate if it's a Shabbat shift using the Midpoint heuristic:
  // If the majority of the shift (midpoint) falls on Shabbat, we count it as a Shabbat shift.
  // This correctly categorizes Friday mornings as normal, and Motzei Shabbat as normal.
  const midTime = new Date(start.getTime() + (end.getTime() - start.getTime()) / 2);
  const shabbat = isShabbat(midTime);
  const nightShift = isNightShift(start, end);
  
  // Standard hours threshold (7 for night shift, custom limit e.g. 9 for 5-day week or 8 for 6-day week)
  const standardLimit = nightShift ? 7 : (parseInt(customStandardLimit) || 8);

  let standardHours = 0;
  let overtime125 = 0;
  let overtime150 = 0;

  if (totalHours > standardLimit + 2) {
    standardHours = standardLimit;
    overtime125 = 2;
    overtime150 = totalHours - (standardLimit + 2);
  } else if (totalHours > standardLimit) {
    standardHours = standardLimit;
    overtime125 = totalHours - standardLimit;
  } else {
    standardHours = totalHours;
  }

  // Multipliers based on Shabbat
  const standardMult = shabbat ? 1.5 : 1.0;
  const ot125Mult = shabbat ? 1.75 : 1.25;
  const ot150Mult = shabbat ? 2.0 : 1.5;

  const standardPay = standardHours * baseRate * standardMult;
  const ot125Pay = overtime125 * baseRate * ot125Mult;
  const ot150Pay = overtime150 * baseRate * ot150Mult;
  
  const travelPay = receivesTravel ? (customTravelPay !== null ? parseFloat(customTravelPay) : DAILY_TRAVEL_ALLOWANCE) : 0;
  const totalPay = standardPay + ot125Pay + ot150Pay + travelPay;

  return {
    totalHours: totalHours,
    standardHours: standardHours,
    overtime125: overtime125,
    overtime150: overtime150,
    isShabbat: shabbat,
    isNightShift: nightShift,
    standardPay: standardPay,
    ot125Pay: ot125Pay,
    ot150Pay: ot150Pay,
    travelPay: travelPay,
    totalPay: totalPay
  };
}

/**
 * Calculates a full month's expected salary including Gross to Net conversion
 */
export function calculateMonthly(shifts, baseRate, receivesTravel, taxCreditPoints = 2.25, employmentType = 'hourly', employeeContext = {}) {
  const isGlobal = employmentType === 'global' || employmentType === 'global_full' || employmentType === 'global_part';
  let totalGrossPay = isGlobal ? Number(baseRate) : 0;
  let totalHours = 0;
  let missingMoneyAlerts = [];
  
  // Group shifts by week to calculate weekly overtime
  const weeklyHours = {};
  
  let totalBasePay = 0;
  let totalOTPay = 0;
  let totalTravelPay = 0;
  let totalBonusPay = 0;

  const processedShifts = shifts.map(shift => {
    // If it's a leave shift (vacation/sick)
    if (shift.isLeave) {
      const isSick = shift.leaveType === 'sick';
      let leaveHours = 8;
      let leavePay = isSick ? (leaveHours * baseRate * 0.5) : (leaveHours * baseRate);
      if (!isGlobal) {
        totalGrossPay += leavePay;
        totalBasePay += leavePay;
      }
      return {
        ...shift,
        totalHours: leaveHours,
        finalShiftPay: leavePay.toFixed(2),
        isSick,
        isVacation: !isSick
      };
    }

    let effectiveTravelPay = null;
    if (employeeContext.travelMode === 'km') {
      const km = parseFloat(employeeContext.travelKmDistance) || 0;
      const rate = parseFloat(employeeContext.travelKmRate) || 1.0;
      effectiveTravelPay = km * rate;
    } else if (employeeContext.travelRate) {
      effectiveTravelPay = parseFloat(employeeContext.travelRate);
    }

    const dailyNorm = parseInt(employeeContext.standardHoursLimit) || 8;
    const shiftBreak = (shift.breakMinutes !== undefined && shift.breakMinutes !== null) 
      ? parseInt(shift.breakMinutes) 
      : (parseInt(employeeContext.defaultBreakMinutes) || 0);

    const calc = calculateShift(shift.start, shift.end, baseRate, receivesTravel, shiftBreak, effectiveTravelPay, dailyNorm);
    const startDate = new Date(shift.start);
    const weekStart = startOfWeek(startDate, { weekStartsOn: 0 }).toISOString();
    
    if (!weeklyHours[weekStart]) weeklyHours[weekStart] = 0;
    
    const currentWeeklyAccumulation = weeklyHours[weekStart];
    weeklyHours[weekStart] += calc ? calc.standardHours : 0;
    
    let weeklyOTAdjustment = 0;
    if (!isGlobal && currentWeeklyAccumulation < WEEKLY_HOURS_LIMIT && weeklyHours[weekStart] > WEEKLY_HOURS_LIMIT) {
      const extraHoursThisShift = weeklyHours[weekStart] - WEEKLY_HOURS_LIMIT;
      weeklyOTAdjustment = extraHoursThisShift * baseRate * 0.25; 
      
      missingMoneyAlerts.push({
        date: shift.start,
        reason: `חציית 42 שעות שבועיות. המעסיק חייב לך 125% על שעות אלו. תוספת: ${weeklyOTAdjustment.toFixed(2)} ש"ח`,
        amount: weeklyOTAdjustment.toFixed(2)
      });
    }

    let foodAdjustment = 0;
    if (employeeContext.foodAllowanceMode === 'allowance') {
      foodAdjustment = parseFloat(employeeContext.foodAllowanceAmount) || 0;
    } else if (employeeContext.foodAllowanceMode === 'deduction') {
      foodAdjustment = -(parseFloat(employeeContext.foodAllowanceAmount) || 0);
    }

    const finalShiftPay = (calc ? calc.totalPay : 0) + weeklyOTAdjustment + (parseFloat(shift.bonusAmount) || 0) + foodAdjustment;
    if (!isGlobal) {
      totalGrossPay += finalShiftPay;
      if (calc) {
        totalBasePay += calc.standardPay;
        totalOTPay += calc.ot125Pay + calc.ot150Pay + weeklyOTAdjustment;
        totalTravelPay += calc.travelPay;
        totalBonusPay += (parseFloat(shift.bonusAmount) || 0) + foodAdjustment;
      }
    }
    totalHours += calc ? calc.totalHours : 0;

    return { 
      ...shift, 
      ...calc, 
      weeklyOTAdjustment: weeklyOTAdjustment.toFixed(2),
      finalShiftPay: finalShiftPay.toFixed(2) 
    };
  });

  // Add Fixed Monthly Bonus to Gross
  const fixedBonus = parseFloat(employeeContext.fixedBonus) || 0;
  totalGrossPay += fixedBonus;
  totalBonusPay += fixedBonus;

  // Calculate Net Salary using the 2026 Tax Engine
  const netSalaryBreakdown = calculateNetSalary(totalGrossPay, taxCreditPoints, employeeContext);

  // Apply Fixed Personal Deductions (e.g. fines, insurance) to the Net Salary Breakdown
  const fixedDeduction = parseFloat(employeeContext.fixedDeduction) || 0;
  if (fixedDeduction > 0) {
    netSalaryBreakdown.deductions.fixed = fixedDeduction.toFixed(2);
    netSalaryBreakdown.deductions.total = (parseFloat(netSalaryBreakdown.deductions.total) + fixedDeduction).toFixed(2);
    netSalaryBreakdown.net = (parseFloat(netSalaryBreakdown.net) - fixedDeduction).toFixed(2);
  }

  return {
    processedShifts,
    totalGrossPay: totalGrossPay.toFixed(2),
    totalHours: totalHours.toFixed(2),
    totalBasePay: totalBasePay.toFixed(2),
    totalOTPay: totalOTPay.toFixed(2),
    totalTravelPay: totalTravelPay.toFixed(2),
    totalBonusPay: totalBonusPay.toFixed(2),
    netSalaryBreakdown,
    missingMoneyAlerts
  };
}
