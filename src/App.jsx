// מייבאים את ריאקט ואת ה-Hook שרץ בעליית הקומפוננטה
import React, { useEffect, useState } from 'react';
// מייבאים את רכיבי הניווט והניתוב בין עמודים מ-react-router-dom
import { BrowserRouter as Router, Routes, Route, Link, useLocation, Navigate, useNavigate } from 'react-router-dom';
// מייבאים אייקונים מעוצבים מספריית lucide-react לתפריטים
import { Home, Scan, ArrowLeftRight, LayoutDashboard, CalendarDays, Wallet, Settings, Building2, DollarSign, CalendarCheck, LogOut, ShieldAlert, ArrowRight } from 'lucide-react';
// מייבאים את פונקציית ההתנתקות מפיירבייס
import { logoutUser } from './services/firebaseService';
// מייבאים את דשבורד העובד הרגיל
import EmployeeDashboard from './pages/Employee/EmployeeDashboard';
// מייבאים את עמוד סורק המשמרות
import ScheduleScanner from './pages/Employee/ScheduleScanner';
// מייבאים את עמוד החלפת משמרות בין עובדים
import ShiftSwap from './pages/Employee/ShiftSwap';
// מייבאים את עמוד הגדרות העובד
import EmployeeSettings from './pages/Employee/EmployeeSettings';
// מייבאים את הדשבורד הראשי של המנהל
import ManagerDashboard from './pages/Manager/ManagerDashboard';
// מייבאים את עמוד השיבוץ האוטומטי החכם
import AutoScheduler from './pages/Manager/AutoScheduler';
// מייבאים את עמוד ייצוא נתוני השכר
import PayrollExport from './pages/Manager/PayrollExport';
// מייבאים את עמוד ניהול העסק
import BusinessManagement from './pages/Manager/BusinessManagement';
// מייבאים את עמוד ניהול הקופה והטיפים
import CashierManagement from './pages/Manager/CashierManagement';
// מייבאים את לוח המשמרות של המנהל
import ShiftCalendar from './pages/Manager/ShiftCalendar';
// מייבאים את דשבורד המנכ"ל לניהול כלל הסניפים
import SuperAdminDashboard from './pages/Admin/SuperAdminDashboard';
// מייבאים את דשבורד הנהלת החשבונות לעצמאים
import BookkeepingDashboard from './pages/SelfEmployed/BookkeepingDashboard';
// מייבאים את עמוד הגשת אילוצים לעובד
import EmployeeConstraints from './pages/Employee/EmployeeConstraints';
// מייבאים את ספק הנתונים הגלובלי של האפליקציה ואת ה-Hook לשימוש בו
import { AppProvider, useAppContext } from './context/AppContext';
// מייבאים את רכיב היועץ החכם למנהלים
import SmartAdvisor from './components/SmartAdvisor';
// מייבאים את עמוד ההתחברות למערכת
import EmployeeLogin from './pages/Employee/EmployeeLogin';
// מייבאים את המעטפת העיצובית למשתמש עצמאי
import IndependentLayout from './components/IndependentLayout';
// מייבאים את הדשבורד של משתמש עצמאי
import IndependentDashboard from './pages/Independent/IndependentDashboard';
// מייבאים את עמוד ההגדרות למשתמש עצמאי
import IndependentSettings from './pages/Independent/IndependentSettings';
// מייבאים את עמוד המשמרות למשתמש עצמאי
import IndependentShifts from './pages/Independent/IndependentShifts';
// מייבאים את הפונקציה שמושכת ושומרת זמני שבת מ-Hebcal
import { fetchAndCacheShabbatTimes } from './services/shabbatService';
// מייבאים את הרכיב שתופס שגיאות ריצה כדי שהאפליקציה לא תקרוס לגמרי
import { ErrorBoundary } from './components/ErrorBoundary';
// מייבאים את קובץ ה-CSS הראשי
import './index.css';

