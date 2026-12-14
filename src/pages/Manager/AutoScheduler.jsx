// מייבאים את ריאקט ואת ההוקים לניהול מצב וטעינה ראשונית
import React, { useState, useEffect } from 'react';
// מייבאים את הניווט כדי להעביר את המנהל ללוח המשמרות אחרי הפרסום
import { useNavigate } from 'react-router-dom';
// מייבאים אייקונים לשימוש בממשק השיבוץ החכם
import { CalendarDays, Wand2, Users, FileCheck2, AlertTriangle, Check, CheckCircle2, Save, ExternalLink } from 'lucide-react';
// מייבאים פונקציות לשליפת נתונים ושמירת משמרות מפיירבייס
import { getAllEmployees, getAdminSettings, getAllConstraintsForWeek, addShift } from '../../services/firebaseService';

// רשימת שמות ימי השבוע בעברית לפי האינדקס של אובייקט Date
const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

// פונקציית עזר שהופכת אובייקט תאריך למחרוזת בפורמט YYYY-MM-DD
function formatDateKey(dateObj) {
  // שולפים את השנה המלאה
  const year = dateObj.getFullYear();
  // שולפים את החודש ומוסיפים 1 כי חודשים מתחילים מאפס, עם אפס מוביל
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  // שולפים את היום בחודש עם אפס מוביל
  const day = String(dateObj.getDate()).padStart(2, '0');
  // מחזירים את התאריך המחובר במקפים
  return `${year}-${month}-${day}`;
}

