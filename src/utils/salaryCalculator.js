// מייבאים פונקציות עזר לעבודה עם תאריכים ושעות מספריית date-fns
import { differenceInMinutes, getDay, getHours, startOfWeek, isSameWeek } from 'date-fns';
// מייבאים את מחשבון שכר הנטו והמיסים לשנת 2026
import { calculateNetSalary } from './taxCalculator2026';

// שעת כניסת שבת משוערת בקיץ (גיבוי כשאין מידע מה-API)
const SHABBAT_START_HOUR_SUMMER = 19;
// שעת כניסת שבת משוערת בחורף
const SHABBAT_START_HOUR_WINTER = 16;
// שעת יציאת שבת משוערת בקיץ
const SHABBAT_END_HOUR_SUMMER = 20;
// שעת יציאת שבת משוערת בחורף
const SHABBAT_END_HOUR_WINTER = 17;
// דמי נסיעות יומיים כברירת מחדל לפי החוק (בשקלים)
const DAILY_TRAVEL_ALLOWANCE = 22.60;
// תקרת שעות עבודה שבועית רגילה בישראל לפני שעות נוספות
const WEEKLY_HOURS_LIMIT = 42;

// פונקציית עזר שמחזירה האם תאריך מסוים נופל בעונת הקיץ או החורף
function getSeason(date) {
  // שולפים את מספר החודש (0 זה ינואר, 3 זה אפריל, 9 זה אוקטובר)
  const month = date.getMonth();
  // מאפריל עד אוקטובר נחשב קיץ, אחרת חורף
  if (month >= 3 && month <= 9) {
    return 'summer';
  }
  return 'winter';
}

// פונקציית עזר שמפרמטת תאריך למחרוזת YYYY-MM-DD (למשל 2026-08-28)
function formatDateKey(dateObj) {
  // שולפים את השנה בארבע ספרות
  const year = dateObj.getFullYear();
  // שולפים את החודש ומוסיפים אפס מוביל אם צריך
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  // שולפים את היום בחודש ומוסיפים אפס מוביל אם צריך
  const day = String(dateObj.getDate()).padStart(2, '0');
  // מחברים למחרוזת תאריך אחידה
  return `${year}-${month}-${day}`;
}

// פונקציה שבודקת האם רגע מסוים בזמן נופל בתוך שבת (קודם לפי נתוני Hebcal, ואם אין אז לפי שעות משוערות)
function isShabbat(date) {
  try {
    // מנסים לקרוא את מפת זמני השבת שנשמרה ב-localStorage
    const cachedMap = localStorage.getItem('current_shabbat_map');
    if (cachedMap) {
      // ממירים את הטקסט לאובייקט מפת שבתות
      const shabbatMap = JSON.parse(cachedMap);
      // בודקים איזה יום בשבוע התאריך הזה (5 = שישי, 6 = שבת)
      const day = getDay(date);
      // משתנה שיחזיק את תאריך יום השישי של אותו סוף שבוע
      let fridayStr = null;

      // אם היום הוא שישי, המפתח הוא התאריך של היום
      if (day === 5) {
        fridayStr = formatDateKey(date);
      } else if (day === 6) {
        // אם היום הוא שבת, לוקחים את התאריך של אתמול (יום שישי)
        const yesterday = new Date(date);
        yesterday.setDate(yesterday.getDate() - 1);
        fridayStr = formatDateKey(yesterday);
      }

      // אם מצאנו במפה את זמני השבת עבור אותו סוף שבוע
      if (fridayStr && shabbatMap[fridayStr]) {
        // ממירים את שעת כניסת השבת לאובייקט Date
        const startShabbat = new Date(shabbatMap[fridayStr].start);
        // ממירים את שעת יציאת השבת לאובייקט Date
        const endShabbat = new Date(shabbatMap[fridayStr].end);

        // אם הזמן הנבדק נמצא בין כניסת השבת ליציאתה מחזירים אמת
        if (date >= startShabbat && date <= endShabbat) {
          return true;
        }
        // אם זה שישי או שבת אבל מחוץ לטווח המדויק של ה-API, זו בוודאות לא שבת
        if (day === 5 || day === 6) {
          return false;
        }
      }
    }
  } catch (e) {
    // במקרה של שגיאה בקריאת הזיכרון המקומי מדפיסים וממשיכים לחישוב הגיבוי
    console.error("Error parsing Shabbat times from cache", e);
  }

  // חישוב גיבוי סטטי לפי עונה ושעה במקרה שאין נתוני API זמינים
  const day = getDay(date);
  const hour = getHours(date);
  const season = getSeason(date);

  // קובעים את שעת הכניסה והיציאה לפי עונת השנה
  let startHour = SHABBAT_START_HOUR_WINTER;
  let endHour = SHABBAT_END_HOUR_WINTER;
  if (season === 'summer') {
    startHour = SHABBAT_START_HOUR_SUMMER;
    endHour = SHABBAT_END_HOUR_SUMMER;
  }

  // אם זה יום שישי משעת הכניסה ואילך זו שבת
  if (day === 5 && hour >= startHour) {
    return true;
  }
  // אם זה יום שבת לפני שעת היציאה זו שבת
  if (day === 6 && hour < endHour) {
    return true;
  }
  // בכל מקרה אחר זו אינה שבת
  return false;
}

