import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, UserCheck, Loader2, Crown, Building2, User, ArrowRight, Sparkles, CheckCircle2 } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { getEmployeeByEmail, loginUser, registerUser, addEmployee, addBusiness, logoutUser } from '../../services/firebaseService';

export default function EmployeeLogin() {
  // Main Tab: 'independent' (Default) or 'business'
  const [mainTab, setMainTab] = useState('independent');
  // Sub Mode: 'login' or 'register'
  const [mode, setMode] = useState('login');

  // Form Fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [baseRate, setBaseRate] = useState('40');
  const [companyName, setCompanyName] = useState('');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const navigate = useNavigate();
  const { updateSettings } = useAppContext();

  // Helper to complete login and navigate to right dashboard
  const finishLogin = async (userEmail) => {
    localStorage.setItem('active_workspace', mainTab);
    const cleanEmail = userEmail.toLowerCase().trim();
    const virtualEmail = mainTab === 'independent' ? cleanEmail + '_ind' : cleanEmail;
    
    let employee = await getEmployeeByEmail(virtualEmail);

    // Auto-Recovery: If Firebase Auth exists but Firestore doc is missing, auto-create independent profile!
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
      await logoutUser();
      if (mainTab === 'business') {
        setError('משתמש זה לא רשום כעובד באף עסק. עליך לבקש מהמנהל שלך להוסיף אותך למערכת, לא ניתן להירשם עצמאית.');
      } else {
        setError('משתמש זה לא קיים במערכת.');
      }
    }
  };

  // Submit Login
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      localStorage.setItem('active_workspace', mainTab);
      await loginUser(email.trim(), password);
      await finishLogin(email.trim());
    } catch (err) {
      console.error(err);
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        if (mainTab === 'business') {
           setError('שם המשתמש או הסיסמה שגויים. שימו לב: עובד בעסק לא יכול להירשם בעצמו, על המנהל להקים את המשתמש.');
        } else {
           setError('סיסמה שגויה או שטרם נרשמת. כדי להירשם כעובד עצמאי, לחץ על לחצן ההתחברות והמערכת תרשום אותך אוטומטית, או הזן סיסמה נכונה.');
        }
      } else {
        setError(err.message || 'שגיאה בהתחברות');
      }
    }
    setLoading(false);
  };

  // Submit Independent Registration
  const handleIndependentRegisterSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 6) {
      setError('הסיסמה חייבת להכיל לפחות 6 תווים.');
      return;
    }
    setError('');
    setLoading(true);

    try {
      localStorage.setItem('active_workspace', mainTab);
      try {
        await registerUser(email.trim(), password);
      } catch (err) {
        if (err.code === 'auth/email-already-in-use') {
          try {
            await loginUser(email.trim(), password);
          } catch (loginErr) {
            throw new Error('אימייל זה כבר רשום במערכת. אנא התחבר עם הסיסמה שלך.');
          }
        } else {
          throw err;
        }
      }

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
      await finishLogin(email.trim());
    } catch (err) {
      console.error(err);
      setError(err.message || 'שגיאה בהרשמה');
    }
    setLoading(false);
  };

  // Submit Business Manager Registration
  const handleManagerRegisterSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 6) {
      setError('הסיסמה חייבת להכיל לפחות 6 תווים.');
      return;
    }
    setError('');
    setLoading(true);

    try {
      localStorage.setItem('active_workspace', mainTab);
      try {
        await registerUser(email.trim(), password);
      } catch (err) {
        if (err.code === 'auth/email-already-in-use') {
          try {
            await loginUser(email.trim(), password);
          } catch (loginErr) {
            throw new Error('אימייל זה כבר רשום במערכת. אנא התחבר במקום.');
          }
        } else {
          throw err;
        }
      }

      const newBusiness = await addBusiness({
        name: companyName || 'עסק חדש',
        ceoEmail: 'uriaebay@gmail.com'
      });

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
      await finishLogin(email.trim());
    } catch (err) {
      console.error(err);
      setError(err.message || 'שגיאה בהרשמת מנהל');
    }
    setLoading(false);
  };

  return (
    <div style={{ 
      minHeight: '100vh', 
      background: 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 50%, #f1f5f9 100%)', 
      display: 'flex', alignItems: 'center', justifyContent: 'center', 
      padding: '1.5rem', fontFamily: "'Rubik', sans-serif" 
    }}>
      
      <div style={{ 
        width: '100%', maxWidth: '440px', 
        background: 'white', 
        borderRadius: '32px', 
        padding: '2.25rem 2rem', 
        boxShadow: '0 20px 50px rgba(0, 0, 0, 0.08), 0 1px 3px rgba(0, 0, 0, 0.05)',
        border: '1px solid #e2e8f0'
      }}>
        
        {/* StaffHub Circular Logo & Header */}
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
            {mainTab === 'independent' ? 'מעקב שכר אישי וחישוב נטו 2026' : 'מערכת ניהול משמרות ושכר לעסקים'}
          </p>
        </div>

        {/* MAIN TAB TOGGLE: Independent vs Business */}
        <div style={{ display: 'flex', background: '#f1f5f9', borderRadius: '16px', padding: '0.35rem', marginBottom: '1.25rem', border: '1px solid #e2e8f0' }}>
          <button 
            type="button"
            onClick={() => { setMainTab('independent'); setError(''); }}
            style={{ 
              flex: 1, padding: '0.7rem', borderRadius: '12px', border: 'none', 
              fontWeight: 800, fontSize: '0.82rem', cursor: 'pointer',
              background: mainTab === 'independent' ? 'white' : 'transparent',
              color: mainTab === 'independent' ? '#059669' : '#64748b',
              boxShadow: mainTab === 'independent' ? '0 4px 12px rgba(0,0,0,0.06)' : 'none',
              transition: 'all 0.25s ease', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem'
            }}
          >
            <Sparkles size={15} color={mainTab === 'independent' ? '#059669' : '#94a3b8'} /> עובד עצמאי
          </button>

          <button 
            type="button"
            onClick={() => { setMainTab('business'); setError(''); }}
            style={{ 
              flex: 1, padding: '0.7rem', borderRadius: '12px', border: 'none', 
              fontWeight: 800, fontSize: '0.82rem', cursor: 'pointer',
              background: mainTab === 'business' ? 'white' : 'transparent',
              color: mainTab === 'business' ? '#2563eb' : '#64748b',
              boxShadow: mainTab === 'business' ? '0 4px 12px rgba(0,0,0,0.06)' : 'none',
              transition: 'all 0.25s ease', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem'
            }}
          >
            <Building2 size={15} color={mainTab === 'business' ? '#2563eb' : '#94a3b8'} /> עובד / מנהל בעסק
          </button>
        </div>

        {/* SUB MODE TOGGLE: Login vs Register */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '1.25rem', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
          <button 
            type="button"
            onClick={() => { setMode('login'); setError(''); }}
            style={{ 
              background: 'none', border: 'none', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer',
              color: mode === 'login' ? '#0f172a' : '#94a3b8',
              borderBottom: mode === 'login' ? '2px solid #2563eb' : '2px solid transparent',
              paddingBottom: '0.35rem', transition: 'all 0.2s'
            }}
          >
            התחברות לחשבון
          </button>
          <button 
            type="button"
            onClick={() => { setMode('register'); setError(''); }}
            style={{ 
              background: 'none', border: 'none', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer',
              color: mode === 'register' ? '#0f172a' : '#94a3b8',
              borderBottom: mode === 'register' ? '2px solid #2563eb' : '2px solid transparent',
              paddingBottom: '0.35rem', transition: 'all 0.2s'
            }}
          >
            {mainTab === 'independent' ? 'הרשמה חינמית חדשה' : 'הרשמת מנהל חדש'}
          </button>
        </div>

        {/* ERROR DISPLAY */}
        {error && (
          <div style={{ padding: '0.75rem 1rem', background: '#fef2f2', color: '#ef4444', border: '1px solid #fecdd3', borderRadius: '14px', marginBottom: '1rem', fontSize: '0.82rem', fontWeight: 700, lineHeight: 1.4 }}>
            {error}
          </div>
        )}

        {/* ─── FORM 1: INDEPENDENT LOGIN ─── */}
        {mainTab === 'independent' && mode === 'login' && (
          <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <div style={{ position: 'relative' }}>
              <Mail size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input 
                type="email" 
                placeholder="אימייל להתחברות" 
                value={email} onChange={e => setEmail(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>
            <div style={{ position: 'relative' }}>
              <Lock size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input 
                type="password" 
                placeholder="סיסמה" 
                value={password} onChange={e => setPassword(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>

            <button type="submit" disabled={loading} style={{ width: '100%', padding: '0.95rem', marginTop: '0.4rem', borderRadius: '16px', border: 'none', background: 'linear-gradient(135deg, #10b981, #059669)', color: 'white', fontWeight: 800, fontSize: '0.98rem', cursor: 'pointer', boxShadow: '0 8px 24px rgba(16, 185, 129, 0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
              {loading ? <Loader2 className="animate-spin" size={20} /> : 'התחבר לדאשבורד האישי'}
            </button>

            <p style={{ textAlign: 'center', fontSize: '0.78rem', color: '#64748b', marginTop: '0.4rem' }}>
              משתמש חדש? <span onClick={() => setMode('register')} style={{ color: '#059669', fontWeight: 800, cursor: 'pointer', textDecoration: 'underline' }}>לחץ כאן להרשמה חינמית בשניות</span>
            </p>
          </form>
        )}

        {/* ─── FORM 2: INDEPENDENT REGISTER ─── */}
        {mainTab === 'independent' && mode === 'register' && (
          <form onSubmit={handleIndependentRegisterSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <div style={{ position: 'relative' }}>
              <User size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input 
                type="text" 
                placeholder="שם מלא" 
                value={name} onChange={e => setName(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>
            <div style={{ position: 'relative' }}>
              <span style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8', fontWeight: 600, fontSize: '1.1rem' }}>₪</span>
              <input 
                type="number" step="0.5"
                placeholder="שכר לשעה (₪)" 
                value={baseRate} onChange={e => setBaseRate(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>
            <div style={{ position: 'relative' }}>
              <Mail size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input 
                type="email" 
                placeholder="אימייל להתחברות" 
                value={email} onChange={e => setEmail(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>
            <div style={{ position: 'relative' }}>
              <Lock size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input 
                type="password" 
                placeholder="בחר סיסמה (לפחות 6 תווים)" 
                value={password} onChange={e => setPassword(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>

            <button type="submit" disabled={loading} style={{ width: '100%', padding: '0.95rem', marginTop: '0.4rem', borderRadius: '16px', border: 'none', background: 'linear-gradient(135deg, #10b981, #059669)', color: 'white', fontWeight: 800, fontSize: '0.98rem', cursor: 'pointer', boxShadow: '0 8px 24px rgba(16, 185, 129, 0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
              {loading ? <Loader2 className="animate-spin" size={20} /> : 'צור חשבון והתחל לעקוב'}
            </button>

            <p style={{ textAlign: 'center', fontSize: '0.78rem', color: '#64748b', marginTop: '0.4rem' }}>
              רשום כבר? <span onClick={() => setMode('login')} style={{ color: '#059669', fontWeight: 800, cursor: 'pointer', textDecoration: 'underline' }}>התחבר לחשבונך</span>
            </p>
          </form>
        )}

        {/* ─── FORM 3: BUSINESS EMPLOYEE / MANAGER LOGIN ─── */}
        {mainTab === 'business' && mode === 'login' && (
          <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <div style={{ position: 'relative' }}>
              <Mail size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input 
                type="email" 
                placeholder="אימייל העובד / המנהל" 
                value={email} onChange={e => setEmail(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>
            <div style={{ position: 'relative' }}>
              <Lock size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input 
                type="password" 
                placeholder="סיסמה" 
                value={password} onChange={e => setPassword(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>

            <button type="submit" disabled={loading} style={{ width: '100%', padding: '0.95rem', marginTop: '0.4rem', borderRadius: '16px', border: 'none', background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)', color: 'white', fontWeight: 800, fontSize: '0.98rem', cursor: 'pointer', boxShadow: '0 8px 24px rgba(59, 130, 246, 0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
              {loading ? <Loader2 className="animate-spin" size={20} /> : 'כניסה למערכת העסקית'}
            </button>

            <p style={{ textAlign: 'center', fontSize: '0.78rem', color: '#64748b', marginTop: '0.4rem' }}>
              מנהל עסק חדש? <span onClick={() => setMode('register')} style={{ color: '#2563eb', fontWeight: 800, cursor: 'pointer', textDecoration: 'underline' }}>פתח אזור ניהול חדש</span>
            </p>
          </form>
        )}

        {/* ─── FORM 4: BUSINESS MANAGER REGISTER ─── */}
        {mainTab === 'business' && mode === 'register' && (
          <form onSubmit={handleManagerRegisterSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
            <div style={{ position: 'relative' }}>
              <User size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input 
                type="text" 
                placeholder="שם המנהל" 
                value={name} onChange={e => setName(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>
            <div style={{ position: 'relative' }}>
              <Building2 size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input 
                type="text" 
                placeholder="שם החברה / העסק" 
                value={companyName} onChange={e => setCompanyName(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>
            <div style={{ position: 'relative' }}>
              <Mail size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input 
                type="email" 
                placeholder="אימייל המנהל" 
                value={email} onChange={e => setEmail(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>
            <div style={{ position: 'relative' }}>
              <Lock size={18} style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input 
                type="password" 
                placeholder="בחר סיסמה (לפחות 6 תווים)" 
                value={password} onChange={e => setPassword(e.target.value)}
                style={{ width: '100%', padding: '0.85rem 2.75rem 0.85rem 1rem', borderRadius: '14px', border: '1px solid #cbd5e1', background: 'white', color: '#0f172a', fontSize: '0.92rem', outline: 'none' }}
                required
              />
            </div>

            <button type="submit" disabled={loading} style={{ width: '100%', padding: '0.95rem', marginTop: '0.4rem', borderRadius: '16px', border: 'none', background: 'linear-gradient(135deg, #ef4444, #b91c1c)', color: 'white', fontWeight: 800, fontSize: '0.98rem', cursor: 'pointer', boxShadow: '0 8px 24px rgba(239, 68, 68, 0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}>
              {loading ? <Loader2 className="animate-spin" size={20} /> : 'צור חשבון מנהל ועסק חדש'}
            </button>

            <p style={{ textAlign: 'center', fontSize: '0.78rem', color: '#64748b', marginTop: '0.4rem' }}>
              מנהל קיים? <span onClick={() => setMode('login')} style={{ color: '#2563eb', fontWeight: 800, cursor: 'pointer', textDecoration: 'underline' }}>התחבר לחשבונך</span>
            </p>
          </form>
        )}

      </div>
    </div>
  );
}
