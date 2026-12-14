// מייבאים את פונקציית חישוב מס הכנסה ממנוע המס לשנת 2026
import { calculateIncomeTax } from './taxCalculator2026';

// תקרת ההכנסה השנתית של עוסק פטור לשנת 2026 (בשקלים)
export const OSEK_PATUR_LIMIT = 122833;
// שיעור ההוצאות המוכרות האוטומטי של עוסק זעיר (30% מהמחזור)
export const OSEK_ZAIR_EXPENSE_RATE = 0.30;

// שיעור ביטוח לאומי מופחת לעצמאי (בערך 5.97%)
const SE_BTL_REDUCED_RATE = 0.0597;
// שיעור ביטוח לאומי מלא לעצמאי מעל המדרגה המופחתת (בערך 17.83%)
const SE_BTL_FULL_RATE = 0.1783;
// תקרה שנתית למדרגה המופחתת של ביטוח לאומי (7,703 ש"ח בחודש כפול 12 חודשים)
const SE_BTL_REDUCED_LIMIT = 7703 * 12;

// פונקציה שמחשבת הוצאות מוכרות, ביטוח לאומי, מס הכנסה ונטו שנתי עבור עוסק זעיר
export function calculateOsekZairTaxes(totalYearlyIncome) {
  // מחשבים 30% הוצאות מוכרות אוטומטיות לפי מסלול עוסק זעיר
  const recognizedExpenses = totalYearlyIncome * OSEK_ZAIR_EXPENSE_RATE;
  // מחשבים את ההכנסה החייבת לפני מסים (מחזור פחות הוצאות מוכרות)
  const netIncomeBeforeTax = totalYearlyIncome - recognizedExpenses;

  // מחשבים את דמי הביטוח הלאומי השנתיים לפי שתי המדרגות
  let btl = 0;
  if (netIncomeBeforeTax <= SE_BTL_REDUCED_LIMIT) {
    // אם כל ההכנסה נמצאת מתחת לתקרה המופחתת מחייבים רק בשיעור המופחת
    btl = netIncomeBeforeTax * SE_BTL_REDUCED_RATE;
  } else {
    // מחשבים את חלק המדרגה המופחתת
    const reducedPart = SE_BTL_REDUCED_LIMIT * SE_BTL_REDUCED_RATE;
    // מחשבים את החלק שמעל המדרגה המופחתת בשיעור המלא
    const fullPart = (netIncomeBeforeTax - SE_BTL_REDUCED_LIMIT) * SE_BTL_FULL_RATE;
    // מחברים את שני החלקים לסך הביטוח הלאומי השנתי
    btl = reducedPart + fullPart;
  }

  // מחשבים ממוצע חודשי כדי להשתמש במדרגות מס הכנסה החודשיות
  const monthlyAvg = netIncomeBeforeTax / 12;
  // מחשבים מס הכנסה חודשי משוער
  const monthlyTax = calculateIncomeTax(monthlyAvg, 2.25);
  // מכפילים ב-12 כדי לקבל את אומדן מס הכנסה השנתי
  const yearlyTax = monthlyTax * 12;

  // מחשבים כמה נשאר בכיס בסוף השנה אחרי ביטוח לאומי ומס הכנסה
  const finalNetIncome = netIncomeBeforeTax - btl - yearlyTax;
  // מחשבים כמה אחוזים מהתקרה של עוסק פטור כבר נוצלו
  const percentageToLimit = (totalYearlyIncome / OSEK_PATUR_LIMIT) * 100;

  // מחזירים אובייקט מסודר עם כל נתוני המסים והנטו של העוסק הזעיר
  return {
    totalIncome: totalYearlyIncome,
    recognizedExpenses,
    netIncomeBeforeTax,
    estimatedBTL: btl,
    estimatedIncomeTax: yearlyTax,
    finalNetIncome: finalNetIncome,
    percentageToLimit: percentageToLimit
  };
}

// פונקציה שבודקת האם ההכנסה הנוכחית עברה את תקרת העוסק הפטור וכמה עוד נשאר עד אליה
export function checkPaturLimit(currentIncome) {
  // בודקים האם ההכנסה כבר חצתה את התקרה השנתית
  const isExceeded = currentIncome > OSEK_PATUR_LIMIT;
  // מחשבים כמה שקלים עוד מותר להכניס עד התקרה (מינימום 0)
  const remainingToLimit = Math.max(0, OSEK_PATUR_LIMIT - currentIncome);
  // מחשבים את אחוז הניצול של התקרה
  const percentage = (currentIncome / OSEK_PATUR_LIMIT) * 100;

  // מחזירים את סטטוס התקרה
  return {
    isExceeded: isExceeded,
    remainingToLimit: remainingToLimit,
    percentage: percentage
  };
}
