// מייבאים פונקציה לחישוב הפרש שעות בין שני זמנים מספריית date-fns
import { differenceInHours } from 'date-fns';

// מינימום שעות מנוחה חובה בין שתי משמרות לפי חוק העבודה בישראל
const MIN_REST_HOURS = 8;
// תקרת שעות עבודה שבועיות רגילות לפני שנכנסים לשעות נוספות
const MAX_WEEKLY_HOURS = 42;

// פונקציית עזר שבודקת האם משמרת נחשבת משמרת לילה (מתחילה מ-22:00 או מסתיימת עד 06:00)
function checkIsNightShift(shift) {
  // שולפים את שעת ההתחלה ושעת הסיום של המשמרת
  const startHour = new Date(shift.start).getHours();
  const endHour = new Date(shift.end).getHours();
  // מחזירים אמת אם זו משמרת לילה
  return startHour >= 22 || endHour <= 6;
}

// פונקציית עזר שבודקת האם מותר חוקית לשבץ עובד למשמרת מסוימת ביחס לסידור הקיים
function isLegallyAllowed(employee, shift, currentSchedule) {
  // אוספים את כל המשמרות שאליהן העובד כבר שובץ השבוע
  const employeeShifts = [];
  for (let i = 0; i < currentSchedule.length; i++) {
    if (currentSchedule[i].employeeId === employee.id) {
      employeeShifts.push(currentSchedule[i]);
    }
  }

  // 1. מחשבים את משך המשמרת המועמדת ואת סך השעות הנוכחי (לא חוסמים מעל 42 שעות כי שעות נוספות חוקיות ומטופלות בניקוד)
  const shiftDuration = differenceInHours(new Date(shift.end), new Date(shift.start));
  let currentWeeklyHours = 0;
  for (let i = 0; i < employeeShifts.length; i++) {
    const s = employeeShifts[i];
    currentWeeklyHours += differenceInHours(new Date(s.end), new Date(s.start));
  }

  // שומרים את אובייקטי התאריך של המשמרת החדשה כדי להשוות מול המשמרות הקיימות
  const newShiftStart = new Date(shift.start);
  const newShiftEnd = new Date(shift.end);

  // 2. בודקים שאין חפיפה ויש לפחות 8 שעות מנוחה בין המשמרת החדשה לכל משמרת קיימת של העובד
  for (let i = 0; i < employeeShifts.length; i++) {
    const scheduledShift = employeeShifts[i];
    const existingStart = new Date(scheduledShift.start);
    const existingEnd = new Date(scheduledShift.end);

    // מחשבים את הרווח בשעות בשני הכיוונים (לפני ואחרי המשמרת הקיימת)
    const hoursBetween = Math.abs(differenceInHours(newShiftStart, existingEnd));
    const hoursBetweenReverse = Math.abs(differenceInHours(existingStart, newShiftEnd));
    // בודקים אם שתי המשמרות חופפות זו לזו בזמן
    const isOverlapping = newShiftStart < existingEnd && newShiftEnd > existingStart;
    // לוקחים את המרווח הקטן מבין שני הכיוונים
    const minGap = Math.min(hoursBetween, hoursBetweenReverse);

    // אם יש חפיפה או פחות מ-8 שעות מנוחה, אסור לשבץ את העובד למשמרת הזו
    if (isOverlapping || minGap < MIN_REST_HOURS) {
      return false;
    }
  }

  // 3. חוקי משמרות לילה: מונעים שיבוץ ליותר מ-3 משמרות לילה באותו שבוע
  const isNightShift = checkIsNightShift(shift);
  if (isNightShift) {
    // סופרים כמה משמרות לילה כבר שובצו לעובד הזה השבוע
    let nightShiftsCount = 0;
    for (let i = 0; i < employeeShifts.length; i++) {
      if (checkIsNightShift(employeeShifts[i])) {
        nightShiftsCount++;
      }
    }

    // אם העובד כבר הגיע ל-3 משמרות לילה לא משבצים אותו לעוד אחת
    if (nightShiftsCount >= 3) {
      return false;
    }
  }

  // אם כל הבדיקות החוקיות עברו בהצלחה, מותר לשבץ את העובד
  return true;
}

// פונקציית עזר שסופרת כמה עובדים זמינים למשמרת ספציפית
function countAvailableEmployeesForShift(shift, employees) {
  let count = 0;
  for (let i = 0; i < employees.length; i++) {
    const emp = employees[i];
    if (emp.availability && emp.availability.includes(shift.id)) {
      count++;
    }
  }
  return count;
}

