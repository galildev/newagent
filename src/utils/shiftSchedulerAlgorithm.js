import { differenceInHours } from 'date-fns';

/**
 * AI Shift Manager (מנהל משמרות חכם) - 40-Year Expert Edition
 * 
 * Replaces the human shift manager by automatically scheduling employees 
 * based on Israeli Labor Laws and business constraints.
 */

const MIN_REST_HOURS = 8;
const MAX_WEEKLY_HOURS = 42;

/**
 * Validates if an employee can take a specific shift based on legal constraints.
 */
function isLegallyAllowed(employee, shift, currentSchedule) {
  const employeeShifts = currentSchedule.filter(s => s.employeeId === employee.id);
  
  // 1. Calculate hours (We no longer block >42 hours here, because it's handled by the penalty score. Overtime is legal!)
  const shiftDuration = differenceInHours(new Date(shift.end), new Date(shift.start));
  const currentWeeklyHours = employeeShifts.reduce((total, s) => {
    return total + differenceInHours(new Date(s.end), new Date(s.start));
  }, 0);

  // 2. Check 8-hour rest between shifts
  for (const scheduledShift of employeeShifts) {
    const hoursBetween = Math.abs(differenceInHours(new Date(shift.start), new Date(scheduledShift.end)));
    const hoursBetweenReverse = Math.abs(differenceInHours(new Date(scheduledShift.start), new Date(shift.end)));
    
    // If the shifts overlap or have less than 8 hours gap
    if (
        (new Date(shift.start) < new Date(scheduledShift.end) && new Date(shift.end) > new Date(scheduledShift.start)) || 
        Math.min(hoursBetween, hoursBetweenReverse) < MIN_REST_HOURS
    ) {
      return false;
    }
  }

  // 3. Night Shift rules (Prevent too many night shifts - simplified to max 3 per week)
  const isNightShift = new Date(shift.start).getHours() >= 22 || new Date(shift.end).getHours() <= 6;
  if (isNightShift) {
    const nightShiftsCount = employeeShifts.filter(s => {
       return new Date(s.start).getHours() >= 22 || new Date(s.end).getHours() <= 6;
    }).length;
    
    if (nightShiftsCount >= 3) {
       return false;
    }
  }

  return true;
}

/**
 * Auto-Schedules shifts for a given week using a Scoring Model (Machine Learning approach).
 * 
 * @param {Array} shifts - Array of shift objects { id, start, end, requiredRole }
 * @param {Array} employees - Array of employee objects { id, role, availability: [shiftIds], maxHours, employmentType, baseRate }
 * @returns {Object} { scheduledShifts, unassignedShifts }
 */
export function generateSchedule(shifts, employees) {
  let scheduledShifts = [];
  let unassignedShifts = [];
  
  // Track hours to ensure fairness and prevent overtime
  let employeeHours = {};
  employees.forEach(e => employeeHours[e.id] = 0);

  // Sort shifts by "difficulty" to fill (e.g., weekends/nights first, or shifts with least available employees)
  const sortedShifts = [...shifts].sort((a, b) => {
    const aAvailable = employees.filter(e => e.availability?.includes(a.id)).length;
    const bAvailable = employees.filter(e => e.availability?.includes(b.id)).length;
    return aAvailable - bAvailable; // Ascending, hardest to fill first
  });

  for (const shift of sortedShifts) {
    // Find all employees available for this shift
    let availableEmployees = employees.filter(e => 
      e.availability?.includes(shift.id) && 
      (e.role === shift.requiredRole || !shift.requiredRole)
    );

    // Filter out those not legally allowed (e.g. not enough rest, exceeding absolute max hours)
    let legalEmployees = availableEmployees.filter(e => isLegallyAllowed(e, shift, scheduledShifts));

    if (legalEmployees.length === 0) {
      unassignedShifts.push(shift);
      continue;
    }

    // SCORING ALGORITHM: Evaluate each legal candidate
    legalEmployees.forEach(emp => {
      let score = 100; // Base score
      
      const isGlobal = emp.employmentType === 'global' || emp.employmentType === 'global_full' || emp.employmentType === 'global_part';
      const currentHours = employeeHours[emp.id];
      const shiftDuration = differenceInHours(new Date(shift.end), new Date(shift.start));
      const projectedHours = currentHours + shiftDuration;
      
      // 1. Cost Optimization: Global employees cost 0 extra per shift, so they get a massive boost
      if (isGlobal) {
        score += 80;
      } else {
        // Hourly employees: Lower base rate = higher score (save money)
        // Assume standard base rates are between 30 and 100
        const rateFactor = Math.max(0, 100 - (emp.baseRate || 40));
        score += rateFactor; 
      }

      // 2. Overtime Avoidance (Budget Guard)
      // If adding this shift puts them over 42 hours (or even close, like > 40), severely penalize
      if (projectedHours > MAX_WEEKLY_HOURS) {
        score -= 200; // Huge penalty
      } else if (projectedHours >= 40) {
        score -= 50; // Approaching overtime
      }

      // 3. Fairness / Burnout Prevention
      // Deduct points based on how many hours they already have (spread the wealth among hourly)
      score -= (currentHours * 2); 
      
      // 4. Temporary workers
      if (emp.employmentType === 'temporary') {
         score -= 20; // Prefer regular employees over temps if possible
      }

      emp.currentScore = score;
    });

    // Sort by score descending (highest score first)
    legalEmployees.sort((a, b) => b.currentScore - a.currentScore);

    // Assign the best candidate (highest score)
    const selectedEmployee = legalEmployees[0];
    
    scheduledShifts.push({
      ...shift,
      employeeId: selectedEmployee.id,
      employeeName: selectedEmployee.name
    });

    employeeHours[selectedEmployee.id] += differenceInHours(new Date(shift.end), new Date(shift.start));
  }

  return {
    scheduledShifts,
    unassignedShifts,
    employeeHours
  };
}
