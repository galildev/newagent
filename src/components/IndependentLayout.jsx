// מייבאים את ריאקט ליצירת הקומפוננטות
import React from 'react';
// מייבאים קישורים ואת ההוק useLocation מ-react-router-dom כדי לדעת באיזה דף אנחנו נמצאים
import { Link, useLocation } from 'react-router-dom';
// מייבאים את האייקונים של סרגל הניווט התחתון
import { Home, Calendar, Settings } from 'lucide-react';

// קומפוננטה פנימית שמציגה את סרגל הניווט התחתון במובייל עבור משתמש עצמאי
function IndependentMobileNav() {
  // שולפים את אובייקט המיקום הנוכחי בנתב כדי לבדוק מה הכתובת הפעילה
  const location = useLocation();
  // שומרים את הנתיב הנוכחי במשתנה פשוט לקריאות
  const currentPath = location.pathname;

  // קובעים לכל קישור האם הוא כרגע הפעיל כדי לצבוע אותו בהתאם
  const homeClassName = currentPath === '/' ? 'nav-item active' : 'nav-item';
  // בודקים האם המשתמש נמצא כרגע במסך המשמרות
  const shiftsClassName = currentPath === '/shifts' ? 'nav-item active' : 'nav-item';
  // בודקים האם המשתמש נמצא כרגע במסך הגדרות השכר
  const settingsClassName = currentPath === '/settings' ? 'nav-item active' : 'nav-item';

  // מחזירים את סרגל הניווט התחתון עם שלושת הכפתורים
  return (
    <nav className="bottom-nav">
      {/* כפתור ניווט לדף הבית של הדשבורד */}
      <Link to="/" className={homeClassName}>
        <Home size={24} />
        <span>בית</span>
      </Link>
      {/* כפתור ניווט לעמוד פירוט והיסטוריית המשמרות */}
      <Link to="/shifts" className={shiftsClassName}>
        <Calendar size={24} />
        <span>משמרות</span>
      </Link>
      {/* כפתור ניווט לעמוד הגדרות השכר האישיות */}
      <Link to="/settings" className={settingsClassName}>
        <Settings size={24} />
        <span>הגדרות שכר</span>
      </Link>
    </nav>
  );
}

// קומפוננטת מעטפת (Layout) לעמודי המשתמש העצמאי שמוסיפה רווח תחתון ואת סרגל הניווט
export default function IndependentLayout({ children }) {
  // מחזירים עטיפה שמונעת מהתוכן להסתתר מאחורי סרגל הניווט התחתון
  return (
    <div style={{ paddingBottom: '80px', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      {/* התוכן של הדף הנוכחי שמועבר לתוך ה-Layout */}
      {children}
      {/* סרגל הניווט התחתון הקבוע */}
      <IndependentMobileNav />
    </div>
  );
}
