// מנוע חישוב מיסים, ניכויים, שכר נטו ועלות מעסיק לפי חוקי ישראל לשנת 2026

// 1. מדרגות מס הכנסה חודשיות לשנת 2026 (תקרה ואחוז מס לכל מדרגה)
const TAX_BRACKETS_2026 = [
  { limit: 7010, rate: 0.10 },
  { limit: 10060, rate: 0.14 },
  { limit: 19000, rate: 0.20 },
  { limit: 25100, rate: 0.31 },
  { limit: 46690, rate: 0.35 },
  { limit: 60130, rate: 0.47 },
  { limit: Infinity, rate: 0.50 }
];

// שווי כספי חודשי של נקודת זיכוי אחת ממס הכנסה (בשקלים)
const TAX_CREDIT_POINT_VALUE = 242;

// 2. תקרות ושיעורי ביטוח לאומי ומס בריאות
// תקרת השכר החודשית שעליה חל שיעור ביטוח לאומי מופחת
const BTL_REDUCED_LIMIT = 7703;
// הכנסה חודשית מרבית שמעבר לה לא משלמים דמי ביטוח לאומי ובריאות
const BTL_MAX_INCOME = 51910;

// שיעור ביטוח לאומי מופחת לעובד (0.4%)
const BTL_RATE_REDUCED = 0.0040;
// שיעור מס בריאות מופחת לעובד (3.1%)
const HEALTH_RATE_REDUCED = 0.0310;
// שיעור ביטוח לאומי מלא לעובד מעל המדרגה המופחתת (7%)
const BTL_RATE_FULL = 0.07;
// שיעור מס בריאות מלא לעובד מעל המדרגה המופחתת (5%)
const HEALTH_RATE_FULL = 0.0500;

// 3. שיעורי פנסיית חובה בישראל
// אחוז הפרשת העובד לתגמולים (6%)
const PENSION_EMPLOYEE_RATE = 0.06;
// אחוז הפרשת המעסיק לתגמולים (6.5%)
const PENSION_EMPLOYER_RATE = 0.065;
// אחוז הפרשת המעסיק לפיצויים (6% חובה מינימלית)
const SEVERANCE_EMPLOYER_RATE = 0.06;

// 4. שיעורי קרן השתלמות
// אחוז ניכוי העובד לקרן השתלמות (2.5%)
const HISHTALMUT_EMPLOYEE_RATE = 0.025;
// אחוז הפרשת המעסיק לקרן השתלמות (7.5%)
const HISHTALMUT_EMPLOYER_RATE = 0.075;
// תקרת שכר חודשית פטורה ממס להפקדות מעסיק לקרן השתלמות
const HISHTALMUT_TAX_FREE_CEILING = 15712;

// 5. טבלת הנחות ממס הכנסה לתושבי יישובי פריפריה ועוטף (מדגם מייצג 2026)
export const PERIPHERY_CITIES_DISCOUNTS = {
  'קרית שמונה': 0.20,
  'שדרות': 0.20,
  'מצפה רמון': 0.20,
  'אופקים': 0.18,
  'נתיבות': 0.16,
  'עכו': 0.12,
  'נהריה': 0.12,
  'טבריה': 0.12,
  'אילת': 0.10,
  'צפת': 0.10,
  'קצרין': 0.10,
  'חצור הגלילית': 0.10,
  'מעלות תרשיחא': 0.10,
  'בית שאן': 0.10,
  'שלומי': 0.10,
  'דימונה': 0.16,
  'ירוחם': 0.16,
  'ערד': 0.16,
  'כסרא סמיע': 0.12
};

// מחשבים את סך נקודות הזיכוי של העובד לפי הפרופיל האישי שלו
export function calculateTaxCreditPoints(profile) {
  // כל תושב ישראל מתחיל עם 2.25 נקודות זיכוי בסיסיות
  let points = 2.25;

  // אישה זכאית לתוספת של חצי נקודת זיכוי
  if (profile && profile.gender === 'female') {
    points += 0.5;
  }

  // חייל משוחרר זכאי לתוספת של 2 נקודות זיכוי
  if (profile && profile.isSoldier) {
    points += 2.0;
  }

  // מוסיפים נקודות זיכוי נוספות אם הוזנו ידנית (למשל ילדים או תואר אקדמי)
  if (profile && profile.extraTaxPoints) {
    const extra = parseFloat(profile.extraTaxPoints) || 0;
    points += extra;
  }

  // מחזירים את סך נקודות הזיכוי
  return points;
}