// בודקים האם משמרת נחשבת "משמרת לילה" (לפי חוק העבודה בישראל תקן יום עבודה בלילה הוא 7 שעות במקום 8)
function isNightShift(start, end) {
  // שולפים את שעת ההתחלה של המשמרת
  const startHour = getHours(start);
  // שולפים את שעת הסיום של המשמרת
  const endHour = getHours(end);

  // אם המשמרת התחילה מ-22:00 בלילה או עד 04:00 לפנות בוקר זו משמרת לילה
  if (startHour >= 22 || startHour <= 4) {
    return true;
  }
  // אם המשמרת הסתיימה בין 02:00 ל-06:00 לפנות בוקר זו משמרת לילה
  if (endHour <= 6 && endHour >= 2) {
    return true;
  }

  // אחרת זו משמרת רגילה
  return false;
}

// פונקציה שמחשבת פירוט מלא של שעות ותשלום עבור משמרת בודדת (דקה אחר דקה לדיוק מקסימלי בשבת ושעות נוספות)
export function calculateShift(startTime, endTime, baseRate, receivesTravel, breakMinutes = 0, customTravelPay = null, customStandardLimit = 8) {
  // ממירים את זמני ההתחלה והסיום לאובייקטי Date
  const start = new Date(startTime);
  const end = new Date(endTime);
  // מחשבים את סך הדקות בין התחלת המשמרת לסיומה
  const totalMinutes = differenceInMinutes(end, start);
  // מורידים את דקות ההפסקה (ומוודאים שלא נקבל מספר שלילי)
  const breakToDeduct = breakMinutes || 0;
  const totalWorkedMinutes = Math.max(0, totalMinutes - breakToDeduct);
  // ממירים את סך דקות העבודה בפועל לשעות
  const totalHours = totalWorkedMinutes / 60;

  // אם לא עבדו בכלל (0 שעות או פחות) מחזירים אובייקט ריק עם אפסים
  if (totalHours <= 0) {
    return {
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
      totalPay: 0,
      regularPayTotal: 0,
      shabbatPayTotal: 0
    };
  }

  // בודקים אם זו משמרת לילה כדי לקבוע כמה שעות רגילות יש לפני שעות נוספות
  const nightShift = isNightShift(start, end);
  // במשמרת לילה התקן הוא 7 שעות, אחרת לפי ההגדרה (ברירת מחדל 8 שעות)
  let standardLimitHours = parseInt(customStandardLimit) || 8;
  if (nightShift) {
    standardLimitHours = 7;
  }
  // ממירים את תקן השעות הרגילות לדקות
  const standardLimitMins = standardLimitHours * 60;
  // השעתיים הנוספות הראשונות מזכות ב-125% (או 175% בשבת)
  const ot125LimitMins = (standardLimitHours + 2) * 60;

  // משתנים לצבירת סכומי השכר והשעות בכל מדרגה
  let regularPayTotal = 0;
  let shabbatPayTotal = 0;
  let standardHours = 0;
  let overtime125 = 0;
  let overtime150 = 0;
  let standardPay = 0;
  let ot125Pay = 0;
  let ot150Pay = 0;

  // מתחילים לספור מרגע תחילת המשמרת פלוס דקות ההפסקה (ניכוי הפסקה מתחילת המשמרת)
  let currentMs = start.getTime() + breakToDeduct * 60000;
  // מונה דקות עבודה שעברו בלולאה
  let workedMins = 0;
  // דגל שמציין האם לפחות דקה אחת במשמרת הייתה בזמן שבת
  let isAnyPartShabbat = false;

  // מחשבים כמה שווה דקת עבודה אחת בשכר הבסיס
  const minuteBase = baseRate / 60;

  // עוברים דקה אחרי דקה לאורך כל המשמרת ומחשבים במדויק את התעריף שלה
  while (workedMins < totalWorkedMinutes) {
    // יוצרים אובייקט תאריך עבור הדקה הנוכחית
    const currentMinDate = new Date(currentMs);
    // בודקים האם הדקה הזו נופלת בתוך שבת
    const shabbat = isShabbat(currentMinDate);
    if (shabbat) {
      isAnyPartShabbat = true;
    }

    // קובעים את מכפיל השכר לפי מדרגת השעות הנוספות והאם מדובר בשבת
    let mult = 1.0;
    if (workedMins < standardLimitMins) {
      // שעות רגילות: 150% בשבת או 100% ביום חול
      if (shabbat) {
        mult = 1.5;
      } else {
        mult = 1.0;
      }
      standardHours += 1 / 60;
      standardPay += minuteBase * mult;
    } else if (workedMins < ot125LimitMins) {
      // שעתיים נוספות ראשונות: 175% בשבת או 125% ביום חול
      if (shabbat) {
        mult = 1.75;
      } else {
        mult = 1.25;
      }
      overtime125 += 1 / 60;
      ot125Pay += minuteBase * mult;
    } else {
      // מעבר לשעתיים נוספות: 200% בשבת או 150% ביום חול
      if (shabbat) {
        mult = 2.0;
      } else {
        mult = 1.5;
      }
      overtime150 += 1 / 60;
      ot150Pay += minuteBase * mult;
    }

    // מוסיפים את שכר הדקה הנוכחית לסך השבת או לסך הימים הרגילים
    const currentMinutePay = minuteBase * mult;
    if (shabbat) {
      shabbatPayTotal += currentMinutePay;
    } else {
      regularPayTotal += currentMinutePay;
    }

    // מתקדמים ב-60,000 מילישניות (דקה אחת קדימה)
    currentMs += 60000;
    // מגדילים את מונה הדקות שעבדנו
    workedMins++;
  }

  // מחשבים את דמי הנסיעות למשמרת (אם העובד זכאי לנסיעות)
  let travelPay = 0;
  if (receivesTravel) {
    if (customTravelPay !== null) {
      travelPay = parseFloat(customTravelPay);
    } else {
      travelPay = DAILY_TRAVEL_ALLOWANCE;
    }
  }

  // מחשבים את סך התשלום הכולל למשמרת
  const totalPay = regularPayTotal + shabbatPayTotal + travelPay;

  // מחזירים אובייקט מלא עם כל פירוט השעות והתשלומים של המשמרת
  return {
    totalHours: totalHours,
    standardHours: standardHours,
    overtime125: overtime125,
    overtime150: overtime150,
    isShabbat: isAnyPartShabbat,
    isNightShift: nightShift,
    standardPay: standardPay,
    ot125Pay: ot125Pay,
    ot150Pay: ot150Pay,
    regularPayTotal: regularPayTotal,
    shabbatPayTotal: shabbatPayTotal,
    travelPay: travelPay,
    totalPay: totalPay
  };
}

