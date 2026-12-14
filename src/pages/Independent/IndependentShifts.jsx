// מייבאים את ריאקט ואת ההוקים לניהול סטייט וחישובים לפי החודש הנבחר
import React, { useState, useEffect } from 'react';
// מייבאים את הקונטקסט הראשי כדי לגשת למשמרות, לפעולות עליהן ולפרטי המשתמש
import { useAppContext } from '../../context/AppContext';
// מייבאים פונקציות עזר לתאריכים כדי לעבור בין חודשים ולבדוק לאיזה חודש שייכת כל משמרת
import { format, addMonths, subMonths, isSameMonth } from 'date-fns';
// מייבאים אייקונים לניווט חודשים, כפתורי פעולה ותגיות המשמרות
import { ChevronRight, ChevronLeft, Calendar, Clock, Trash2, Plus, X, MessageSquare } from 'lucide-react';
// מייבאים את מנוע חישוב השכר החודשי
import { calculateMonthly } from '../../utils/salaryCalculator';
// מייבאים את המעטפת של משתמש עצמאי שכוללת את סרגל הניווט התחתון
import IndependentLayout from '../../components/IndependentLayout';
// מייבאים את המפענח שהופך הודעת טקסט/וואטסאפ של סידור עבודה לרשימת משמרות
import { parseTextSchedule } from '../../utils/textScheduleParser';

