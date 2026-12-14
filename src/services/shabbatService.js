// פונקציה שמושכת זמני כניסת ויציאת שבת מ-Hebcal API ושומרת אותם בזיכרון המקומי (ברירת מחדל: השנה הנוכחית ותל אביב)
export async function fetchAndCacheShabbatTimes(year = new Date().getFullYear(), geonameid = 293397) {
  try {
    // בונים מפתח ייחודי לשמירה ב-localStorage לפי השנה והעיר
    const cacheKey = `shabbat_times_${year}_${geonameid}`;
    // בודקים האם הזמנים לשנה הזו כבר נשמרו בעבר בדפדפן
    const cached = localStorage.getItem(cacheKey);
    // אם יש כבר נתונים שמורים מחזירים אותם מיד בלי לפנות שוב לאינטרנט
    if (cached) {
      return JSON.parse(cached);
    }

    // בונים את כתובת ה-API של Hebcal לקבלת זמני הדלקת נרות והבדלה לשנה שלמה
    const url = `https://www.hebcal.com/hebcal?v=1&cfg=json&year=${year}&c=on&geonameid=${geonameid}&M=on`;
    // שולחים בקשת רשת לשרת של Hebcal
    const res = await fetch(url);
    // ממירים את התשובה לאובייקט JSON
    const data = await res.json();

    // יוצרים אובייקט מפה שישמור לכל תאריך יום שישי את שעת כניסת ויציאת השבת
    const shabbatMap = {};
    // משתנה זמני ששומר את זמן הדלקת הנרות האחרון שראינו
    let currentCandles = null;

    // עוברים בלולאה על כל האירועים שהוחזרו מ-Hebcal
    for (let i = 0; i < data.items.length; i++) {
      const item = data.items[i];

      // אם האירוע הוא הדלקת נרות שומרים את התאריך והשעה שלו
      if (item.category === 'candles') {
        currentCandles = item.date;
      } else if (item.category === 'havdalah' && currentCandles) {
        // אם האירוע הוא הבדלה ויש לנו הדלקת נרות תואמת, חותכים את תאריך יום השישי (למשל 2026-08-28)
        const fridayDateStr = currentCandles.split('T')[0];
        // שומרים במפה את תחילת השבת וסוף השבת תחת תאריך יום השישי
        shabbatMap[fridayDateStr] = {
          start: currentCandles,
          end: item.date
        };
        // מאפסים את המשתנה הזמני לקראת השבת הבאה
        currentCandles = null;
      }
    }

    // הופכים את מפת השבתות לטקסט JSON פעם אחת לשימוש חוזר
    const serializedMap = JSON.stringify(shabbatMap);
    // שומרים את המפה תחת המפתח הספציפי של השנה והמיקום
    localStorage.setItem(cacheKey, serializedMap);
    // שומרים גם תחת מפתח כללי כדי שמחשבון השכר יוכל לגשת אליו בצורה סינכרונית
    localStorage.setItem('current_shabbat_map', serializedMap);

    // מחזירים את מפת זמני השבת המוכנה
    return shabbatMap;
  } catch (error) {
    // במקרה של תקלה בתקשורת עם Hebcal מדפיסים שגיאה ומחזירים null
    console.error("Failed to fetch Hebcal API", error);
    return null;
  }
}
