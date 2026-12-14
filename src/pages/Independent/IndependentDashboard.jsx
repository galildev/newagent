// מייבאים את ריאקט ואת ההוקים לניהול סטייט והרצת טיימרים וחישובים
import React, { useState, useEffect } from 'react';
// מייבאים את הקונטקסט הראשי של האפליקציה כדי לקבל משמרות, הגדרות ופרטי משתמש
import { useAppContext } from '../../context/AppContext';
// מייבאים את פונקציות חישוב השכר החודשי וחישוב משמרת בודדת
import { calculateMonthly, calculateShift } from '../../utils/salaryCalculator';
// מייבאים את האייקונים הדרושים למסך הראשי ולתפריט הצד
import {
  Play, Square, DollarSign, TrendingUp, Zap, LogOut,
  ShieldCheck, X, Award, Menu, BookOpen, Calculator, RefreshCw, User
} from 'lucide-react';
// מייבאים פונקציית עיצוב תאריכים להצגת תאריכים בהתראות השכר
import { format } from 'date-fns';
// מייבאים את הוק הניווט כדי לעבור בין דפים (כמו הגדרות או התחברות)
import { useNavigate } from 'react-router-dom';
// מייבאים את פונקציית ההתנתקות מפיירבייס
import { logoutUser } from '../../services/firebaseService';
// מייבאים את שלושת המודאלים שנפתחים מתפריט הצד
import QuickSalaryCalculatorModal from '../../components/QuickSalaryCalculatorModal';
import EmployeeRightsGuideModal from '../../components/EmployeeRightsGuideModal';
import RecurringShiftsModal from '../../components/RecurringShiftsModal';

// רשימת שמות החודשים בעברית להצגה בכותרת כרטיסיית השכר החודשי
const MONTH_NAMES_HE = [
  'ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני',
  'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'
];

// ערך ברירת מחדל נקי לשכר חודשי כשאין משמרות בחודש הנוכחי (או בתחילת חודש חדש)
const EMPTY_MONTHLY_SALARY = {
  totalGrossPay: "0.00",
  totalHours: "0.00",
  totalBasePay: "0.00",
  totalRegularPay: "0.00",
  totalShabbatPay: "0.00",
  totalOTPay: "0.00",
  totalTravelPay: "0.00",
  totalBonusPay: "0.00",
  netSalaryBreakdown: null,
  missingMoneyAlerts: [],
  processedShifts: []
};

