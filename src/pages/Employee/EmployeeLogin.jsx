// ייבוא ריאקט והוק useState לניהול הלשוניות ושדות הטופס
import React, { useState } from 'react';
// ייבוא הוק ניווט של React Router
import { useNavigate } from 'react-router-dom';
// ייבוא אייקונים למסך ההתחברות וההרשמה
import { Mail, Lock, UserCheck, Loader2, Crown, Building2, User, ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react';
// ייבוא הקונטקסט כדי לעדכן את הגדרות המשתמש מיד לאחר התחברות
import { useAppContext } from '../../context/AppContext';
// ייבוא פונקציות האימות ומסד הנתונים מפיירבייס
import { getEmployeeByEmail, loginUser, registerUser, addEmployee, addBusiness, logoutUser } from '../../services/firebaseService';

// קומפוננטת מסך ההתחברות וההרשמה (תומכת בעובד עצמאי, עובד בעסק ומנהל עסק)
export default function EmployeeLogin() {
  // לשונית ראשית: 'independent' לעובד עצמאי (ברירת מחדל) או 'business' לעסקים
  const [mainTab, setMainTab] = useState('independent');
  // מצב משני: 'login' להתחברות או 'register' להרשמה חדשה
  const [mode, setMode] = useState('login');

  // שדות הטפסים השונים (אימייל, סיסמה, שם מלא, שכר שעתי ושם עסק)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [baseRate, setBaseRate] = useState('40');
  const [companyName, setCompanyName] = useState('');

  // הודעת שגיאה להצגה למשתמש ודגל טעינה לכפתור השליחה
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // הוק ניווט ופונקציית עדכון ההגדרות מהקונטקסט
  const navigate = useNavigate();
  const { updateSettings } = useAppContext();

  // פונקציית עזר שמשלימה את ההתחברות, מאתרת את תפקיד המשתמש ומנווטת ללוח הבקרה המתאים
  const finishLogin = async (userEmail) => {
    // שומרים בזיכרון המקומי באיזו סביבת עבודה המשתמש התחבר (עצמאי או עסק)
    localStorage.setItem('active_workspace', mainTab);
    // מנקים רווחים והופכים לאותיות קטנות כדי למנוע אי-התאמה באימייל
    const cleanEmail = userEmail.toLowerCase().trim();

    // לעובדים עצמאיים מוסיפים סיומת _ind כדי להפריד מפרופיל עסקי אם יש להם אותו מייל
    let virtualEmail = cleanEmail;
    if (mainTab === 'independent') {
      virtualEmail = cleanEmail + '_ind';
    }

    // מחפשים את רשומת העובד בפיירסטור לפי האימייל המותאם
    let employee = await getEmployeeByEmail(virtualEmail);

    // שחזור אוטומטי: אם המשתמש קיים ב-Firebase Auth אבל חסר לו מסמך בפיירסטור, יוצרים לו פרופיל עצמאי
    if (!employee && mainTab === 'independent') {
      const recoveredUser = {
        id: virtualEmail,
        email: virtualEmail,
        realEmail: cleanEmail,
        name: name || cleanEmail.split('@')[0],
        role: 'independent',
        baseRate: parseFloat(baseRate) || 40,
        active: true,
        employmentType: 'hourly',
        businessId: 'independent'
      };
      await addEmployee(recoveredUser);
      employee = recoveredUser;
    }

    // אם נמצא פרופיל עובד תקין, מעדכנים הגדרות ומעבירים לדף הבית המתאים לתפקידו
    if (employee) {
      updateSettings({ name: employee.name, baseRate: employee.baseRate, email: employee.email });
      const role = employee.role || 'employee';

      if (role === 'ceo') {
        window.location.href = '/super-admin';
      } else if (role === 'manager' || cleanEmail === 'admin@example.com') {
        window.location.href = '/manager';
      } else {
        window.location.href = '/';
      }
    } else {
      // אם אין פרופיל במערכת, מנתקים מפיירבייס ומציגים הודעת שגיאה מתאימה
      await logoutUser();
      if (mainTab === 'business') {
        setError('משתמש זה לא רשום כעובד באף עסק. עליך לבקש מהמנהל שלך להוסיף אותך למערכת, לא ניתן להירשם עצמאית.');
      } else {
        setError('משתמש זה לא קיים במערכת.');
      }
    }
  };

  // פונקציית עזר לרישום משתמש חדש ב-Firebase Auth, ואם האימייל כבר קיים - מנסה להתחבר איתו
  const registerOrLoginAuth = async (trimmedEmail, userPassword, existingEmailErrorMsg) => {
    try {
      await registerUser(trimmedEmail, userPassword);
    } catch (err) {
      // אם המייל כבר רשום בפיירבייס, ננסה להתחבר עם אותה סיסמה
      if (err.code === 'auth/email-already-in-use') {
        try {
          await loginUser(trimmedEmail, userPassword);
        } catch (loginErr) {
          throw new Error(existingEmailErrorMsg);
        }
      } else {
        throw err;
      }
    }
  };

  // מטפל בשליחת טופס ההתחברות (גם לעצמאי וגם לעובד/מנהל בעסק)
  const handleLoginSubmit = async (e) => {
    // מונעים רענון של העמוד
    e.preventDefault();
    // מאפסים שגיאה קודמת ומדליקים מצב טעינה
    setError('');
    setLoading(true);

    try {
      // שומרים את סביבת העבודה הנבחרת ומבצעים התחברות בפיירבייס
      localStorage.setItem('active_workspace', mainTab);
      const trimmedEmail = email.trim();
      await loginUser(trimmedEmail, password);
      // משלימים את הכניסה ומנווטים ללוח הבקרה
      await finishLogin(trimmedEmail);
    } catch (err) {
      console.error(err);
      // בודקים האם מדובר בשגיאת פרטים שגויים ומציגים הסבר ידידותי לפי הלשונית
      const isAuthCredentialError =
        err.code === 'auth/invalid-credential' ||
        err.code === 'auth/user-not-found' ||
        err.code === 'auth/wrong-password';

      if (isAuthCredentialError) {
        if (mainTab === 'business') {
          setError('שם המשתמש או הסיסמה שגויים. שימו לב: עובד בעסק לא יכול להירשם בעצמו, על המנהל להקים את המשתמש.');
        } else {
          setError('סיסמה שגויה או שטרם נרשמת. כדי להירשם כעובד עצמאי, לחץ על לחצן ההתחברות והמערכת תרשום אותך אוטומטית, או הזן סיסמה נכונה.');
        }
      } else {
        setError(err.message || 'שגיאה בהתחברות');
      }
    }

    // מכבים מצב טעינה
    setLoading(false);
  };

  // מטפל בשליחת טופס הרשמה חדשה של עובד עצמאי
  const handleIndependentRegisterSubmit = async (e) => {
    e.preventDefault();
    // מוודאים שהסיסמה עומדת בדרישת המינימום של פיירבייס (6 תווים)
    if (password.length < 6) {
      setError('הסיסמה חייבת להכיל לפחות 6 תווים.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      localStorage.setItem('active_workspace', mainTab);
      const trimmedEmail = email.trim();

      // יוצרים משתמש אימות או מתחברים אם המייל כבר קיים במערכת
      await registerOrLoginAuth(
        trimmedEmail,
        password,
        'אימייל זה כבר רשום במערכת. אנא התחבר עם הסיסמה שלך.'
      );

      // יוצרים פרופיל עובד עצמאי בפיירסטור עם סיומת _ind
      const cleanEmail = email.toLowerCase().trim();
      const virtualEmail = cleanEmail + '_ind';
      const newIndependent = {
        id: virtualEmail,
        email: virtualEmail,
        realEmail: cleanEmail,
        name: name.trim() || cleanEmail.split('@')[0],
        role: 'independent',
        baseRate: parseFloat(baseRate) || 40,
        active: true,
        employmentType: 'hourly',
        businessId: 'independent'
      };

      await addEmployee(newIndependent);
      await finishLogin(trimmedEmail);
    } catch (err) {
      console.error(err);
      setError(err.message || 'שגיאה בהרשמה');
    }

    setLoading(false);
  };

  // מטפל בשליחת טופס הרשמה של מנהל עסק חדש ופתיחת העסק שלו
  const handleManagerRegisterSubmit = async (e) => {
    e.preventDefault();
    // בדיקת אורך סיסמה מינימלי
    if (password.length < 6) {
      setError('הסיסמה חייבת להכיל לפחות 6 תווים.');
      return;
    }

    setError('');
    setLoading(true);

    try {
      localStorage.setItem('active_workspace', mainTab);
      const trimmedEmail = email.trim();

      // יוצרים חשבון אימות או מתחברים אם המייל כבר קיים
      await registerOrLoginAuth(
        trimmedEmail,
        password,
        'אימייל זה כבר רשום במערכת. אנא התחבר במקום.'
      );

      // פותחים רשומת עסק חדשה בפיירסטור
      const newBusiness = await addBusiness({
        name: companyName || 'עסק חדש',
        ceoEmail: 'uriaebay@gmail.com'
      });

      // מקימים את פרופיל המנהל ומשייכים אותו למזהה העסק החדש
      const newManager = {
        email: email.toLowerCase().trim(),
        name: name.trim() || 'מנהל',
        companyName: companyName,
        role: 'manager',
        baseRate: 0,
        active: true,
        employmentType: 'global_full',
        businessId: newBusiness.id
      };

      await addEmployee(newManager);
      await finishLogin(trimmedEmail);
    } catch (err) {
      console.error(err);
      setError(err.message || 'שגיאה בהרשמת מנהל');
    }

    setLoading(false);
  };

  // משתני עזר פשוטים לבדיקת הלשונית והמצב הפעילים כרגע
  const isIndependent = mainTab === 'independent';
  const isBusiness = mainTab === 'business';
  const isLoginMode = mode === 'login';
  const isRegisterMode = mode === 'register';

  // מחזירים את ממשק מסך ההתחברות וההרשמה
  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 50%, #f1f5f9 100%)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '1.5rem', fontFamily: "'Rubik', sans-serif"
    }}>
      {/* כרטיס ההתחברות המרכזי */}
      <div style={{
        width: '100%', maxWidth: '440px',
        background: 'white',
        borderRadius: '32px',
        padding: '2.25rem 2rem',
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.08), 0 1px 3px rgba(0, 0, 0, 0.05)',
        border: '1px solid #e2e8f0'
      }}>

        {/* לוגו עגול של StaffHub וכותרת ראשית */}
        <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
          <div style={{ position: 'relative', display: 'inline-block', marginBottom: '0.85rem' }}>
            <img
              src="/logo.png"
              alt="StaffHub Logo"
              style={{
                width: '80px', height: '80px', borderRadius: '50%',
                display: 'block',
                boxShadow: '0 10px 25px rgba(0,0,0,0.18)',
                border: '3px solid #0f172a',
                background: '#000'
              }}
            />
          </div>

          <h1 style={{ fontSize: '1.85rem', fontWeight: 900, color: '#0f172a', letterSpacing: '-0.02em', margin: '0 0 0.25rem 0', fontFamily: "'Heebo', sans-serif" }}>
            StaffHub
          </h1>
          <p style={{ fontSize: '0.82rem', color: '#64748b', margin: 0 }}>
            {isIndependent ? 'מעקב שכר אישי וחישוב נטו 2026' : 'מערכת ניהול משמרות ושכר לעסקים'}
          </p>
        </div>

        {/* לשוניות ראשיות לבחירה בין עובד עצמאי לבין עובד/מנהל בעסק */}
        <div style={{ display: 'flex', background: '#f1f5f9', borderRadius: '16px', padding: '0.35rem', marginBottom: '1.25rem', border: '1px solid #e2e8f0' }}>
          {/* כפתור מעבר למסלול עובד עצמאי */}
          <button
            type="button"
            onClick={() => { setMainTab('independent'); setError(''); }}
            style={{
              flex: 1, padding: '0.7rem', borderRadius: '12px', border: 'none',
              fontWeight: 800, fontSize: '0.82rem', cursor: 'pointer',
              background: isIndependent ? 'white' : 'transparent',
              color: isIndependent ? '#059669' : '#64748b',
              boxShadow: isIndependent ? '0 4px 12px rgba(0,0,0,0.06)' : 'none',
              transition: 'all 0.25s ease', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem'
            }}
          >
            <Sparkles size={15} color={isIndependent ? '#059669' : '#94a3b8'} /> עובד עצמאי
          </button>

          {/* כפתור מעבר למסלול עובד או מנהל בעסק */}
          <button
            type="button"
            onClick={() => { setMainTab('business'); setError(''); }}
            style={{
              flex: 1, padding: '0.7rem', borderRadius: '12px', border: 'none',
              fontWeight: 800, fontSize: '0.82rem', cursor: 'pointer',
              background: isBusiness ? 'white' : 'transparent',
              color: isBusiness ? '#2563eb' : '#64748b',
              boxShadow: isBusiness ? '0 4px 12px rgba(0,0,0,0.06)' : 'none',
              transition: 'all 0.25s ease', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem'
            }}
          >
            <Building2 size={15} color={isBusiness ? '#2563eb' : '#94a3b8'} /> עובד / מנהל בעסק
          </button>
        </div>

        {/* לשוניות משניות לבחירה בין התחברות לחשבון קיים לבין הרשמה חדשה */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '1.25rem', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
          {/* כפתור מצב התחברות */}
          <button
            type="button"
            onClick={() => { setMode('login'); setError(''); }}
            style={{
              background: 'none', border: 'none', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer',
              color: isLoginMode ? '#0f172a' : '#94a3b8',
              borderBottom: isLoginMode ? '2px solid #2563eb' : '2px solid transparent',
              paddingBottom: '0.35rem', transition: 'all 0.2s'
            }}
          >
            התחברות לחשבון
          </button>

          {/* כפתור מצב הרשמה */}
          <button
            type="button"
            onClick={() => { setMode('register'); setError(''); }}
            style={{
              background: 'none', border: 'none', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer',
              color: isRegisterMode ? '#0f172a' : '#94a3b8',
              borderBottom: isRegisterMode ? '2px solid #2563eb' : '2px solid transparent',
              paddingBottom: '0.35rem', transition: 'all 0.2s'
            }}
          >
            {isIndependent ? 'הרשמה חינמית חדשה' : 'הרשמת מנהל חדש'}
          </button>
        </div>

        {/* תיבת הודעת שגיאה אדומה שמוצגת במקרה של בעיה בהתחברות או בהרשמה */}
        {error && (
          <div style={{ padding: '0.75rem 1rem', background: '#fef2f2', color: '#ef4444', border: '1px solid #fecdd3', borderRadius: '14px', marginBottom: '1rem', fontSize: '0.82rem', fontWeight: 700, lineHeight: 1.4 }}>
            {error}
          </div>
        )}

        {/* טופס 1: התחברות של עובד עצמאי */}
        {isIndependent && isLoginMode && (
          <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            {/* שדה אימייל */}
            <div style={{ position: 'relative' }}>
              <Mail size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="email"
                placeholder="אימייל להתחברות"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>

            {/* שדה סיסמה */}
            <div style={{ position: 'relative' }}>
              <Lock size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="password"
                placeholder="סיסמה"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>

            {/* כפתור התחברות ירוק לדאשבורד האישי */}
            <button type="submit" disabled={loading} style={{ width: '100%', padding: '0.95rem', marginTop: '0.4rem', borderRadius: '16px', border: 'none', background: 'linear-gradient(135deg, #10b981, #059669)', color: 'white', fontWeight: 800, fontSize: '0.98rem', cursor: 'pointer', boxShadow: '0 8px 24px rgba(16, 185, 129, 0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
              {loading ? <Loader2 className="animate-spin" size={20} /> : 'התחבר לדאשבורד האישי'}
            </button>

            {/* קישור מהיר למעבר למסך ההרשמה החינמית */}
            <p style={{ textAlign: 'center', fontSize: '0.78rem', color: '#64748b', marginTop: '0.4rem' }}>
              משתמש חדש? <span onClick={() => setMode('register')} style={{ color: '#059669', fontWeight: 800, cursor: 'pointer', textDecoration: 'underline' }}>לחץ כאן להרשמה חינמית בשניות</span>
            </p>
          </form>
        )}

        {/* טופס 2: הרשמה חדשה של עובד עצמאי */}
        {isIndependent && isRegisterMode && (
          <form onSubmit={handleIndependentRegisterSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            {/* שדה שם מלא */}
            <div style={{ position: 'relative' }}>
              <User size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="text"
                placeholder="שם מלא"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>

            {/* שדה שכר שעתי התחלתי */}
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', fontWeight: 600, fontSize: '1.1rem' }}>₪</span>
              <input
                type="number"
                step="0.5"
                placeholder="שכר לשעה (₪)"
                value={baseRate}
                onChange={(e) => setBaseRate(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>

            {/* שדה אימייל להתחברות */}
            <div style={{ position: 'relative' }}>
              <Mail size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="email"
                placeholder="אימייל להתחברות"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>

            {/* שדה בחירת סיסמה */}
            <div style={{ position: 'relative' }}>
              <Lock size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="password"
                placeholder="בחר סיסמה (לפחות 6 תווים)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>

            {/* כפתור יצירת החשבון העצמאי */}
            <button type="submit" disabled={loading} style={{ width: '100%', padding: '0.95rem', marginTop: '0.4rem', borderRadius: '16px', border: 'none', background: 'linear-gradient(135deg, #10b981, #059669)', color: 'white', fontWeight: 800, fontSize: '0.98rem', cursor: 'pointer', boxShadow: '0 8px 24px rgba(16, 185, 129, 0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
              {loading ? <Loader2 className="animate-spin" size={20} /> : 'צור חשבון והתחל לעקוב'}
            </button>

            {/* קישור חזרה למסך ההתחברות */}
            <p style={{ textAlign: 'center', fontSize: '0.78rem', color: '#64748b', marginTop: '0.4rem' }}>
              רשום כבר? <span onClick={() => setMode('login')} style={{ color: '#059669', fontWeight: 800, cursor: 'pointer', textDecoration: 'underline' }}>התחבר לחשבונך</span>
            </p>
          </form>
        )}

        {/* טופס 3: התחברות של עובד או מנהל בעסק */}
        {isBusiness && isLoginMode && (
          <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            {/* שדה אימייל עובד או מנהל */}
            <div style={{ position: 'relative' }}>
              <Mail size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="email"
                placeholder="אימייל העובד / המנהל"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>

            {/* שדה סיסמה */}
            <div style={{ position: 'relative' }}>
              <Lock size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="password"
                placeholder="סיסמה"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>

            {/* כפתור כניסה כחול למערכת העסקית */}
            <button type="submit" disabled={loading} style={{ width: '100%', padding: '0.95rem', marginTop: '0.4rem', borderRadius: '16px', border: 'none', background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)', color: 'white', fontWeight: 800, fontSize: '0.98rem', cursor: 'pointer', boxShadow: '0 8px 24px rgba(59, 130, 246, 0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
              {loading ? <Loader2 className="animate-spin" size={20} /> : 'כניסה למערכת העסקית'}
            </button>

            {/* קישור לפתיחת אזור ניהול חדש למנהל עסק */}
            <p style={{ textAlign: 'center', fontSize: '0.78rem', color: '#64748b', marginTop: '0.4rem' }}>
              מנהל עסק חדש? <span onClick={() => setMode('register')} style={{ color: '#2563eb', fontWeight: 800, cursor: 'pointer', textDecoration: 'underline' }}>פתח אזור ניהול חדש</span>
            </p>
          </form>
        )}

        {/* טופס 4: הרשמת מנהל חדש ופתיחת עסק במערכת */}
        {isBusiness && isRegisterMode && (
          <form onSubmit={handleManagerRegisterSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            {/* שדה שם המנהל */}
            <div style={{ position: 'relative' }}>
              <User size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="text"
                placeholder="שם המנהל"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>

            {/* שדה שם החברה או העסק */}
            <div style={{ position: 'relative' }}>
              <Building2 size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="text"
                placeholder="שם החברה / העסק"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>

            {/* שדה אימייל המנהל */}
            <div style={{ position: 'relative' }}>
              <Mail size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="email"
                placeholder="אימייל המנהל"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>

            {/* שדה בחירת סיסמה */}
            <div style={{ position: 'relative' }}>
              <Lock size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="password"
                placeholder="בחר סיסמה (לפחות 6 תווים)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>

            {/* כפתור אדום לפתיחת חשבון מנהל ועסק חדש */}
            <button type="submit" disabled={loading} style={{ width: '100%', padding: '0.95rem', marginTop: '0.4rem', borderRadius: '16px', border: 'none', background: 'linear-gradient(135deg, #ef4444, #b91c1c)', color: 'white', fontWeight: 800, fontSize: '0.98rem', cursor: 'pointer', boxShadow: '0 8px 24px rgba(239, 68, 68, 0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
              {loading ? <Loader2 className="animate-spin" size={20} /> : 'צור חשבון מנהל ועסק חדש'}
            </button>

            {/* קישור חזרה למסך ההתחברות למנהל קיים */}
            <p style={{ textAlign: 'center', fontSize: '0.78rem', color: '#64748b', marginTop: '0.4rem' }}>
              מנהל קיים? <span onClick={() => setMode('login')} style={{ color: '#2563eb', fontWeight: 800, cursor: 'pointer', textDecoration: 'underline' }}>התחבר לחשבונך</span>
            </p>
          </form>
        )}

      </div>
    </div>
  );
}
