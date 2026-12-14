// מייבאים את ריאקט ואת useState לניהול רשימת המשמרות הקבועות
import React, { useState } from 'react';
// מייבאים אייקונים של כפתורים וכותרת המודאל
import { X, Plus, Trash2, RefreshCw } from 'lucide-react';
// מייבאים פונקציות תאריכים מ-date-fns כדי לייצר את כל הימים בחודש הנוכחי ולחשב שעות התחלה וסיום
import { startOfMonth, endOfMonth, eachDayOfInterval, getDay, setHours, setMinutes, addDays } from 'date-fns';

// רשימת שמות הימים בעברית לפי האינדקס של JavaScript (0 = ראשון עד 6 = שבת)
const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

// קומפוננטת מודאל שמאפשרת להגדיר תבנית שבועית קבועה ולייצר ממנה משמרות לכל החודש הנוכחי
export default function RecurringShiftsModal({ isOpen, onClose, onGenerate }) {
  // סטייט שמחזיק את רשימת הכללים השבועיים (ברירת מחדל: ימים ראשון עד חמישי 08:00-16:00)
  const [recurringRules, setRecurringRules] = useState([
    { dayOfWeek: 0, startTime: '08:00', endTime: '16:00' },
    { dayOfWeek: 1, startTime: '08:00', endTime: '16:00' },
    { dayOfWeek: 2, startTime: '08:00', endTime: '16:00' },
    { dayOfWeek: 3, startTime: '08:00', endTime: '16:00' },
    { dayOfWeek: 4, startTime: '08:00', endTime: '16:00' }
  ]);

  // אם המודאל סגור, לא מציגים כלום
  if (!isOpen) {
    return null;
  }

  // פונקציה שמוסיפה שורת משמרת קבועה חדשה לרשימה
  const handleAddRule = () => {
    // יוצרים אובייקט כלל חדש עם שעות ברירת מחדל
    const newRule = { dayOfWeek: 0, startTime: '08:00', endTime: '16:00' };
    // מעדכנים את הרשימה עם הכלל החדש בסופה
    setRecurringRules((prevRules) => [...prevRules, newRule]);
  };

  // פונקציה שמוחקת כלל משמרת מהרשימה לפי המיקום שלו
  const handleRemoveRule = (indexToRemove) => {
    // מסננים החוצה את השורה שהאינדקס שלה תואם לאינדקס למחיקה
    setRecurringRules((prevRules) => prevRules.filter((_, index) => index !== indexToRemove));
  };

  // פונקציה שמעדכנת שדה מסוים (יום, שעת התחלה או שעת סיום) בכלל קיים
  const handleRuleChange = (targetIndex, field, value) => {
    // עוברים על כל הכללים ומעדכנים רק את הכלל שנמצא במיקום המבוקש
    setRecurringRules((prevRules) => {
      const updatedList = prevRules.map((rule, index) => {
        // אם זה הכלל שהמשתמש ערך, מחזירים עותק שלו עם הערך החדש
        if (index === targetIndex) {
          return { ...rule, [field]: value };
        }
        // אחרת מחזירים את הכלל כמו שהוא
        return rule;
      });
      return updatedList;
    });
  };

  // פונקציה שעוברת על כל ימי החודש הנוכחי ומייצרת משמרות לפי הכללים שהמשתמש הגדיר
  const handleGenerateShifts = (e) => {
    // מונעים מהטופס לרענן את העמוד
    e.preventDefault();
    // לוקחים את התאריך של היום כדי לדעת באיזה חודש אנחנו
    const now = new Date();
    // מוצאים את היום הראשון של החודש הנוכחי
    const monthStart = startOfMonth(now);
    // מוצאים את היום האחרון של החודש הנוכחי
    const monthEnd = endOfMonth(now);
    // מקבלים מערך עם כל התאריכים שבחודש הנוכחי
    const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });

    // מערך שיצבור את כל המשמרות שנוצרו
    const generatedShifts = [];

    // עוברים בלולאה פשוטה על כל יום בחודש
    for (let i = 0; i < daysInMonth.length; i++) {
      // שומרים את התאריך הנוכחי בלולאה
      const currentDate = daysInMonth[i];
      // בודקים איזה יום בשבוע התאריך הזה (0 = ראשון)
      const dayOfWeek = getDay(currentDate);

      // עוברים על כל הכללים ובודקים איזה מהם מתאים ליום הזה בשבוע
      for (let j = 0; j < recurringRules.length; j++) {
        // שומרים את הכלל הנוכחי
        const rule = recurringRules[j];
        // בודקים האם יום השבוע של הכלל שווה ליום השבוע של התאריך
        if (parseInt(rule.dayOfWeek, 10) !== dayOfWeek) {
          continue;
        }

        // מפרקים את שעת ההתחלה לשעות ודקות כמספרים
        const startParts = rule.startTime.split(':');
        const startHour = Number(startParts[0]);
        const startMinute = Number(startParts[1]);

        // מפרקים את שעת הסיום לשעות ודקות כמספרים
        const endParts = rule.endTime.split(':');
        const endHour = Number(endParts[0]);
        const endMinute = Number(endParts[1]);

        // בונים את אובייקט התאריך המלא של תחילת המשמרת
        const startDate = setMinutes(setHours(new Date(currentDate), startHour), startMinute);
        // בונים את אובייקט התאריך המלא של סיום המשמרת
        let endDate = setMinutes(setHours(new Date(currentDate), endHour), endMinute);

        // אם שעת הסיום קטנה או שווה לשעת ההתחלה, סימן שזו משמרת לילה שמסתיימת למחרת
        if (endDate <= startDate) {
          const nextDay = addDays(new Date(currentDate), 1);
          endDate = setMinutes(setHours(nextDay, endHour), endMinute);
        }

        // מוסיפים את המשמרת המוכנה למערך בפורמט ISO
        generatedShifts.push({
          startISO: startDate.toISOString(),
          endISO: endDate.toISOString()
        });
      }
    }

    // אם לא נוצרה אף משמרת, מציגים התראה ולא סוגרים את המודאל
    if (generatedShifts.length === 0) {
      alert('לא הוגדרו ימים תקינים');
      return;
    }

    // שולחים את כל המשמרות שנוצרו לקומפוננטת האב כדי שתישמרנה במערכת
    onGenerate(generatedShifts);
    // סוגרים את המודאל אחרי ההפקה
    onClose();
  };

  // עוצרים את הלחיצה בתוך חלון המודאל כדי שלא תסגור אותו
  const handleContentClick = (event) => {
    event.stopPropagation();
  };

  // מחזירים את התצוגה של מחולל המשמרות הקבועות
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={onClose}>
      {/* קופסת המודאל המרכזית */}
      <div style={{ background: 'white', borderRadius: '24px', padding: '1.75rem', width: '100%', maxWidth: '440px', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }} onClick={handleContentClick}>

        {/* כותרת עליונה עם שם המודאל וכפתור סגירה */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          {/* טקסט הכותרת עם אייקון רענון */}
          <div style={{ fontWeight: 800, fontSize: '1.15rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <RefreshCw size={22} color="#8b5cf6" /> מחולל משמרות קבועות
          </div>
          {/* כפתור איקס לסגירת החלון */}
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
            <X size={20} />
          </button>
        </div>

        {/* פסקת הסבר קצרה על אופן השימוש במחולל */}
        <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '1rem' }}>
          הגדר ימים ושעות עבודה קבועות בשבוע, והמערכת תולל אותן אוטומטית לכל ימי החודש הנוכחי בקליק אחד!
        </p>

        {/* טופס הגדרת הימים הקבועים והפקת המשמרות */}
        <form onSubmit={handleGenerateShifts} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {/* מציגים שורת עריכה לכל כלל משמרת קבועה ברשימה */}
          {recurringRules.map((rule, idx) => (
            <div key={idx} style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              {/* תיבת בחירה ליום בשבוע */}
              <select
                value={rule.dayOfWeek}
                onChange={(e) => handleRuleChange(idx, 'dayOfWeek', e.target.value)}
                style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem', background: 'white', fontWeight: 700 }}
              >
                {DAY_NAMES.map((name, dIdx) => (
                  <option key={dIdx} value={dIdx}>יום {name}</option>
                ))}
              </select>

              {/* שדה לבחירת שעת התחלה */}
              <input
                type="time"
                value={rule.startTime}
                onChange={(e) => handleRuleChange(idx, 'startTime', e.target.value)}
                style={{ padding: '0.45rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
              />

              {/* מילת חיבור בין שעת ההתחלה לשעת הסיום */}
              <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>עד</span>

              {/* שדה לבחירת שעת סיום */}
              <input
                type="time"
                value={rule.endTime}
                onChange={(e) => handleRuleChange(idx, 'endTime', e.target.value)}
                style={{ padding: '0.45rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
              />

              {/* כפתור פח להסרת השורה הזו מהתבנית */}
              <button
                type="button"
                onClick={() => handleRemoveRule(idx)}
                style={{ background: '#fef2f2', color: '#ef4444', border: 'none', borderRadius: '8px', padding: '0.45rem', cursor: 'pointer', marginRight: 'auto' }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}

          {/* כפתור להוספת יום עבודה קבוע נוסף לרשימה */}
          <button
            type="button"
            onClick={handleAddRule}
            style={{ background: '#f5f3ff', color: '#7c3aed', border: '1px dashed #c4b5fd', borderRadius: '12px', padding: '0.65rem', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
          >
            <Plus size={16} /> הוסף יום קבוע נוסף
          </button>

          {/* שורת כפתורי האישור והביטול בתחתית הטופס */}
          <div style={{ display: 'flex', gap: '0.6rem', marginTop: '1rem' }}>
            {/* כפתור ההפקה הראשי שמפעיל את יצירת המשמרות */}
            <button
              type="submit"
              style={{ flex: 1, padding: '0.85rem', background: 'linear-gradient(135deg, #8b5cf6, #6d28d9)', color: 'white', border: 'none', borderRadius: '14px', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer' }}
            >
              הפק משמרות לחודש זה
            </button>
            {/* כפתור ביטול שסוגר את המודאל בלי לייצר משמרות */}
            <button type="button" onClick={onClose} style={{ flex: 1, padding: '0.85rem', background: '#f1f5f9', color: '#64748b', border: 'none', borderRadius: '14px', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer' }}>
              ביטול
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}