// פונקציה שמחשבת שכר חודשי מלא כולל משמרות, ימי חופשה/מחלה, שעות נוספות שבועיות והמרה מברוטו לנטו
export function calculateMonthly(shifts, baseRate, receivesTravel, taxCreditPoints = 2.25, employmentType = 'hourly', employeeContext = {}) {
  // בודקים האם העובד מועסק בשכר גלובלי (חודשי קבוע)
  const isGlobal = employmentType === 'global' || employmentType === 'global_full' || employmentType === 'global_part';
  // לעובד גלובלי מתחילים מהשכר החודשי הקבוע, ולשעתי מתחילים מאפס
  let totalGrossPay = 0;
  if (isGlobal) {
    totalGrossPay = Number(baseRate);
  }

  // משתנים לצבירת סיכומים חודשיים והתראות על כסף חסר
  let totalHours = 0;
  let missingMoneyAlerts = [];
  // מפה ששומרת לכל שבוע כמה שעות רגילות כבר נצברו בו
  const weeklyHours = {};

  // סיכומים מפורטים לפי רכיבי השכר
  let totalBasePay = 0;
  let totalOTPay = 0;
  let totalTravelPay = 0;
  let totalBonusPay = 0;
  let totalRegularPay = 0;
  let totalShabbatPay = 0;

  // מערך שיחזיק את כל המשמרות אחרי החישוב שלהן
  const processedShifts = [];

  // עוברים בלולאה על כל משמרת ברשימה החודשית
  for (let i = 0; i < shifts.length; i++) {
    const shift = shifts[i];

    // בודקים אם מדובר ביום היעדרות (חופשה או מחלה) ולא במשמרת רגילה
    if (shift.isLeave) {
      // בודקים אם זו מחלה או חופשה
      const isSick = shift.leaveType === 'sick';
      // יום היעדרות מחושב לפי 8 שעות עבודה
      const leaveHours = 8;
      // יום מחלה מחושב ב-50% ויום חופשה ב-100%
      let leavePay = leaveHours * baseRate;
      if (isSick) {
        leavePay = leaveHours * baseRate * 0.5;
      }

      // לעובד שעתי מוסיפים את תשלום החופשה/מחלה לסכומי הברוטו
      if (!isGlobal) {
        totalGrossPay += leavePay;
        totalBasePay += leavePay;
        totalRegularPay += leavePay;
      }

      // מוסיפים את הרשומה המעובדת לרשימה וממשיכים למשמרת הבאה
      processedShifts.push({
        ...shift,
        totalHours: leaveHours,
        finalShiftPay: leavePay.toFixed(2),
        isSick,
        isVacation: !isSick
      });
      continue;
    }

    // קובעים את תעריף הנסיעות האישי של העובד (לפי קילומטרים או סכום יומי קבוע)
    let effectiveTravelPay = null;
    if (employeeContext.travelMode === 'km') {
      const km = parseFloat(employeeContext.travelKmDistance) || 0;
      const rate = parseFloat(employeeContext.travelKmRate) || 1.0;
      effectiveTravelPay = km * rate;
    } else if (employeeContext.travelRate) {
      effectiveTravelPay = parseFloat(employeeContext.travelRate);
    }

    // שולפים את תקן שעות העבודה היומי של העובד (ברירת מחדל 8 שעות)
    const dailyNorm = parseInt(employeeContext.standardHoursLimit) || 8;
    // קובעים כמה דקות הפסקה לנכות למשמרת זו (הגדרה ספציפית למשמרת או ברירת מחדל של העובד)
    let shiftBreak = parseInt(employeeContext.defaultBreakMinutes) || 0;
    if (shift.breakMinutes !== undefined && shift.breakMinutes !== null) {
      shiftBreak = parseInt(shift.breakMinutes);
    }

    // מחשבים את פירוט המשמרת הבודדת
    const calc = calculateShift(shift.start, shift.end, baseRate, receivesTravel, shiftBreak, effectiveTravelPay, dailyNorm);
    // מזהים את תחילת השבוע (יום ראשון) שבו המשמרת התחילה לצורך מעקב שבועי
    const startDate = new Date(shift.start);
    const weekStart = startOfWeek(startDate, { weekStartsOn: 0 }).toISOString();

    // אם זה השבוע הראשון שנתקלנו בו במפה מאתחלים אותו ל-0 שעות
    if (!weeklyHours[weekStart]) {
      weeklyHours[weekStart] = 0;
    }

    // שומרים כמה שעות רגילות היו בשבוע לפני המשמרת הזו
    const currentWeeklyAccumulation = weeklyHours[weekStart];
    // מוסיפים את השעות הרגילות של המשמרת הנוכחית לצבירה השבועית
    if (calc) {
      weeklyHours[weekStart] += calc.standardHours;
    }

    // בודקים האם המשמרת גרמה לעובד שעתי לחצות את תקרת 42 השעות השבועיות
    let weeklyOTAdjustment = 0;
    if (!isGlobal && currentWeeklyAccumulation < WEEKLY_HOURS_LIMIT && weeklyHours[weekStart] > WEEKLY_HOURS_LIMIT) {
      // מחשבים כמה שעות חרגו מעבר ל-42 שעות שבועיות
      const extraHoursThisShift = weeklyHours[weekStart] - WEEKLY_HOURS_LIMIT;
      // מוסיפים תוספת של 25% על השעות שחרגו כדי להגיע לתעריף 125%
      weeklyOTAdjustment = extraHoursThisShift * baseRate * 0.25;

      // שומרים התראה לעובד על זכאות לשעות נוספות שבועיות
      missingMoneyAlerts.push({
        date: shift.start,
        reason: `חציית 42 שעות שבועיות. המעסיק חייב לך 125% על שעות אלו. תוספת: ${weeklyOTAdjustment.toFixed(2)} ש"ח`,
        amount: weeklyOTAdjustment.toFixed(2)
      });
    }

    // מחשבים תוספת או ניכוי אש"ל / אוכל למשמרת לפי הגדרות העובד
    let foodAdjustment = 0;
    if (employeeContext.foodAllowanceMode === 'allowance') {
      foodAdjustment = parseFloat(employeeContext.foodAllowanceAmount) || 0;
    } else if (employeeContext.foodAllowanceMode === 'deduction') {
      foodAdjustment = -(parseFloat(employeeContext.foodAllowanceAmount) || 0);
    }

    // שולפים בונוס ספציפי אם הוזן למשמרת הזו
    const shiftBonus = parseFloat(shift.bonusAmount) || 0;
    // שולפים את תשלום המשמרת המחושב (או 0 אם אין חישוב)
    const calcTotalPay = calc ? calc.totalPay : 0;
    // מחברים את כל הרכיבים לתשלום הסופי של המשמרת
    const finalShiftPay = calcTotalPay + weeklyOTAdjustment + shiftBonus + foodAdjustment;

    // לעובד שעתי מוסיפים את כל הסכומים לצבירה החודשית
    if (!isGlobal) {
      totalGrossPay += finalShiftPay;
      if (calc) {
        totalBasePay += calc.standardPay;
        totalOTPay += calc.ot125Pay + calc.ot150Pay + weeklyOTAdjustment;
        totalTravelPay += calc.travelPay;
        totalBonusPay += shiftBonus + foodAdjustment;
        totalRegularPay += (calc.regularPayTotal || 0) + weeklyOTAdjustment;
        totalShabbatPay += (calc.shabbatPayTotal || 0);
      }
    }

    // מוסיפים את שעות המשמרת לסך השעות החודשי
    if (calc) {
      totalHours += calc.totalHours;
    }

    // שומרים את אובייקט המשמרת המעובד בתוך המערך
    processedShifts.push({
      ...shift,
      ...calc,
      weeklyOTAdjustment: weeklyOTAdjustment.toFixed(2),
      finalShiftPay: finalShiftPay.toFixed(2)
    });
  }

  // מוסיפים בונוס חודשי קבוע אם הוגדר בפרופיל העובד
  const fixedBonus = parseFloat(employeeContext.fixedBonus) || 0;
  totalGrossPay += fixedBonus;
  totalBonusPay += fixedBonus;
  totalRegularPay += fixedBonus;

  // מחשבים את פירוט השכר נטו והניכויים לפי מנוע המס של 2026
  const netSalaryBreakdown = calculateNetSalary(totalGrossPay, employeeContext);

  // אם יש לעובד ניכוי אישי קבוע (כמו ביטוח או קנס) מפחיתים אותו מהנטו
  const fixedDeduction = parseFloat(employeeContext.fixedDeduction) || 0;
  if (fixedDeduction > 0) {
    netSalaryBreakdown.deductions.fixed = fixedDeduction.toFixed(2);
    const updatedTotalDeductions = parseFloat(netSalaryBreakdown.deductions.total) + fixedDeduction;
    netSalaryBreakdown.deductions.total = updatedTotalDeductions.toFixed(2);
    const updatedNet = parseFloat(netSalaryBreakdown.net) - fixedDeduction;
    netSalaryBreakdown.net = updatedNet.toFixed(2);
  }

  // מחזירים את כל הסיכום החודשי המלא
  return {
    processedShifts,
    totalGrossPay: totalGrossPay.toFixed(2),
    totalHours: totalHours.toFixed(2),
    totalBasePay: totalBasePay.toFixed(2),
    totalOTPay: totalOTPay.toFixed(2),
    totalTravelPay: totalTravelPay.toFixed(2),
    totalBonusPay: totalBonusPay.toFixed(2),
    totalRegularPay: totalRegularPay.toFixed(2),
    totalShabbatPay: totalShabbatPay.toFixed(2),
    netSalaryBreakdown,
    missingMoneyAlerts
  };
}
