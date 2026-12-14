// מייבאים את ריאקט וההוקים לניהול סטייט וטעינת נתונים
import React, { useState, useEffect } from 'react';
// מייבאים אייקונים מתאימים לניהול עסק, כספים, הגדרות והתראות
import { Building2, DollarSign, Settings, Trash2, Edit, AlertTriangle, Check } from 'lucide-react';
// מייבאים את שירותי פיירבייס לשליפת הכנסות, עובדים, משמרות ועדכון הגדרות
import { getAllRevenues, deleteRevenue, getAdminSettings, updateAdminSettings, getAllEmployees, getAllShifts, updateEmployee } from '../../services/firebaseService';
// מייבאים את רכיב היועץ החכם שמנתח את נתוני העסק
import SmartAdvisor from '../../components/SmartAdvisor';
// מייבאים את פונקציית חישוב השכר החודשי לזיהוי חריגות לפי חוק
import { calculateMonthly } from '../../utils/salaryCalculator';

// שמות ימי השבוע בעברית (0 = ראשון עד 6 = שבת)
const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

// תבנית ברירת מחדל של שלוש משמרות לכל יום בעסק
const DEFAULT_DAY_SHIFTS = [
  { id: 'morning', name: 'בוקר', enabled: true, startTime: '06:00', endTime: '14:00', color: '#f59e0b', requiredHourly: 2, requiredGlobal: 1 },
  { id: 'afternoon', name: 'צהריים', enabled: true, startTime: '14:00', endTime: '22:00', color: '#3b82f6', requiredHourly: 2, requiredGlobal: 1 },
  { id: 'evening', name: 'ערב / לילה', enabled: false, startTime: '22:00', endTime: '06:00', color: '#8b5cf6', requiredHourly: 1, requiredGlobal: 0 },
];

// פונקציית עזר שיוצרת אובייקט משמרות ברירת מחדל נפרד לכל אחד מ-7 ימי השבוע
function createDefaultDailyShifts() {
  // יוצרים מילון ריק לפי מספר יום בשבוע
  const dailyShifts = {};
  // ממלאים עותק נפרד לכל יום כדי ששינוי ביום אחד לא ישפיע על יום אחר
  for (let i = 0; i < 7; i++) {
    dailyShifts[i] = JSON.parse(JSON.stringify(DEFAULT_DAY_SHIFTS));
  }
  // מחזירים את המילון המוכן
  return dailyShifts;
}

