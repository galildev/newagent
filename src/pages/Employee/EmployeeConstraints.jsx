// ייבוא ריאקט והוקים לניהול סטייט וטעינת נתונים ראשונית
import React, { useState, useEffect } from 'react';
// ייבוא הוק ניווט כדי להחזיר משתמש לא מחובר לעמוד ההתחברות
import { useNavigate } from 'react-router-dom';
// ייבוא אייקונים לממשק הגשת האילוצים
import { CalendarClock, CheckCircle2, AlertCircle, Calendar, Send, Sun, Sunset, Moon, Loader2 } from 'lucide-react';
// ייבוא פונקציות פיירבייס לקריאת הגדרות מנהל ושמירת/שליפת אילוצי עובד
import { getAdminSettings, submitEmployeeConstraints, getEmployeeConstraints } from '../../services/firebaseService';
// ייבוא הקונטקסט הכללי כדי לזהות את המשתמש המחובר
import { useAppContext } from '../../context/AppContext';

// שמות ימי השבוע בעברית לפי האינדקס של JavaScript (0 = ראשון עד 6 = שבת)
const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

// פונקציית עזר שמחזירה את האייקון המתאים לסוג המשמרת (בוקר, צהריים או ערב/לילה)
function getShiftIcon(shiftId, isAvailable) {
  // צבע ירוק כשהעובד פנוי למשמרת, או אפור כשהוא לא פנוי
  const iconColor = isAvailable ? '#059669' : '#94a3b8';

  // מחזירים אייקון לפי מזהה המשמרת
  if (shiftId === 'morning') {
    return <Sun size={16} color={iconColor} />;
  } else if (shiftId === 'afternoon') {
    return <Sunset size={16} color={iconColor} />;
  } else {
    return <Moon size={16} color={iconColor} />;
  }
}