// דף הדשבורד הראשי למשתמש העצמאי: שעון נוכחות חי, סיכום שכר לחודש הנוכחי וכלים מהירים
export default function IndependentDashboard() {
  // שולפים מהקונטקסט את רשימת המשמרות, פעולות העריכה, ההגדרות והמשתמש המחובר
  const { shifts, addShift, editShift, settings, currentUser } = useAppContext();
  // מאתחלים פונקציית ניווט למעבר בין מסכים
  const navigate = useNavigate();

  // מחפשים האם יש כרגע משמרת פתוחה שטרם הסתיימה
  const activeShift = shifts ? shifts.find((s) => !s.end || s.isActive) : null;
  // סטייט שמחזיק את הזמן שחלף במשמרת הפעילה בפורמט שעות:דקות:שניות
  const [liveDuration, setLiveDuration] = useState('');
  // סטייט שמחזיק את הסכום שהעובד הרוויח עד הרגע הזה במשמרת הפעילה
  const [liveEarned, setLiveEarned] = useState('0.00');

  // סטייט ששולט האם תפריט הפרופיל הקטן למעלה פתוח
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  // סטייט שמחזיק את כל נתוני השכר המחושבים עבור החודש הנוכחי
  const [salaryData, setSalaryData] = useState(null);

  // סטייטים ששולטים בפתיחה ובסגירה של תפריט הצד והמודאלים של הכלים
  const [showDrawer, setShowDrawer] = useState(false);
  const [showQuickCalcModal, setShowQuickCalcModal] = useState(false);
  const [showRightsGuideModal, setShowRightsGuideModal] = useState(false);
  const [showRecurringModal, setShowRecurringModal] = useState(false);

  // קובעים מה תעריף השעה הבסיסי של המשתמש (מהמשתמש, מההגדרות, או ברירת מחדל 40 ש"ח)
  const rawBaseRate = currentUser?.baseRate || settings?.baseRate || 40;
  const baseRate = parseFloat(rawBaseRate);

  // אפקט שמריץ שעון חי בכל שנייה כל עוד יש משמרת פעילה ומחשב את הרווח בזמן אמת
  useEffect(() => {
    // משתנה שיחזיק את מזהה הטיימר כדי שנוכל לנקות אותו ביציאה
    let intervalId = null;

    // מפעילים את השעון רק אם באמת יש משמרת פתוחה כרגע
    if (activeShift) {
      // פונקציה שמחשבת את הזמן והשכר לרגע הנוכחי
      const tick = () => {
        // ממירים את שעת תחילת המשמרת ואת השעה עכשיו לאובייקטי תאריך
        const start = new Date(activeShift.start);
        const now = new Date();
        // מחשבים כמה מילישניות עברו מתחילת המשמרת
        const diffMs = now.getTime() - start.getTime();

        // ממירים את ההפרש לשעות, דקות ושניות שלמות
        const hours = Math.floor(diffMs / 3600000);
        const minutes = Math.floor((diffMs / 60000) % 60);
        const seconds = Math.floor((diffMs / 1000) % 60);

        // מרפדים באפס מוביל כדי שהשעון ייראה תמיד כמו 01:05:09
        const formattedHours = String(hours).padStart(2, '0');
        const formattedMinutes = String(minutes).padStart(2, '0');
        const formattedSeconds = String(seconds).padStart(2, '0');
        setLiveDuration(`${formattedHours}:${formattedMinutes}:${formattedSeconds}`);

        // מחשבים כמה כסף נצבר עד לרגע הנוכחי במשמרת הפעילה
        const breakMinutes = activeShift.breakMinutes || 0;
        const shiftCalc = calculateShift(activeShift.start, now.toISOString(), baseRate, false, breakMinutes);
        const earned = shiftCalc ? shiftCalc.totalPay : 0;
        setLiveEarned(earned.toFixed(2));
      };

      // מריצים פעם אחת מיד כדי שלא נחכה שנייה שלמה לעדכון הראשון
      tick();
      // מגדירים הרצה חוזרת כל שנייה (1000 מילישניות)
      intervalId = setInterval(tick, 1000);
    }

    // מנקים את הטיימר כשהמשמרת מסתיימת או כשהמשתמש עוזב את הדף
    return () => {
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
  }, [activeShift, baseRate]);

  // שומרים פה את החודש והשנה הנוכחיים כדי שהשכר יתאפס אוטומטית כל סוף חודש
  const [currentPeriod, setCurrentPeriod] = useState(() => {
    const now = new Date();
    return { month: now.getMonth(), year: now.getFullYear() };
  });

  // בודקים פעם בדקה האם התחלף החודש או השנה כדי שהסיכום החודשי יתאפס אוטומטית ב-1 לחודש
  useEffect(() => {
    const checkMonthRollover = () => {
      const now = new Date();
      // אם החודש או השנה השתנו מהתקופה השמורה, מעדכנים את התקופה הנוכחית
      if (now.getMonth() !== currentPeriod.month || now.getFullYear() !== currentPeriod.year) {
        setCurrentPeriod({ month: now.getMonth(), year: now.getFullYear() });
      }
    };
    // מריצים את הבדיקה כל 60 שניות
    const timer = setInterval(checkMonthRollover, 60000);
    // מנקים את הטיימר בסגירת הקומפוננטה
    return () => clearInterval(timer);
  }, [currentPeriod]);

  // מרכיבים תווית קריאה בעברית לחודש הנוכחי (למשל "יוני 2026")
  const currentMonthLabel = `${MONTH_NAMES_HE[currentPeriod.month]} ${currentPeriod.year}`;

  // מסננים רק את המשמרות שהסתיימו ושייכות לחודש ולשנה הנוכחיים (כך השכר מתאפס בתחילת כל חודש)
  const currentMonthCompletedShifts = (shifts || []).filter((shift) => {
    // מדלגים על משמרות שעדיין פתוחות או פעילות
    if (!shift.end || shift.isActive) {
      return false;
    }
    // בודקים האם תאריך ההתחלה של המשמרת נופל בדיוק בחודש ובשנה הנוכחיים
    const shiftDate = new Date(shift.start);
    const isSameMonth = shiftDate.getMonth() === currentPeriod.month;
    const isSameYear = shiftDate.getFullYear() === currentPeriod.year;
    return isSameMonth && isSameYear;
  });

  // מחשבים את השכר החודשי רק על המשמרות של החודש הנוכחי (ומתאפסים ל-0 בתחילת חודש חדש)
  useEffect(() => {
    // אם אין משמרות גמורות החודש, מאפסים את התצוגה ל-0.00
    if (currentMonthCompletedShifts.length === 0) {
      setSalaryData(EMPTY_MONTHLY_SALARY);
      return;
    }

    try {
      // מכינים את הפרמטרים האישיים של העובד עבור מנוע חישוב השכר
      const receivesTravel = currentUser?.receivesTravel !== false;
      const taxCreditPoints = currentUser?.taxCreditPoints || 2.25;
      const employmentType = currentUser?.employmentType || 'hourly';
      const userContext = currentUser || {};

      // מריצים את חישוב השכר החודשי המלא (ברוטו, נטו, שעות נוספות, שבת ונסיעות)
      const data = calculateMonthly(
        currentMonthCompletedShifts,
        baseRate,
        receivesTravel,
        taxCreditPoints,
        employmentType,
        userContext
      );

      // ממיינים את המשמרות המעובדות מהחדשה ביותר לישנה ביותר
      data.processedShifts.sort((a, b) => new Date(b.start) - new Date(a.start));
      // שומרים את תוצאת החישוב בסטייט להצגה על המסך
      setSalaryData(data);
    } catch (err) {
      // במקרה של שגיאה בחישוב מדפיסים לקונסול ומציגים ערכי אפס בטוחים
      console.error('Salary calc error:', err);
      setSalaryData({
        totalGrossPay: "0.00",
        totalHours: "0.00",
        netSalaryBreakdown: null,
        missingMoneyAlerts: [],
        processedShifts: []
      });
    }
  }, [shifts, baseRate, currentUser, currentPeriod]);

  // אם המשתמש לחץ על כפתור ההתנתקות, מוציאים אותו ומעבירים לדף הכניסה
  const handleLogout = async () => {
    try {
      // מנתקים את המשתמש מול שירות האימות
      await logoutUser();
      // מוחקים את נתוני ההתחברות השמורים בדפדפן
      localStorage.removeItem('employee_auth');
      // מעבירים את המשתמש בחזרה לעמוד ההתחברות
      navigate('/login');
    } catch (err) {
      // אם יש שגיאה בהתנתקות מדפיסים אותה לקונסול
      console.error('Logout error:', err);
    }
  };

  // פונקציה שפותחת משמרת חדשה עכשיו ומתחילה את השעון
  const handlePunchIn = () => {
    addShift(new Date().toISOString(), null);
  };

  // פונקציה שסוגרת את המשמרת הפעילה הנוכחית ושומרת את שעת היציאה
  const handlePunchOutLive = () => {
    // אם אין משמרת פעילה לא עושים כלום
    if (!activeShift) {
      return;
    }
    // מעדכנים את המשמרת הפעילה עם שעת סיום עכשווית ומסמנים אותה כמאושרת ולא פעילה
    editShift(activeShift.id, {
      end: new Date().toISOString(),
      isActive: false,
      status: 'approved'
    });
  };

  // פונקציית עזר לסגירת תפריט הצד ומעבר לעמוד ההגדרות
  const handleNavigateToSettingsFromDrawer = () => {
    setShowDrawer(false);
    navigate('/settings');
  };

  // פונקציה שמקבלת את המשמרות הקבועות שנוצרו במודאל ומוסיפה כל אחת מהן ליומן
  const handleRecurringGenerate = (newShifts) => {
    for (let i = 0; i < newShifts.length; i++) {
      const shiftItem = newShifts[i];
      addShift(shiftItem.startISO, shiftItem.endISO);
    }
    alert(`הופקו ${newShifts.length} משמרות קבועות בהצלחה ליומן החודשי!`);
  };

  // שם התצוגה של המשתמש לברכה ולתפריט הפרופיל
  const userName = currentUser?.name || settings?.name || 'משתמש עצמאי';
  // מספר המשמרות שהושלמו בחודש הנוכחי
  const completedCount = currentMonthCompletedShifts.length;
  // בוחרים את סכום השכר הראשי להצגה (נטו אם קיים, אחרת ברוטו, אחרת 0.00)
  const displayedMainSalary = salaryData?.netSalaryBreakdown?.net || salaryData?.totalGrossPay || "0.00";
  // בודקים האם היו שעות שבת החודש כדי להחליט איך להציג את שורות השכר בפירוט
  const hasShabbatPay = salaryData ? parseFloat(salaryData.totalShabbatPay) > 0 : false;
  // בודקים האם יש שעות נוספות, נסיעות או בונוסים להצגה בפירוט
  const hasOvertimePay = salaryData ? parseFloat(salaryData.totalOTPay) > 0 : false;
  const hasTravelPay = salaryData ? parseFloat(salaryData.totalTravelPay) > 0 : false;
  const hasBonusPay = salaryData ? parseFloat(salaryData.totalBonusPay) > 0 : false;
  // בודקים האם יש התראות חכמות על כסף שעלול להיות חסר
  const hasMissingMoneyAlerts = Boolean(salaryData?.missingMoneyAlerts && salaryData.missingMoneyAlerts.length > 0);

  // מחזירים את כל התצוגה של דשבורד העובד העצמאי
  return (
    <div style={{ padding: '1rem 1rem 6rem 1rem', maxWidth: '520px', margin: '0 auto', fontFamily: "'Rubik', sans-serif" }}>

      {/* סרגל עליון עם כפתור תפריט צד, לוגו, ברכת שלום וכפתור פרופיל */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
        {/* צד ימין של הכותרת: כפתור המבורגר, לוגו ושם המשתמש */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          {/* כפתור לפתיחת תפריט הצד (Drawer) */}
          <button
            onClick={() => setShowDrawer(true)}
            style={{ background: '#f1f5f9', border: 'none', borderRadius: '12px', padding: '0.6rem', cursor: 'pointer', color: '#1e293b', display: 'flex', alignItems: 'center' }}
          >
            <Menu size={22} />
          </button>
          {/* תמונת הלוגו של StaffHub */}
          <img
            src="/logo.png"
            alt="StaffHub"
            style={{ width: '36px', height: '36px', borderRadius: '50%', border: '1.5 solid #000', boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }}
          />
          {/* שם האפליקציה וברכת שלום אישית */}
          <div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 900, color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              StaffHub
            </h1>
            <p style={{ fontSize: '0.75rem', color: '#64748b', margin: '0.1rem 0 0 0' }}>שלום {userName} 👋</p>
          </div>
        </div>

        {/* צד שמאל של הכותרת: אווטאר המשתמש ותפריט פרופיל נפתח */}
        <div style={{ position: 'relative' }}>
          {/* כפתור האות הראשונה של השם שפותח וסוגר את תפריט הפרופיל */}
          <button
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            style={{
              width: 42, height: 42, borderRadius: '14px', border: 'none', cursor: 'pointer',
              background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)', color: 'white',
              fontWeight: 800, fontSize: '1.1rem', boxShadow: '0 4px 14px rgba(59, 130, 246, 0.35)'
            }}
          >
            {userName.charAt(0)}
          </button>

          {/* תפריט הפרופיל הנפתח עם קישור להגדרות וכפתור התנתקות */}
          {showProfileMenu && (
            <>
              {/* שכבה שקופה על המסך שסוגרת את התפריט בלחיצה מחוץ לו */}
              <div style={{ position: 'fixed', inset: 0, zIndex: 90 }} onClick={() => setShowProfileMenu(false)} />
              {/* קופסת תפריט הפרופיל */}
              <div style={{ position: 'absolute', top: '120%', left: 0, background: 'white', borderRadius: '16px', padding: '0.5rem', width: '200px', boxShadow: '0 10px 40px rgba(0,0,0,0.15)', border: '1px solid #e2e8f0', zIndex: 100 }}>
                {/* פרטי המשתמש בראש התפריט */}
                <div style={{ padding: '0.75rem', borderBottom: '1px solid #f1f5f9', marginBottom: '0.5rem' }}>
                  <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.9rem' }}>{userName}</div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>מעקב עצמאי</div>
                </div>
                {/* כפתור מעבר לדף הגדרות השכר */}
                <button onClick={() => navigate('/settings')} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem', background: '#f8fafc', color: '#1e293b', border: 'none', borderRadius: '12px', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', marginBottom: '0.25rem' }}>
                  ⚙️ הגדרות שכר
                </button>
                {/* כפתור התנתקות מהמערכת */}
                <button onClick={handleLogout} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem', background: '#fef2f2', color: '#ef4444', border: 'none', borderRadius: '12px', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer' }}>
                  <LogOut size={16} /> התנתק
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* כרטיסיית שעון הנוכחות החי: אם אין משמרת פעילה מציגים כפתור התחלה, אחרת מציגים טיימר ורווח בלייב */}
      {!activeShift ? (
        /* כרטיסייה ירוקה להתחלת משמרת חדשה */
        <div style={{ background: 'linear-gradient(160deg, #f0fdf4, #ecfdf5)', border: '1px solid #bbf7d0', borderRadius: '20px', padding: '1.75rem 1.25rem', textAlign: 'center', marginBottom: '1.25rem', boxShadow: '0 4px 15px rgba(16, 185, 129, 0.08)' }}>
          {/* עיגול אייקון Play במרכז */}
          <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(16, 185, 129, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 0.75rem auto', color: '#059669' }}>
            <Play size={24} />
          </div>
          {/* כותרת והסבר קצר על השעון החי */}
          <h2 style={{ fontWeight: 800, fontSize: '1.1rem', color: '#065f46', marginBottom: '0.2rem' }}>מתחיל משמרת חדשה?</h2>
          <p style={{ fontSize: '0.8rem', color: '#047857', marginBottom: '1rem' }}>השעון יחשב את הרווח הכספי שלך בלייב ₪</p>
          {/* כפתור התחלת משמרת מיד עכשיו */}
          <button
            onClick={handlePunchIn}
            style={{ width: '100%', padding: '0.9rem', fontSize: '1rem', fontWeight: 800, border: 'none', borderRadius: '14px', cursor: 'pointer', background: 'linear-gradient(135deg, #10b981, #059669)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', boxShadow: '0 6px 20px rgba(16, 185, 129, 0.35)', fontFamily: 'inherit' }}
          >
            <Play size={18} /> התחל משמרת כעת
          </button>
        </div>
      ) : (
        /* כרטיסייה כהה שמוצגת בזמן משמרת פעילה עם טיימר רץ ומונה רווחים חי */
        <div style={{ background: 'linear-gradient(160deg, #0f172a 0%, #1e1b4b 100%)', borderRadius: '24px', padding: '1.75rem 1.25rem', textAlign: 'center', marginBottom: '1.25rem', border: '1px solid rgba(99, 102, 241, 0.3)', boxShadow: '0 10px 30px rgba(15, 23, 42, 0.4)', position: 'relative', overflow: 'hidden' }}>

          {/* תגית אדומה שמסמנת שהעובד נמצא כרגע במשמרת פעילה */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', background: 'rgba(239, 68, 68, 0.2)', color: '#fca5a5', padding: '0.3rem 0.8rem', borderRadius: '2rem', fontSize: '0.75rem', fontWeight: 800, marginBottom: '0.75rem' }}>
            <span style={{ width: 8, height: 8, background: '#ef4444', borderRadius: '50%', boxShadow: '0 0 8px #ef4444' }} /> במשמרת פעילה
          </div>

          {/* תצוגת השעון הדיגיטלי שמתעדכן בכל שנייה */}
          <div style={{ fontSize: '2.8rem', fontWeight: 800, color: 'white', fontFamily: "'Heebo', sans-serif", letterSpacing: '0.04em', lineHeight: 1, marginBottom: '0.75rem' }}>
            {liveDuration || '00:00:00'}
          </div>

          {/* קופסה שמציגה כמה כסף העובד הרוויח עד הרגע הזה */}
          <div style={{ background: 'rgba(255, 255, 255, 0.08)', borderRadius: '14px', padding: '0.6rem 1rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem', border: '1px solid rgba(255, 255, 255, 0.12)' }}>
            <span style={{ fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600 }}>הרווחת עד כה:</span>
            <span style={{ fontSize: '1.3rem', fontWeight: 800, color: '#34d399', fontFamily: "'Heebo', sans-serif" }}>₪{liveEarned}</span>
          </div>

          {/* כפתור אדום לסיום המשמרת ושמירתה ביומן */}
          <button
            onClick={handlePunchOutLive}
            style={{ width: '100%', padding: '0.85rem', border: 'none', borderRadius: '14px', fontWeight: 800, cursor: 'pointer', fontSize: '0.95rem', background: 'linear-gradient(135deg, #ef4444, #b91c1c)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', boxShadow: '0 4px 16px rgba(239, 68, 68, 0.35)', fontFamily: 'inherit' }}
          >
            <Square size={16} /> סיום משמרת ויציאה
          </button>
        </div>
      )}

      {/* כרטיסיית צפי השכר החודשי הראשי שמתאפסת אוטומטית כל חודש */}
      <div style={{ background: 'white', borderRadius: '24px', padding: '1.5rem', textAlign: 'center', marginBottom: '1.25rem', border: '1px solid #e2e8f0', boxShadow: '0 4px 20px rgba(0,0,0,0.03)', position: 'relative' }}>
        {/* כותרת הכרטיסייה עם שם החודש והשנה הנוכחיים */}
        <p style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem', marginBottom: '0.3rem' }}>
          <DollarSign size={15} color="#3b82f6" /> צפי שכר נטו לחודש {currentMonthLabel}
        </p>
        {/* הערת הבהרה שהסכום מתאפס בתחילת כל חודש וההיסטוריה נשמרת */}
        <p style={{ fontSize: '0.7rem', color: '#94a3b8', margin: '0 0 0.45rem 0' }}>
          מתאפס אוטומטית בתחילת כל חודש חדש (ההיסטוריה נשמרת בלשונית משמרות)
        </p>
        {/* הסכום הראשי הגדול של צפי השכר החודשי */}
        <h2 style={{ fontSize: '2.6rem', fontWeight: 800, lineHeight: 1, fontFamily: "'Heebo', sans-serif", background: 'linear-gradient(135deg, #2563eb, #3b82f6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', marginBottom: '0.6rem' }}>
          ₪{displayedMainSalary}
        </h2>

        {/* תגיות סיכום קצרות: סך שעות, שכר ברוטו ומספר המשמרות החודש */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.85rem' }}>
          <span style={{ background: '#ecfdf5', color: '#059669', padding: '0.25rem 0.65rem', borderRadius: '2rem', fontSize: '0.75rem', fontWeight: 700 }}>
            {salaryData?.totalHours || "0.00"} שעות
          </span>
          <span style={{ background: '#eff6ff', color: '#2563eb', padding: '0.25rem 0.65rem', borderRadius: '2rem', fontSize: '0.75rem', fontWeight: 700 }}>
            ברוטו: ₪{salaryData?.totalGrossPay || "0.00"}
          </span>
          <span style={{ background: '#fdf2f8', color: '#db2777', padding: '0.25rem 0.65rem', borderRadius: '2rem', fontSize: '0.75rem', fontWeight: 700 }}>
            {completedCount} משמרות
          </span>
        </div>

        {/* פירוט הכנסות וניכויים מלא שמוצג כשיש חישוב שכר נטו */}
        {salaryData?.netSalaryBreakdown && (
          <div style={{ background: '#f8fafc', borderRadius: '16px', padding: '1rem', textAlign: 'right', border: '1px solid #e2e8f0', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)' }}>
            {/* כותרת חלק ההכנסות (ברוטו) */}
            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#059669', marginBottom: '0.4rem', borderBottom: '1px solid #d1fae5', paddingBottom: '0.3rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>🟩 מה שנכנס לשכר (ברוטו)</span>
              <span style={{ color: '#059669', fontSize: '0.8rem' }}>+₪{salaryData.totalGrossPay}</span>
            </div>

            {/* אם יש שעות שבת, מפצלים את התצוגה לשכר רגיל ולשכר שבת בנפרד */}
            {hasShabbatPay ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#475569', marginBottom: '0.25rem' }}>
                  <span>שכר יסוד (רגיל):</span>
                  <span style={{ fontWeight: 700, color: '#059669' }}>+₪{salaryData.totalRegularPay || '0.00'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#475569', marginBottom: '0.25rem' }}>
                  <span>שכר תעריף שבת:</span>
                  <span style={{ fontWeight: 700, color: '#7c3aed' }}>+₪{salaryData.totalShabbatPay}</span>
                </div>
              </>
            ) : (
              /* כשאין שעות שבת מציגים שורה אחת של שכר בסיס */
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#475569', marginBottom: '0.25rem' }}>
                <span>שכר בסיס/יסוד:</span>
                <span style={{ fontWeight: 700, color: '#059669' }}>+₪{salaryData.totalBasePay || '0.00'}</span>
              </div>
            )}

            {/* שורת שעות נוספות (מוצגת רק אם נצברו שעות נוספות החודש) */}
            {hasOvertimePay && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#475569', marginBottom: '0.25rem' }}>
                <span>שעות נוספות (125%/150%):</span>
                <span style={{ fontWeight: 700, color: '#d97706' }}>+₪{salaryData.totalOTPay}</span>
              </div>
            )}

            {/* שורת החזרי נסיעות (מוצגת רק אם יש החזר נסיעות החודש) */}
            {hasTravelPay && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#475569', marginBottom: '0.25rem' }}>
                <span>החזר נסיעות:</span>
                <span style={{ fontWeight: 700, color: '#2563eb' }}>+₪{salaryData.totalTravelPay}</span>
              </div>
            )}

            {/* שורת בונוסים ותוספות (מוצגת רק אם יש תוספות החודש) */}
            {hasBonusPay && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#475569', marginBottom: '0.25rem' }}>
                <span>תוספות, בונוסים וארוחות:</span>
                <span style={{ fontWeight: 700, color: '#059669' }}>+₪{salaryData.totalBonusPay}</span>
              </div>
            )}

            {/* כותרת סיכום הניכויים מהשכר (מס הכנסה, ביטוח לאומי, פנסיה וכו') */}
            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#dc2626', margin: '0.65rem 0 0.4rem 0', borderBottom: '1px solid #fee2e2', paddingBottom: '0.3rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>🟥 מה שירד מהשכר (ניכויים)</span>
              <span style={{ color: '#dc2626', fontSize: '0.75rem' }}>
                -₪{salaryData.netSalaryBreakdown.deductions?.total || '0'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* אזור התראות חכמות שמופיע רק אם המערכת זיהתה תוספות שכר אפשריות שחסרות */}
      {hasMissingMoneyAlerts && (
        <div style={{ background: 'linear-gradient(135deg, #fef2f2, #fff1f2)', borderRadius: '16px', padding: '1rem', marginBottom: '1.25rem', border: '1px solid #fecaca' }}>
          {/* כותרת אזור ההתראות */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#dc2626', fontWeight: 800, fontSize: '0.88rem', marginBottom: '0.4rem' }}>
            <Zap size={16} /> התראות AI לשכר שלך
          </div>
          {/* מעבר על כל התראה והצגת הסיבה, התאריך והסכום המומלץ */}
          {salaryData.missingMoneyAlerts.map((alert, idx) => (
            <div key={idx} style={{ background: 'white', padding: '0.65rem 0.85rem', borderRadius: '10px', marginTop: '0.4rem', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
              <p style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569', margin: '0 0 0.2rem 0' }}>{alert.reason}</p>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{format(new Date(alert.date), 'dd/MM/yyyy')}</span>
                <span style={{ fontWeight: 800, color: '#dc2626', fontSize: '0.82rem' }}>תוספת מומלצת: ₪{alert.amount}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* תפריט צד נפתח (Drawer) עם קישורים להגדרות ולכלים המהירים */}
      {showDrawer && (
        <>
          {/* רקע כהה מאחורי תפריט הצד שסוגר אותו בלחיצה */}
          <div style={{ position: 'fixed', inset: 0, zIndex: 2000, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(3px)' }} onClick={() => setShowDrawer(false)} />

          {/* גוף תפריט הצד הכהה בצד ימין של המסך */}
          <div style={{
            position: 'fixed', top: 0, right: 0, bottom: 0, width: '280px', zIndex: 2001,
            background: '#1e1e24', color: 'white', display: 'flex', flexDirection: 'column',
            boxShadow: '-10px 0 30px rgba(0,0,0,0.4)', transition: 'all 0.3s ease',
            fontFamily: "'Rubik', sans-serif"
          }}>
            {/* ראש תפריט הצד עם פרטי המשתמש וכפתור סגירה */}
            <div style={{ padding: '1.5rem 1.25rem', borderBottom: '1px solid rgba(255,255,255,0.1)', background: '#16161a' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  {/* אייקון אות ראשונה של המשתמש */}
                  <div style={{ width: 44, height: 44, borderRadius: '14px', background: '#3b82f6', color: 'white', fontWeight: 800, fontSize: '1.2rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {userName.charAt(0)}
                  </div>
                  {/* שם ומייל של המשתמש */}
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>{userName}</div>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{currentUser?.email || 'מעקב אישי'}</div>
                  </div>
                </div>
                {/* כפתור סגירת תפריט הצד */}
                <button onClick={() => setShowDrawer(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}>
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* רשימת אפשרויות הניווט והכלים בתוך תפריט הצד */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '1rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>

              {/* קישור לעמוד ההגדרות - מידע אישי */}
              <button onClick={handleNavigateToSettingsFromDrawer} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem 1rem', borderRadius: '12px', background: 'transparent', color: '#f1f5f9', border: 'none', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', textAlign: 'right', width: '100%' }}>
                <User size={18} color="#3b82f6" /> מידע אישי והגדרות
              </button>

              {/* קישור לעמוד ההגדרות - תעריפי שכר */}
              <button onClick={handleNavigateToSettingsFromDrawer} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem 1rem', borderRadius: '12px', background: 'transparent', color: '#f1f5f9', border: 'none', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', textAlign: 'right', width: '100%' }}>
                <DollarSign size={18} color="#10b981" /> תעריפי שכר ותנאים
              </button>

              {/* קישור לעמוד ההגדרות - תוספות ונסיעות */}
              <button onClick={handleNavigateToSettingsFromDrawer} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem 1rem', borderRadius: '12px', background: 'transparent', color: '#f1f5f9', border: 'none', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', textAlign: 'right', width: '100%' }}>
                <TrendingUp size={18} color="#f59e0b" /> תוספות, נסיעות ובונוסים
              </button>

              {/* קישור לעמוד ההגדרות - פנסיה והשתלמות */}
              <button onClick={handleNavigateToSettingsFromDrawer} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem 1rem', borderRadius: '12px', background: 'transparent', color: '#f1f5f9', border: 'none', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', textAlign: 'right', width: '100%' }}>
                <ShieldCheck size={18} color="#ec4899" /> ניכויים, פנסיה והשתלמות
              </button>

              {/* קישור לעמוד ההגדרות - מיסים ונקודות זיכוי */}
              <button onClick={handleNavigateToSettingsFromDrawer} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem 1rem', borderRadius: '12px', background: 'transparent', color: '#f1f5f9', border: 'none', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', textAlign: 'right', width: '100%' }}>
                <Award size={18} color="#8b5cf6" /> מיסים, זיכויים ופטור מוטב
              </button>

              {/* קו הפרדה בין קישורי ההגדרות לכלים המהירים */}
              <div style={{ height: '1px', background: 'rgba(255,255,255,0.1)', margin: '0.5rem 0' }} />

              {/* כפתור לפתיחת מודאל מחולל המשמרות הקבועות */}
              <button onClick={() => { setShowDrawer(false); setShowRecurringModal(true); }} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem 1rem', borderRadius: '12px', background: 'rgba(139, 92, 246, 0.15)', color: '#c4b5fd', border: 'none', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', textAlign: 'right', width: '100%' }}>
                <RefreshCw size={18} color="#a78bfa" /> משמרות קבועות
              </button>

              {/* כפתור לפתיחת מודאל מחשבון השכר המהיר */}
              <button onClick={() => { setShowDrawer(false); setShowQuickCalcModal(true); }} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem 1rem', borderRadius: '12px', background: 'rgba(59, 130, 246, 0.15)', color: '#93c5fd', border: 'none', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', textAlign: 'right', width: '100%' }}>
                <Calculator size={18} color="#60a5fa" /> מחשבון שכר מהיר (ברוטו לנטו)
              </button>

              {/* כפתור לפתיחת מודאל מדריך זכויות העובדים */}
              <button onClick={() => { setShowDrawer(false); setShowRightsGuideModal(true); }} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem 1rem', borderRadius: '12px', background: 'rgba(16, 185, 129, 0.15)', color: '#6ee7b7', border: 'none', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', textAlign: 'right', width: '100%' }}>
                <BookOpen size={18} color="#34d399" /> מדריך זכויות עובדים
              </button>

            </div>

            {/* אזור תחתון של תפריט הצד עם כפתור ההתנתקות */}
            <div style={{ padding: '1rem', borderTop: '1px solid rgba(255,255,255,0.1)', background: '#16161a' }}>
              <button onClick={handleLogout} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '0.75rem', background: '#fef2f2', color: '#ef4444', border: 'none', borderRadius: '12px', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer' }}>
                <LogOut size={16} /> התנתק מהמערכת
              </button>
            </div>

          </div>
        </>
      )}

      {/* מודאל מחשבון השכר המהיר */}
      <QuickSalaryCalculatorModal isOpen={showQuickCalcModal} onClose={() => setShowQuickCalcModal(false)} />

      {/* מודאל מדריך זכויות העובדים */}
      <EmployeeRightsGuideModal isOpen={showRightsGuideModal} onClose={() => setShowRightsGuideModal(false)} />

      {/* מודאל יצירת משמרות קבועות לכל החודש */}
      <RecurringShiftsModal
        isOpen={showRecurringModal}
        onClose={() => setShowRecurringModal(false)}
        onGenerate={handleRecurringGenerate}
      />

    </div>
  );
}