// סרגל ניווט תחתון פשוט שמוצג לעובדים בממשק מובייל
function MobileNav() {
  // מקבלים את אובייקט הכתובת הנוכחית בדפדפן
  const location = useLocation();
  // שומרים את הנתיב הנוכחי (למשל /scan או /)
  const currentPath = location.pathname;

  // פונקציית עזר שמחזירה את מחלקת העיצוב המתאימה לכפתור לפי הנתיב הפעיל
  function getNavClass(targetPath) {
    // אם המשתמש נמצא כרגע בנתיב הזה מוסיפים את המחלקה active
    if (currentPath === targetPath) {
      return 'nav-item active';
    }
    // אחרת מחזירים רק את מחלקת הבסיס
    return 'nav-item';
  }

  // מחזירים את סרגל הניווט התחתון עם כל הקישורים
  return (
    <nav className="bottom-nav">
      {/* קישור לעמוד הבית של העובד */}
      <Link to="/" className={getNavClass('/')}>
        {/* אייקון בית */}
        <Home size={24} />
        {/* טקסט הכפתור */}
        <span>בית</span>
      </Link>
      {/* קישור לעמוד סריקת המשמרות */}
      <Link to="/scan" className={getNavClass('/scan')}>
        {/* אייקון סריקה */}
        <Scan size={24} />
        {/* טקסט הכפתור */}
        <span>משמרות</span>
      </Link>
      {/* קישור לעמוד הזנת אילוצים */}
      <Link to="/constraints" className={getNavClass('/constraints')}>
        {/* אייקון לוח שנה עם וי */}
        <CalendarCheck size={24} />
        {/* טקסט הכפתור */}
        <span>אילוצים</span>
      </Link>
      {/* קישור לעמוד החלפת משמרות */}
      <Link to="/swap" className={getNavClass('/swap')}>
        {/* אייקון חצים להחלפה */}
        <ArrowLeftRight size={24} />
        {/* טקסט הכפתור */}
        <span>החלפות</span>
      </Link>
      {/* קישור לעמוד ההגדרות */}
      <Link to="/settings" className={getNavClass('/settings')}>
        {/* אייקון גלגל שיניים */}
        <Settings size={24} />
        {/* טקסט הכפתור */}
        <span>הגדרות</span>
      </Link>
    </nav>
  );
}