// פונקציה מרכזית שמייצרת סידור עבודה אוטומטי לשבוע לפי חוקי עבודה ומודל ניקוד חכם
export function generateSchedule(shifts, employees) {
  // מערך למשמרות שהצלחנו לשבץ בהן עובד
  let scheduledShifts = [];
  // מערך למשמרות שלא נמצא להן עובד מתאים או חוקי
  let unassignedShifts = [];

  // אובייקט מעקב אחרי כמות השעות שכל עובד קיבל עד כה כדי לשמור על הוגנות
  let employeeHours = {};
  for (let i = 0; i < employees.length; i++) {
    employeeHours[employees[i].id] = 0;
  }

  // מעתיקים את מערך המשמרות וממיינים אותו כך שהמשמרות שהכי קשה לאייש (הכי מעט זמינים) ישובצו קודם
  const sortedShifts = [...shifts].sort((a, b) => {
    const aAvailable = countAvailableEmployeesForShift(a, employees);
    const bAvailable = countAvailableEmployeesForShift(b, employees);
    return aAvailable - bAvailable;
  });

  // עוברים על כל משמרת לפי סדר הקושי לאיוש
  for (let i = 0; i < sortedShifts.length; i++) {
    const shift = sortedShifts[i];

    // מוצאים את כל העובדים שזמינים למשמרת הזו וגם מתאימים לתפקיד הנדרש
    const availableEmployees = [];
    for (let j = 0; j < employees.length; j++) {
      const emp = employees[j];
      const isAvailable = emp.availability && emp.availability.includes(shift.id);
      const matchesRole = !shift.requiredRole || emp.role === shift.requiredRole;
      if (isAvailable && matchesRole) {
        availableEmployees.push(emp);
      }
    }

    // מסננים מתוך העובדים הזמינים רק את אלה שמותר חוקית לשבץ אותם למשמרת
    const legalEmployees = [];
    for (let j = 0; j < availableEmployees.length; j++) {
      const emp = availableEmployees[j];
      if (isLegallyAllowed(emp, shift, scheduledShifts)) {
        legalEmployees.push(emp);
      }
    }

    // אם אין אף עובד חוקי פנוי למשמרת, מעבירים אותה לרשימת המשמרות הלא משובצות
    if (legalEmployees.length === 0) {
      unassignedShifts.push(shift);
      continue;
    }

    // מחשבים את משך המשמרת בשעות פעם אחת לפני שלב הניקוד
    const shiftDuration = differenceInHours(new Date(shift.end), new Date(shift.start));

    // אלגוריתם הניקוד: נותנים לכל מועמד חוקי ציון לפי עלות, מניעת שעות נוספות והוגנות
    for (let j = 0; j < legalEmployees.length; j++) {
      const emp = legalEmployees[j];
      // מתחילים מציון בסיס של 100 נקודות
      let score = 100;

      // בודקים אם העובד הוא עובד גלובלי
      const isGlobal = emp.employmentType === 'global' || emp.employmentType === 'global_full' || emp.employmentType === 'global_part';
      // שולפים כמה שעות העובד כבר קיבל השבוע
      const currentHours = employeeHours[emp.id];
      // מחשבים כמה שעות יהיו לו אם יקבל גם את המשמרת הזו
      const projectedHours = currentHours + shiftDuration;

      // 1. אופטימיזציית עלויות: עובד גלובלי לא עולה תוספת למשמרת ולכן מקבל בונוס גבוה בניקוד
      if (isGlobal) {
        score += 80;
      } else {
        // לעובד שעתי: ככל שהתעריף השעתי נמוך יותר כך העסק חוסך יותר והניקוד גבוה יותר
        const baseRate = emp.baseRate || 40;
        const rateFactor = Math.max(0, 100 - baseRate);
        score += rateFactor;
      }

      // 2. הגנת תקציב ומניעת שעות נוספות: קנס כבד אם המשמרת מעבירה את העובד מעל 42 שעות שבועיות
      if (projectedHours > MAX_WEEKLY_HOURS) {
        score -= 200;
      } else if (projectedHours >= 40) {
        // קנס מתון יותר כשהעובד מתקרב לתקרת השעות
        score -= 50;
      }

      // 3. הוגנות ומניעת שחיקה: מורידים ניקוד ככל שלעובד כבר יש יותר שעות השבוע כדי לפזר משמרות
      score -= (currentHours * 2);

      // 4. העדפת עובדים קבועים על פני עובדים זמניים במידת האפשר
      if (emp.employmentType === 'temporary') {
        score -= 20;
      }

      // שומרים את הציון המחושב על אובייקט העובד לצורך המיון
      emp.currentScore = score;
    }

    // ממיינים את המועמדים מהציון הגבוה ביותר לנמוך ביותר
    legalEmployees.sort((a, b) => b.currentScore - a.currentScore);

    // בוחרים את המועמד עם הציון הגבוה ביותר במקום הראשון
    const selectedEmployee = legalEmployees[0];

    // מוסיפים את המשמרת המשובצת עם פרטי העובד שנבחר
    scheduledShifts.push({
      ...shift,
      employeeId: selectedEmployee.id,
      employeeName: selectedEmployee.name
    });

    // מעדכנים את צבירת השעות השבועית של העובד שנבחר
    employeeHours[selectedEmployee.id] += shiftDuration;
  }

  // מחזירים את הסידור הסופי, את המשמרות שנותרו ללא שיבוץ ואת פירוט השעות לכל עובד
  return {
    scheduledShifts,
    unassignedShifts,
    employeeHours
  };
}