// קומפוננטת ניהול העסק, הרווחיות, התקציב ומבנה המשמרות
export default function BusinessManagement() {
  // רשימת כל הכנסות הקופה מהענן
  const [revenues, setRevenues] = useState([]);
  // רשימת העובדים בעסק
  const [employees, setEmployees] = useState([]);
  // הגדרות מנהל כלליות (תקציב חודשי וכו')
  const [settings, setSettings] = useState({ monthlyBudget: 150000 });
  // רשימת כל המשמרות לצורך בדיקת חריגות שכר
  const [shifts, setShifts] = useState([]);

  // הגדרות מבנה המשמרות: ימי פעילות ומשמרות לכל יום
  const [shiftConfig, setShiftConfig] = useState({
    // ברירת מחדל: ראשון עד שישי פעילים
    workingDays: [0, 1, 2, 3, 4, 5],
    // ברירת מחדל למשמרות בכל יום בשבוע
    dailyShifts: createDefaultDailyShifts()
  });

  // איזה יום בשבוע נבחר כרגע לעריכה בטאבים
  const [selectedDayEdit, setSelectedDayEdit] = useState(0);

  // האם העמוד עדיין טוען נתונים מהענן
  const [loading, setLoading] = useState(true);
  // ערך שדה הקלט של התקציב החודשי
  const [budgetInput, setBudgetInput] = useState('');

  // רשימת התראות חריגות שכר לפי דיני עבודה
  const [complianceAlerts, setComplianceAlerts] = useState([]);

  // טעינת כל הנתונים של העסק בעליית העמוד
  useEffect(() => {
    // פונקציה אסינכרונית לשליפת הנתונים מפיירבייס
    async function fetchData() {
      try {
        // טוענים את כל ההכנסות וממיינים מהחדשה לישנה
        const revData = await getAllRevenues();
        const sortedRevs = revData.sort((a, b) => new Date(b.date) - new Date(a.date));
        setRevenues(sortedRevs);

        // טוענים את כל העובדים
        const empData = await getAllEmployees();
        setEmployees(empData);

        // טוענים את כל המשמרות
        const shiftData = await getAllShifts();
        setShifts(shiftData);

        // טוענים את הגדרות הניהול והתקציב
        const setData = await getAdminSettings();
        setSettings(setData);
        setBudgetInput(setData.monthlyBudget || 150000);

        // אם נשמר בעבר מבנה משמרות, טוענים אותו ומבצעים התאמה מפורמט ישן אם צריך
        if (setData.shiftConfig) {
          const config = setData.shiftConfig;
          // המרה ממבנה ישן שבו היו משמרות אחידות לכל הימים למבנה לפי יום
          if (config.shiftTypes && !config.dailyShifts) {
            config.dailyShifts = {};
            for (let i = 0; i < 7; i++) {
              config.dailyShifts[i] = JSON.parse(JSON.stringify(config.shiftTypes));
            }
          }
          setShiftConfig(config);
        }

        // מריצים בדיקת חריגות דיני עבודה על כל העובדים והמשמרות
        generateComplianceAlerts(empData, shiftData);
      } catch (e) {
        // מדפיסים שגיאה אם הייתה בעיה בטעינה
        console.error(e);
      }
      // מכבים את מצב הטעינה
      setLoading(false);
    }
    // קוראים לפונקציית הטעינה
    fetchData();
  }, []);

  // פונקציה שעוברת על העובדים ומאתרת חריגות שכר ושעות נוספות לפי חוק
  const generateComplianceAlerts = (empList, shiftList) => {
    // מערך שיאסוף את כל ההתראות
    const allAlerts = [];
    // עוברים עובד-עובד
    for (let i = 0; i < empList.length; i++) {
      const emp = empList[i];
      // מסננים את המשמרות של העובד הזה
      const empShifts = shiftList.filter(s => s.employeeEmail === emp.email);
      // אם יש לו משמרות מריצים את מחשבון השכר החודשי
      if (empShifts.length > 0) {
        const res = calculateMonthly(empShifts, emp.baseRate, true, 2.25, emp.employmentType);
        // מוסיפים כל התראת הפרש שכר לרשימה הכללית
        for (let j = 0; j < res.missingMoneyAlerts.length; j++) {
          const alert = res.missingMoneyAlerts[j];
          allAlerts.push({
            employeeName: emp.name,
            employeeEmail: emp.email,
            ...alert
          });
        }
      }
    }
    // שומרים את ההתראות בסטייט
    setComplianceAlerts(allAlerts);
  };

  // פונקציה למחיקת רשומת הכנסה אחרי אישור המשתמש
  const handleDeleteRevenue = async (id) => {
    if (window.confirm('האם אתה בטוח שברצונך למחוק הכנסה זו?')) {
      // מוחקים מפיירבייס
      await deleteRevenue(id);
      // מסירים מהרשימה המקומית
      setRevenues(revenues.filter(r => r.id !== id));
    }
  };

  // פונקציה ששומרת את התקציב החודשי המעודכן בענן
  const handleSaveBudget = async () => {
    // יוצרים אובייקט הגדרות מעודכן עם התקציב החדש
    const newSettings = { ...settings, monthlyBudget: parseFloat(budgetInput) };
    // מעדכנים בפיירבייס
    await updateAdminSettings(newSettings);
    // מעדכנים בסטייט המקומי
    setSettings(newSettings);
    // מודיעים למנהל שהשמירה הצליחה
    alert('תקציב עודכן בהצלחה!');
  };

  // פונקציה ששומרת את מבנה המשמרות ומועד הגשת האילוצים בענן
  const handleSaveShiftConfig = async () => {
    // משלבים את הגדרות המשמרות בתוך הגדרות המנהל
    const newSettings = { ...settings, shiftConfig };
    // שומרים בפיירבייס
    await updateAdminSettings(newSettings);
    // מעדכנים את הסטייט המקומי
    setSettings(newSettings);
    // מציגים הודעת הצלחה
    alert('מבנה המשמרות נשמר בהצלחה!');
  };

  // הפעלה או כיבוי של יום עבודה פעיל בשבוע
  const toggleWorkingDay = (dayIndex) => {
    setShiftConfig(prev => {
      // בודקים אם היום כבר נמצא ברשימת ימי העבודה
      const isAlreadyWorking = prev.workingDays.includes(dayIndex);
      let updatedDays;
      if (isAlreadyWorking) {
        // מסירים את היום מרשימת ימי העבודה (הופך ליום סגור)
        updatedDays = prev.workingDays.filter(d => d !== dayIndex);
      } else {
        // מוסיפים את היום וממיינים את הימים בסדר עולה
        updatedDays = [...prev.workingDays, dayIndex].sort();
      }
      // מחזירים את ההגדרות המעודכנות
      return {
        ...prev,
        workingDays: updatedDays
      };
    });
  };

  // הפעלה או כיבוי של משמרת ספציפית ביום הנבחר
  const toggleShiftType = (shiftId) => {
    setShiftConfig(prev => {
      // עוברים על המשמרות של היום הנבחר והופכים את המצב של המשמרת שנלחצה
      const updatedDayShifts = prev.dailyShifts[selectedDayEdit].map(st => {
        if (st.id === shiftId) {
          return { ...st, enabled: !st.enabled };
        }
        return st;
      });
      // מחזירים את אובייקט ההגדרות המעודכן
      return {
        ...prev,
        dailyShifts: {
          ...prev.dailyShifts,
          [selectedDayEdit]: updatedDayShifts
        }
      };
    });
  };

  // עדכון שדה מסוים של משמרת (שעת התחלה, שעת סיום, תקן שעתי או תקן גלובלי)
  const updateShiftField = (shiftId, field, value) => {
    setShiftConfig(prev => {
      // מעדכנים רק את המשמרת עם המזהה המתאים ביום הנבחר
      const updatedDayShifts = prev.dailyShifts[selectedDayEdit].map(st => {
        if (st.id === shiftId) {
          return { ...st, [field]: value };
        }
        return st;
      });
      // מחזירים את ההגדרות החדשות
      return {
        ...prev,
        dailyShifts: {
          ...prev.dailyShifts,
          [selectedDayEdit]: updatedDayShifts
        }
      };
    });
  };

  // תצוגת טעינה כל עוד הנתונים לא הגיעו
  if (loading) {
    return <div className="p-8 text-center">טוען נתונים...</div>;
  }

  // חישוב סך ההכנסות של החודש הנוכחי
  const currentMonth = new Date().getMonth();
  // מסננים רק הכנסות מהחודש הנוכחי
  const currentMonthRevenues = revenues.filter(r => new Date(r.date).getMonth() === currentMonth);
  // סוכמים את כל הסכומים של החודש
  let totalRevenueThisMonth = 0;
  for (let i = 0; i < currentMonthRevenues.length; i++) {
    totalRevenueThisMonth += currentMonthRevenues[i].amount;
  }

  // חישוב הוצאות שכר חודשיות משוערות לפי התקנים והמשמרות שהוגדרו
  let estimatedMonthlyPayroll = 0;
  if (shiftConfig && shiftConfig.dailyShifts) {
    // תעריף שעתי ממוצע להערכה
    const avgHourlyRate = 45;
    // עלות ממוצעת למשמרת של עובד גלובלי
    const avgGlobalRatePerShift = 300;

    // סוכמים את העלות השבועית של כל ימי הפעילות
    let weeklyCost = 0;
    for (let dIdx = 0; dIdx < shiftConfig.workingDays.length; dIdx++) {
      const dayIdx = shiftConfig.workingDays[dIdx];
      const dayShifts = shiftConfig.dailyShifts[dayIdx] || [];
      // עוברים על כל משמרת מופעלת באותו יום
      for (let sIdx = 0; sIdx < dayShifts.length; sIdx++) {
        const st = dayShifts[sIdx];
        if (st.enabled) {
          // מחלצים את שעת ההתחלה ושעת הסיום
          const start = parseInt(st.startTime.split(':')[0]);
          let end = parseInt(st.endTime.split(':')[0]);
          // אם המשמרת חוצה חצות מוסיפים 24 שעות
          if (end <= start) {
            end = end + 24;
          }
          // מחשבים את אורך המשמרת בשעות
          const hours = end - start;

          // מחשבים עלות שעתיים ועלות גלובליים למשמרת זו
          const hourlyCost = (st.requiredHourly || 0) * hours * avgHourlyRate;
          const globalCost = (st.requiredGlobal || 0) * avgGlobalRatePerShift;
          // מוסיפים לעלות השבועית
          weeklyCost += hourlyCost + globalCost;
        }
      }
    }
    // מכפילים ב-4.33 שבועות ממוצעים בחודש ומעגלים
    estimatedMonthlyPayroll = Math.round(weeklyCost * 4.33);
  }

  // בודקים אם היום הנבחר כרגע לעריכה הוא יום עבודה פעיל
  const isSelectedDayWorking = shiftConfig.workingDays.includes(selectedDayEdit);
  // שולפים את רשימת המשמרות של היום הנבחר
  const selectedDayShiftsList = (shiftConfig.dailyShifts && shiftConfig.dailyShifts[selectedDayEdit]) ? shiftConfig.dailyShifts[selectedDayEdit] : [];
  // בודקים האם ההכנסות כבר עברו את התקציב החודשי
  const budgetStatusText = totalRevenueThisMonth > settings.monthlyBudget ? 'ברווח תפעולי' : 'טרם הגיע ליעד';
  // יום סגירת האילוצים (ברירת מחדל יום חמישי = 4)
  const deadlineDayValue = shiftConfig.deadlineDay !== undefined ? shiftConfig.deadlineDay : 4;

  return (
    <div className="animate-slide-up">
      {/* כותרת עליונה של מרכז השליטה הפיננסי */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2 flex items-center gap-3">
          <Building2 size={32} className="text-accent-primary" /> ניהול עסק ורווחיות
        </h1>
        <p className="text-secondary">מרכז השליטה הפיננסי של העסק. פה תנהל את ההכנסות, התקציבים והתראות השכר.</p>
      </div>

      {/* פריסת שתי עמודות: מימין תקציר פיננסי ומשמאל הגדרות והתראות */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>

        {/* כרטיס תקציר מנהלים לחודש הנוכחי */}
        <div className="glass-panel" style={{ padding: '2rem' }}>
          {/* כותרת כרטיס התקציר */}
          <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
            <Building2 className="text-blue-500" /> תקציר מנהלים (חודש נוכחי)
          </h2>

          {/* עמודת כרטיסיות ההכנסות, הוצאות השכר והסטטוס מול התקציב */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {/* כרטיסיית סך הכנסות הקופה החודש */}
            <div style={{ padding: '1.5rem', background: 'linear-gradient(to left, #f0fdf4, #ffffff)', borderRadius: '1rem', border: '1px solid #dcfce7', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
              <div>
                <div style={{ fontSize: '0.875rem', color: '#166534', fontWeight: 'bold', marginBottom: '0.25rem' }}>סה"כ הכנסות קופה</div>
                <div style={{ fontSize: '2rem', fontWeight: 800, color: '#15803d' }}>₪{totalRevenueThisMonth.toLocaleString()}</div>
              </div>
              <div style={{ background: '#bbf7d0', padding: '1rem', borderRadius: '50%', color: '#16a34a' }}>
                <DollarSign size={28} />
              </div>
            </div>

            {/* כרטיסיית הוצאות שכר משוערות לפי התקנים */}
            <div style={{ padding: '1.5rem', background: 'linear-gradient(to left, #fef2f2, #ffffff)', borderRadius: '1rem', border: '1px solid #fee2e2', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
              <div>
                <div style={{ fontSize: '0.875rem', color: '#991b1b', fontWeight: 'bold', marginBottom: '0.25rem' }}>הוצאות שכר (משוער)</div>
                <div style={{ fontSize: '2rem', fontWeight: 800, color: '#b91c1c' }}>₪{estimatedMonthlyPayroll.toLocaleString()}</div>
                <div style={{ fontSize: '0.75rem', color: '#ef4444', marginTop: '0.2rem' }}>לפי תקני המשמרות המוגדרים</div>
              </div>
              <div style={{ background: '#fecaca', padding: '1rem', borderRadius: '50%', color: '#dc2626' }}>
                <AlertTriangle size={28} />
              </div>
            </div>

            {/* כרטיסיית סטטוס רווחיות מול התקציב החודשי */}
            <div style={{ padding: '1.5rem', background: 'linear-gradient(to left, #eff6ff, #ffffff)', borderRadius: '1rem', border: '1px solid #dbeafe', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
              <div>
                <div style={{ fontSize: '0.875rem', color: '#1e40af', fontWeight: 'bold', marginBottom: '0.25rem' }}>סטטוס מול תקציב ({settings.monthlyBudget.toLocaleString()}₪)</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#2563eb' }}>
                  {budgetStatusText}
                </div>
              </div>
              <div style={{ background: '#bfdbfe', padding: '1rem', borderRadius: '50%', color: '#2563eb' }}>
                <Building2 size={28} />
              </div>
            </div>

            {/* הערת הכוונה ללשונית הזנת קופה וטיפים */}
            <div style={{ marginTop: '1rem', padding: '1rem', background: '#f8fafc', borderRadius: '0.5rem', border: '1px dashed #cbd5e1', textAlign: 'center', fontSize: '0.875rem', color: '#64748b' }}>
              כדי לראות ולנהל את פירוט ההכנסות היומי, עבור ללשונית "הזנת קופה וטיפים".
            </div>
          </div>
        </div>

        {/* עמודה שנייה: הגדרות תקציב, מבנה משמרות והתראות שכר */}
        <div className="flex-col" style={{ gap: '1.5rem' }}>

          {/* כרטיס הגדרת התקציב החודשי */}
          <div className="glass-panel" style={{ padding: '2rem' }}>
            {/* כותרת הגדרות תקציב */}
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Settings className="text-blue-500" /> הגדרות תקציב חודשי
            </h2>
            {/* הסבר על תפקיד התקציב במערכת */}
            <p className="text-sm text-secondary mb-4">תקציב זה משמש את מערכת ה-AI להתריע במקרה של חריגות ועלויות שכר גבוהות מדי.</p>

            {/* שדה קלט לתקציב וכפתור שמירה */}
            <div className="flex gap-2">
              <input
                type="number"
                value={budgetInput}
                onChange={(e) => setBudgetInput(e.target.value)}
                className="flex-1 p-3 border border-gray-200 rounded-xl outline-none focus:border-blue-500"
                placeholder="הכנס תקציב (לדוגמה: 150000)"
              />
              <button onClick={handleSaveBudget} className="btn-primary px-6 rounded-xl">שמור</button>
            </div>
          </div>

          {/* כרטיס הגדרת מבנה המשמרות וימי העבודה של העסק */}
          <div className="glass-panel" style={{ padding: '2rem', borderLeft: '4px solid #6366f1' }}>
            {/* כותרת אזור מבנה המשמרות */}
            <h2 className="text-xl font-bold mb-2 flex items-center gap-2" style={{ color: '#4f46e5' }}>
              <Settings /> מבנה משמרות בעסק
            </h2>
            <p className="text-sm text-secondary mb-6">הגדר את ימי הפעילות של העסק ואת סוגי המשמרות שלך. הגדרות אלו ישמשו את לוח המשמרות.</p>

            {/* שורת טאבים לבחירת יום בשבוע לעריכה */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.75rem', color: '#334155' }}>בחר יום להגדרה</label>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {DAY_NAMES.map((name, idx) => {
                  // בודקים אם היום פעיל ואם הוא הנבחר כרגע
                  const isWorking = shiftConfig.workingDays.includes(idx);
                  const isSelected = selectedDayEdit === idx;

                  // קובעים צבעי רקע וטקסט לכפתור היום לפי המצב שלו
                  let tabBg = '#f8fafc';
                  let tabColor = '#94a3b8';
                  if (isSelected) {
                    tabBg = '#eff6ff';
                    tabColor = '#3b82f6';
                  } else if (isWorking) {
                    tabBg = '#f1f5f9';
                    tabColor = '#1e293b';
                  }

                  return (
                    <button
                      key={idx}
                      onClick={() => setSelectedDayEdit(idx)}
                      style={{
                        padding: '0.5rem 1rem',
                        borderRadius: '10px',
                        cursor: 'pointer',
                        fontWeight: 700,
                        fontSize: '0.85rem',
                        transition: 'all 0.15s',
                        fontFamily: "'Rubik', sans-serif",
                        background: tabBg,
                        color: tabColor,
                        border: isSelected ? '2px solid #3b82f6' : '1px solid #e2e8f0',
                        boxShadow: isSelected ? '0 2px 8px rgba(59,130,246,0.15)' : 'none',
                        textDecoration: isWorking ? 'none' : 'line-through',
                      }}
                    >
                      {name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* פאנל עריכת המשמרות עבור היום שנבחר */}
            <div style={{ padding: '1.5rem', background: '#f8fafc', borderRadius: '16px', border: '1px solid #e2e8f0', marginBottom: '1.5rem' }}>
              {/* כותרת היום הנבחר וכפתור הפיכה ליום שבתון או יום פעיל */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <div>
                  <h3 style={{ fontWeight: 800, fontSize: '1.1rem', color: '#1e293b' }}>הגדרות משמרות ליום {DAY_NAMES[selectedDayEdit]}</h3>
                  <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.2rem' }}>שינויים אלו ישפיעו רק על יום זה</p>
                </div>
                <button
                  onClick={() => toggleWorkingDay(selectedDayEdit)}
                  style={{
                    padding: '0.5rem 1rem',
                    borderRadius: '8px',
                    border: 'none',
                    cursor: 'pointer',
                    fontWeight: 600,
                    fontSize: '0.8rem',
                    background: isSelectedDayWorking ? '#fee2e2' : '#dcfce7',
                    color: isSelectedDayWorking ? '#ef4444' : '#166534',
                  }}
                >
                  {isSelectedDayWorking ? 'הפוך ליום שבתון (סגור)' : 'הגדר כיום עבודה פעיל'}
                </button>
              </div>

              {/* אם זה יום פעיל מציגים את כרטיסי המשמרות, אחרת הודעה שהעסק סגור */}
              {isSelectedDayWorking ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {selectedDayShiftsList.map(st => {
                    // ערכי ברירת מחדל לתקנים אם עדיין לא הוגדרו
                    const reqHourlyVal = st.requiredHourly !== undefined ? st.requiredHourly : 2;
                    const reqGlobalVal = st.requiredGlobal !== undefined ? st.requiredGlobal : 1;

                    return (
                      <div
                        key={st.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '1rem',
                          padding: '0.85rem 1rem',
                          borderRadius: '12px',
                          background: st.enabled ? 'white' : '#f8fafc',
                          border: st.enabled ? `2px solid ${st.color}` : '1px solid #e2e8f0',
                          opacity: st.enabled ? 1 : 0.6,
                          transition: 'all 0.2s',
                        }}
                      >
                        {/* מתג הפעלה וכיבוי למשמרת */}
                        <button
                          onClick={() => toggleShiftType(st.id)}
                          style={{
                            width: 44,
                            height: 24,
                            borderRadius: 12,
                            border: 'none',
                            cursor: 'pointer',
                            background: st.enabled ? st.color : '#cbd5e1',
                            position: 'relative',
                            transition: 'background 0.2s',
                            flexShrink: 0,
                          }}
                        >
                          <div
                            style={{
                              width: 18,
                              height: 18,
                              borderRadius: '50%',
                              background: 'white',
                              position: 'absolute',
                              top: 3,
                              left: st.enabled ? 'auto' : 3,
                              right: st.enabled ? 3 : 'auto',
                              transition: 'all 0.2s',
                              boxShadow: '0 1px 3px rgba(0,0,0,0.15)',
                            }}
                          />
                        </button>

                        {/* שם המשמרת עם נקודת הצבע שלה */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: '80px' }}>
                          <div style={{ width: 10, height: 10, borderRadius: '50%', background: st.color }} />
                          <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#1e293b' }}>{st.name}</span>
                        </div>

                        {/* שדות שעות התחלה/סיום ותקני עובדים שעתיים וגלובליים */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginRight: 'auto', flex: 1, alignItems: 'flex-end' }}>
                          {/* שורת שעות המשמרת */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: '#64748b' }}>שעות:</span>
                            <input
                              type="time"
                              value={st.startTime}
                              onChange={e => updateShiftField(st.id, 'startTime', e.target.value)}
                              disabled={!st.enabled}
                              style={{ padding: '0.35rem 0.5rem', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.85rem', fontFamily: 'monospace', width: '100px', background: st.enabled ? 'white' : '#f8fafc' }}
                            />
                            <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>עד</span>
                            <input
                              type="time"
                              value={st.endTime}
                              onChange={e => updateShiftField(st.id, 'endTime', e.target.value)}
                              disabled={!st.enabled}
                              style={{ padding: '0.35rem 0.5rem', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.85rem', fontFamily: 'monospace', width: '100px', background: st.enabled ? 'white' : '#f8fafc' }}
                            />
                          </div>

                          {/* שורת תקן עובדים שעתיים וגלובליים */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                            {/* שדה תקן עובדים שעתיים */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: '#64748b' }}>תקן שעתי:</span>
                              <input
                                type="number"
                                min="0"
                                value={reqHourlyVal}
                                onChange={e => updateShiftField(st.id, 'requiredHourly', parseInt(e.target.value) || 0)}
                                disabled={!st.enabled}
                                style={{ padding: '0.25rem 0.5rem', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.85rem', width: '60px', textAlign: 'center', background: st.enabled ? 'white' : '#f8fafc' }}
                              />
                            </div>
                            {/* שדה תקן עובדים גלובליים */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                              <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: '#64748b' }}>תקן גלובלי:</span>
                              <input
                                type="number"
                                min="0"
                                value={reqGlobalVal}
                                onChange={e => updateShiftField(st.id, 'requiredGlobal', parseInt(e.target.value) || 0)}
                                disabled={!st.enabled}
                                style={{ padding: '0.25rem 0.5rem', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.85rem', width: '60px', textAlign: 'center', background: st.enabled ? 'white' : '#f8fafc' }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div style={{ textAlign: 'center', color: '#94a3b8', padding: '2rem', fontWeight: 600 }}>
                  יום זה מוגדר כיום שבתון (העסק סגור). לא ניתן להגדיר בו משמרות.
                </div>
              )}
            </div>

            {/* פאנל הגדרת מועד נעילת הגשת האילוצים לעובדים */}
            <div style={{ marginTop: '2rem', padding: '1.5rem', background: '#f8fafc', borderRadius: '16px', border: '1px solid #e2e8f0', marginBottom: '1.5rem' }}>
              <h3 style={{ fontWeight: 800, fontSize: '1.1rem', color: '#1e293b', marginBottom: '0.5rem' }}>הגדרת סגירת הגשת אילוצים</h3>
              <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '1rem' }}>קבע עד מתי העובדים יכולים להגיש או לערוך את האילוצים לשבוע הבא. לאחר מועד זה ההגשה ננעלת.</p>

              {/* בחירת יום סגירה ושעת סגירה */}
              <div style={{ display: 'flex', gap: '1rem' }}>
                {/* בורר יום בשבוע */}
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '0.3rem' }}>יום בשבוע</label>
                  <select
                    value={deadlineDayValue}
                    onChange={e => setShiftConfig(prev => ({ ...prev, deadlineDay: parseInt(e.target.value) }))}
                    style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}
                  >
                    {DAY_NAMES.map((d, i) => <option key={i} value={i}>{d}</option>)}
                  </select>
                </div>
                {/* שדה בחירת שעת סגירה */}
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '0.3rem' }}>שעת סגירה</label>
                  <input
                    type="time"
                    value={shiftConfig.deadlineTime || '20:00'}
                    onChange={e => setShiftConfig(prev => ({ ...prev, deadlineTime: e.target.value }))}
                    style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}
                  />
                </div>
              </div>
            </div>

            {/* כפתור שמירת כל הגדרות המשמרות בענן */}
            <button onClick={handleSaveShiftConfig} className="btn-primary w-full" style={{ padding: '0.85rem', borderRadius: '12px' }}>
              שמור הגדרות משמרות
            </button>
          </div>

          {/* כרטיס התראות חריגות שכר לפי דיני עבודה */}
          <div className="glass-panel" style={{ padding: '2rem', borderLeft: '4px solid #f59e0b' }}>
            {/* כותרת כרטיס ההתראות */}
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-amber-600">
              <AlertTriangle /> חריגות שכר (דיני עבודה)
            </h2>
            <p className="text-sm text-secondary mb-4">
              המערכת מנתחת את כל משמרות העובדים ומזהה חריגות שדורשות תשלום שעות נוספות לפי החוק.
            </p>

            {/* רשימת ההתראות או הודעה שהכל תקין */}
            <div className="flex-col gap-3" style={{ maxHeight: '250px', overflowY: 'auto' }}>
              {complianceAlerts.length === 0 ? (
                <div className="text-center text-green-600 font-bold p-4 bg-green-50 rounded-xl border border-green-100">
                  <Check size={24} className="mx-auto mb-2" />
                  הכל תקין! אין חריגות שכר כרגע.
                </div>
              ) : (
                complianceAlerts.map((alert, idx) => (
                  <div key={idx} className="p-3 bg-amber-50 border border-amber-100 rounded-xl">
                    <div className="font-bold text-sm mb-1">{alert.employeeName}</div>
                    <div className="text-xs text-amber-800 mb-2">{alert.reason}</div>
                    <div className="text-xs font-bold text-red-600">הפרש משוער לתשלום: ₪{alert.amount}</div>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>
      </div>

      {/* מנוע התובנות והייעוץ החכם של המערכת */}
      <SmartAdvisor />
    </div>
  );
}