// סרגל ניווט צדדי עבור ממשק המנהל
function ManagerNav() {
  // מקבלים את הכתובת הנוכחית כדי לסמן את הקישור הפעיל
  const location = useLocation();
  // שולפים את הנתיב הנוכחי מהכתובת
  const currentPath = location.pathname;
  // מקבלים פונקציה שמאפשרת לנווט בין עמודים מתוך הקוד
  const navigate = useNavigate();
  // מושכים מהקונטקסט את תפקיד המשתמש, מזהה העסק הפעיל ופונקציית היציאה מהתחזות לסניף
  const { userRole, activeBusinessId, stopImpersonating } = useAppContext();

  // פונקציה שמטפלת בהתנתקות המנהל מהמערכת
  const handleLogout = async () => {
    try {
      // מבצעים התנתקות מול פיירבייס
      await logoutUser();
      // מעבירים את המשתמש חזרה למסך ההתחברות
      navigate('/login');
    } catch (err) {
      // במקרה של שגיאה בהתנתקות מדפיסים אותה לקונסול
      console.error(err);
    }
  };

  // פונקציה שמחזירה את המנכ"ל מניהול סניף ספציפי בחזרה ללוח המנכ"ל
  const handleReturnToAdmin = () => {
    // מבטלים את מצב ההתחזות לסניף
    stopImpersonating();
    // מנווטים חזרה לדף המנכ"ל
    navigate('/super-admin');
  };

  // פונקציית עזר שבונה את עיצוב הקישור בתפריט הצדדי לפי מצב פעיל או לא פעיל
  function getManagerLinkStyle(targetPath) {
    // בודקים אם הקישור הוא הדף הנוכחי
    const isActive = currentPath === targetPath;
    // קובעים צבע רקע כחול בהיר אם הדף פעיל, אחרת שקוף
    let backgroundColor = 'transparent';
    // קובעים צבע טקסט ראשי כברירת מחדל
    let textColor = 'var(--text-primary)';
    if (isActive) {
      backgroundColor = 'rgba(59, 130, 246, 0.1)';
      textColor = 'var(--accent-primary)';
    }

    // מחזירים את אובייקט העיצוב המוכן לקישור
    return {
      display: 'flex',
      alignItems: 'center',
      gap: '0.75rem',
      padding: '0.75rem',
      borderRadius: 'var(--radius-md)',
      background: backgroundColor,
      color: textColor,
      textDecoration: 'none',
      fontWeight: 600
    };
  }

  // אובייקט עיצוב לסרגל הצדדי של המנהל
  const sidebarStyle = {
    width: '250px',
    background: 'rgba(255, 255, 255, 0.8)',
    backdropFilter: 'blur(12px)',
    borderLeft: '1px solid var(--border-glass)',
    padding: '2rem 1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    height: '100vh',
    position: 'sticky',
    top: 0
  };

  // בודקים האם המשתמש הנוכחי הוא מנכ"ל שנכנס כרגע לנהל סניף מסוים
  const showReturnToAdminButton = userRole === 'ceo' && activeBusinessId;

  // מחזירים את התצוגה של סרגל המנהל
  return (
    <div style={sidebarStyle}>
      {/* כותרת פורטל המנהל */}
      <h2 style={{ marginBottom: '2rem', fontSize: '1.5rem', fontWeight: 800 }} className="text-gradient">Manager Portal</h2>

      {/* אם מנכ"ל צופה כרגע בסניף, מציגים כפתור חזרה ללוח המנכ"ל */}
      {showReturnToAdminButton && (
        <button onClick={handleReturnToAdmin} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', cursor: 'pointer', fontWeight: 600, marginBottom: '1rem' }}>
          {/* אייקון חץ חזרה */}
          <ArrowRight size={20} />
          {/* טקסט הכפתור */}
          <span>חזור ללוח מנכ"ל</span>
        </button>
      )}

      {/* קישור לדף ניהול העובדים */}
      <Link to="/manager" style={getManagerLinkStyle('/manager')}>
        {/* אייקון דשבורד */}
        <LayoutDashboard size={20} />
        {/* תווית הקישור */}
        <span>ניהול עובדים</span>
      </Link>
      {/* קישור לדף לוח המשמרות */}
      <Link to="/manager/calendar" style={getManagerLinkStyle('/manager/calendar')}>
        {/* אייקון לוח שנה */}
        <CalendarDays size={20} />
        {/* תווית הקישור */}
        <span>לוח משמרות</span>
      </Link>
      {/* קישור לדף השיבוץ החכם */}
      <Link to="/manager/schedule" style={getManagerLinkStyle('/manager/schedule')}>
        {/* אייקון הגדרות */}
        <Settings size={20} />
        {/* תווית הקישור */}
        <span>שיבוץ חכם AI</span>
      </Link>
      {/* קישור לדף ייצוא השכר */}
      <Link to="/manager/payroll" style={getManagerLinkStyle('/manager/payroll')}>
        {/* אייקון ארנק */}
        <Wallet size={20} />
        {/* תווית הקישור */}
        <span>ייצוא שכר</span>
      </Link>
      {/* קישור לדף הזנת קופה וטיפים */}
      <Link to="/manager/cashier" style={getManagerLinkStyle('/manager/cashier')}>
        {/* אייקון דולר */}
        <DollarSign size={20} />
        {/* תווית הקישור */}
        <span>הזנת קופה וטיפים</span>
      </Link>
      {/* קישור לדף ניהול העסק */}
      <Link to="/manager/business" style={getManagerLinkStyle('/manager/business')}>
        {/* אייקון בניין */}
        <Building2 size={20} />
        {/* תווית הקישור */}
        <span>ניהול עסק</span>
      </Link>

      {/* אזור תחתון בסרגל עבור כפתור ההתנתקות */}
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {/* כפתור התנתקות למנהל */}
        <button onClick={handleLogout} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#fef2f2', color: '#ef4444', border: 'none', padding: '0.75rem', borderRadius: '12px', cursor: 'pointer', fontWeight: 700, transition: 'background 0.2s', width: '100%' }}>
          {/* אייקון יציאה */}
          <LogOut size={18} /> התנתקות מנהל
        </button>
      </div>
    </div>
  );
}

