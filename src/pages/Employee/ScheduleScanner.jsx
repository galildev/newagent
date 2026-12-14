// ייבוא ריאקט והוק useState לניהול מצבי הלשוניות והטופס
import React, { useState } from 'react';
// ייבוא הקונטקסט כדי להוסיף משמרות דרך פונקציית addShift
import { useAppContext } from '../../context/AppContext';
// ייבוא אייקונים למצלמה, גלריה, סריקה והוספה ידנית
import { Camera, Image as ImageIcon, UploadCloud, CheckCircle, Zap, Plus, Clock } from 'lucide-react';
// ייבוא פונקציית פורמט תאריכים מספריית date-fns
import { format } from 'date-fns';

// קומפוננטת הוספת משמרות - מאפשרת הזנה ידנית או הדמיית סריקת AI של סידור עבודה
export default function ScheduleScanner() {
  // שולפים את פונקציית הוספת המשמרת מהקונטקסט הכללי
  const { addShift } = useAppContext();
  // שומרים איזו לשונית פעילה כרגע: 'manual' להזנה ידנית או 'ai' לסריקת תמונה
  const [activeTab, setActiveTab] = useState('manual');

  // סטייט שמציין האם סריקת ה-AI רצה כרגע
  const [scanning, setScanning] = useState(false);
  // סטייט ששומר את תוצאת הסריקה אחרי שהדמיית ה-AI מסתיימת
  const [result, setResult] = useState(null);

  // תאריך המשמרת בהזנה ידנית (ברירת מחדל: התאריך של היום)
  const [manualDate, setManualDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  // שעת התחלת המשמרת בהזנה ידנית
  const [manualStart, setManualStart] = useState('08:00');
  // שעת סיום המשמרת בהזנה ידנית
  const [manualEnd, setManualEnd] = useState('16:00');
  // דגל שמציג הודעת אישור לאחר הוספת משמרת ידנית
  const [added, setAdded] = useState(false);

  // פונקציה שמדמה סריקת OCR באמצעות AI של תמונת סידור עבודה
  const handleScan = () => {
    // מפעילים את אנימציית הסריקה
    setScanning(true);

    // מדמים זמן עיבוד של 2.5 שניות ואז מחזירים תוצאה לדוגמה
    setTimeout(() => {
      // מכבים את מצב הסריקה
      setScanning(false);
      // שומרים תוצאה מדומה להצגה על המסך
      setResult({
        detectedName: 'דני השועל',
        shiftsFound: 4,
        estimatedPay: '₪1,240'
      });

      // בונים מחרוזות התחלה וסיום להיום ומוסיפים משמרת אחת כהדמיה
      const todayStr = format(new Date(), 'yyyy-MM-dd');
      const mockStart = `${todayStr}T08:00`;
      const mockEnd = `${todayStr}T17:30`;
      addShift(mockStart, mockEnd);
    }, 2500);
  };

  // פונקציה ששולחת משמרת שהעובד הזין ידנית אל מסד הנתונים לאישור מנהל
  const handleManualAdd = async (e) => {
    // מונעים רענון של העמוד בעת שליחת הטופס
    e.preventDefault();
    // אם חסר תאריך או שעות, יוצאים מוקדם ולא שולחים
    if (!manualDate || !manualStart || !manualEnd) {
      return;
    }

    // מרכיבים מחרוזות תאריך ושעה תקינות בפורמט ISO חלקי
    const startStr = `${manualDate}T${manualStart}:00`;
    const endStr = `${manualDate}T${manualEnd}:00`;

    // שולפים את אימייל העובד המחובר מתוך localStorage
    const email = localStorage.getItem('employee_auth');
    if (!email) {
      return;
    }

    // טוענים דינמית את הפונקציה שמוסיפה משמרת ישירות למסד הנתונים
    const firebaseModule = await import('../../services/firebaseService');
    const addShiftToDb = firebaseModule.addShift;

    // בונים את אובייקט המשמרת עם סטטוס ממתין לאישור מנהל
    const shiftData = {
      start: startStr,
      end: endStr,
      employeeEmail: email,
      status: 'pending_approval',
      flagReason: 'הוזן ידנית על ידי העובד',
      createdAt: new Date().toISOString()
    };

    // שומרים את המשמרת בפיירבייס
    await addShiftToDb(shiftData);

    // מציגים הודעת הצלחה ל-3 שניות ואז מסתירים אותה
    setAdded(true);
    setTimeout(() => {
      setAdded(false);
    }, 3000);
  };

  // משתני עזר פשוטים לבדיקה איזו לשונית נבחרה כרגע
  const isManualTab = activeTab === 'manual';
  const isAiTab = activeTab === 'ai';

  // מחלקות CSS לכל אחד מכפתורי הלשוניות
  const manualTabClass = isManualTab
    ? 'flex-1 py-2 rounded-full font-bold text-sm transition-all bg-white shadow-sm text-primary'
    : 'flex-1 py-2 rounded-full font-bold text-sm transition-all text-secondary';

  const aiTabClass = isAiTab
    ? 'flex-1 py-2 rounded-full font-bold text-sm transition-all bg-white shadow-sm text-primary'
    : 'flex-1 py-2 rounded-full font-bold text-sm transition-all text-secondary';

  // מחזירים את ממשק עמוד הוספת המשמרות
  return (
    <div className="animate-slide-up" style={{ padding: '1.5rem', paddingBottom: '6rem' }}>
      {/* כותרת העמוד ותיאור קצר */}
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold mb-2">הוספת משמרות</h1>
        <p className="text-secondary text-sm">סרוק סידור עבודה או הזן משמרת ידנית לחישוב.</p>
      </div>

      {/* בורר לשוניות למעבר בין הזנה ידנית לסריקת AI */}
      <div className="flex justify-center mb-6 bg-gray-100 rounded-full p-1" style={{ background: 'rgba(255,255,255,0.5)', border: '1px solid var(--border-glass)' }}>
        {/* כפתור לשונית הזנה ידנית */}
        <button
          className={manualTabClass}
          onClick={() => setActiveTab('manual')}
          style={{ background: isManualTab ? 'white' : 'transparent' }}
        >
          הזנה ידנית
        </button>
        {/* כפתור לשונית סריקת AI */}
        <button
          className={aiTabClass}
          onClick={() => setActiveTab('ai')}
          style={{
            background: isAiTab ? 'white' : 'transparent',
            color: isAiTab ? 'var(--accent-primary)' : 'var(--text-secondary)'
          }}
        >
          <Zap size={14} className="inline mr-1" /> סריקת AI
        </button>
      </div>

      {/* תוכן לשונית ההזנה הידנית */}
      {isManualTab && (
        <div className="glass-panel" style={{ padding: '2rem' }}>
          {/* טופס להזנת תאריך ושעות משמרת */}
          <form onSubmit={handleManualAdd}>
            {/* שדה בחירת תאריך המשמרת */}
            <div className="mb-4">
              <label className="block font-bold text-sm mb-2">תאריך המשמרת</label>
              <input
                type="date"
                value={manualDate}
                onChange={(e) => setManualDate(e.target.value)}
                style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)', background: 'white' }}
                required
              />
            </div>

            {/* שורת שדות לשעת התחלה ושעת סיום */}
            <div className="flex gap-4 mb-6">
              {/* שדה שעת התחלה */}
              <div className="flex-1">
                <label className="block font-bold text-sm mb-2">שעת התחלה</label>
                <input
                  type="time"
                  value={manualStart}
                  onChange={(e) => setManualStart(e.target.value)}
                  style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)', background: 'white' }}
                  required
                />
              </div>
              {/* שדה שעת סיום */}
              <div className="flex-1">
                <label className="block font-bold text-sm mb-2">שעת סיום</label>
                <input
                  type="time"
                  value={manualEnd}
                  onChange={(e) => setManualEnd(e.target.value)}
                  style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)', background: 'white' }}
                  required
                />
              </div>
            </div>

            {/* כפתור שליחת המשמרת לאישור מנהל */}
            <button type="submit" className="btn-primary w-full text-lg py-3" style={{ padding: '1rem' }}>
              <Plus size={20} /> הוסף משמרת לחישוב
            </button>

            {/* הודעת אישור לאחר שהמשמרת נשלחה למנהל */}
            {added && (
              <div className="mt-4 text-center font-bold" style={{ color: '#d97706', background: '#fffbeb', padding: '0.75rem', borderRadius: '12px', border: '1px solid #fde68a', fontSize: '0.9rem' }}>
                ✅ המשמרת נשלחה לאישור מנהל. היא תיכנס לחישוב רק לאחר אישור.
              </div>
            )}
          </form>
        </div>
      )}

      {/* תוכן לשונית סריקת AI */}
      {isAiTab && (
        <>
          {/* מצב התחלתי: כפתורי מצלמה וגלריה לפני התחלת הסריקה */}
          {!result && !scanning && (
            <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center', borderStyle: 'dashed', borderWidth: '2px', borderColor: 'var(--accent-primary)' }}>
              {/* כפתורי בחירת מקור התמונה */}
              <div className="flex justify-center gap-4 mb-6">
                {/* כפתור פתיחת מצלמה לסריקה */}
                <button className="btn-primary flex-col" style={{ padding: '1.5rem', width: '100px', height: '100px' }} onClick={handleScan}>
                  <Camera size={32} />
                  <span style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>מצלמה</span>
                </button>
                {/* כפתור בחירת תמונה מהגלריה */}
                <button className="btn-secondary flex-col" style={{ padding: '1.5rem', width: '100px', height: '100px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-primary)' }} onClick={handleScan}>
                  <ImageIcon size={32} />
                  <span style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>גלריה</span>
                </button>
              </div>
              <p className="text-xs text-secondary">סרוק ותן ל-AI למשוך הכל ישר ללוח הבקרה.</p>
            </div>
          )}

          {/* מצב טעינה: מוצג בזמן שה-AI מפענח את התמונה */}
          {scanning && (
            <div className="glass-panel pulse-animation" style={{ padding: '3rem 2rem', textAlign: 'center' }}>
              <UploadCloud size={48} color="var(--accent-primary)" style={{ margin: '0 auto 1.5rem auto' }} className="animate-bounce" />
              <h2 className="font-bold text-lg mb-2">מפענח תמונה...</h2>

              {/* פס התקדמות מונפש */}
              <div style={{ width: '100%', height: '6px', background: '#e2e8f0', borderRadius: '4px', marginTop: '2rem', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: '50%', background: 'var(--accent-primary)', borderRadius: '4px', animation: 'progress 2.5s ease-in-out forwards' }}></div>
              </div>
            </div>
          )}

          {/* מצב תוצאה: מוצג אחרי שהסריקה הסתיימה בהצלחה */}
          {result && (
            <div className="glass-panel animate-slide-up" style={{ padding: '2rem', textAlign: 'center' }}>
              <CheckCircle size={48} color="var(--accent-secondary)" style={{ margin: '0 auto 1.5rem auto' }} />
              <h2 className="font-bold text-xl mb-4">הסריקה הושלמה!</h2>

              {/* תיבת סיכום הנתונים שזוהו בסריקה */}
              <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: 'var(--radius-md)', textAlign: 'right', marginBottom: '1.5rem' }}>
                <p className="text-sm mb-2"><span className="text-secondary">שם שזוהה:</span> <span className="font-bold">{result.detectedName}</span></p>
                <p className="text-sm mb-2"><span className="text-secondary">משמרות שנוספו:</span> <span className="font-bold">משמרת 1 (הדמיה)</span></p>
              </div>

              {/* כפתור לאיפוס התוצאה ולביצוע סריקה נוספת */}
              <button className="btn-primary w-full" onClick={() => setResult(null)}>
                סרוק עוד
              </button>
            </div>
          )}
        </>
      )}

      {/* אנימציות CSS מקומיות לפס ההתקדמות ולאייקון הקופץ */}
      <style>{`
        @keyframes progress {
          0% { width: 0%; }
          50% { width: 70%; }
          100% { width: 100%; }
        }
        .animate-bounce {
          animation: bounce 1s infinite alternate;
        }
        @keyframes bounce {
          from { transform: translateY(0px); }
          to { transform: translateY(-10px); }
        }
      `}</style>
    </div>
  );
}
