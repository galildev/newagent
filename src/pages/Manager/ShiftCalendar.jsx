// מייבאים את ריאקט ואת ההוקים לניהול מצב וטעינת נתונים
import React, { useState, useEffect } from 'react';
// מייבאים אייקונים ללוח השנה, ניווט בין חודשים ופעולות על משמרות
import { Calendar, ChevronRight, ChevronLeft, Clock, Check, X, Trash2, AlertTriangle, Sun, Moon, Sunset, User, RefreshCw } from 'lucide-react';
// מייבאים פונקציות מפיירבייס לטעינת משמרות, עובדים, הגדרות ועדכון/מחיקת משמרת
import { getAllShifts, getAllEmployees, getAdminSettings, updateShift, removeShift } from '../../services/firebaseService';

// שמות קצרים של ימי השבוע לראש טבלת לוח השנה
const DAY_NAMES = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
// שמות חודשי השנה בעברית
const MONTH_NAMES = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

// פונקציית עזר שבוחרת שם אייקון לפי מזהה סוג המשמרת
function getShiftIconName(shiftId) {
  if (shiftId === 'morning') return 'sun';
  if (shiftId === 'afternoon') return 'sunset';
  return 'moon';
}

// פונקציית עזר שמחזירה את רכיב האייקון המתאים לקבוצת משמרת
function renderGroupIcon(iconName) {
  if (iconName === 'sun') return <Sun size={15} />;
  if (iconName === 'sunset') return <Sunset size={15} />;
  return <Moon size={15} />;
}

// פונקציה שמסווגת משמרת (בוקר, צהריים, ערב) לפי שעת ההתחלה והגדרות העסק
function classifyShift(startHour, dayOfWeek, shiftConfig) {
  // שולפים את סוגי המשמרות לאותו יום בשבוע או את ברירת המחדל הכללית
  let types = null;
  if (shiftConfig && shiftConfig.dailyShifts && shiftConfig.dailyShifts[dayOfWeek]) {
    types = shiftConfig.dailyShifts[dayOfWeek];
  } else if (shiftConfig && shiftConfig.shiftTypes) {
    types = shiftConfig.shiftTypes;
  }

  // אם אין הגדרות משמרות מהענן, משתמשים בחלוקה פשוטה לפי שעות היום
  if (!types) {
    if (startHour < 12) return { name: 'בוקר', color: '#f59e0b', icon: 'sun' };
    if (startHour < 18) return { name: 'צהריים', color: '#3b82f6', icon: 'sunset' };
    return { name: 'ערב', color: '#8b5cf6', icon: 'moon' };
  }

  // עוברים על סוגי המשמרות המופעלים ובודקים באיזה טווח שעות המשמרת נופלת
  for (let i = 0; i < types.length; i++) {
    const st = types[i];
    if (!st.enabled) continue;
    const stStart = parseInt(st.startTime.split(':')[0]);
    const stEnd = parseInt(st.endTime.split(':')[0]);

    // בדיקה למשמרת רגילה שלא חוצה חצות
    if (stEnd > stStart) {
      if (startHour >= stStart && startHour < stEnd) {
        return { name: st.name, color: st.color, icon: getShiftIconName(st.id) };
      }
    } else {
      // בדיקה למשמרת לילה שחוצה חצות
      if (startHour >= stStart || startHour < stEnd) {
        return { name: st.name, color: st.color, icon: 'moon' };
      }
    }
  }

  // אם לא נמצאה התאמה מחזירים תיוג כללי
  return { name: 'לא מסווג', color: '#94a3b8', icon: 'sun' };
}