// סרגל ניווט צדדי המיועד אך ורק למנכ"ל הרשת (Super Admin)
function SuperAdminNav() {
  // מקבלים את הנתיב הנוכחי בדפדפן
  const location = useLocation();
  // שומרים את הנתיב במשתנה נוח
  const currentPath = location.pathname;
  // מקבלים את פונקציית הניווט
  const navigate = useNavigate();

  // פונקציה שמנתקת את המנכ"ל ומעבירה למסך התחברות
  const handleLogout = async () => {
    try {
      // מנתקים את המשתמש בפיירבייס
      await logoutUser();
      // עוברים לעמוד ההתחברות
      navigate('/login');
    } catch (err) {
      // מדפיסים שגיאה אם ההתנתקות נכשלה
      console.error(err);
    }
  };

  // בודקים האם אנחנו נמצאים בדף המנכ"ל כדי לעצב את הקישור בהתאם
  const isSuperAdminActive = currentPath === '/super-admin';
  // קובעים צבע רקע וצבע טקסט לקישור הראשי של המנכ"ל
  let adminLinkBg = 'transparent';
  let adminLinkColor = 'var(--text-primary)';
  if (isSuperAdminActive) {
    adminLinkBg = 'rgba(239, 68, 68, 0.1)';
    adminLinkColor = '#ef4444';
  }

  // אובייקט עיצוב לסרגל הצדדי של המנכ"ל
  const sidebarStyle = {
    width: '250px',
    background: 'rgba(255, 255, 255, 0.8)',
    backdropFilter: 'blur(12px)',
    borderLeft: '1px solid var(--border-glass)',
    padding: '2rem 1rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
    height: '100vh',
    position: 'sticky',
    top: 0
  };

  // מחזירים את תצוגת סרגל המנכ"ל
  return (
    <div style={sidebarStyle}>
      {/* כותרת פורטל המנכ"ל */}
      <h2 style={{ marginBottom: '2rem', fontSize: '1.5rem', fontWeight: 800, color: '#ef4444' }} className="text-gradient">CEO Portal</h2>

      {/* קישור לדף ניהול הרשת והסניפים */}
      <Link to="/super-admin" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: adminLinkBg, color: adminLinkColor, textDecoration: 'none', fontWeight: 600 }}>
        {/* אייקון מגן לניהול בכיר */}
        <ShieldAlert size={20} />
        {/* תווית הקישור */}
        <span>ניהול רשת וסניפים</span>
      </Link>

      {/* אזור תחתון לכפתור התנתקות */}
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {/* כפתור התנתקות למנכ"ל */}
        <button onClick={handleLogout} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#fef2f2', color: '#ef4444', border: 'none', padding: '0.75rem', borderRadius: '12px', cursor: 'pointer', fontWeight: 700, transition: 'background 0.2s', width: '100%' }}>
          {/* אייקון יציאה */}
          <LogOut size={18} /> התנתקות מנכ"ל
        </button>
      </div>
    </div>
  );
}

// מעטפת תצוגה לעמודי העובד הכוללת את סרגל הניווט התחתון
function EmployeeLayout({ children }) {
  // מחזירים קונטיינר עם מרווח תחתון כדי שהסרגל לא יסתיר את התוכן
  return (
    <div style={{ paddingBottom: '80px', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      {/* התוכן של העמוד הפנימי */}
      {children}
      {/* סרגל הניווט התחתון למובייל */}
      <MobileNav />
    </div>
  );
}

// שומר מסך שבודק שהמשתמש מחובר לפני שמציג לו את עמודי העובד או העצמאי
function EmployeeAuthGuard({ children }) {
  // מושכים מהקונטקסט את המשתמש המחובר ואת מצב הטעינה
  const { currentUser, loadingAuth } = useAppContext();

  // אם עדיין בודקים מול פיירבייס האם המשתמש מחובר, מציגים הודעת טעינה
  if (loadingAuth) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        {/* טקסט טעינה */}
        טוען...
      </div>
    );
  }

  // אם אין משתמש מחובר, מעבירים אותו מיד לעמוד ההתחברות
  if (!currentUser) {
    return <Navigate to="/login" />;
  }

  // אם המשתמש הוא עצמאי, מציגים לו את המעטפת הייעודית לעצמאים
  if (currentUser.role === 'independent') {
    return <IndependentLayout>{children}</IndependentLayout>;
  }

  // עבור עובד רגיל מציגים את מעטפת העובד
  return <EmployeeLayout>{children}</EmployeeLayout>;
}