// קומפוננטת השיבוץ האוטומטי החכם לשבוע הבא
export default function AutoScheduler() {
  // מאפשרים מעבר בין עמודים במערכת
  const navigate = useNavigate();
  // רשימת העובדים הפעילים שאפשר לשבץ
  const [employees, setEmployees] = useState([]);
  // הגדרות מבנה המשמרות וימי העבודה של העסק
  const [shiftConfig, setShiftConfig] = useState(null);
  // כל האילוצים שהעובדים הגישו לשבוע הבא
  const [allConstraints, setAllConstraints] = useState([]);
  // מפתח השבוע הבא (תאריך יום ראשון הבא)
  const [weekKey, setWeekKey] = useState('');
  // מערך של 7 תאריכים המייצגים את ימי השבוע הבא
  const [weekDays, setWeekDays] = useState([]);
  // מצב טעינה ראשונית של הנתונים מהענן
  const [loading, setLoading] = useState(true);

  // מצב שמציין האם האלגוריתם כרגע מחשב שיבוץ
  const [generating, setGenerating] = useState(false);
  // התוצאה של הסידור האוטומטי שנוצר
  const [generatedSchedule, setGeneratedSchedule] = useState(null);
  // מצב שמציין האם הסידור כרגע נשמר ומתפרסם ללוח
  const [publishing, setPublishing] = useState(false);

  // טעינת כל הנתונים הנדרשים כשהעמוד נפתח
  useEffect(() => {
    // פונקציה אסינכרונית שמושכת עובדים, הגדרות ואילוצים
    const fetchData = async () => {
      try {
        // לוקחים את התאריך של היום
        const today = new Date();
        // בודקים איזה יום בשבוע היום (0 = ראשון עד 6 = שבת)
        const currentDay = today.getDay();
        // מחשבים כמה ימים נשארו עד יום ראשון הבא
        const daysUntilNextSunday = 7 - currentDay;
        // יוצרים אובייקט תאריך ליום ראשון הבא
        const nextSunday = new Date(today);
        // מזיזים את התאריך קדימה ליום ראשון הבא
        nextSunday.setDate(today.getDate() + daysUntilNextSunday);

        // בונים את מפתח השבוע לשליפת האילוצים מהמסד
        const key = formatDateKey(nextSunday);
        // שומרים את מפתח השבוע בסטייט
        setWeekKey(key);

        // בונים מערך של כל 7 הימים של השבוע הבא
        const daysArr = [];
        for (let i = 0; i < 7; i++) {
          // משכפלים את יום ראשון ומוסיפים i ימים
          const dayDate = new Date(nextSunday);
          dayDate.setDate(nextSunday.getDate() + i);
          // דוחפים את היום למערך
          daysArr.push(dayDate);
        }
        // שומרים את מערך הימים בסטייט
        setWeekDays(daysArr);

        // טוענים במקביל את העובדים, הגדרות העסק והאילוצים של אותו שבוע
        const [empsData, settingsData, constraintsData] = await Promise.all([
          getAllEmployees(),
          getAdminSettings(),
          getAllConstraintsForWeek(key)
        ]);

        // מסננים החוצה את המנכ"ל כי הוא לא משתבץ למשמרות
        const schedulableEmployees = empsData.filter(e => e.role !== 'ceo');
        // שומרים את העובדים הרלוונטיים לשיבוץ
        setEmployees(schedulableEmployees);
        // אם קיימות הגדרות משמרות בענן שומרים אותן
        if (settingsData.shiftConfig) {
          setShiftConfig(settingsData.shiftConfig);
        }
        // שומרים את רשימת האילוצים שהוגשו
        setAllConstraints(constraintsData);
      } catch (err) {
        // מדפיסים שגיאה ללוג במקרה של תקלה בשליפה
        console.error('Error fetching data for scheduler:', err);
      }
      // מסיימים את מצב הטעינה
      setLoading(false);
    };
    // מפעילים את טעינת הנתונים
    fetchData();
  }, []);

  // פונקציה שמריצה את אלגוריתם השיבוץ האוטומטי
  const handleGenerate = () => {
    // מפעילים את אנימציית החישוב
    setGenerating(true);
    // מאפסים סידור קודם אם היה
    setGeneratedSchedule(null);

    // מדמים זמן חישוב של מודל חכם ומריצים את הלוגיקה
    setTimeout(() => {
      // מערך שיחזיק את כל המשמרות המשובצות
      const schedule = [];
      // מילון שסופר כמה משמרות כל עובד קיבל כדי לשמור על הוגנות
      const employeeShiftsCount = {};
      for (let i = 0; i < employees.length; i++) {
        // מאפסים את המונה לכל עובד לפי האימייל שלו
        employeeShiftsCount[employees[i].email] = 0;
      }

      // ממפים את האילוצים לפי אימייל של עובד לגישה מהירה
      const constraintsMap = {};
      for (let i = 0; i < allConstraints.length; i++) {
        const constraintDoc = allConstraints[i];
        constraintsMap[constraintDoc.employeeEmail] = constraintDoc.constraints;
      }

      // שולפים את רשימת ימי העבודה מהגדרות העסק
      let workingDays = [];
      if (shiftConfig && shiftConfig.workingDays) {
        workingDays = shiftConfig.workingDays;
      }

      // עוברים על כל יום פעילות בשבוע
      for (let dIdx = 0; dIdx < workingDays.length; dIdx++) {
        // האינדקס של היום בשבוע (0-6)
        const dayIdx = workingDays[dIdx];
        // שולפים את סוגי המשמרות לאותו יום (או ברירת מחדל כללית)
        let types = [];
        if (shiftConfig && shiftConfig.dailyShifts && shiftConfig.dailyShifts[dayIdx]) {
          types = shiftConfig.dailyShifts[dayIdx];
        } else if (shiftConfig && shiftConfig.shiftTypes) {
          types = shiftConfig.shiftTypes;
        }

        // מסננים רק משמרות שמופעלות ביום הזה
        const activeTypes = types.filter(t => t.enabled);

        // שולפים את התאריך המלא של היום הנוכחי בשבוע הבא
        const currentDate = weekDays[dayIdx];
        // ממירים את התאריך למחרוזת YYYY-MM-DD
        const currentDateStr = formatDateKey(currentDate);

        // עוברים על כל משמרת פעילה באותו יום
        for (let tIdx = 0; tIdx < activeTypes.length; tIdx++) {
          const st = activeTypes[tIdx];

          // מוצאים את כל העובדים שפנויים למשמרת הזו לפי האילוצים שלהם
          const availableEmps = employees.filter(emp => {
            const empConstraints = constraintsMap[emp.email];
            // אם העובד הגיש אילוצים ליום הזה בודקים אם סימן פנוי
            if (empConstraints && empConstraints[dayIdx]) {
              return empConstraints[dayIdx][st.id] === true;
            }
            // אם העובד לא הגיש אילוצים כלל, מניחים שהוא פנוי כברירת מחדל
            return true;
          });

          // ממשיכים לשבץ רק אם יש עובדים פנויים
          if (availableEmps.length > 0) {
            // בודקים כמה עובדים שעתיים נדרשים למשמרת (ברירת מחדל 2)
            let reqHourly = 2;
            if (st.requiredHourly !== undefined) {
              reqHourly = st.requiredHourly;
            }
            // בודקים כמה עובדים גלובליים נדרשים למשמרת (ברירת מחדל 1)
            let reqGlobal = 1;
            if (st.requiredGlobal !== undefined) {
              reqGlobal = st.requiredGlobal;
            }

            // מפרידים את העובדים הפנויים לשעתיים מול גלובליים
            const hourlyEmps = [];
            const globalEmps = [];
            for (let eIdx = 0; eIdx < availableEmps.length; eIdx++) {
              const emp = availableEmps[eIdx];
              const isGlobal = emp.employmentType && emp.employmentType.startsWith('global');
              if (isGlobal) {
                globalEmps.push(emp);
              } else if (emp.employmentType === 'hourly' || emp.employmentType !== 'temporary') {
                hourlyEmps.push(emp);
              }
            }

            // פונקציית מיון: קודם מי שיש לו הכי מעט משמרות, ואם שווה אז לפי דירוג גבוה יותר
            const sortEmps = (empsList) => {
              return empsList.sort((a, b) => {
                const aCount = employeeShiftsCount[a.email];
                const bCount = employeeShiftsCount[b.email];
                if (aCount !== bCount) {
                  return aCount - bCount;
                }
                const aRating = a.rating || 5;
                const bRating = b.rating || 5;
                return bRating - aRating;
              });
            };

            // ממיינים את שתי הקבוצות לפי סדר העדיפויות
            sortEmps(hourlyEmps);
            sortEmps(globalEmps);

            // בוחרים את העובדים השעתיים והגלובליים לפי התקן הנדרש
            const selectedEmps = [];
            for (let i = 0; i < reqHourly && i < hourlyEmps.length; i++) {
              selectedEmps.push(hourlyEmps[i]);
            }
            for (let i = 0; i < reqGlobal && i < globalEmps.length; i++) {
              selectedEmps.push(globalEmps[i]);
            }

            // מוסיפים כל עובד שנבחר למערך הסידור ומעדכנים את ספירת המשמרות שלו
            for (let sIdx = 0; sIdx < selectedEmps.length; sIdx++) {
              const selectedEmp = selectedEmps[sIdx];
              employeeShiftsCount[selectedEmp.email] = employeeShiftsCount[selectedEmp.email] + 1;

              // בונים את מחרוזות זמן ההתחלה והסיום של המשמרת
              const startStr = `${currentDateStr}T${st.startTime}:00`;
              const endStr = `${currentDateStr}T${st.endTime}:00`;

              // דוחפים את אובייקט המשמרת לרשימת הסידור
              schedule.push({
                employeeEmail: selectedEmp.email,
                employeeName: selectedEmp.name,
                dayIdx,
                shiftType: st.id,
                shiftName: st.name,
                color: st.color,
                start: startStr,
                end: endStr,
                status: 'approved',
                totalPay: 0,
                totalHours: 0
              });
            }
          }
        }
      }

      // שומרים את הסידור שנוצר ומפסיקים את אנימציית הטעינה
      setGeneratedSchedule(schedule);
      setGenerating(false);
    }, 2500);
  };

  // פונקציה שמפרסמת את כל המשמרות שנוצרו ישירות לפיירבייס
  const handlePublish = async () => {
    // אם אין משמרות בסידור לא עושים כלום
    if (!generatedSchedule || generatedSchedule.length === 0) return;
    // מפעילים מצב פרסום כדי למנוע לחיצות כפולות
    setPublishing(true);
    try {
      // מכינים מערך הבטחות לשמירת כל המשמרות במסד הנתונים
      const promises = generatedSchedule.map(shiftData => {
        // מפרידים את שדות התצוגה ושומרים רק את מה שצריך במסד הנתונים
        const { employeeName, dayIdx, shiftType, shiftName, color, ...dbShift } = shiftData;
        return addShift(dbShift);
      });
      // מחכים שכל המשמרות יישמרו בענן
      await Promise.all(promises);
      // מודיעים למנהל שהפרסום הצליח
      alert('הסידור פורסם בהצלחה!');
      // מעבירים את המנהל ללוח המשמרות לצפייה בתוצאה
      navigate('/manager/calendar');
    } catch (e) {
      // מדפיסים שגיאה ומציגים הודעה למשתמש
      console.error(e);
      alert('שגיאה בפרסום הסידור.');
      setPublishing(false);
    }
  };

  // תצוגת טעינה בזמן שהנתונים נמשכים מהשרת
  if (loading) {
    return <div style={{ padding: '3rem', textAlign: 'center' }}>טוען נתונים...</div>;
  }

  // חישוב כמות העובדים שהגישו אילוצים מתוך סך העובדים
  const submittedCount = allConstraints.length;
  const totalEmps = employees.length;

  // חישוב כותרת תאריך תחילת השבוע הבא
  let nextWeekStartLabel = '';
  if (weekDays[0]) {
    nextWeekStartLabel = `${weekDays[0].getDate()}/${weekDays[0].getMonth() + 1}`;
  }

  // חישוב כמות ימי הפעילות המוגדרים לעסק
  let workingDaysCount = 0;
  if (shiftConfig && shiftConfig.workingDays) {
    workingDaysCount = shiftConfig.workingDays.length;
  }

  // יצירת עותק ממוין של הסידור לפי יום בשבוע וסוג משמרת לצורך הצגה בטבלה
  let sortedSchedule = [];
  if (generatedSchedule) {
    sortedSchedule = [...generatedSchedule].sort((a, b) => {
      if (a.dayIdx !== b.dayIdx) {
        return a.dayIdx - b.dayIdx;
      }
      return a.shiftType.localeCompare(b.shiftType);
    });
  }

  return (
    <div className="animate-slide-up" style={{ paddingBottom: '3rem' }}>
      {/* כותרת העמוד וכפתור הפעלת מודל השיבוץ */}
      <div className="flex justify-between items-center mb-8">
        {/* כותרת ותיאור קצר של עמוד השיבוץ החכם */}
        <div>
          <h1 className="text-3xl font-bold mb-2">שיבוץ חכם (AI Scheduler)</h1>
          <p className="text-secondary">מחולל המשמרות החכם לשבוע הבא: מתחשב באילוצים, דירוגי עובדים והוגנות.</p>
        </div>
        {/* מציגים את כפתור ההפעלה רק כשלא באמצע חישוב ואין סידור מוכן */}
        {!generating && !generatedSchedule && (
          <button
            className="btn-primary"
            onClick={handleGenerate}
            style={{ padding: '0.75rem 2rem', fontSize: '1.1rem', background: 'linear-gradient(135deg, #8b5cf6, #6366f1)', boxShadow: '0 4px 15px rgba(99, 102, 241, 0.4)' }}
          >
            <Wand2 size={20} /> הפעל מודל שיבוץ AI
          </button>
        )}
      </div>

      {/* לוח האילוצים של הצוות לפני הפעלת השיבוץ */}
      {!generating && !generatedSchedule && (
        <>
          {/* כרטיס ראשי המרכז את סיכום האילוצים וטבלת הזמינות */}
          <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem' }}>
            {/* כותרת הלוח עם תאריך תחילת השבוע הבא */}
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
              <CalendarDays className="text-blue-500" /> לוח אילוצים קבוצתי לשבוע הבא ({nextWeekStartLabel})
            </h2>

            {/* שורת כרטיסיות סטטיסטיקה מהירות */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
              {/* כרטיסיית כמות עובדים שהגישו אילוצים */}
              <div style={{ background: '#f8fafc', padding: '1.5rem', borderRadius: '16px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#3b82f6', lineHeight: 1 }}>{submittedCount} / {totalEmps}</div>
                <div style={{ color: '#64748b', fontSize: '0.9rem', marginTop: '0.5rem', fontWeight: 600 }}>עובדים הגישו אילוצים</div>
              </div>
              {/* כרטיסיית כמות ימי פעילות בשבוע */}
              <div style={{ background: '#f8fafc', padding: '1.5rem', borderRadius: '16px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#10b981', lineHeight: 1 }}>{workingDaysCount}</div>
                <div style={{ color: '#64748b', fontSize: '0.9rem', marginTop: '0.5rem', fontWeight: 600 }}>ימי פעילות בשבוע</div>
              </div>
            </div>

            {/* טבלת פירוט אילוצים לכל עובד ולכל יום בשבוע */}
            <div style={{ overflowX: 'auto' }}>
              {/* כותרת משנית לטבלה */}
              <h3 className="font-bold text-sm mb-3 text-secondary">פירוט אילוצים לפי עובד ויום:</h3>
              {/* הטבלה עצמה עם עמודת עובד ו-7 עמודות לימי השבוע */}
              <table className="w-full" style={{ textAlign: 'right', borderCollapse: 'collapse', minWidth: '900px' }}>
                {/* שורת הכותרות של הטבלה */}
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid var(--border-glass)' }}>
                    <th style={{ padding: '1rem', width: '150px' }}>עובד</th>
                    {/* עוברים על ימי השבוע הבא ומציגים שם יום ותאריך */}
                    {weekDays.map((d, i) => (
                      <th key={i} style={{ padding: '0.5rem', textAlign: 'center' }}>
                        {DAY_NAMES[i]}<br /><span style={{ fontSize: '0.7rem', color: '#64748b' }}>{d.getDate()}/{d.getMonth() + 1}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                {/* גוף הטבלה - שורה לכל עובד */}
                <tbody>
                  {employees.map(emp => {
                    // מחפשים את מסמך האילוצים של העובד הנוכחי
                    const cDoc = allConstraints.find(c => c.employeeEmail === emp.email);
                    // שולפים את מפת האילוצים אם קיימת
                    const empConstraints = cDoc ? cDoc.constraints : null;
                    // צובעים שורה באדום עדין אם העובד עדיין לא הגיש אילוצים
                    const rowBackground = cDoc ? 'transparent' : '#fef2f2';

                    return (
                      <tr key={emp.email} style={{ borderBottom: '1px solid var(--border-glass)', background: rowBackground }}>
                        {/* תא פרטי העובד: שם, דירוג וסטטוס הגשה */}
                        <td style={{ padding: '1rem' }}>
                          <div style={{ fontWeight: 700 }}>{emp.name}</div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>דירוג: {emp.rating || 5}</div>
                          {/* התראה קטנה אם העובד לא הגיש אילוצים */}
                          {!cDoc && <div style={{ fontSize: '0.7rem', color: '#ef4444', marginTop: '0.2rem', fontWeight: 600 }}>לא הגיש אילוצים</div>}
                        </td>
                        {/* אם לא הוגשו אילוצים מציגים הודעה על פני כל הימים, אחרת מפרטים יום-יום */}
                        {!cDoc ? (
                          <td colSpan={weekDays.length} style={{ padding: '1rem', textAlign: 'center', color: '#ef4444', fontWeight: 600, fontSize: '0.9rem' }}>
                            לא נשלחו אילוצים עדיין
                          </td>
                        ) : (
                          weekDays.map((d, dayIdx) => {
                            // בודקים אם היום הזה מוגדר כיום עבודה פעיל
                            const isWorkingDay = shiftConfig && shiftConfig.workingDays && shiftConfig.workingDays.includes(dayIdx);
                            // אם העסק סגור ביום הזה מציגים תא אפור
                            if (!isWorkingDay) {
                              return (
                                <td key={dayIdx} style={{ padding: '0.5rem', textAlign: 'center', background: '#f1f5f9', color: '#94a3b8', fontSize: '0.75rem' }}>
                                  סגור
                                </td>
                              );
                            }

                            // שולפים את המשמרות שהוגדרו ליום הזה
                            let dayShifts = [];
                            if (shiftConfig && shiftConfig.dailyShifts && shiftConfig.dailyShifts[dayIdx]) {
                              dayShifts = shiftConfig.dailyShifts[dayIdx];
                            } else if (shiftConfig && shiftConfig.shiftTypes) {
                              dayShifts = shiftConfig.shiftTypes;
                            }
                            // מסננים רק משמרות פעילות
                            const activeTypes = dayShifts.filter(st => st.enabled);

                            // אם אין משמרות מופעלות באותו יום מציגים הודעה מתאימה
                            if (activeTypes.length === 0) {
                              return (
                                <td key={dayIdx} style={{ padding: '0.5rem', textAlign: 'center', background: '#f1f5f9', color: '#94a3b8', fontSize: '0.75rem' }}>
                                  אין משמרות
                                </td>
                              );
                            }

                            return (
                              <td key={dayIdx} style={{ padding: '0.5rem', textAlign: 'center', verticalAlign: 'top' }}>
                                {/* תגית פנוי/לא פנוי לכל סוג משמרת באותו יום */}
                                {activeTypes.map(st => {
                                  // בודקים האם העובד סימן שהוא פנוי למשמרת הזו
                                  let isAvail = true;
                                  if (empConstraints) {
                                    isAvail = empConstraints[dayIdx] && empConstraints[dayIdx][st.id] === true;
                                  }
                                  // קובעים צבעים לתגית לפי זמינות העובד
                                  const badgeBg = isAvail ? '#ecfdf5' : '#fef2f2';
                                  const badgeColor = isAvail ? '#059669' : '#ef4444';
                                  const badgeBorder = isAvail ? '#a7f3d0' : '#fecaca';
                                  const availText = isAvail ? 'פנוי ✓' : 'לא ✕';

                                  return (
                                    <div
                                      key={st.id}
                                      style={{
                                        fontSize: '0.7rem',
                                        fontWeight: 600,
                                        padding: '0.25rem',
                                        marginBottom: '0.3rem',
                                        borderRadius: '4px',
                                        background: badgeBg,
                                        color: badgeColor,
                                        border: `1px solid ${badgeBorder}`
                                      }}
                                    >
                                      {st.name}: {availText}
                                    </div>
                                  );
                                })}
                              </td>
                            );
                          })
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* מסך טעינה ואנימציה בזמן שמנוע השיבוץ פועל */}
      {generating && (
        <div className="glass-panel pulse-animation" style={{ padding: '4rem', textAlign: 'center', marginTop: '2rem' }}>
          {/* אייקון שרביט מסתובב */}
          <Wand2 size={56} className="animate-spin text-purple-500" style={{ margin: '0 auto 2rem auto' }} />
          {/* כותרת סטטוס החישוב */}
          <h2 className="text-2xl font-bold mb-3">ה-AI משבץ משמרות...</h2>
          {/* פירוט שלבי האלגוריתם למשתמש */}
          <p className="text-secondary mb-2">1. קורא את אילוצי העובדים לשבוע הבא</p>
          <p className="text-secondary mb-2">2. מתעדף עובדים לפי הדירוג שהגדרת בניהול העסק</p>
          <p className="text-secondary">3. מוודא פיזור הוגן של משמרות לכולם</p>
        </div>
      )}

      {/* תצוגת הסידור שנוצר עם אפשרות לפרסם או לחשב מחדש */}
      {generatedSchedule && (
        <div className="animate-slide-up">
          {/* באנר הצלחה עם כמות המשמרות ששובצו */}
          <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem', background: 'linear-gradient(to left, rgba(16, 185, 129, 0.1), transparent)', borderRight: '4px solid var(--accent-secondary)' }}>
            <h2 className="text-xl font-bold text-green-700 mb-2" style={{ color: '#059669' }}>הסידור הושלם בהצלחה! 🎯</h2>
            <p className="text-sm text-secondary">סך הכל שובצו {generatedSchedule.length} משמרות.</p>
          </div>

          {/* כרטיס הטבלה של המשמרות המשובצות וכפתורי הפעולה */}
          <div className="glass-panel" style={{ overflow: 'hidden' }}>
            {/* גלילה אופקית לטבלה במסכים צרים */}
            <div style={{ overflowX: 'auto' }}>
              {/* טבלת התוצאות של הסידור */}
              <table className="w-full" style={{ textAlign: 'right', borderCollapse: 'collapse', minWidth: '800px' }}>
                {/* כותרות העמודות */}
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid var(--border-glass)' }}>
                    <th style={{ padding: '1rem' }}>יום</th>
                    <th style={{ padding: '1rem' }}>תאריך</th>
                    <th style={{ padding: '1rem' }}>משמרת</th>
                    <th style={{ padding: '1rem' }}>עובד שובץ</th>
                    <th style={{ padding: '1rem' }}>דירוג עובד</th>
                  </tr>
                </thead>
                {/* שורות המשמרות הממוינות */}
                <tbody>
                  {sortedSchedule.map((shift, idx) => {
                    // מחפשים את אובייקט העובד כדי להציג את הדירוג שלו
                    const emp = employees.find(e => e.email === shift.employeeEmail);
                    // שולפים דירוג עם ברירת מחדל 5
                    const empRating = emp && emp.rating ? emp.rating : 5;

                    return (
                      <tr key={idx} style={{ borderBottom: '1px solid var(--border-glass)' }}>
                        {/* יום בשבוע */}
                        <td style={{ padding: '1rem', fontWeight: 'bold' }}>{DAY_NAMES[shift.dayIdx]}</td>
                        {/* תאריך המשמרת בפורמט ישראלי */}
                        <td style={{ padding: '1rem', color: '#64748b' }}>{new Date(shift.start).toLocaleDateString('he-IL')}</td>
                        {/* תגית צבעונית עם שם המשמרת */}
                        <td style={{ padding: '1rem' }}>
                          <span style={{ fontSize: '0.75rem', background: `${shift.color}20`, color: shift.color, padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: 600 }}>
                            {shift.shiftName}
                          </span>
                        </td>
                        {/* שם העובד ששובץ */}
                        <td style={{ padding: '1rem', fontWeight: 700, color: '#0f172a' }}>{shift.employeeName}</td>
                        {/* תגית דירוג העובד */}
                        <td style={{ padding: '1rem' }}>
                          <span style={{ background: '#f1f5f9', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.8rem', fontWeight: 600 }}>
                            ⭐ {empRating}/10
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* פס כפתורים תחתון לביטול או פרסום הסידור ללוח */}
            <div style={{ padding: '1.5rem', background: '#f8fafc', borderTop: '1px solid var(--border-glass)', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
              {/* כפתור חזרה אחורה לביטול הסידור וחישוב מחדש */}
              <button className="btn-secondary" onClick={() => setGeneratedSchedule(null)}>בטל וחשב מחדש</button>
              {/* כפתור שמירה ופרסום כל המשמרות ללוח המשמרות */}
              <button className="btn-primary" onClick={handlePublish} disabled={publishing} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {publishing ? 'מפרסם...' : <><Save size={18} /> פרסם משמרות ללוח</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* אנימציית סיבוב לאייקון הטעינה של השיבוץ החכם */}
      <style>{`
        .animate-spin { animation: spin 2s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