// קומפוננטת לוח המשמרות החודשי של המנהל
export default function ShiftCalendar() {
  // החודש והשנה שמוצגים כרגע בלוח השנה
  const [currentDate, setCurrentDate] = useState(new Date());
  // מספר היום בחודש שנבחר לצפייה מפורטת בצד
  const [selectedDay, setSelectedDay] = useState(null);
  // כל המשמרות שנטענו מפיירבייס
  const [allShifts, setAllShifts] = useState([]);
  // כל העובדים במערכת לצורך הצגת שמות והחלפת משמרות
  const [employees, setEmployees] = useState([]);
  // הגדרות המשמרות של העסק
  const [shiftConfig, setShiftConfig] = useState(null);
  // מצב טעינה ראשונית
  const [loading, setLoading] = useState(true);
  // מזהה המשמרת שכרגע נמצאת במצב החלפת עובד
  const [swappingShift, setSwappingShift] = useState(null);
  // האימייל של העובד המחליף שנבחר בתיבת הבחירה
  const [swapTargetEmail, setSwapTargetEmail] = useState('');

  // טעינה מחדש של כל המשמרות, העובדים והגדרות העסק מהענן
  const loadData = async () => {
    try {
      const [shiftsData, empsData, settingsData] = await Promise.all([
        getAllShifts(),
        getAllEmployees(),
        getAdminSettings()
      ]);
      // שומרים את הנתונים בסטייט
      setAllShifts(shiftsData);
      setEmployees(empsData);
      if (settingsData.shiftConfig) {
        setShiftConfig(settingsData.shiftConfig);
      }
    } catch (e) {
      // מדפיסים שגיאה במקרה של כשל בשליפה
      console.error(e);
    }
    // מכבים את מצב הטעינה
    setLoading(false);
  };

  // טוענים את נתוני הלוח פעם אחת בעליית העמוד
  useEffect(() => {
    loadData();
  }, []);

  // אישור משמרת שממתינה לאישור מנהל
  const handleApprove = async (shiftId) => {
    await updateShift(shiftId, { status: 'approved', flagReason: '' });
    loadData();
  };

  // דחייה ומחיקה של משמרת אחרי אישור המנהל
  const handleReject = async (shiftId) => {
    if (!window.confirm('למחוק/דחות משמרת זו?')) return;
    await removeShift(shiftId);
    loadData();
  };

  // אישור החלפת עובד במשמרת ושמירת העובד החדש בענן
  const handleSwapConfirm = async (shift) => {
    // אם לא נבחר עובד מחליף לא ממשיכים
    if (!swapTargetEmail) return;
    const targetEmp = employees.find(e => e.email === swapTargetEmail);
    if (!targetEmp) return;

    // מעדכנים את המשמרת עם פרטי העובד החדש ומאשרים אותה
    await updateShift(shift.id, {
      employeeEmail: targetEmp.email,
      employeeName: targetEmp.name,
      status: 'approved',
      flagReason: ''
    });
    // מאפסים את מצב ההחלפה ומרעננים את הלוח
    setSwappingShift(null);
    setSwapTargetEmail('');
    loadData();
  };

  // חישוב נתוני לוח השנה לחודש המוצג כרגע
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  // באיזה יום בשבוע מתחיל ה-1 לחודש (להזחת התאים הריקים)
  const firstDay = new Date(year, month, 1).getDay();
  // כמה ימים יש בחודש המוצג
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // מעבר לחודש הקודם ולחודש הבא
  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

  // מקבצים את כל המשמרות של החודש הנוכחי לפי מספר היום בחודש
  const shiftsByDay = {};
  for (let i = 0; i < allShifts.length; i++) {
    const s = allShifts[i];
    const d = new Date(s.start);
    if (d.getMonth() === month && d.getFullYear() === year) {
      const day = d.getDate();
      if (!shiftsByDay[day]) {
        shiftsByDay[day] = [];
      }
      shiftsByDay[day].push(s);
    }
  }

  // מחזירה את השם המלא של עובד לפי האימייל או המזהה שלו
  const getEmpName = (email) => {
    const emp = employees.find(e => e.email === email || e.id === email);
    if (emp && emp.name) return emp.name;
    if (email) return email;
    return 'לא ידוע';
  };

  // מכינים את קבוצות המשמרות של היום שנבחר (כולל משמרות ריקות שצפויות להתקיים)
  const selectedDayShifts = selectedDay ? (shiftsByDay[selectedDay] || []) : [];
  const groupedShifts = {};

  // בודקים האם היום שנבחר הוא יום עבודה פעיל לפי הגדרות העסק
  let isWorkingDay = true;
  if (selectedDay && shiftConfig) {
    const d = new Date(year, month, selectedDay);
    const dayOfWeek = d.getDay();
    isWorkingDay = shiftConfig.workingDays && shiftConfig.workingDays.includes(dayOfWeek);

    // אם זה יום עבודה, יוצרים מראש כותרות לכל סוגי המשמרות המופעלים באותו יום
    if (isWorkingDay) {
      let types = [];
      if (shiftConfig.dailyShifts && shiftConfig.dailyShifts[dayOfWeek]) {
        types = shiftConfig.dailyShifts[dayOfWeek];
      } else if (shiftConfig.shiftTypes) {
        types = shiftConfig.shiftTypes;
      }

      for (let i = 0; i < types.length; i++) {
        const st = types[i];
        if (st.enabled) {
          groupedShifts[st.name] = {
            name: st.name,
            color: st.color,
            icon: getShiftIconName(st.id),
            shifts: [],
            expected: true,
            timeRange: `${st.startTime} - ${st.endTime}`
          };
        }
      }
    }
  }

  // משייכים כל משמרת בפועל ביום הנבחר לקבוצת המשמרת המתאימה לה
  for (let i = 0; i < selectedDayShifts.length; i++) {
    const s = selectedDayShifts[i];
    const d = new Date(s.start);
    const h = d.getHours();
    const dayOfWeek = d.getDay();
    const type = classifyShift(h, dayOfWeek, shiftConfig);

    // אם הקבוצה עדיין לא קיימת (למשל משמרת חריגה), יוצרים אותה
    if (!groupedShifts[type.name]) {
      groupedShifts[type.name] = { ...type, shifts: [], expected: false };
    }
    groupedShifts[type.name].shifts.push(s);
  }

  // סופרים כמה משמרות ממתינות לאישור מנהל בכל המערכת
  const pendingCount = allShifts.filter(s => s.status === 'pending_approval').length;

  // תצוגת טעינה בזמן שהנתונים נמשכים מהענן
  if (loading) {
    return <div style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>טוען לוח משמרות...</div>;
  }

  // התאריך של היום כדי להדגיש אותו בלוח השנה
  const todayDate = new Date();

  return (
    <div style={{ animation: 'slideUp 0.4s ease' }}>
      {/* כותרת לוח המשמרות ותגית התראה אם יש משמרות שממתינות לאישור */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.25rem' }}>לוח משמרות</h1>
          <p style={{ fontSize: '0.85rem', color: '#94a3b8' }}>צפה, אשר ונהל משמרות מכל הצוות במקום אחד</p>
        </div>
        {/* מונה משמרות ממתינות לאישור */}
        {pendingCount > 0 && (
          <div style={{ background: '#fef2f2', color: '#dc2626', padding: '0.5rem 1rem', borderRadius: '12px', fontWeight: 700, fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem', border: '1px solid #fecaca' }}>
            <AlertTriangle size={16} /> {pendingCount} ממתינות לאישור
          </div>
        )}
      </div>

      {/* גריד ראשי: עמודה אחת כשאין יום נבחר, שתי עמודות כשנבחר יום לפירוט */}
      <div style={{ display: 'grid', gridTemplateColumns: selectedDay ? '1fr 1fr' : '1fr', gap: '2rem' }}>

        {/* כרטיס לוח השנה החודשי */}
        <div style={{ background: 'white', borderRadius: '20px', padding: '1.5rem', border: '1px solid #e2e8f0', boxShadow: '0 4px 20px rgba(0,0,0,0.04)' }}>
          {/* סרגל ניווט בין חודשים */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <button onClick={nextMonth} style={{ background: '#f1f5f9', border: 'none', borderRadius: '10px', padding: '0.5rem', cursor: 'pointer', display: 'flex' }}><ChevronRight size={20} color="#475569" /></button>
            <h2 style={{ fontWeight: 800, fontSize: '1.2rem', color: '#1e293b' }}>
              {MONTH_NAMES[month]} {year}
            </h2>
            <button onClick={prevMonth} style={{ background: '#f1f5f9', border: 'none', borderRadius: '10px', padding: '0.5rem', cursor: 'pointer', display: 'flex' }}><ChevronLeft size={20} color="#475569" /></button>
          </div>

          {/* שורת שמות ימי השבוע (א׳ עד ש׳) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.25rem', marginBottom: '0.5rem' }}>
            {DAY_NAMES.map(d => (
              <div key={d} style={{ textAlign: 'center', fontWeight: 700, fontSize: '0.75rem', color: '#94a3b8', padding: '0.4rem 0' }}>{d}</div>
            ))}
          </div>

          {/* תאי הימים של החודש */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.25rem' }}>
            {/* תאים ריקים לפני היום הראשון בחודש כדי ליישר לעמודת היום הנכון */}
            {Array.from({ length: firstDay }).map((_, i) => <div key={`empty-${i}`} />)}

            {/* עוברים על כל ימי החודש ומציירים כפתור לכל יום */}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dayShifts = shiftsByDay[day] || [];
              const hasPending = dayShifts.some(s => s.status === 'pending_approval');
              const isSelected = selectedDay === day;
              const isToday = day === todayDate.getDate() && month === todayDate.getMonth() && year === todayDate.getFullYear();

              // קובעים רקע, צבע טקסט ומסגרת לכל תא יום לפי המצב שלו
              let cellBg = 'transparent';
              if (isSelected) {
                cellBg = 'linear-gradient(135deg, #6366f1, #4f46e5)';
              } else if (hasPending) {
                cellBg = '#fef2f2';
              } else if (isToday) {
                cellBg = '#eff6ff';
              }

              let cellColor = '#334155';
              if (isSelected) {
                cellColor = 'white';
              } else if (isToday) {
                cellColor = '#2563eb';
              }

              let cellBorder = '2px solid transparent';
              if (isToday && !isSelected) {
                cellBorder = '2px solid #93c5fd';
              } else if (hasPending && !isSelected) {
                cellBorder = '2px solid #fca5a5';
              }

              return (
                <button
                  key={day}
                  onClick={() => setSelectedDay(isSelected ? null : day)}
                  style={{
                    aspectRatio: '1',
                    borderRadius: '12px',
                    cursor: 'pointer',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.15rem',
                    fontSize: '0.85rem',
                    fontWeight: isToday ? 800 : 600,
                    fontFamily: "'Rubik', sans-serif",
                    background: cellBg,
                    color: cellColor,
                    border: cellBorder,
                    transition: 'all 0.15s',
                    position: 'relative',
                  }}
                >
                  {/* מספר היום בחודש */}
                  {day}
                  {/* נקודות צבעוניות שמסמנות את המשמרות הקיימות באותו יום */}
                  {dayShifts.length > 0 && (
                    <div style={{ display: 'flex', gap: '2px' }}>
                      {dayShifts.slice(0, 3).map((s, idx) => {
                        const d = new Date(s.start);
                        const h = d.getHours();
                        const dayOfWeek = d.getDay();
                        const type = classifyShift(h, dayOfWeek, shiftConfig);
                        const dotColor = s.status === 'pending_approval' ? '#ef4444' : type.color;
                        return <div key={idx} style={{ width: 5, height: 5, borderRadius: '50%', background: dotColor }} />;
                      })}
                      {/* אם יש יותר מ-3 משמרות מציגים מונה תוספת */}
                      {dayShifts.length > 3 && (
                        <span style={{ fontSize: '0.55rem', color: isSelected ? 'rgba(255,255,255,0.7)' : '#94a3b8' }}>
                          +{dayShifts.length - 3}
                        </span>
                      )}
                    </div>
                  )}
                  {/* נקודה אדומה בפינה אם יש משמרת שממתינה לאישור באותו יום */}
                  {hasPending && !isSelected && (
                    <div style={{ position: 'absolute', top: 2, left: 2, width: 7, height: 7, borderRadius: '50%', background: '#ef4444', border: '1px solid white' }} />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* פאנל צדדי המפרט את כל המשמרות של היום שנבחר */}
        {selectedDay && (
          <div style={{ background: 'white', borderRadius: '20px', padding: '1.5rem', border: '1px solid #e2e8f0', boxShadow: '0 4px 20px rgba(0,0,0,0.04)', animation: 'slideUp 0.3s ease' }}>
            {/* כותרת היום הנבחר וכפתור סגירה */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h3 style={{ fontWeight: 800, fontSize: '1.1rem', color: '#1e293b' }}>
                {selectedDay} ב{MONTH_NAMES[month]}
              </h3>
              <button onClick={() => setSelectedDay(null)} style={{ background: '#f1f5f9', border: 'none', borderRadius: '8px', padding: '0.35rem', cursor: 'pointer', display: 'flex' }}>
                <X size={16} color="#64748b" />
              </button>
            </div>

            {/* אם אין משמרות מציגים הודעה מתאימה (יום שבתון או יום ריק), אחרת את הקבוצות */}
            {Object.keys(groupedShifts).length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem 1rem', color: '#94a3b8', fontSize: '0.85rem' }}>
                <Calendar size={32} style={{ color: '#e2e8f0', marginBottom: '0.5rem' }} />
                <div style={{ fontWeight: 700 }}>{!isWorkingDay ? 'יום שבתון' : 'אין משמרות ביום זה'}</div>
                {!isWorkingDay && <div style={{ fontSize: '0.75rem', marginTop: '0.2rem' }}>העסק מוגדר כסגור ביום זה.</div>}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {Object.values(groupedShifts).map(group => (
                  <div key={group.name}>
                    {/* כותרת קבוצת המשמרת (בוקר / צהריים / ערב) עם אייקון וספירה */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.5rem', paddingBottom: '0.4rem', borderBottom: `2px solid ${group.color}20` }}>
                      <div style={{ width: 28, height: 28, borderRadius: '8px', background: `${group.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: group.color }}>
                        {renderGroupIcon(group.icon)}
                      </div>
                      <span style={{ fontWeight: 700, fontSize: '0.9rem', color: group.color }}>{group.name}</span>
                      <span style={{ fontSize: '0.72rem', color: '#94a3b8', marginRight: '0.25rem' }}>
                        {group.shifts.length === 0 ? '(0 עובדים)' : `(${group.shifts.length} משמרות)`}
                      </span>
                    </div>

                    {/* רשימת העובדים המשובצים במשמרת זו או הודעה שהמשמרת ריקה */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {group.shifts.length === 0 ? (
                        <div style={{ padding: '1rem', borderRadius: '12px', background: '#f8fafc', border: '1px dashed #cbd5e1', textAlign: 'center', color: '#94a3b8', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                          <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>משמרת ריקה משיבוץ</span>
                          {group.timeRange && <span style={{ fontSize: '0.75rem', fontFamily: 'monospace' }}>{group.timeRange}</span>}
                        </div>
                      ) : (
                        group.shifts.map(shift => {
                          // בודקים אם המשמרת ממתינה לאישור ושולפים שעות התחלה וסיום
                          const isPending = shift.status === 'pending_approval';
                          const start = new Date(shift.start);
                          const end = shift.end ? new Date(shift.end) : null;
                          // מסננים עובדים פעילים אחרים שניתן להחליף אליהם את המשמרת
                          const swapCandidates = employees.filter(e => e.email !== shift.employeeEmail && e.active !== false);

                          return (
                            <div
                              key={shift.id}
                              style={{
                                padding: '0.75rem 1rem',
                                borderRadius: '12px',
                                background: isPending ? '#fef2f2' : '#f8fafc',
                                border: isPending ? '1px solid #fca5a5' : '1px solid #f1f5f9',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '0.75rem',
                              }}
                            >
                              {/* אווטר עובד */}
                              <div style={{ width: 34, height: 34, borderRadius: '10px', background: isPending ? '#fee2e2' : `${group.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: isPending ? '#ef4444' : group.color, flexShrink: 0 }}>
                                <User size={16} />
                              </div>

                              {/* שם העובד, שעות המשמרת וסיבת חריגה אם קיימת */}
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#1e293b', marginBottom: '0.1rem' }}>
                                  {getEmpName(shift.employeeEmail)}
                                </div>
                                <div style={{ fontSize: '0.75rem', color: '#64748b', fontFamily: 'monospace' }}>
                                  {start.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}
                                  {end ? ` – ${end.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}` : ' – פעילה...'}
                                </div>
                                {isPending && (
                                  <div style={{ fontSize: '0.68rem', color: '#ef4444', fontWeight: 700, marginTop: '0.2rem' }}>
                                    ⚠️ {shift.flagReason || 'דורש אישור מנהל'}
                                  </div>
                                )}
                              </div>

                              {/* אזור פעולות: החלפת עובד, אישור/דחייה למשמרת ממתינה, או תגית מאושר */}
                              {swappingShift === shift.id ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                                  {/* תיבת בחירת עובד מחליף */}
                                  <select
                                    value={swapTargetEmail}
                                    onChange={e => setSwapTargetEmail(e.target.value)}
                                    style={{ padding: '0.2rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.75rem' }}
                                  >
                                    <option value="">בחר עובד מחליף...</option>
                                    {swapCandidates.map(e => (
                                      <option key={e.email} value={e.email}>{e.name}</option>
                                    ))}
                                  </select>
                                  <button onClick={() => handleSwapConfirm(shift)} style={{ background: '#10b981', color: 'white', border: 'none', borderRadius: '6px', padding: '0.2rem 0.5rem', cursor: 'pointer', fontSize: '0.7rem', fontWeight: 'bold' }}>שמור</button>
                                  <button onClick={() => setSwappingShift(null)} style={{ background: '#f1f5f9', color: '#64748b', border: 'none', borderRadius: '6px', padding: '0.2rem 0.5rem', cursor: 'pointer', fontSize: '0.7rem' }}>בטל</button>
                                </div>
                              ) : isPending ? (
                                <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                                  {/* כפתור אישור משמרת */}
                                  <button
                                    onClick={() => handleApprove(shift.id)}
                                    style={{
                                      background: '#10b981',
                                      color: 'white',
                                      border: 'none',
                                      borderRadius: '8px',
                                      padding: '0.35rem 0.6rem',
                                      cursor: 'pointer',
                                      fontWeight: 700,
                                      fontSize: '0.72rem',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '0.2rem',
                                    }}
                                  >
                                    <Check size={13} /> אשר
                                  </button>
                                  {/* כפתור דחייה ומחיקה */}
                                  <button
                                    onClick={() => handleReject(shift.id)}
                                    style={{
                                      background: '#fee2e2',
                                      color: '#ef4444',
                                      border: 'none',
                                      borderRadius: '8px',
                                      padding: '0.35rem 0.5rem',
                                      cursor: 'pointer',
                                      display: 'flex',
                                    }}
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                  {/* כפתור פתיחת מצב החלפת עובד */}
                                  <button
                                    onClick={() => setSwappingShift(shift.id)}
                                    style={{
                                      background: '#e0e7ff',
                                      color: '#4f46e5',
                                      border: 'none',
                                      borderRadius: '8px',
                                      padding: '0.35rem 0.5rem',
                                      cursor: 'pointer',
                                      display: 'flex',
                                    }}
                                  >
                                    <RefreshCw size={13} />
                                  </button>
                                </div>
                              ) : (
                                <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0, alignItems: 'center' }}>
                                  {/* תגית סטטוס מאושר */}
                                  <div style={{ background: '#ecfdf5', color: '#059669', fontSize: '0.68rem', fontWeight: 700, padding: '0.2rem 0.5rem', borderRadius: '6px' }}>
                                    ✓ מאושר
                                  </div>
                                  {/* כפתור החלפת עובד במשמרת מאושרת */}
                                  <button
                                    onClick={() => setSwappingShift(shift.id)}
                                    title="החלף עובד"
                                    style={{
                                      background: '#f1f5f9',
                                      color: '#64748b',
                                      border: 'none',
                                      borderRadius: '8px',
                                      padding: '0.35rem 0.5rem',
                                      cursor: 'pointer',
                                      display: 'flex',
                                    }}
                                  >
                                    <RefreshCw size={13} />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* אנימציית כניסה חלקה לפאנל ולעמוד */}
      <style>{`
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