// קומפוננטה שבוחרת איזה דף בית להציג לפי סוג המשתמש
function HomeRoute() {
  // שולפים את פרטי המשתמש הנוכחי מהקונטקסט
  const { currentUser } = useAppContext();
  // אם זה משתמש עצמאי מציגים את הדשבורד לעצמאים
  if (currentUser && currentUser.role === 'independent') {
    return <IndependentDashboard />;
  }
  // אחרת מציגים את דשבורד העובד הרגיל
  return <EmployeeDashboard />;
}

// קומפוננטה שבוחרת איזה עמוד הגדרות להציג לפי סוג המשתמש
function SettingsRoute() {
  // שולפים את המשתמש הנוכחי מהקונטקסט
  const { currentUser } = useAppContext();
  // אם המשתמש עצמאי מציגים לו את הגדרות העצמאי
  if (currentUser && currentUser.role === 'independent') {
    return <IndependentSettings />;
  }
  // אחרת מציגים את עמוד הגדרות העובד
  return <EmployeeSettings />;
}

// מעטפת תצוגה לדשבורד המנהל הכוללת תפריט צדדי ויועץ חכם
function ManagerLayout({ children }) {
  // מחזירים פריסת פלקס עם תפריט צדדי ותוכן ראשי
  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      {/* סרגל הניווט הצדדי של המנהל */}
      <ManagerNav />
      {/* אזור התוכן הראשי הנגלל */}
      <div style={{ flex: 1, padding: '2rem', overflowY: 'auto' }}>
        {/* התוכן של העמוד הפעיל */}
        {children}
      </div>
      {/* צ'אט היועץ החכם למנהל */}
      <SmartAdvisor />
    </div>
  );
}

// מעטפת תצוגה ייעודית לדשבורד המנכ"ל
function SuperAdminLayout({ children }) {
  // מחזירים פריסה עם סרגל המנכ"ל והתוכן המרכזי
  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      {/* סרגל הניווט הצדדי של המנכ"ל */}
      <SuperAdminNav />
      {/* אזור התוכן המרכזי */}
      <div style={{ flex: 1, padding: '2rem', overflowY: 'auto' }}>
        {/* התוכן של העמוד הפעיל */}
        {children}
      </div>
    </div>
  );
}

// שומר מסך שמוודא שרק מנהל או מנכ"ל יכולים להיכנס לעמודי הניהול
function ManagerAuthGuard({ children }) {
  // מושכים מהקונטקסט את המשתמש, תפקידו ומצב טעינת האימות
  const { currentUser, userRole, loadingAuth } = useAppContext();

  // בזמן טעינת האימות מציגים הודעת טעינה במרכז המסך
  if (loadingAuth) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        {/* טקסט טעינה */}
        טוען...
      </div>
    );
  }

  // אם אין משתמש מחובר מפנים לדף ההתחברות
  if (!currentUser) {
    return <Navigate to="/login" />;
  }

  // בודקים אם למשתמש יש הרשאת מנהל, מנכ"ל או מייל אדמין
  const isAuthorizedManager = userRole === 'ceo' || userRole === 'manager' || currentUser.email === 'admin@example.com';
  // אם יש הרשאה מציגים את מעטפת המנהל עם התוכן
  if (isAuthorizedManager) {
    return <ManagerLayout>{children}</ManagerLayout>;
  }

  // אם אין הרשאה מחזירים לעמוד ההתחברות
  return <Navigate to="/login" />;
}

