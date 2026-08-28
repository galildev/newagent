import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, UserCheck, Loader2, Crown, Building2, User, DollarSign } from 'lucide-react';
import { useAppContext } from '../../context/AppContext';
import { getEmployeeByEmail, loginUser, registerUser, seedInitialEmployees, addEmployee, addBusiness } from '../../services/firebaseService';

export default function EmployeeLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ceoName, setCeoName] = useState('');
  const [ceoCompany, setCeoCompany] = useState('');
  const [empName, setEmpName] = useState('');
  const [baseRate, setBaseRate] = useState('');
  const [step, setStep] = useState('select_type'); // select_type, check_email, login, register_manager, register_independent
  const [loginType, setLoginType] = useState(''); // 'manager' or 'employee'
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  
  const navigate = useNavigate();
  const { updateSettings } = useAppContext();

  const handleCheckEmail = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    try {
      // Seed for testing purposes
      await seedInitialEmployees();
      
      const employee = await getEmployeeByEmail(email.toLowerCase());
      if (employee) {
        setStep('login');
      } else {
        if (loginType === 'manager') {
          setStep('register_manager');
        } else {
          setError('כתובת האימייל לא קיימת במערכת. פנה למנהל שלך כדי שיוסיף אותך.');
        }
      }
    } catch (err) {
      console.error(err);
      setError('שגיאת תקשורת מול השרת.');
    }
    setLoading(false);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    try {
      await loginUser(email, password);
      await completeLoginFlow();
    } catch (err) {
      console.error(err);
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password') {
        setError('סיסמה שגויה או שטרם נרשמת. אם זו כניסה ראשונה, לחץ על "יצירת סיסמה ראשונית".');
      } else {
        setError(err.message);
      }
    }
    setLoading(false);
  };

  const handleRegister = async () => {
    setError('');
    setLoading(true);
    try {
      await registerUser(email, password);
      await completeLoginFlow();
    } catch (err) {
      console.error(err);
      if (err.code === 'auth/email-already-in-use') {
        setError('משתמש זה כבר רשום במערכת. נסה להתחבר במקום.');
      } else if (err.code === 'auth/weak-password') {
        setError('הסיסמה חלשה מדי. אנא בחר סיסמה של לפחות 6 תווים.');
      } else {
        setError(err.message);
      }
    }
    setLoading(false);
  };

  const handleRegisterManager = async (e) => {
    e.preventDefault();
    if (password.length < 6) {
      setError('הסיסמה חייבת להכיל לפחות 6 תווים.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      // 1. Create auth user
      try {
        await registerUser(email, password);
      } catch (err) {
        if (err.code === 'auth/email-already-in-use') {
          try {
            await loginUser(email, password);
          } catch (loginErr) {
            throw { code: 'auth/email-already-in-use', message: 'אימייל זה כבר רשום במערכת. אם החשבון נמחק בעבר, עליך להזין את הסיסמה הישנה שלך כדי לשחזר אותו, או להשתמש באימייל אחר.' };
          }
        } else {
          throw err;
        }
      }
      
      // 2. Create the Business for this manager
      const newBusiness = await addBusiness({
        name: ceoCompany,
        ceoEmail: 'uriaebay@gmail.com' // Link to main CEO automatically
      });
      
      // 3. Add Manager to database linked to the new business
      const newManager = {
        email: email.toLowerCase(),
        name: ceoName,
        companyName: ceoCompany,
        role: 'manager',
        baseRate: 0,
        active: true,
        employmentType: 'global_full',
        businessId: newBusiness.id
      };
      await addEmployee(newManager);
      
      // 4. Complete login
      await completeLoginFlow();
    } catch (err) {
      console.error(err);
      setError(err.message || 'שגיאה בהרשמה');
    }
    setLoading(false);
  };

  const handleRegisterIndependent = async (e) => {
    e.preventDefault();
    if (password.length < 6) {
      setError('הסיסמה חייבת להכיל לפחות 6 תווים.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      try {
        await registerUser(email, password);
      } catch (err) {
        if (err.code === 'auth/email-already-in-use') {
          try {
            await loginUser(email, password);
          } catch (loginErr) {
            throw { code: 'auth/email-already-in-use', message: 'אימייל זה כבר רשום במערכת. אם החשבון נמחק בעבר, עליך להזין את הסיסמה הישנה שלך כדי לשחזר אותו, או להשתמש באימייל אחר.' };
          }
        } else {
          throw err;
        }
      }
      
      const newIndependent = {
        email: email.toLowerCase(),
        name: empName,
        role: 'independent',
        baseRate: parseFloat(baseRate) || 40,
        active: true,
        employmentType: 'hourly',
        businessId: 'independent'
      };
      await addEmployee(newIndependent);
      
      await completeLoginFlow();
    } catch (err) {
      console.error(err);
      setError(err.message || 'שגיאה בהרשמה');
    }
    setLoading(false);
  };

  const completeLoginFlow = async () => {
    // Fetch employee data from Firestore to set AppContext
    const employee = await getEmployeeByEmail(email.toLowerCase());
    if (employee) {
      updateSettings({ name: employee.name, baseRate: employee.baseRate, email: employee.email });
      
      const role = employee.role || 'עובד';
      
      // Clear old legacy auths
      localStorage.removeItem('employee_auth');
      localStorage.removeItem('manager_auth');
      localStorage.removeItem('super_admin_auth');

      if (role === 'ceo') {
        navigate('/super-admin');
      } else if (role === 'manager' || email.toLowerCase() === 'admin@example.com') {
        navigate('/manager');
      } else {
        navigate('/');
      }
    }
  };

  return (
    <div className="app-container flex justify-center items-center" style={{ minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <div className="glass-panel" style={{ padding: '3rem', maxWidth: '400px', width: '100%', textAlign: 'center', position: 'relative' }}>

        <div style={{ width: 64, height: 64, background: 'var(--accent-primary)', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem', boxShadow: '0 8px 24px rgba(59, 130, 246, 0.3)' }}>
          <UserCheck color="white" size={32} />
        </div>
        
        <h1 className="text-2xl font-bold mb-2">
          {step === 'select_type' ? 'ברוכים הבאים' : 
           step === 'register_manager' ? 'פתיחת אזור ניהול עצמאי' : 
           step === 'register_independent' ? 'מעקב שכר אישי (חינמי)' :
           loginType === 'manager' ? 'כניסת מנהל' : 'כניסת עובד'}
        </h1>
        <p className="text-secondary text-sm mb-8">
          {step === 'select_type' && 'בחר את סוג המשתמש שלך'}
          {step === 'check_email' && 'הזן את כתובת האימייל שלך כדי להתחבר'}
          {step === 'login' && 'הזן סיסמה כדי להתחבר לאזור האישי'}
          {step === 'register_manager' && 'מלא את פרטיך כדי לפתוח אזור ניהול משלך'}
          {step === 'register_independent' && 'מלא את פרטיך כדי להתחיל לעקוב אחר השכר שלך'}
        </p>

        {error && (
          <div style={{ padding: '0.75rem', background: '#fee2e2', color: '#ef4444', borderRadius: 'var(--radius-md)', marginBottom: '1rem', fontSize: '0.85rem' }}>
            {error}
          </div>
        )}

        {step === 'select_type' && (
          <div className="flex flex-col gap-4 w-full">
            <button 
              onClick={() => { setLoginType('manager'); setStep('check_email'); }}
              style={{ padding: '1.5rem', borderRadius: '16px', background: 'white', border: '2px solid #3b82f6', color: '#1e293b', fontWeight: 'bold', fontSize: '1.1rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', transition: 'all 0.2s', boxShadow: '0 4px 6px rgba(59, 130, 246, 0.1)' }}
            >
              <Crown className="text-blue-600" size={24} /> כניסת מנהל
            </button>
            <button 
              onClick={() => { setLoginType('employee'); setStep('check_email'); }}
              style={{ padding: '1.5rem', borderRadius: '16px', background: 'white', border: '2px solid #cbd5e1', color: '#475569', fontWeight: 'bold', fontSize: '1.1rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.75rem', transition: 'all 0.2s' }}
            >
              <User className="text-gray-500" size={24} /> כניסת עובד
            </button>
            <button 
              onClick={() => setStep('register_independent')}
              style={{ padding: '1rem', borderRadius: '16px', background: '#f8fafc', border: '1px dashed #cbd5e1', color: '#3b82f6', fontWeight: 'bold', fontSize: '0.95rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', transition: 'all 0.2s', marginTop: '0.5rem' }}
            >
              <DollarSign size={18} /> רוצה רק לעקוב אחרי השכר שלך? הרשמה חינמית
            </button>
          </div>
        )}

        {step === 'check_email' && (
          <form onSubmit={handleCheckEmail} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ position: 'relative' }}>
              <Mail size={20} className="text-secondary" style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input 
                type="email" 
                placeholder="אימייל (לדוגמה: dani@example.com)" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ width: '100%', padding: '1rem 3rem 1rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)', outline: 'none', background: 'white' }}
                required
              />
            </div>
            <button type="submit" disabled={loading} className="btn-primary w-full mt-4 flex justify-center items-center gap-2" style={{ padding: '1rem', fontSize: '1.1rem' }}>
              {loading ? <Loader2 className="animate-spin" /> : 'המשך'}
            </button>
            {loginType === 'manager' && (
              <div className="mt-6 pt-4 border-t border-gray-100">
                <button 
                  type="button" 
                  onClick={() => setStep('register_manager')} 
                  style={{ 
                    width: '100%', 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'center', 
                    gap: '0.5rem', 
                    background: 'linear-gradient(to right, #fff1f2, #ffe4e6)', 
                    border: '1px solid #fecdd3', 
                    borderRadius: '12px', 
                    padding: '0.75rem', 
                    color: '#e11d48', 
                    fontWeight: 700, 
                    fontSize: '0.9rem', 
                    cursor: 'pointer', 
                    outline: 'none', 
                    transition: 'all 0.2s', 
                    boxShadow: '0 2px 4px rgba(225, 29, 72, 0.05)' 
                  }}
                >
                  <Crown size={16} /> מנהל חדש? פתח אזור ניהול עצמאי
                </button>
              </div>
            )}
            
            <button 
              type="button" 
              onClick={() => setStep('select_type')} 
              style={{
                width: '100%', background: 'transparent', border: 'none', color: '#64748b', padding: '0.75rem', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', outline: 'none', marginTop: '0.5rem'
              }}
            >
              חזרה לבחירת סוג התחברות
            </button>
          </form>
        )}

        {step === 'login' && (
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ position: 'relative' }}>
              <Lock size={20} className="text-secondary" style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input 
                type="password" 
                placeholder="סיסמה" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ width: '100%', padding: '1rem 3rem 1rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)', outline: 'none', background: 'white' }}
                required
              />
            </div>
            
            <button type="submit" disabled={loading} className="btn-primary w-full mt-4 flex justify-center items-center gap-2" style={{ padding: '1rem', fontSize: '1.1rem' }}>
              {loading ? <Loader2 className="animate-spin" /> : 'התחבר'}
            </button>
            
            <div className="mt-4 border-t pt-4 border-gray-100">
              <p className="text-xs text-secondary mb-2">כניסה ראשונה למערכת?</p>
              <button 
                type="button" 
                onClick={handleRegister} 
                disabled={loading || password.length < 6}
                style={{
                  width: '100%',
                  background: 'transparent',
                  border: '1px solid #3b82f6',
                  color: '#3b82f6',
                  borderRadius: '12px',
                  padding: '0.75rem',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  cursor: (loading || password.length < 6) ? 'not-allowed' : 'pointer',
                  opacity: (loading || password.length < 6) ? 0.5 : 1,
                  outline: 'none',
                  transition: 'all 0.2s'
                }}
                onMouseOver={(e) => { if(!loading && password.length >= 6) e.currentTarget.style.background = '#eff6ff'; }}
                onMouseOut={(e) => { e.currentTarget.style.background = 'transparent'; }}
              >
                יצירת סיסמה ראשונית והרשמה
              </button>
            </div>
          </form>
        )}

        {step === 'register_manager' && (
          <form onSubmit={handleRegisterManager} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ position: 'relative' }}>
              <User size={20} className="text-secondary" style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input 
                type="text" 
                placeholder="שם מלא (מנהל)" 
                value={ceoName}
                onChange={(e) => setCeoName(e.target.value)}
                style={{ width: '100%', padding: '1rem 3rem 1rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)', outline: 'none', background: 'white' }}
                required
              />
            </div>
            <div style={{ position: 'relative' }}>
              <Building2 size={20} className="text-secondary" style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input 
                type="text" 
                placeholder="שם החנות / העסק" 
                value={ceoCompany}
                onChange={(e) => setCeoCompany(e.target.value)}
                style={{ width: '100%', padding: '1rem 3rem 1rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)', outline: 'none', background: 'white' }}
                required
              />
            </div>
            <div style={{ position: 'relative' }}>
              <Mail size={20} className="text-secondary" style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input 
                type="email" 
                placeholder="אימייל להתחברות" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ width: '100%', padding: '1rem 3rem 1rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)', outline: 'none', background: 'white' }}
                required
              />
            </div>
            <div style={{ position: 'relative' }}>
              <Lock size={20} className="text-secondary" style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input 
                type="password" 
                placeholder="בחר סיסמה (לפחות 6 תווים)" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ width: '100%', padding: '1rem 3rem 1rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)', outline: 'none', background: 'white' }}
                required
              />
            </div>
            
            <button type="submit" disabled={loading || password.length < 6} className="btn-primary w-full mt-2 flex justify-center items-center gap-2 bg-red-600 hover:bg-red-700 border-none" style={{ padding: '1rem', fontSize: '1.1rem' }}>
              {loading ? <Loader2 className="animate-spin" /> : 'צור חשבון מנהל'}
            </button>
            
            <button 
              type="button" 
              onClick={() => setStep('check_email')} 
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                color: '#64748b',
                padding: '0.75rem',
                fontWeight: 700,
                fontSize: '0.9rem',
                cursor: 'pointer',
                outline: 'none',
                transition: 'all 0.2s',
                marginTop: '0.5rem'
              }}
              onMouseOver={(e) => { e.currentTarget.style.color = '#334155'; }}
              onMouseOut={(e) => { e.currentTarget.style.color = '#64748b'; }}
            >
              חזרה להתחברות
            </button>
          </form>
        )}

        {step === 'register_independent' && (
          <form onSubmit={handleRegisterIndependent} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ position: 'relative' }}>
              <User size={20} className="text-secondary" style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input 
                type="text" 
                placeholder="שם מלא" 
                value={empName}
                onChange={(e) => setEmpName(e.target.value)}
                style={{ width: '100%', padding: '1rem 3rem 1rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)', outline: 'none', background: 'white' }}
                required
              />
            </div>
            <div style={{ position: 'relative' }}>
              <DollarSign size={20} className="text-secondary" style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input 
                type="number" 
                placeholder="שכר לשעה (₪)" 
                value={baseRate}
                onChange={(e) => setBaseRate(e.target.value)}
                style={{ width: '100%', padding: '1rem 3rem 1rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)', outline: 'none', background: 'white' }}
                required
              />
            </div>
            <div style={{ position: 'relative' }}>
              <Mail size={20} className="text-secondary" style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input 
                type="email" 
                placeholder="אימייל להתחברות" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                style={{ width: '100%', padding: '1rem 3rem 1rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)', outline: 'none', background: 'white' }}
                required
              />
            </div>
            <div style={{ position: 'relative' }}>
              <Lock size={20} className="text-secondary" style={{ position: 'absolute', right: '1rem', top: '50%', transform: 'translateY(-50%)' }} />
              <input 
                type="password" 
                placeholder="בחר סיסמה (לפחות 6 תווים)" 
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ width: '100%', padding: '1rem 3rem 1rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)', outline: 'none', background: 'white' }}
                required
              />
            </div>
            
            <button type="submit" disabled={loading || password.length < 6} className="btn-primary w-full mt-2 flex justify-center items-center gap-2 bg-blue-600 hover:bg-blue-700 border-none" style={{ padding: '1rem', fontSize: '1.1rem' }}>
              {loading ? <Loader2 className="animate-spin" /> : 'צור משתמש והתחל במעקב'}
            </button>
            
            <button 
              type="button" 
              onClick={() => setStep('select_type')} 
              style={{
                width: '100%',
                background: 'transparent',
                border: 'none',
                color: '#64748b',
                padding: '0.75rem',
                fontWeight: 700,
                fontSize: '0.9rem',
                cursor: 'pointer',
                outline: 'none',
                transition: 'all 0.2s',
                marginTop: '0.5rem'
              }}
              onMouseOver={(e) => { e.currentTarget.style.color = '#334155'; }}
              onMouseOut={(e) => { e.currentTarget.style.color = '#64748b'; }}
            >
              חזרה להתחברות
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