// שמות ימי השבוע בעברית להצגה ברשימת המשמרות
const HEBREW_DAY_NAMES = ['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'שבת'];

// ערך ריק לחודש שאין בו משמרות
const EMPTY_MONTH_DATA = {
  totalGrossPay: "0.00",
  totalNetPay: "0.00",
  totalHours: "0.00",
  processedShifts: []
};

// עמוד ניהול והיסטוריית המשמרות של העובד העצמאי לפי חודשים (כולל הוספה ידנית, עריכה ויבוא מוואטסאפ)
export default function IndependentShifts() {
  // שולפים את המשמרות, פונקציות ההוספה/עריכה/מחיקה, ההגדרות והמשתמש מהקונטקסט
  const { shifts, addShift, editShift, deleteShift, settings, currentUser } = useAppContext();

  // שומרים את החודש שהמשתמש צופה בו כרגע (ברירת מחדל: החודש הנוכחי)
  const [currentMonth, setCurrentMonth] = useState(new Date());

  // שומרים את תוצאת חישוב השכר והמשמרות המעובדות עבור החודש הנבחר
  const [salaryData, setSalaryData] = useState(null);
  // מחלצים את תעריף השעה הבסיסי של המשתמש (ברירת מחדל 40 ש"ח)
  const baseRate = parseFloat(currentUser?.baseRate || settings?.baseRate || 40);

  // סטייטים עבור מודאל הוספת משמרת ידנית
  const [showAddModal, setShowAddModal] = useState(false);
  const [newStart, setNewStart] = useState('');
  const [newEnd, setNewEnd] = useState('');

  // סטייטים עבור מודאל עריכת משמרת קיימת
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingShiftId, setEditingShiftId] = useState(null);
  const [editStart, setEditStart] = useState('');
  const [editEnd, setEditEnd] = useState('');

  // סטייטים עבור מודאל יבוא משמרות מטקסט או הודעת וואטסאפ
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const [parsedPreview, setParsedPreview] = useState([]);

  // מחשבים מחדש את סיכום השעות והשכר בכל פעם שהמשמרות או החודש הנבחר משתנים
  useEffect(() => {
    // מסננים רק משמרות שהסתיימו ושייכות לחודש שהמשתמש בחר לצפות בו
    const completedShifts = (shifts || []).filter((shift) => {
      // מתעלמים ממשמרות פתוחות שעדיין רצות
      if (!shift.end || shift.isActive) {
        return false;
      }
      // בודקים האם תאריך ההתחלה של המשמרת נמצא בחודש הנבחר
      return isSameMonth(new Date(shift.start), currentMonth);
    });

    // אם אין משמרות בחודש הזה, מאפסים את התצוגה לערכי אפס
    if (completedShifts.length === 0) {
      setSalaryData(EMPTY_MONTH_DATA);
      return;
    }

    try {
      // מכינים את הפרמטרים האישיים של העובד לחישוב החודשי
      const receivesTravel = currentUser?.receivesTravel !== false;
      const taxCreditPoints = currentUser?.taxCreditPoints || 2.25;
      const employmentType = currentUser?.employmentType || 'hourly';
      const userContext = currentUser || {};

      // מריצים את מנוע השכר על המשמרות של החודש הנבחר
      const data = calculateMonthly(
        completedShifts,
        baseRate,
        receivesTravel,
        taxCreditPoints,
        employmentType,
        userContext
      );

      // ממיינים את המשמרות מהמאוחרת ביותר למוקדמת ביותר
      data.processedShifts.sort((a, b) => new Date(b.start) - new Date(a.start));
      // שומרים את הנתונים המחושבים בסטייט
      setSalaryData(data);
    } catch (err) {
      // במקרה של שגיאה מדפיסים לקונסול ומחזירים נתונים ריקים כדי לא להקריס את המסך
      console.error('Salary calc error:', err);
      setSalaryData(EMPTY_MONTH_DATA);
    }
  }, [shifts, currentMonth, baseRate, currentUser]);

  // פונקציה שפותחת את מודאל ההוספה הידנית עם ברירת מחדל של היום מ-08:00 עד 16:00
  const handleOpenManualAddModal = () => {
    const now = new Date();
    const dateStr = format(now, 'yyyy-MM-dd');
    setNewStart(`${dateStr}T08:00`);
    setNewEnd(`${dateStr}T16:00`);
    setShowAddModal(true);
  };

  // פונקציה ששומרת משמרת חדשה שהוזנה ידנית בטופס
  const handleManualAddSubmit = (e) => {
    // מונעים ריענון של העמוד
    e.preventDefault();
    // מוודאים שהמשתמש מילא גם שעת התחלה וגם שעת סיום
    if (!newStart || !newEnd) {
      alert('נא לבחור שעת התחלה ושעת סיום');
      return;
    }
    // ממירים ל-ISO ושומרים את המשמרת החדשה בקונטקסט
    const startISO = new Date(newStart).toISOString();
    const endISO = new Date(newEnd).toISOString();
    addShift(startISO, endISO);
    // סוגרים את המודאל לאחר השמירה
    setShowAddModal(false);
  };

  // פונקציה שרצה בכל הקלדה או הדבקה בתיבת יבוא הטקסט ומפענחת משמרות בזמן אמת
  const handleTextChange = (text) => {
    setImportText(text);
    const result = parseTextSchedule(text);
    setParsedPreview(result);
  };

  // פונקציה שמכניסה הודעת דוגמה לתיבת היבוא כדי שהמשתמש יראה איך הפורמט עובד
  const handleFillSampleImportText = () => {
    const sample = `20/08 08:00-16:00\n21/08 16:00-00:00\n22/08 09:00-17:00`;
    handleTextChange(sample);
  };

  // פונקציה שמוסיפה את כל המשמרות שזוהו מההודעה אחת-אחת ליומן
  const handleBatchImportSubmit = async (e) => {
    // מונעים ריענון עמוד
    e.preventDefault();
    // אם לא זוהו משמרות לא עושים כלום
    if (parsedPreview.length === 0) {
      return;
    }

    // שומרים את המשמרות בזו אחר זו כדי לא להעמיס בבת אחת על מסד הנתונים
    for (let i = 0; i < parsedPreview.length; i++) {
      const item = parsedPreview[i];
      await addShift(item.startISO, item.endISO);
    }

    // שומרים את הכמות שנוספה לצורך הודעת ההצלחה
    const addedCount = parsedPreview.length;
    // מאפסים את הטקסט, התצוגה המקדימה וסוגרים את המודאל
    setImportText('');
    setParsedPreview([]);
    setShowImportModal(false);
    alert(`נוספו ${addedCount} משמרות בהצלחה!`);
  };

  // פונקציה שפותחת את מודאל העריכה וממלאת בו את זמני המשמרת שנבחרה
  const openEditModal = (shift) => {
    // שומרים את המזהה של המשמרת שנערכת כרגע
    setEditingShiftId(shift.id);
    // ממירים את תאריך ההתחלה והסיום לאובייקטי Date
    const startDate = new Date(shift.start);
    const endDate = shift.end ? new Date(shift.end) : new Date();

    // מפרמטים את התאריכים לפורמט שמתאים לשדה datetime-local ב-HTML
    const startFormatted = format(startDate, "yyyy-MM-dd'T'HH:mm");
    const endFormatted = format(endDate, "yyyy-MM-dd'T'HH:mm");

    // מעדכנים את שדות המודאל ופותחים אותו
    setEditStart(startFormatted);
    setEditEnd(endFormatted);
    setShowEditModal(true);
  };

  // פונקציה ששומרת את השינויים שביצע המשתמש בעריכת משמרת
  const handleEditSubmit = (e) => {
    // מונעים ריענון עמוד
    e.preventDefault();
    // שולחים את הזמנים החדשים לעדכון המשמרת הקיימת
    editShift(editingShiftId, {
      start: new Date(editStart).toISOString(),
      end: new Date(editEnd).toISOString()
    });
    // סוגרים את מודאל העריכה
    setShowEditModal(false);
  };

  // פונקציה שמבקשת אישור מהמשתמש לפני מחיקת משמרת
  const handleDeleteShift = (shiftId) => {
    if (window.confirm('למחוק משמרת?')) {
      deleteShift(shiftId);
    }
  };

  // פונקציה שמעבירה את התצוגה לחודש הבא
  const nextMonth = () => {
    setCurrentMonth((prev) => addMonths(prev, 1));
  };

  // פונקציה שמעבירה את התצוגה לחודש הקודם
  const prevMonth = () => {
    setCurrentMonth((prev) => subMonths(prev, 1));
  };

  // מונעים מלחיצה בתוך תוכן המודאל לסגור אותו
  const stopModalPropagation = (e) => {
    e.stopPropagation();
  };

  // מספר המשמרות שהושלמו בחודש הנבחר
  const completedCount = salaryData?.processedShifts?.length || 0;
  // האם כפתור אישור היבוא מושבת (כשאין משמרות שזוהו בטקסט)
  const isImportDisabled = parsedPreview.length === 0;

  // מחזירים את עמוד המשמרות עטוף במעטפת המובייל של המשתמש העצמאי
  return (
    <IndependentLayout>
      {/* מיכל ראשי של תוכן העמוד */}
      <div style={{ padding: '1.5rem', fontFamily: "'Rubik', sans-serif", maxWidth: '600px', margin: '0 auto' }}>

        {/* סרגל ניווט בין חודשים (חודש קודם, שם החודש ומספר המשמרות, חודש הבא) */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'white', padding: '1rem', borderRadius: '16px', boxShadow: '0 4px 12px rgba(0,0,0,0.03)', marginBottom: '1.25rem' }}>
          {/* כפתור מעבר לחודש הקודם */}
          <button onClick={prevMonth} style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#475569' }}>
            <ChevronRight size={20} />
          </button>

          {/* שם החודש הנבחר וספירת המשמרות שבו */}
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>{format(currentMonth, 'MMMM yyyy')}</div>
            <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{completedCount} משמרות</div>
          </div>

          {/* כפתור מעבר לחודש הבא */}
          <button onClick={nextMonth} style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#475569' }}>
            <ChevronLeft size={20} />
          </button>
        </div>

        {/* כרטיסיית סיכום החודש: סך שעות וצפי שכר ברוטו */}
        <div style={{ background: 'linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%)', border: '1px solid #d1fae5', borderRadius: '16px', padding: '1.25rem', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          {/* צד ימין: סך שעות העבודה בחודש */}
          <div>
            <div style={{ fontSize: '0.8rem', color: '#059669', fontWeight: 700 }}>סה״כ שעות</div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#064e3b' }}>{salaryData?.totalHours || "0.00"} ש׳</div>
          </div>
          {/* קו הפרדה אנכי בין השעות לברוטו */}
          <div style={{ width: '1px', background: '#a7f3d0', alignSelf: 'stretch' }}></div>
          {/* צד שמאל: צפי השכר ברוטו לחודש */}
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontSize: '0.8rem', color: '#059669', fontWeight: 700 }}>צפי שכר ברוטו</div>
            <div style={{ fontSize: '1.3rem', fontWeight: 900, color: '#059669', fontFamily: "'Heebo', sans-serif" }}>₪{salaryData?.totalGrossPay || "0.00"}</div>
          </div>
        </div>

        {/* שורת כותרת פירוט המשמרות וכפתורי ההוספה (מטקסט או ידנית) */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Calendar size={18} color="#3b82f6" /> פירוט משמרות
          </h2>

          {/* כפתורי הפעולה להוספת משמרות */}
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {/* כפתור לפתיחת מודאל היבוא מטקסט / וואטסאפ */}
            <button
              onClick={() => setShowImportModal(true)}
              style={{ background: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0', borderRadius: '10px', padding: '0.5rem 0.6rem', fontSize: '0.8rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
            >
              <MessageSquare size={16} /> מטקסט
            </button>
            {/* כפתור לפתיחת מודאל הוספת משמרת ידנית */}
            <button
              onClick={handleOpenManualAddModal}
              style={{ background: '#3b82f6', color: 'white', border: 'none', borderRadius: '10px', padding: '0.5rem 0.85rem', fontSize: '0.8rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', boxShadow: '0 2px 8px rgba(59, 130, 246, 0.3)' }}
            >
              <Plus size={16} /> ידנית
            </button>
          </div>
        </div>

        {/* רשימת המשמרות של החודש (או מצב ריק אם אין משמרות) */}
        {completedCount === 0 ? (
          /* כרטיס מצב ריק כשאין משמרות בחודש שנבחר */
          <div style={{ textAlign: 'center', padding: '3rem 1rem', background: 'white', borderRadius: '20px', border: '1px dashed #cbd5e1', color: '#94a3b8' }}>
            <Calendar size={40} style={{ color: '#e2e8f0', marginBottom: '0.75rem' }} />
            <div style={{ fontWeight: 700, color: '#64748b' }}>אין משמרות בחודש זה</div>
            <div style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>הוסף משמרת ידנית כדי להתחיל לעקוב</div>
          </div>
        ) : (
          /* רשימת כרטיסיות המשמרות של החודש */
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {salaryData?.processedShifts?.map((shift) => {
              // מכינים בצורה נקייה את כל הפרטים להצגה בכרטיס המשמרת
              const shiftStartDate = new Date(shift.start);
              const dayName = HEBREW_DAY_NAMES[shiftStartDate.getDay()];
              const dateLabel = format(shiftStartDate, 'dd/MM/yyyy');
              const startTimeLabel = format(shiftStartDate, 'HH:mm');
              const endTimeLabel = shift.end ? format(new Date(shift.end), 'HH:mm') : '...';
              const iconBg = shift.isShabbat ? '#ede9fe' : '#eff6ff';
              const iconColor = shift.isShabbat ? '#7c3aed' : '#3b82f6';
              const shiftPayText = shift.finalShiftPay || (shift.totalPay ? shift.totalPay.toFixed(2) : '0');
              const shiftHoursText = parseFloat(shift.totalHours || 0).toFixed(1);
              const hasOT125 = parseFloat(shift.overtime125) > 0;
              const hasOT150 = parseFloat(shift.overtime150) > 0;
              const hasShabbat = shift.shabbatPayTotal > 0;
              const hasMixedShabbatAndRegular = shift.shabbatPayTotal > 0 && shift.regularPayTotal > 0;

              return (
                <div key={shift.id} style={{ background: 'white', borderRadius: '16px', padding: '1.1rem', border: '1px solid #f1f5f9', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
                  {/* החלק העליון של כרטיס המשמרת: תאריך ושעות מול שכר וכפתורי פעולה */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    {/* צד ימין: אייקון יומן, יום ותאריך ושעות התחלה-סיום */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{ width: 44, height: 44, borderRadius: '12px', background: iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center', color: iconColor }}>
                        <Calendar size={20} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: '0.95rem', color: '#1e293b' }}>
                          {dayName}, {dateLabel}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.3rem', marginTop: '0.1rem' }}>
                          <Clock size={12} />
                          {startTimeLabel} – {endTimeLabel}
                        </div>
                      </div>
                    </div>

                    {/* צד שמאל: סכום לתשלום, סך שעות וכפתורי עריכה ומחיקה */}
                    <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                      <div style={{ fontWeight: 900, fontSize: '1.1rem', fontFamily: "'Heebo', sans-serif", color: '#059669' }}>
                        ₪{shiftPayText}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600, marginBottom: '0.4rem' }}>
                        {shiftHoursText} שעות
                      </div>

                      {/* כפתורי עריכה ומחיקה של המשמרת */}
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button onClick={() => openEditModal(shift)} style={{ background: '#eff6ff', color: '#2563eb', border: 'none', borderRadius: '6px', padding: '0.3rem 0.6rem', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer' }}>ערוך</button>
                        <button onClick={() => handleDeleteShift(shift.id)} style={{ background: '#fef2f2', color: '#ef4444', border: 'none', borderRadius: '6px', padding: '0.3rem 0.6rem', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer' }}>
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* שורת תגיות צבעוניות לפירוט שעות נוספות, לילה ושבת */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginTop: '0.75rem' }}>
                    {hasOT125 && (
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '6px', background: '#fef3c7', color: '#b45309' }}>⚡ 125% ({parseFloat(shift.overtime125).toFixed(1)} ש')</span>
                    )}
                    {hasOT150 && (
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '6px', background: '#fee2e2', color: '#dc2626' }}>🔥 150% ({parseFloat(shift.overtime150).toFixed(1)} ש')</span>
                    )}
                    {shift.isNightShift && (
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '6px', background: '#e0e7ff', color: '#4338ca' }}>🌙 לילה</span>
                    )}
                    {hasShabbat && (
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '6px', background: '#ede9fe', color: '#6d28d9' }}>✡️ שבת (₪{parseFloat(shift.shabbatPayTotal).toFixed(0)})</span>
                    )}
                    {hasMixedShabbatAndRegular && (
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '6px', background: '#f1f5f9', color: '#475569' }}>רגיל (₪{parseFloat(shift.regularPayTotal).toFixed(0)})</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </div>

      {/* מודאל הוספת משמרת ידנית */}
      {showAddModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={() => setShowAddModal(false)}>
          <div style={{ background: 'white', borderRadius: '24px', padding: '1.75rem', width: '100%', maxWidth: '380px' }} onClick={stopModalPropagation}>
            {/* כותרת המודאל וכפתור סגירה */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#0f172a' }}>הוספת משמרת ידנית</div>
              <button onClick={() => setShowAddModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>
            {/* טופס בחירת שעת התחלה ושעת סיום */}
            <form onSubmit={handleManualAddSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>שעת התחלה</label>
                <input type="datetime-local" required value={newStart} onChange={(e) => setNewStart(e.target.value)} style={{ width: '100%', padding: '0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1' }} />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>שעת סיום</label>
                <input type="datetime-local" required value={newEnd} onChange={(e) => setNewEnd(e.target.value)} style={{ width: '100%', padding: '0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1' }} />
              </div>
              <button type="submit" style={{ padding: '0.8rem', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 800, marginTop: '0.5rem' }}>שמור משמרת</button>
            </form>
          </div>
        </div>
      )}

      {/* מודאל עריכת משמרת קיימת */}
      {showEditModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={() => setShowEditModal(false)}>
          <div style={{ background: 'white', borderRadius: '24px', padding: '1.75rem', width: '100%', maxWidth: '380px' }} onClick={stopModalPropagation}>
            {/* כותרת מודאל העריכה וכפתור סגירה */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#0f172a' }}>עריכת משמרת</div>
              <button onClick={() => setShowEditModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>
            {/* טופס עדכון זמני המשמרת */}
            <form onSubmit={handleEditSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>שעת התחלה</label>
                <input type="datetime-local" required value={editStart} onChange={(e) => setEditStart(e.target.value)} style={{ width: '100%', padding: '0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1' }} />
              </div>
              <div>
                <label style={{ fontSize: '0.8rem', fontWeight: 700 }}>שעת סיום</label>
                <input type="datetime-local" required value={editEnd} onChange={(e) => setEditEnd(e.target.value)} style={{ width: '100%', padding: '0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1' }} />
              </div>
              <button type="submit" style={{ padding: '0.8rem', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 800, marginTop: '0.5rem' }}>שמור שינויים</button>
            </form>
          </div>
        </div>
      )}

      {/* מודאל יבוא משמרות מהודעת וואטסאפ או טקסט חופשי */}
      {showImportModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={() => setShowImportModal(false)}>
          <div style={{ background: 'white', borderRadius: '24px', padding: '1.75rem', width: '100%', maxWidth: '420px', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }} onClick={stopModalPropagation}>
            {/* כותרת מודאל היבוא */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#059669', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <MessageSquare size={20} color="#059669" /> יבוא משמרות מוואטסאפ / טקסט
              </div>
              <button onClick={() => setShowImportModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={20} />
              </button>
            </div>

            {/* הסבר קצר על אופן הדבקת סידור העבודה */}
            <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.85rem', lineHeight: 1.4 }}>
              הדבק כאן סידור עבודה שקיבלת בוואטסאפ (או כל טקסט אחר), והמערכת תזהה את המשמרות ותוסיף אותן אוטומטית ליומן!
            </p>

            {/* טופס הדבקת הטקסט, תצוגה מקדימה ואישור היבוא */}
            <form onSubmit={handleBatchImportSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              {/* תיבת טקסט מרובת שורות להדבקת סידור העבודה */}
              <div>
                <textarea
                  rows={4}
                  value={importText}
                  onChange={(e) => handleTextChange(e.target.value)}
                  placeholder="הדבק הודעה כאן...&#10;לדוגמה:&#10;20/08 08:00-16:00&#10;21/08 16:00-00:00&#10;יום ראשון 8-16"
                  style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.88rem', fontFamily: 'inherit', resize: 'none' }}
                />
              </div>

              {/* כפתור למילוי הודעת דוגמה מוכנה לבדיקה מהירה */}
              <button
                type="button"
                onClick={handleFillSampleImportText}
                style={{ background: '#f0fdf4', color: '#047857', border: '1px dashed #6ee7b7', borderRadius: '8px', padding: '0.4rem', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', alignSelf: 'flex-start' }}
              >
                + הכנס דוגמה להודעה
              </button>

              {/* תצוגה מקדימה של המשמרות שהמפענח הצליח לזהות מהטקסט */}
              {parsedPreview.length > 0 && (
                <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: '12px', border: '1px solid #e2e8f0', maxHeight: '160px', overflowY: 'auto' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#334155', marginBottom: '0.4rem' }}>
                    זיהינו {parsedPreview.length} משמרות:
                  </div>
                  {parsedPreview.map((item, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#475569', background: 'white', padding: '0.4rem 0.6rem', borderRadius: '6px', marginBottom: '0.3rem', border: '1px solid #f1f5f9' }}>
                      <span style={{ fontWeight: 700 }}>{item.dateFormatted}</span>
                      <span>{item.startFormatted} - {item.endFormatted}</span>
                      <span style={{ fontWeight: 800, color: '#059669' }}>{item.totalHours} ש'</span>
                    </div>
                  ))}
                </div>
              )}

              {/* שורת כפתורי האישור והביטול של היבוא */}
              <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.5rem' }}>
                <button
                  type="submit"
                  disabled={isImportDisabled}
                  style={{ flex: 1, padding: '0.8rem', background: 'linear-gradient(135deg, #10b981, #059669)', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 800, fontSize: '0.9rem', cursor: isImportDisabled ? 'not-allowed' : 'pointer', opacity: isImportDisabled ? 0.6 : 1 }}
                >
                  אשר והוסף {parsedPreview.length} משמרות
                </button>
                <button type="button" onClick={() => setShowImportModal(false)} style={{ flex: 1, padding: '0.8rem', background: '#f1f5f9', color: '#64748b', border: 'none', borderRadius: '12px', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer' }}>
                  ביטול
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </IndependentLayout>
  );
}