// שומר מסך שמוודא שרק מנכ"ל יכול להיכנס לפורטל המנכ"ל
function SuperAdminAuthGuard({ children }) {
  // שולפים את פרטי המשתמש, תפקידו ומצב הטעינה
  const { currentUser, userRole, loadingAuth } = useAppContext();

  // אם האימות עדיין בטעינה מציגים מסך טעינה
  if (loadingAuth) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        {/* טקסט טעינה */}
        טוען...
      </div>
    );
  }

  // אם אין משתמש או שהתפקיד שלו אינו מנכ"ל, מפנים לעמוד ההתחברות
  if (!currentUser || userRole !== 'ceo') {
    return <Navigate to="/login" />;
  }

  // אם זה מנכ"ל מאושר מציגים את מעטפת המנכ"ל
  return <SuperAdminLayout>{children}</SuperAdminLayout>;
}

// הקומפוננטה הראשית של האפליקציה שמגדירה את כל הנתיבים
function App() {
  // אפקט שרץ פעם אחת בעליית האפליקציה
  useEffect(() => {
    // מושכים ושומרים בזיכרון המקומי את זמני השבת לחישובי שכר מדויקים
    fetchAndCacheShabbatTimes();
  }, []);

  // מחזירים את עץ הרכיבים והנתיבים של המערכת
  return (
    <ErrorBoundary>
      {/* מספקים את הקונטקסט הגלובלי לכל רכיבי האפליקציה */}
      <AppProvider>
        {/* מפעילים את מערכת הניווט בין העמודים */}
        <Router>
          {/* מגדירים את כל המסלולים האפשריים באפליקציה */}
          <Routes>
            {/* נתיבי התחברות, עובדים ועצמאים */}
            <Route path="/login" element={<EmployeeLogin />} />
            {/* נתיב הבית שמנתב לעובד או לעצמאי */}
            <Route path="/" element={<EmployeeAuthGuard><HomeRoute /></EmployeeAuthGuard>} />
            {/* נתיב ניהול משמרות למשתמש עצמאי */}
            <Route path="/shifts" element={<EmployeeAuthGuard><IndependentShifts /></EmployeeAuthGuard>} />
            {/* נתיב סריקת משמרות מטקסט או תמונה */}
            <Route path="/scan" element={<EmployeeAuthGuard><ScheduleScanner /></EmployeeAuthGuard>} />
            {/* נתיב החלפת משמרות */}
            <Route path="/swap" element={<EmployeeAuthGuard><ShiftSwap /></EmployeeAuthGuard>} />
            {/* נתיב הגשת אילוצים */}
            <Route path="/constraints" element={<EmployeeAuthGuard><EmployeeConstraints /></EmployeeAuthGuard>} />
            {/* נתיב הגדרות אישיות */}
            <Route path="/settings" element={<EmployeeAuthGuard><SettingsRoute /></EmployeeAuthGuard>} />

            {/* נתיבי ממשק המנהל */}
            <Route path="/manager" element={<ManagerAuthGuard><ManagerDashboard /></ManagerAuthGuard>} />
            {/* נתיב לוח המשמרות של המנהל */}
            <Route path="/manager/calendar" element={<ManagerAuthGuard><ShiftCalendar /></ManagerAuthGuard>} />
            {/* נתיב מחולל השיבוץ האוטומטי */}
            <Route path="/manager/schedule" element={<ManagerAuthGuard><AutoScheduler /></ManagerAuthGuard>} />
            {/* נתיב ייצוא דוחות שכר */}
            <Route path="/manager/payroll" element={<ManagerAuthGuard><PayrollExport /></ManagerAuthGuard>} />
            {/* נתיב ניהול קופה וטיפים */}
            <Route path="/manager/cashier" element={<ManagerAuthGuard><CashierManagement /></ManagerAuthGuard>} />
            {/* נתיב הגדרות וניהול העסק */}
            <Route path="/manager/business" element={<ManagerAuthGuard><BusinessManagement /></ManagerAuthGuard>} />

            {/* נתיבי מנכ"ל והנהלת חשבונות לעצמאים */}
            <Route path="/super-admin" element={<SuperAdminAuthGuard><SuperAdminDashboard /></SuperAdminAuthGuard>} />
            {/* נתיב דשבורד הנהלת חשבונות לעצמאי */}
            <Route path="/self-employed" element={<BookkeepingDashboard />} />
          </Routes>
        </Router>
      </AppProvider>
    </ErrorBoundary>
  );
}

// מייצאים את הקומפוננטה הראשית לשימוש ב-main.jsx
export default App;