// קומפוננטת עמוד הגשת אילוצים שבועיים של העובד לשבוע הבא
export default function EmployeeConstraints() {
  // הוק למעבר בין דפים
  const navigate = useNavigate();
  // שולפים את המשתמש המחובר מהקונטקסט
  const { currentUser } = useAppContext();
  // שומרים את האימייל של העובד לשימוש בשאילתות פיירבייס
  const email = currentUser?.email;

  // הגדרות המשמרות וימי העבודה שהמנהל הגדיר לעסק
  const [shiftConfig, setShiftConfig] = useState(null);
  // מערך 7 התאריכים של השבוע הבא (ראשון עד שבת)
  const [weekDays, setWeekDays] = useState([]);
  // מפתח מזהה לשבוע הבא בפורמט YYYY-MM-DD (תאריך יום ראשון)
  const [weekKey, setWeekKey] = useState('');

  // מפת האילוצים של העובד: לכל יום יש אובייקט של משמרות ו-true/false האם פנוי
  const [constraints, setConstraints] = useState({});
  // האם העמוד עדיין בטעינת נתונים ראשונית
  const [loading, setLoading] = useState(true);
  // האם אנחנו כרגע באמצע שליחת האילוצים לשרת
  const [submitting, setSubmitting] = useState(false);
  // האם העובד כבר שלח אילוצים לשבוע זה
  const [submitted, setSubmitted] = useState(false);
  // האם עבר הדדליין והגשת האילוצים ננעלה
  const [isLocked, setIsLocked] = useState(false);
  // טקסט קריא של מועד הסגירה להצגה למשתמש
  const [deadlineStr, setDeadlineStr] = useState('');

  // טעינת תאריכי השבוע הבא, הגדרות המנהל ואילוצים קיימים בעליית העמוד
  useEffect(() => {
    // אם אין משתמש מחובר, מעבירים מיד למסך ההתחברות
    if (!email) {
      navigate('/login');
      return;
    }

    // פונקציה אסינכרונית לאתחול כל הנתונים של העמוד
    const initData = async () => {
      try {
        // מחשבים את תאריך יום ראשון של השבוע הבא
        const today = new Date();
        const currentDay = today.getDay();
        const daysUntilNextSunday = 7 - currentDay;
        const nextSunday = new Date(today);
        nextSunday.setDate(today.getDate() + daysUntilNextSunday);

        // יוצרים מפתח ייחודי לשבוע לפי תאריך יום ראשון ושומרים בסטייט
        const key = nextSunday.toISOString().split('T')[0];
        setWeekKey(key);

        // בונים מערך של כל 7 ימי השבוע הבא
        const daysArr = [];
        for (let i = 0; i < 7; i++) {
          const dayDate = new Date(nextSunday);
          dayDate.setDate(nextSunday.getDate() + i);
          daysArr.push(dayDate);
        }
        setWeekDays(daysArr);

        // שולפים במקביל את הגדרות המנהל ואת האילוצים שהעובד אולי כבר הגיש לשבוע הזה
        const [settings, existingData] = await Promise.all([
          getAdminSettings(),
          getEmployeeConstraints(email, key)
        ]);

        // אם קיימות הגדרות משמרות לעסק, מאתחלים את הטופס ואת מועד הנעילה
        if (settings.shiftConfig) {
          setShiftConfig(settings.shiftConfig);

          // אם העובד כבר הגיש אילוצים לשבוע הזה, טוענים אותם ומסמנים שכבר נשלחו
          if (existingData?.constraints) {
            setConstraints(existingData.constraints);
            setSubmitted(true);
          } else {
            // אחרת, מאתחלים את כל המשמרות הפעילות בימי העבודה כפנויות (ברירת מחדל)
            const initialConstraints = {};
            const workingDays = settings.shiftConfig.workingDays || [];

            for (let i = 0; i < workingDays.length; i++) {
              const dayIdx = workingDays[i];
              initialConstraints[dayIdx] = {};

              // לוקחים משמרות ספציפיות ליום הזה, ואם אין - משתמשים ברשימה הכללית
              const dailyList = settings.shiftConfig.dailyShifts?.[dayIdx];
              const types = dailyList || settings.shiftConfig.shiftTypes || [];

              for (let j = 0; j < types.length; j++) {
                const shiftType = types[j];
                if (shiftType.enabled) {
                  // מסמנים את המשמרת כפנויה כברירת מחדל
                  initialConstraints[dayIdx][shiftType.id] = true;
                }
              }
            }
            setConstraints(initialConstraints);
          }

          // מחשבים את מועד הסגירה (דדליין) להגשת אילוצים - ברירת מחדל יום חמישי ב-20:00
          let dDay = 4;
          if (settings.shiftConfig.deadlineDay !== undefined) {
            dDay = settings.shiftConfig.deadlineDay;
          }
          const dTime = settings.shiftConfig.deadlineTime || '20:00';

          // מחשבים את התאריך המדויק של הדדליין בשבוע הנוכחי (לפני יום ראשון הבא)
          const dlDate = new Date(nextSunday);
          dlDate.setDate(nextSunday.getDate() - 7 + dDay);
          const timeParts = dTime.split(':');
          const hours = parseInt(timeParts[0], 10);
          const minutes = parseInt(timeParts[1], 10);
          dlDate.setHours(hours, minutes, 0, 0);

          // אם הזמן הנוכחי כבר אחרי הדדליין, נועלים את העמוד לעריכה
          if (new Date() > dlDate) {
            setIsLocked(true);
          }

          // שומרים מחרוזת נוחה להצגה למשתמש של מועד הסגירה
          setDeadlineStr(`יום ${DAY_NAMES[dDay]} בשעה ${dTime}`);
        }
      } catch (error) {
        // מדפיסים שגיאה אם טעינת הנתונים נכשלה
        console.error('Error fetching data:', error);
      }

      // מסיימים את מצב הטעינה
      setLoading(false);
    };

    // מפעילים את טעינת הנתונים
    initData();
  }, [email, navigate]);

  // פונקציה שמחליפה מצב זמינות (פנוי / לא פנוי) עבור יום ומשמרת מסוימים
  const toggleAvailability = (dayIdx, shiftId) => {
    // אם ההגשה ננעלה, לא מאפשרים לשנות כלום
    if (isLocked) {
      return;
    }

    // מעדכנים את הסטייט בצורה בטוחה על בסיס הערך הקודם
    setConstraints((prev) => {
      const dayConstraints = prev[dayIdx] || {};
      let currentVal = true;
      if (dayConstraints[shiftId] !== undefined) {
        currentVal = dayConstraints[shiftId];
      }

      return {
        ...prev,
        [dayIdx]: {
          ...dayConstraints,
          [shiftId]: !currentVal
        }
      };
    });
  };

  // פונקציה ששולחת את האילוצים של העובד לפיירבייס
  const handleSubmit = async () => {
    // לא מאפשרים שליחה אם עבר הדדליין
    if (isLocked) {
      return;
    }

    // מפעילים אינדיקטור טעינה על הכפתור
    setSubmitting(true);
    try {
      // שומרים את האילוצים במסד הנתונים תחת האימייל ומפתח השבוע
      await submitEmployeeConstraints(email, weekKey, { constraints });

      // משהים מעט לתחושת שמירה חלקה ומציגים הודעת אישור
      setTimeout(() => {
        setSubmitting(false);
        setSubmitted(true);
      }, 800);
    } catch (e) {
      // במקרה של תקלה מדפיסים לקונסול ומציגים התראה לעובד
      console.error(e);
      setSubmitting(false);
      alert('שגיאה בשליחת אילוצים');
    }
  };

  // אם העמוד עדיין טוען, מציגים ספינר במרכז המסך
  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#f8fafc' }}>
        <Loader2 className="animate-spin text-blue-500" size={48} />
      </div>
    );
  }

  // מחשבים כמה ימי עבודה מוגדרים בעסק וכמה ימים העובד סימן
  const workingDaysCount = shiftConfig?.workingDays?.length || 0;
  const daysTouched = Object.keys(constraints).length;
  const progressPercent = workingDaysCount ? (daysTouched / workingDaysCount) * 100 : 0;

  // מרכיבים טקסט טווח תאריכים לשבוע הבא (למשל 12/4 - 18/4)
  let weekRangeText = '';
  if (weekDays[0] && weekDays[6]) {
    const startDay = `${weekDays[0].getDate()}/${weekDays[0].getMonth() + 1}`;
    const endDay = `${weekDays[6].getDate()}/${weekDays[6].getMonth() + 1}`;
    weekRangeText = `${startDay} - ${endDay}`;
  }

  // מחזירים את ממשק הגשת האילוצים
  return (
    <div style={{ padding: '1rem 1rem 6rem 1rem', maxWidth: '500px', margin: '0 auto', minHeight: '100vh', background: '#f8fafc' }}>

      {/* כרטיס כותרת עליון עם טווח התאריכים של השבוע הבא */}
      <div style={{ background: 'linear-gradient(135deg, #4f46e5, #3b82f6)', borderRadius: '24px', padding: '1.5rem', color: 'white', marginBottom: '1.5rem', boxShadow: '0 10px 25px rgba(59,130,246,0.3)', position: 'relative', overflow: 'hidden' }}>
        {/* עיגול דקורטיבי מטושטש ברקע הכותרת */}
        <div style={{ position: 'absolute', top: -20, right: -20, width: 100, height: 100, background: 'rgba(255,255,255,0.1)', borderRadius: '50%', filter: 'blur(20px)' }} />

        <h1 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: '0.25rem', position: 'relative' }}>הגשת אילוצים</h1>
        <p style={{ fontSize: '0.85rem', opacity: 0.9, position: 'relative' }}>מערכת שיבוץ AI לשבוע הבא</p>

        {/* פס הצגת טווח התאריכים של השבוע */}
        <div style={{ marginTop: '1.25rem', background: 'rgba(255,255,255,0.2)', padding: '0.75rem', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '0.5rem', backdropFilter: 'blur(10px)' }}>
          <Calendar size={18} />
          <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>
            {weekRangeText}
          </span>
        </div>
      </div>

      {/* באנר סטטוס: אדום אם הדדליין עבר וננעל, או ירוק אם האילוצים כבר נשלחו */}
      {isLocked ? (
        <div style={{ background: '#fef2f2', border: '2px solid #fecaca', borderRadius: '20px', padding: '1.5rem', textAlign: 'center', animation: 'slideUp 0.5s ease', marginBottom: '1.5rem' }}>
          <div style={{ width: 48, height: 48, background: '#ef4444', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem auto', boxShadow: '0 4px 15px rgba(239,68,68,0.3)' }}>
            <AlertCircle size={24} color="white" />
          </div>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#991b1b', marginBottom: '0.5rem' }}>הגשת אילוצים ננעלה</h2>
          <p style={{ color: '#b91c1c', fontSize: '0.9rem', lineHeight: 1.5 }}>
            מועד סגירת ההגשה היה ב{deadlineStr}. לא ניתן יותר לעדכן אילוצים לשבוע זה.
          </p>
        </div>
      ) : submitted && (
        <div style={{ background: '#ecfdf5', border: '2px solid #10b981', borderRadius: '20px', padding: '1.5rem', textAlign: 'center', animation: 'slideUp 0.5s ease', marginBottom: '1.5rem' }}>
          <div style={{ width: 48, height: 48, background: '#10b981', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 0.75rem auto', boxShadow: '0 4px 15px rgba(16,185,129,0.3)' }}>
            <CheckCircle2 size={24} color="white" />
          </div>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#065f46', marginBottom: '0.25rem' }}>האילוצים נשלחו!</h2>
          <p style={{ color: '#047857', fontSize: '0.85rem' }}>
            ניתן להמשיך לערוך עד מועד הסגירה ב{deadlineStr}.
          </p>
        </div>
      )}

      {/* אזור התקדמות שבועית והנחיה קצרה לעובד */}
      <div style={{ marginBottom: '1.5rem', padding: '0 0.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.85rem', fontWeight: 700, color: '#334155' }}>
          <span>התקדמות שבועית</span>
          <span style={{ color: '#3b82f6' }}>{workingDaysCount} ימי עבודה</span>
        </div>
        {/* פס התקדמות ויזואלי */}
        <div style={{ height: 8, background: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
          <div style={{ width: `100%`, height: '100%', background: 'linear-gradient(90deg, #3b82f6, #60a5fa)', borderRadius: '4px', transition: 'width 0.4s' }} />
        </div>
        <p style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.5rem', textAlign: 'center' }}>
          סמן אילו משמרות אתה יכול לעבוד. ברירת המחדל היא פנוי.
        </p>
      </div>

      {/* רשימת כרטיסי ימי השבוע לבחירת זמינות לכל משמרת */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {weekDays.map((date, idx) => {
          // בודקים האם היום הנוכחי הוא יום עבודה פעיל בעסק
          const isWorkingDay = shiftConfig?.workingDays?.includes(idx);
          // שולפים את המשמרות של היום הספציפי או ברירת המחדל של העסק
          const dayShifts = shiftConfig?.dailyShifts?.[idx] || shiftConfig?.shiftTypes || [];
          // משאירים רק משמרות שמופעלות בהגדרות
          const activeShifts = dayShifts.filter((st) => st.enabled);
          // מעצבים את התאריך בפורמט ישראלי קצר (יום/חודש)
          const formattedDate = date.toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' });

          // אם העסק סגור ביום הזה או שאין בו משמרות פעילות, מציגים כרטיס אפור "העסק סגור"
          if (!isWorkingDay || activeShifts.length === 0) {
            return (
              <div key={idx} style={{ background: '#f1f5f9', borderRadius: '16px', padding: '1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', opacity: 0.7 }}>
                <div>
                  <div style={{ fontWeight: 800, color: '#64748b', fontSize: '1rem' }}>{DAY_NAMES[idx]}</div>
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{formattedDate}</div>
                </div>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#94a3b8', background: '#e2e8f0', padding: '0.3rem 0.8rem', borderRadius: '8px' }}>
                  העסק סגור
                </div>
              </div>
            );
          }

          // לוקחים את האות הראשונה של שם היום עבור הריבוע הכחול
          const dayInitial = DAY_NAMES[idx].replace('׳', '').charAt(0);

          // מחזירים כרטיס יום פעיל עם כל המשמרות שניתן לסמן בו
          return (
            <div key={idx} style={{ background: 'white', borderRadius: '20px', padding: '1.25rem', boxShadow: '0 2px 10px rgba(0,0,0,0.03)', border: '1px solid #f1f5f9' }}>
              {/* כותרת הכרטיס: אות היום, שם היום והתאריך */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                <div style={{ width: 40, height: 40, borderRadius: '12px', background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#3b82f6', fontWeight: 800 }}>
                  {dayInitial}
                </div>
                <div>
                  <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '1.1rem' }}>{DAY_NAMES[idx]}</div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{formattedDate}</div>
                </div>
              </div>

              {/* רשימת כפתורי המשמרות ליום הזה */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {activeShifts.map((st) => {
                  // בודקים האם העובד מסומן כפנוי למשמרת הזו
                  const isAvailable = constraints[idx]?.[st.id] === true;

                  return (
                    <button
                      key={st.id}
                      onClick={() => toggleAvailability(idx, st.id)}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '0.85rem 1rem', borderRadius: '12px', cursor: 'pointer',
                        background: isAvailable ? '#ecfdf5' : '#f8fafc',
                        border: isAvailable ? '1px solid #10b981' : '1px solid #e2e8f0',
                        transition: 'all 0.2s',
                      }}
                    >
                      {/* צד ימין של הכפתור: אייקון המשמרת והשם שלה */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        {getShiftIcon(st.id, isAvailable)}
                        <span style={{ fontWeight: 700, fontSize: '0.9rem', color: isAvailable ? '#065f46' : '#64748b' }}>
                          {st.name}
                        </span>
                      </div>

                      {/* צד שמאל של הכפתור: טקסט פנוי/לא פנוי ותיבת סימון מעוצבת */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: isAvailable ? '#10b981' : '#94a3b8' }}>
                          {isAvailable ? 'פנוי' : 'לא פנוי'}
                        </span>
                        <div style={{
                          width: 24, height: 24, borderRadius: '6px',
                          background: isAvailable ? '#10b981' : '#f1f5f9',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          transition: 'all 0.2s'
                        }}>
                          {isAvailable && <CheckCircle2 size={16} color="white" />}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* כפתור שליחת האילוצים - מוצג רק כל עוד ההגשה לא ננעלה */}
      {!isLocked && (
        <button
          onClick={handleSubmit}
          disabled={submitting}
          style={{
            width: '100%', padding: '1.2rem', marginTop: '2rem', borderRadius: '16px', border: 'none',
            background: 'linear-gradient(135deg, #10b981, #059669)', color: 'white',
            fontWeight: 800, fontSize: '1.1rem', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
            boxShadow: '0 8px 25px rgba(16,185,129,0.4)', transition: 'transform 0.1s',
            opacity: submitting ? 0.7 : 1
          }}
        >
          {submitting ? (
            <Loader2 className="animate-spin" />
          ) : (
            <>
              <Send size={20} /> {submitted ? 'עדכן אילוצים מחדש' : 'שלח אילוצים למנהל'}
            </>
          )}
        </button>
      )}

      {/* אנימציית כניסה חלקה מלמטה לבאנרים */}
      <style>{`
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
