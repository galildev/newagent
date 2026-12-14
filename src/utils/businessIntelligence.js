// מייבאים את מחשבון שכר הנטו ועלות המעסיק לשנת 2026
import { calculateNetSalary } from './taxCalculator2026';
// מייבאים את פונקציית החישוב החודשי של משמרות ושכר
import { calculateMonthly } from './salaryCalculator';

// הכנסה משוערת ממוצעת לשעה שעובד מייצר לעסק (במערכת אמיתית זה מגיע מקופה רושמת)
const ESTIMATED_HOURLY_REVENUE = 150;

// פונקציה שמחשבת החזר השקעה (ROI) ורווחיות עבור משמרת בודדת
export function calculateShiftROI(processedShift) {
  // מחשבים את ההכנסה המשוערת שהעובד הכניס לעסק לפי שעות המשמרת
  const estimatedRevenue = processedShift.totalHours * ESTIMATED_HOURLY_REVENUE;

  // שולפים את התשלום הגולמי של המשמרת (סופי או בסיסי) וממירים למספר
  const shiftGrossPay = parseFloat(processedShift.finalShiftPay || processedShift.totalPay);
  // מחשבים את עלות המעסיק הכוללת למשמרת זו (כולל ביטוח לאומי ופנסיה)
  const netData = calculateNetSalary(shiftGrossPay, 2.25, true);

  // ממירים את עלות המעסיק ממחרוזת למספר עשרוני
  const employerCost = parseFloat(netData.employerCost.totalCost);
  // מחשבים את הרווח הנקי של העסק מהמשמרת (הכנסה פחות עלות מעסיק)
  const profit = estimatedRevenue - employerCost;
  // מחשבים את אחוז שולי הרווח מתוך ההכנסה המשוערת
  const profitMarginPercent = (profit / estimatedRevenue) * 100;

  // מחזירים אובייקט מסודר עם נתוני הרווחיות ודגל האם המשמרת בהפסד
  return {
    revenue: estimatedRevenue.toFixed(2),
    employerCost: employerCost.toFixed(2),
    profit: profit.toFixed(2),
    profitMargin: profitMarginPercent.toFixed(1),
    isLoss: profit < 0
  };
}

// פונקציה שחוזה את עלות השכר לסוף החודש לפי המשמרות שכבר בוצעו עד היום
export function forecastMonthlyPayroll(currentShifts, baseRate) {
  // אם אין עדיין משמרות החודש אין על מה לבסס תחזית ולכן מחזירים null
  if (!currentShifts || currentShifts.length === 0) {
    return null;
  }

  // לוקחים את התאריך הנוכחי
  const now = new Date();
  // שולפים את החודש הנוכחי (0 עד 11)
  const currentMonth = now.getMonth();
  // שולפים את השנה הנוכחית
  const currentYear = now.getFullYear();

  // בודקים כמה ימים כבר עברו מתחילת החודש
  const daysPassed = now.getDate();
  // מחשבים כמה ימים בסך הכל יש בחודש הנוכחי
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  // מחשבים איזה חלק מהחודש כבר עבר (בין 0 ל-1)
  const progressRatio = daysPassed / daysInMonth;

  // מחשבים את נתוני השכר בפועל על המשמרות שבוצעו עד כה
  const actualData = calculateMonthly(currentShifts, baseRate, true);
  // ממירים את הברוטו המצטבר למספר
  const currentGrossNumber = parseFloat(actualData.totalGrossPay);
  // מחשבים את עלות המעסיק הנוכחית על בסיס הברוטו שהצטבר
  const currentNetData = calculateNetSalary(currentGrossNumber, 2.25, true);
  const currentEmployerCost = currentNetData.employerCost.totalCost;

  // מבצעים חיזוי לינארי של הברוטו הצפוי לסוף החודש לפי הקצב הנוכחי
  const forecastedGross = currentGrossNumber / progressRatio;
  // מחשבים את עלות המעסיק הצפויה על הברוטו החזוי
  const forecastedNetData = calculateNetSalary(forecastedGross, 2.25, true);

  // מחשבים את כמות השעות הצפויה עד סוף החודש לפי אותו קצב
  const projectedHours = parseFloat(actualData.totalHours) / progressRatio;

  // קובעים רמת ביטחון גבוהה אם עברנו כבר את אמצע החודש, אחרת רמה נמוכה
  let confidence = 'Low';
  if (progressRatio > 0.5) {
    confidence = 'High';
  }

  // מחזירים את כל נתוני התחזית החודשית
  return {
    currentGross: actualData.totalGrossPay,
    currentEmployerCost: currentEmployerCost,
    forecastedGross: forecastedGross.toFixed(2),
    forecastedEmployerCost: forecastedNetData.employerCost.totalCost,
    projectedOvertimes: projectedHours.toFixed(1),
    confidence: confidence
  };
}
