// מייבאים פונקציות עזר לעיצוב תאריכים והוספת ימים מספריית date-fns
import { format, addDays, startOfWeek } from 'date-fns';

// מילון שממפה שמות ימים בעברית (מלאים ומקוצרים) למספר היום בשבוע (0 = ראשון עד 6 = שבת)
const DAY_NAME_MAP = {
  'ראשון': 0, 'א': 0,
  'שני': 1, 'ב': 1,
  'שלישי': 2, 'ג': 2,
  'רביעי': 3, 'ד': 3,
  'חמישי': 4, 'ה': 4,
  'שישי': 5, 'ו': 5,
  'שבת': 6, 'ש': 6
};

// פונקציה שמפענחת טקסט חופשי (למשל מהודעת וואטסאפ או SMS) לרשימה מסודרת של אובייקטי משמרות
export function parseTextSchedule(rawText) {
  // אם הטקסט ריק או מכיל רק רווחים מחזירים מיד מערך ריק
  if (!rawText || !rawText.trim()) {
    return [];
  }

  // מפצלים את הטקסט לשורות נפרדות לפי ירידת שורה או נקודה-פסיק
  const rawLines = rawText.split(/[\n;]+/);
  // מנקים רווחים מיותרים מכל שורה ושומרים רק שורות שאינן ריקות
  const lines = [];
  for (let i = 0; i < rawLines.length; i++) {
    const trimmed = rawLines[i].trim();
    if (trimmed.length > 0) {
      lines.push(trimmed);
    }
  }

  // שומרים את התאריך הנוכחי ואת השנה הנוכחית כברירת מחדל לשורות ללא שנה
  const now = new Date();
  const currentYear = now.getFullYear();

  // המערך שיכיל את כל המשמרות שהצלחנו לפענח
  const parsedShifts = [];

  // עוברים שורה אחר שורה ומנסים לחלץ ממנה תאריך וטווח שעות
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // מדלגים על שורות סיכום כמו "סה"כ שעות: 82:08" כדי שלא יתפרשו כמשמרת
    if (/סה"כ|סה״כ|סיכום|סהכ/i.test(line)) {
      continue;
    }

    // משתנה שיחזיק את תאריך המשמרת שנזהה בשורה
    let shiftDate = null;
    // עותק של השורה שממנו נסיר את התאריך כדי שלא יתבלבל עם השעות
    let lineWithoutDate = line;

    // 1. מחפשים תאריך מפורש בפורמט DD/MM, DD/MM/YYYY, DD.MM או בתוך סוגריים כמו (04/08)
    const dateMatch = line.match(/(\d{1,2})[\/\.](\d{1,2})(?:[\/\.](\d{2,4}))?/);
    if (dateMatch) {
      // שולפים את היום בחודש
      const day = parseInt(dateMatch[1]);
      // שולפים את החודש (מורידים 1 כי ב-JavaScript החודשים מתחילים מ-0)
      const month = parseInt(dateMatch[2]) - 1;
      // אם יש שנה בתאריך משתמשים בה, אחרת לוקחים את השנה הנוכחית
      let year = currentYear;
      if (dateMatch[3]) {
        year = parseInt(dateMatch[3]);
      }
      // אם השנה נכתבה בשתי ספרות (למשל 26) הופכים אותה ל-2026
      if (year < 100) {
        year += 2000;
      }

      // יוצרים את אובייקט התאריך של המשמרת
      shiftDate = new Date(year, month, day);
      // מוחקים את התאריך מהשורה כדי שהחיפוש של השעות לא יתפוס את הספרות שלו
      lineWithoutDate = line.replace(dateMatch[0], '');
    } else {
      // 2. אם אין תאריך מספרי, מחפשים שם של יום בעברית (למשל "יום שלישי" או "שלישי")
      const dayEntries = Object.entries(DAY_NAME_MAP);
      for (let j = 0; j < dayEntries.length; j++) {
        const dayName = dayEntries[j][0];
        const dayIndex = dayEntries[j][1];
        // בונים ביטוי רגולרי שמחפש את שם היום כמילה שלמה (עם או בלי המילה "יום")
        const regex = new RegExp(`(?:יום\\s+)?\\b${dayName}\\b`, 'i');
        if (regex.test(line)) {
          // מוצאים את יום ראשון של השבוע הנוכחי ומוסיפים לו את מספר היום
          const sun = startOfWeek(now, { weekStartsOn: 0 });
          shiftDate = addDays(sun, dayIndex);
          break;
        }
      }
    }

    // אם לא נמצא בשורה לא תאריך ולא שם יום, משתמשים בתאריך של היום
    if (!shiftDate) {
      shiftDate = new Date(now);
    }

    // 3. מחפשים טווח שעות בשורה (תומך ב-07:07 – 17:01, 08:00-16:00, 8-16, "עד" ומקפים מסוגים שונים)
    let timeMatch = lineWithoutDate.match(/(\d{1,2})(?::(\d{2}))?\s*[\-–—\u2013\u2014עד\s]\s*(\d{1,2})(?::(\d{2}))/);

    // אם הפורמט המלא עם דקות לא נמצא, מנסים פורמט קצר יותר כמו "8-16" או "08-16"
    if (!timeMatch) {
      timeMatch = lineWithoutDate.match(/(\d{1,2})(?::(\d{2}))?\s*[\-–—\u2013\u2014עד]\s*(\d{1,2})(?::(\d{2}))?/);
    }

    // אם הצלחנו לזהות טווח שעות בשורה, בונים את אובייקט המשמרת
    if (timeMatch) {
      // שולפים שעת התחלה ודקות התחלה (ברירת מחדל 0 דקות)
      const startH = parseInt(timeMatch[1]);
      const startM = timeMatch[2] ? parseInt(timeMatch[2]) : 0;
      // שולפים שעת סיום ודקות סיום (ברירת מחדל 0 דקות)
      const endH = parseInt(timeMatch[3]);
      const endM = timeMatch[4] ? parseInt(timeMatch[4]) : 0;

      // בונים את אובייקט תאריך ושעת ההתחלה של המשמרת
      const startDate = new Date(shiftDate);
      startDate.setHours(startH, startM, 0, 0);

      // בונים את אובייקט תאריך ושעת הסיום של המשמרת
      let endDate = new Date(shiftDate);
      endDate.setHours(endH, endM, 0, 0);

      // טיפול במשמרת לילה: אם שעת הסיום קטנה או שווה לשעת ההתחלה סימן שהמשמרת נגמרת למחרת
      if (endDate <= startDate) {
        endDate = addDays(endDate, 1);
      }

      // מחשבים את אורך המשמרת בשעות (הפרש במילישניות חלקי 3,600,000)
      const shiftDurationHours = (endDate.getTime() - startDate.getTime()) / 3600000;

      // מוסיפים את המשמרת המפוענחת למערך התוצאות
      parsedShifts.push({
        rawLine: line,
        dateFormatted: format(startDate, 'dd/MM/yyyy'),
        startFormatted: format(startDate, 'HH:mm'),
        endFormatted: format(endDate, 'HH:mm'),
        startISO: startDate.toISOString(),
        endISO: endDate.toISOString(),
        totalHours: shiftDurationHours.toFixed(2)
      });
    }
  }

  // מחזירים את כל המשמרות שפוענחו מהטקסט
  return parsedShifts;
}