// מחשבים מס הכנסה חודשי לפי שכר ברוטו, מדרגות מס, נקודות זיכוי והנחת יישוב
export function calculateIncomeTax(grossSalary, taxProfile = {}) {
  // אם העובד בעל פטור מלא ממס הכנסה (למשל נכות 100%) מחזירים 0 מיד
  if (taxProfile && taxProfile.isExempt) {
    return 0;
  }

  // מחשבים כמה נקודות זיכוי מגיעות לעובד
  const points = calculateTaxCreditPoints(taxProfile);

  // משתנה שמחזיק כמה מהשכר עדיין נשאר לחלק בין המדרגות
  let remainingSalary = grossSalary;
  // צובר המס לפני קיזוז נקודות זיכוי
  let totalTax = 0;
  // גבול המדרגה הקודמת כדי לחשב את גודל המדרגה הנוכחית
  let previousLimit = 0;

  // עוברים על כל מדרגת מס לפי הסדר ומחשבים את המס היחסי שלה
  for (let i = 0; i < TAX_BRACKETS_2026.length; i++) {
    const bracket = TAX_BRACKETS_2026[i];
    // אם לא נשאר עוד שכר לחיוב יוצאים מהלולאה
    if (remainingSalary <= 0) {
      break;
    }

    // מחשבים כמה שקלים נכנסים במדרגה הזו
    const bracketSize = bracket.limit - previousLimit;
    // לוקחים את המינימום בין מה שנשאר מהשכר לבין רוחב המדרגה
    const taxableInThisBracket = Math.min(remainingSalary, bracketSize);

    // מוסיפים את המס של המדרגה הזו לסך המס
    totalTax += taxableInThisBracket * bracket.rate;

    // מקטינים את יתרת השכר שטרם חויבה במס
    remainingSalary -= taxableInThisBracket;
    // מעדכנים את גבול המדרגה הקודמת לקראת האיטרציה הבאה
    previousLimit = bracket.limit;
  }

  // מחשבים את השווי הכספי של נקודות הזיכוי
  const creditValue = points * TAX_CREDIT_POINT_VALUE;
  // מקזזים את שווי נקודות הזיכוי מהמס (מינימום 0 כדי שלא יהיה מס שלילי)
  let finalTax = Math.max(0, totalTax - creditValue);

  // אם העובד גר ביישוב מוטב שנמצא בטבלת הפריפריה מפחיתים את אחוז ההנחה
  if (taxProfile && taxProfile.city && PERIPHERY_CITIES_DISCOUNTS[taxProfile.city]) {
    const discountRate = PERIPHERY_CITIES_DISCOUNTS[taxProfile.city];
    finalTax = finalTax * (1 - discountRate);
  }

  // מחזירים את סכום מס הכנסה הסופי לתשלום
  return finalTax;
}

// מחשבים דמי ביטוח לאומי ומס בריאות של העובד לפי שתי מדרגות ותקרת שכר
export function calculateSocialSecurity(grossSalary) {
  // מגבילים את השכר החייב לתקרה המרבית של ביטוח לאומי
  const cappedSalary = Math.min(grossSalary, BTL_MAX_INCOME);

  // אם השכר הוא 0 או פחות אין ניכויי ביטוח לאומי ובריאות
  if (cappedSalary <= 0) {
    return { btl: 0, health: 0, total: 0 };
  }

  // החלק מהשכר שעליו משלמים את השיעור המופחת
  const reducedAmount = Math.min(cappedSalary, BTL_REDUCED_LIMIT);
  // החלק מהשכר שמעל המדרגה המופחתת שעליו משלמים שיעור מלא
  const fullAmount = Math.max(0, cappedSalary - BTL_REDUCED_LIMIT);

  // מחשבים ביטוח לאומי בשתי המדרגות
  const btl = (reducedAmount * BTL_RATE_REDUCED) + (fullAmount * BTL_RATE_FULL);
  // מחשבים מס בריאות בשתי המדרגות
  const health = (reducedAmount * HEALTH_RATE_REDUCED) + (fullAmount * HEALTH_RATE_FULL);

  // מחזירים את הפירוט ואת הסך הכל
  return {
    btl: btl,
    health: health,
    total: btl + health
  };
}

// מחשבים הפרשות חובה לפנסיה (חלק העובד, תגמולי מעסיק ופיצויי מעסיק)
export function calculatePension(grossSalary) {
  // מחזירים את שלושת רכיבי ההפרשה לפי אחוזי החוק
  return {
    employee: grossSalary * PENSION_EMPLOYEE_RATE,
    employerRewards: grossSalary * PENSION_EMPLOYER_RATE,
    employerSeverance: grossSalary * SEVERANCE_EMPLOYER_RATE,
  };
}

// מחשבים הפרשות לקרן השתלמות כולל חלק מעסיק חייב במס אם עוברים את התקרה
export function calculateKerenHishtalmut(grossSalary, hasHishtalmut = true) {
  // אם לעובד אין קרן השתלמות מחזירים אפסים
  if (!hasHishtalmut) {
    return { employee: 0, employer: 0, taxableEmployerPart: 0 };
  }

  // מחשבים את ניכוי העובד (2.5%)
  const employeePart = grossSalary * HISHTALMUT_EMPLOYEE_RATE;
  // מחשבים את הפרשת המעסיק (7.5%)
  const employerPart = grossSalary * HISHTALMUT_EMPLOYER_RATE;

  // אם השכר גבוה מהתקרה הפטורה ממס, החלק העודף של המעסיק מצטרף להכנסה החייבת במס
  let taxableEmployerPart = 0;
  if (grossSalary > HISHTALMUT_TAX_FREE_CEILING) {
    taxableEmployerPart = (grossSalary - HISHTALMUT_TAX_FREE_CEILING) * HISHTALMUT_EMPLOYER_RATE;
  }

  // מחזירים את פירוט קרן ההשתלמות
  return {
    employee: employeePart,
    employer: employerPart,
    taxableEmployerPart
  };
}

