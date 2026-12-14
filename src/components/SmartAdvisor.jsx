// מייבאים את ריאקט ואת ההוקים לניהול סטייט, תופעות לוואי והפניה לאלמנט הגלילה
import React, { useState, useEffect, useRef } from 'react';
// מייבאים אייקונים לכפתור הצף, לסגירה, לשליחה ולמצב טעינה
import { Activity, X, Send, Loader2 } from 'lucide-react';
// מייבאים את מנוע הניתוח ההיוריסטי שמעבד את שאלות המשתמש
import { processHeuristicAnalysis } from '../services/heuristicEngine';
// מייבאים פונקציה לחיזוי תקציב השכר החודשי לצורך הקשר עסקי למנוע הניתוח
import { forecastMonthlyPayroll } from '../utils/businessIntelligence';

// קומפוננטת צ'אט צף של מנוע ניתוח הנתונים העסקי (SmartAdvisor)
export default function SmartAdvisor() {
  // שומרים האם חלון הצ'אט פתוח כרגע או ממוזער לכפתור צף
  const [isOpen, setIsOpen] = useState(false);
  // שומרים את היסטוריית ההודעות בחלון הצ'אט, כולל הודעת הפתיחה של המערכת
  const [messages, setMessages] = useState([
    { role: 'system', content: 'מערכת ניתוח הנתונים העסקית מוכנה. הזן שאילתה לניתוח שכר, תקציב או התייעלות משאבים.' }
  ]);
  // שומרים את הטקסט שהמשתמש מקליד כרגע בשדה השאלה
  const [input, setInput] = useState('');
  // שומרים האם המערכת מעבדת כרגע שאלה וממתינה לתשובה
  const [isLoading, setIsLoading] = useState(false);
  // יוצרים הפניה לסוף רשימת ההודעות כדי לגלול אוטומטית למטה בכל הודעה חדשה
  const messagesEndRef = useRef(null);

  // בכל פעם שנוספת הודעה חדשה לרשימה, גוללים חלק לתחתית הצ'אט
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // פונקציה שמטפלת בשליחת שאלה מהמשתמש למנוע הניתוח העסקי
  const handleSend = async (e) => {
    // מונעים ריענון של העמוד בעת שליחת הטופס
    e.preventDefault();
    // מסירים רווחים מיותרים מההתחלה והסוף של הטקסט
    const userMessage = input.trim();
    // אם השדה ריק לא שולחים כלום
    if (!userMessage) {
      return;
    }

    // מוסיפים את הודעת המשתמש להיסטוריית השיחה
    setMessages((prev) => [...prev, { role: 'user', content: userMessage }]);
    // מנקים את שדה הטקסט אחרי השליחה
    setInput('');
    // מפעילים את מצב הטעינה עד שתחזור תשובה
    setIsLoading(true);

    try {
      // קוראים את רשימת העובדים השמורה בדפדפן (או מערך ריק אם אין)
      const storedEmployeesText = localStorage.getItem('mock_employees_db') || '[]';
      // ממירים את המחרוזת מ-JSON למערך אמיתי
      const db = JSON.parse(storedEmployeesText);
      // משמרות לדוגמה לצורך חישוב תחזית התקציב החודשית
      const mockShifts = [
        { start: '2026-06-01T08:00', end: '2026-06-01T17:00' },
        { start: '2026-06-02T08:00', end: '2026-06-02T17:00' },
        { start: '2026-06-03T14:00', end: '2026-06-03T23:00' }
      ];

      // בונים את אובייקט ההקשר עם נתוני העובדים ותחזית השכר
      const contextData = {
        totalEmployees: db.length,
        employees: db,
        forecastedBudget: forecastMonthlyPayroll(mockShifts, 40)
      };

      // שולחים את השאלה והנתונים למנוע הניתוח וממתינים לתשובה
      const analysisResponse = await processHeuristicAnalysis(userMessage, contextData);
      // מוסיפים את תשובת המערכת להיסטוריית ההודעות
      setMessages((prev) => [...prev, { role: 'system', content: analysisResponse }]);
    } catch (error) {
      // במקרה של תקלה מדפיסים את השגיאה לקונסול
      console.error(error);
      // מציגים למשתמש הודעת שגיאה ידידותית בצ'אט
      setMessages((prev) => [...prev, { role: 'system', content: 'שגיאה: לא ניתן היה לבצע עיבוד נתונים בענן. נסה שוב.' }]);
    } finally {
      // בסיום התהליך (הצלחה או כישלון) מכבים את מצב הטעינה
      setIsLoading(false);
    }
  };

  // פונקציית אפקט מעבר עכבר על הכפתור הצף (הגדלה קלה וצל חזק יותר)
  const handleFloatingButtonMouseOver = (e) => {
    e.currentTarget.style.transform = 'scale(1.08)';
    e.currentTarget.style.boxShadow = '0 12px 30px rgba(14, 165, 233, 0.55)';
  };

  // פונקציית החזרת הכפתור הצף לגודל הרגיל כשהעכבר יוצא ממנו
  const handleFloatingButtonMouseOut = (e) => {
    e.currentTarget.style.transform = 'scale(1)';
    e.currentTarget.style.boxShadow = '0 8px 24px rgba(14, 165, 233, 0.45)';
  };

  // בודקים האם כפתור השליחה צריך להיות מושבת (בזמן טעינה או כשהקלט ריק)
  const isSendDisabled = isLoading || !input.trim();

  // מחזירים את הכפתור הצף או את חלון הצ'אט הפתוח
  return (
    <>
      {/* כפתור צף לפתיחת חלון הניתוח כשהוא סגור */}
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          title="מנוע ניתוח נתונים עסקי"
          style={{
            position: 'fixed', bottom: '90px', left: '20px', zIndex: 99999,
            width: '56px', height: '56px', borderRadius: '18px',
            background: 'linear-gradient(135deg, #0ea5e9, #2563eb)',
            color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 8px 24px rgba(14, 165, 233, 0.45)', cursor: 'pointer', border: 'none',
            transition: 'transform 0.2s, box-shadow 0.2s'
          }}
          onMouseOver={handleFloatingButtonMouseOver}
          onMouseOut={handleFloatingButtonMouseOut}
        >
          <Activity size={26} color="white" />
        </button>
      )}

      {/* חלון הצ'אט של מנוע הניתוח שמוצג כשהמשתמש פתח אותו */}
      {isOpen && (
        <div style={{
          position: 'fixed', bottom: '90px', left: '20px', zIndex: 99999,
          width: 'calc(100vw - 40px)', maxWidth: '360px', height: '520px', maxHeight: 'calc(100vh - 120px)',
          background: '#ffffff',
          borderRadius: '24px',
          boxShadow: '0 30px 60px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(0,0,0,0.05)',
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
          fontFamily: "'Rubik', sans-serif",
          border: '1px solid #e2e8f0'
        }}>

          {/* כותרת עליונה של חלון הצ'אט עם סטטוס חיבור וכפתור סגירה */}
          <div style={{
            padding: '1rem 1.25rem',
            background: '#f8fafc',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center'
          }}>
            {/* צד ימין של הכותרת: אייקון, שם המנוע וסטטוס */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              {/* אייקון פעילות בריבוע מעוגל כחול */}
              <div style={{
                width: 38, height: 38, borderRadius: '12px',
                background: 'linear-gradient(135deg, #0ea5e9, #2563eb)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(14, 165, 233, 0.3)'
              }}>
                <Activity size={20} color="white" />
              </div>
              {/* טקסט השם ואינדיקציה שמסד הנתונים מחובר */}
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0f172a' }}>מנוע ניתוח נתונים (Data Engine)</div>
                <div style={{ fontSize: '0.7rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
                  מסד נתונים מחובר
                </div>
              </div>
            </div>

            {/* כפתור סגירה שממזער חזרה לכפתור הצף */}
            <button
              onClick={() => setIsOpen(false)}
              style={{ background: 'transparent', border: 'none', color: '#94a3b8', width: 32, height: 32, borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
            >
              <X size={16} />
            </button>
          </div>

          {/* אזור גלילת ההודעות בין המשתמש לבין מנוע הניתוח */}
          <div style={{
            flex: 1, overflowY: 'auto', padding: '1rem',
            background: '#ffffff',
            display: 'flex', flexDirection: 'column', gap: '0.75rem'
          }}>
            {/* עוברים על כל הודעה ברשימה ומציגים אותה בבועה מתאימה */}
            {messages.map((msg, idx) => {
              // בודקים האם זו הודעה של המשתמש או תשובת מערכת כדי לבחור עיצוב ויישור
              const isUserMessage = msg.role === 'user';
              const bubbleRadius = isUserMessage ? '18px 18px 4px 18px' : '18px 18px 18px 4px';
              const bubbleBackground = isUserMessage ? '#f1f5f9' : 'white';
              const bubbleBorder = isUserMessage ? 'none' : '1px solid #e2e8f0';
              const bubbleAlign = isUserMessage ? 'flex-end' : 'flex-start';
              const bubbleShadow = isUserMessage ? 'none' : '0 2px 8px rgba(0,0,0,0.02)';

              return (
                <div key={idx} style={{
                  maxWidth: '85%',
                  padding: '0.75rem 1rem',
                  borderRadius: bubbleRadius,
                  background: bubbleBackground,
                  border: bubbleBorder,
                  color: '#0f172a',
                  alignSelf: bubbleAlign,
                  boxShadow: bubbleShadow
                }}>
                  {/* מציגים תווית "פלט מערכת" מעל תשובות המנוע (חוץ מהודעת הפתיחה) */}
                  {!isUserMessage && idx > 0 && (
                    <div style={{ fontSize: '0.65rem', color: '#64748b', marginBottom: '4px', fontWeight: 700 }}>פלט מערכת:</div>
                  )}
                  {/* תוכן ההודעה עצמה עם שמירה על ירידות שורה */}
                  <p style={{ fontSize: '0.82rem', lineHeight: 1.55, margin: 0, whiteSpace: 'pre-wrap', direction: 'rtl' }}>
                    {msg.content}
                  </p>
                </div>
              );
            })}

            {/* בועת טעינה שמופיעה בזמן שהמנוע מעבד את השאלה */}
            {isLoading && (
              <div style={{
                alignSelf: 'flex-start', padding: '0.75rem 1rem',
                background: 'white', borderRadius: '18px 18px 18px 4px',
                border: '1px solid #e2e8f0',
                display: 'flex', alignItems: 'center', gap: '0.5rem'
              }}>
                <Loader2 size={14} style={{ color: '#0ea5e9', animation: 'spin 1s linear infinite' }} />
                <span style={{ fontSize: '0.78rem', color: '#64748b' }}>מעבד נתונים...</span>
              </div>
            )}

            {/* אלמנט ריק בתחתית שמשמש עוגן לגלילה אוטומטית */}
            <div ref={messagesEndRef} />
          </div>

          {/* טופס הקלדת השאלה וכפתור השליחה בתחתית החלון */}
          <form
            onSubmit={handleSend}
            style={{
              padding: '0.85rem',
              background: '#f8fafc',
              borderTop: '1px solid #e2e8f0',
              display: 'flex', gap: '0.6rem', alignItems: 'center'
            }}
          >
            {/* שדה הטקסט להקלדת שאילתה למנוע */}
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="הזן פרמטרים לחישוב שכר/משמרות..."
              style={{
                flex: 1,
                background: 'white',
                border: '1px solid #cbd5e1',
                borderRadius: '14px',
                padding: '0.7rem 1rem',
                fontSize: '0.82rem',
                outline: 'none',
                color: '#0f172a',
                fontFamily: 'inherit'
              }}
              dir="rtl"
            />

            {/* כפתור השליחה שמעביר את הטקסט לעיבוד */}
            <button
              type="submit"
              disabled={isSendDisabled}
              style={{
                background: 'linear-gradient(135deg, #0ea5e9, #2563eb)',
                color: 'white', padding: '0.7rem',
                borderRadius: '12px', border: 'none',
                cursor: isSendDisabled ? 'not-allowed' : 'pointer',
                opacity: isSendDisabled ? 0.5 : 1,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Send size={16} style={{ transform: 'rotate(180deg)' }} />
            </button>
          </form>

        </div>
      )}
    </>
  );
}
