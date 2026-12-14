// ייבוא ריאקט והוק useState לניהול מצב בקשות ההחלפה
import React, { useState } from 'react';
// ייבוא אייקונים מספריית lucide-react עבור ממשק לוח ההחלפות
import { ArrowLeftRight, User, Clock, CalendarDays } from 'lucide-react';

// רשימת משמרות לדוגמה שעובדים אחרים הציעו להחלפה
const AVAILABLE_SHIFTS = [
  { id: 101, user: 'רועי כהן', date: '28/06/2026', time: '16:00 - 23:00', type: 'ערב', estimatedPay: '₪290', urgent: true },
  { id: 102, user: 'שיר אהרון', date: '30/06/2026', time: '08:00 - 16:00', type: 'בוקר', estimatedPay: '₪320', urgent: false },
];

// קומפוננטת לוח החלפות משמרות עבור העובד
export default function ShiftSwap() {
  // שומרים מערך של מזהי המשמרות שהעובד כבר ביקש לקחת
  const [requested, setRequested] = useState([]);

  // פונקציה שמוסיפה משמרת לרשימת המשמרות שהעובד ביקש לקחת
  const handleRequest = (id) => {
    // בודקים שהמשמרת עדיין לא נמצאת ברשימת הבקשות כדי לא להוסיף כפילות
    if (!requested.includes(id)) {
      // יוצרים עותק חדש של הרשימה ומוסיפים אליו את מזהה המשמרת
      const updatedRequested = [...requested, id];
      // מעדכנים את הסטייט עם הרשימה המעודכנת
      setRequested(updatedRequested);
    }
  };

  // מחזירים את ממשק לוח ההחלפות למסך
  return (
    <div className="animate-slide-up" style={{ padding: '1.5rem', paddingBottom: '6rem' }}>
      {/* כותרת העמוד וכפתור הצעת משמרת חדשה */}
      <div className="flex justify-between items-center mb-6">
        {/* כותרת ראשית והסבר קצר על העמוד */}
        <div>
          <h1 className="text-2xl font-bold mb-1">לוח החלפות</h1>
          <p className="text-secondary text-sm">קח משמרות וקבל בוסט לשכר החודשי.</p>
        </div>
        {/* כפתור להצעת משמרת של העובד להחלפה */}
        <button className="btn-secondary" style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}>
          הצע משמרת
        </button>
      </div>

      {/* רשימת כל הכרטיסים של המשמרות הפנויות להחלפה */}
      <div className="flex-col gap-4">
        {AVAILABLE_SHIFTS.map((shift) => {
          // בודקים האם העובד כבר לחץ וביקש את המשמרת הזו
          const isRequested = requested.includes(shift.id);

          // קובעים את העיצוב והטקסט של הכפתור לפי מצב הבקשה
          let buttonClass = 'btn-primary';
          let buttonLabel = 'אני אקח!';
          let buttonStyle = {
            padding: '0.5rem 1.25rem',
            fontSize: '0.875rem',
          };

          // אם כבר נשלחה בקשה למשמרת הזו, משנים את המראה לכפתור משני ומעודכנים את הטקסט
          if (isRequested) {
            buttonClass = 'btn-secondary';
            buttonLabel = 'ממתין לאישור מנהל';
            buttonStyle = {
              padding: '0.5rem 1.25rem',
              fontSize: '0.875rem',
              background: '#f1f5f9',
              color: 'var(--text-secondary)',
              boxShadow: 'none',
            };
          }

          // מחזירים כרטיס אחד עבור כל משמרת ברשימה
          return (
            <div key={shift.id} className="glass-panel" style={{ padding: '1.25rem', position: 'relative', overflow: 'hidden' }}>
              {/* תגית התראה אדומה במקרה שהמשמרת מסומנת כדחופה */}
              {shift.urgent && (
                <div style={{ position: 'absolute', top: 0, right: 0, background: 'var(--accent-danger)', color: 'white', fontSize: '0.65rem', fontWeight: 'bold', padding: '4px 12px', borderBottomLeftRadius: '8px' }}>
                  דחוף! מחר
                </div>
              )}

              {/* שורה עליונה עם אייקון משתמש, שם המציע, תאריך ושעות */}
              <div className="flex items-center gap-3 mb-3">
                {/* עיגול אייקון פרופיל של העובד שמציע את המשמרת */}
                <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)' }}>
                  <User size={20} />
                </div>
                {/* פרטי המשמרת: מי מציע, איזה סוג משמרת, מתי היא מתקיימת */}
                <div>
                  <div className="font-bold text-sm">{shift.user} מציע/ה משמרת {shift.type}</div>
                  <div className="text-xs text-secondary flex gap-2 mt-1">
                    <span className="flex items-center gap-1"><CalendarDays size={12} /> {shift.date}</span>
                    <span className="flex items-center gap-1"><Clock size={12} /> {shift.time}</span>
                  </div>
                </div>
              </div>

              {/* חלק תחתון של הכרטיס: הצגת השכר הצפוי וכפתור לקיחת המשמרת */}
              <div className="flex justify-between items-center mt-4 pt-3" style={{ borderTop: '1px solid var(--border-glass)' }}>
                {/* תצוגת השכר הצפוי מהמשמרת */}
                <div>
                  <div className="text-xs text-secondary">שכר צפוי (עבורך)</div>
                  <div className="font-bold number-font text-gradient-green text-lg">{shift.estimatedPay}</div>
                </div>

                {/* כפתור לבקשת המשמרת - ננעל אחרי שלוחצים עליו */}
                <button
                  className={buttonClass}
                  style={buttonStyle}
                  onClick={() => handleRequest(shift.id)}
                  disabled={isRequested}
                >
                  {buttonLabel}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* תיבת מידע בתחתית המסך שמסבירה שהמערכת מסננת משמרות מתאימות בלבד */}
      <div className="mt-8 p-4 bg-blue-50 rounded-2xl text-center" style={{ background: 'rgba(59, 130, 246, 0.05)', borderRadius: 'var(--radius-lg)' }}>
        <p className="text-sm font-medium text-blue-800" style={{ color: 'var(--accent-primary)' }}>
          האלגוריתם מציע לך רק משמרות שלא חופפות ללו"ז שלך ומותאמות להכשרה שלך.
        </p>
      </div>
    </div>
  );
}