// הפונקציה הראשית שממירה שכר ברוטו לשכר נטו ומחשבת גם את עלות המעסיק הכוללת
export function calculateNetSalary(grossSalary, employeeContext = {}) {
  // שולפים מפרטי העובד את תאריך ההתחלה, זכאות לקרן השתלמות וקיום קופת פנסיה קודמת
  const { startDate, hasStudyFund, hasExistingPension } = employeeContext;

  // אם שכר הברוטו הוא 0 או פחות מחזירים מיד אובייקט עם אפסים
  if (grossSalary <= 0) {
    return {
      gross: 0,
      net: 0,
      deductions: { tax: 0, btl: 0, health: 0, pension: 0, hishtalmut: 0, total: 0 },
      employerCost: { total: 0, btl: 0, pension: 0, severance: 0, hishtalmut: 0 }
    };
  }

  // מחשבים את הוותק של העובד בחודשים (אם לא הוזן תאריך התחלה מניחים שהוא זכאי לפנסיה)
  let monthsSeniority = 999;
  if (startDate) {
    const start = new Date(startDate);
    const now = new Date();
    monthsSeniority = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  }

  // בודקים האם מוגדר ניכוי פנסיה לעובד (ברירת מחדל כן, אלא אם בוטל או אופס)
  const isPensionEnabled = employeeContext && employeeContext.hasPensionDeduction !== false && parseFloat(employeeContext.pensionRate) !== 0;
  // עובד עם פנסיה קודמת זכאי אחרי 3 חודשים, ועובד חדש לגמרי אחרי 6 חודשים
  let requiredMonths = 6;
  if (hasExistingPension) {
    requiredMonths = 3;
  }
  // בודקים האם העובד עומד בתנאי הזכאות לפנסיה
  const isPensionEligible = isPensionEnabled && (monthsSeniority >= requiredMonths);

  // קובעים את אחוז הפרשת העובד לפנסיה (ברירת מחדל 6%, או אחוז מותאם אישית)
  let customPensionRate = 0.06;
  if (employeeContext && employeeContext.pensionRate !== undefined) {
    customPensionRate = parseFloat(employeeContext.pensionRate) / 100;
  }

  // מחשבים את סכומי הפנסיה אם העובד זכאי והאחוז גדול מאפס
  let pension = { employee: 0, employerRewards: 0, employerSeverance: 0 };
  if (isPensionEligible && customPensionRate > 0) {
    pension = {
      employee: grossSalary * customPensionRate,
      employerRewards: grossSalary * 0.065,
      employerSeverance: grossSalary * 0.06
    };
  }

  // בודקים האם העובד זכאי לקרן השתלמות ומחשבים אותה בהתאם
  const isHishtalmutEligible = hasStudyFund === true;
  let hishtalmut = { employee: 0, employer: 0, taxableEmployerPart: 0 };
  if (isHishtalmutEligible) {
    hishtalmut = calculateKerenHishtalmut(grossSalary, true);
  }

  // מוסיפים לברוטו את החלק החייב במס של קרן ההשתלמות (אם יש כזה)
  const taxableSalary = grossSalary + hishtalmut.taxableEmployerPart;
  // מחשבים את מס הכנסה על בסיס פרופיל העובד
  const tax = calculateIncomeTax(taxableSalary, employeeContext);
  // מחשבים את ניכויי הביטוח הלאומי ומס הבריאות של העובד
  const social = calculateSocialSecurity(grossSalary);

  // מסכמים את כל ניכויי העובד מהשכר
  const totalEmployeeDeductions = tax + social.total + pension.employee + hishtalmut.employee;
  // מחשבים את שכר הנטו שנכנס לעובד לבנק
  const netSalary = grossSalary - totalEmployeeDeductions;

  // חישוב עלות מעסיק: ביטוח לאומי מעסיק לפי מדרגה מופחתת (3.55%) ומדרגה מלאה (7.6%)
  const cappedSalary = Math.min(grossSalary, BTL_MAX_INCOME);
  const reducedAmount = Math.min(cappedSalary, BTL_REDUCED_LIMIT);
  const fullAmount = Math.max(0, cappedSalary - BTL_REDUCED_LIMIT);
  const employerBtl = (reducedAmount * 0.0355) + (fullAmount * 0.076);

  // סך עלות המעסיק: שכר ברוטו + ביטוח לאומי מעסיק + תגמולים + פיצויים + קרן השתלמות מעסיק
  const totalEmployerCost = grossSalary + employerBtl + pension.employerRewards + pension.employerSeverance + hishtalmut.employer;

  // מחזירים את התוצאה הסופית מעוגלת לשתי ספרות אחרי הנקודה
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
