import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation, Navigate, useNavigate } from 'react-router-dom';
import { Home, Scan, ArrowLeftRight, LayoutDashboard, CalendarDays, Wallet, Settings, Building2, DollarSign, CalendarCheck, LogOut, ShieldAlert, ArrowRight } from 'lucide-react';
import { logoutUser } from './services/firebaseService';
import EmployeeDashboard from './pages/Employee/EmployeeDashboard';
import ScheduleScanner from './pages/Employee/ScheduleScanner';
import ShiftSwap from './pages/Employee/ShiftSwap';
import EmployeeSettings from './pages/Employee/EmployeeSettings';
import ManagerDashboard from './pages/Manager/ManagerDashboard';
import AutoScheduler from './pages/Manager/AutoScheduler';
import PayrollExport from './pages/Manager/PayrollExport';
import BusinessManagement from './pages/Manager/BusinessManagement';
import CashierManagement from './pages/Manager/CashierManagement';
import ShiftCalendar from './pages/Manager/ShiftCalendar';
import SuperAdminDashboard from './pages/Admin/SuperAdminDashboard';
import BookkeepingDashboard from './pages/SelfEmployed/BookkeepingDashboard';
import EmployeeConstraints from './pages/Employee/EmployeeConstraints';
import { AppProvider, useAppContext } from './context/AppContext';
import SmartAdvisor from './components/SmartAdvisor';
import EmployeeLogin from './pages/Employee/EmployeeLogin';
import IndependentLayout from './components/IndependentLayout';
import IndependentDashboard from './pages/Independent/IndependentDashboard';
import IndependentSettings from './pages/Independent/IndependentSettings';
import IndependentShifts from './pages/Independent/IndependentShifts';
import { fetchAndCacheShabbatTimes } from './services/shabbatService';
import './index.css';

// A simple bottom navigation for the mobile view
function MobileNav() {
  const location = useLocation();
  const currentPath = location.pathname;

  return (
    <nav className="bottom-nav">
      <Link to="/" className={`nav-item ${currentPath === '/' ? 'active' : ''}`}>
        <Home size={24} />
        <span>בית</span>
      </Link>
      <Link to="/scan" className={`nav-item ${currentPath === '/scan' ? 'active' : ''}`}>
        <Scan size={24} />
        <span>משמרות</span>
      </Link>
      <Link to="/constraints" className={`nav-item ${currentPath === '/constraints' ? 'active' : ''}`}>
        <CalendarCheck size={24} />
        <span>אילוצים</span>
      </Link>
      <Link to="/swap" className={`nav-item ${currentPath === '/swap' ? 'active' : ''}`}>
        <ArrowLeftRight size={24} />
        <span>החלפות</span>
      </Link>
      <Link to="/settings" className={`nav-item ${currentPath === '/settings' ? 'active' : ''}`}>
        <Settings size={24} />
        <span>הגדרות</span>
      </Link>
    </nav>
  );
}

// Side navigation for the manager dashboard
function ManagerNav() {
  const location = useLocation();
  const currentPath = location.pathname;
  const navigate = useNavigate();
  const { userRole, activeBusinessId, stopImpersonating } = useAppContext();

  const handleLogout = async () => {
    try {
      await logoutUser();
      navigate('/login');
    } catch (err) {
      console.error(err);
    }
  };

  const handleReturnToAdmin = () => {
    stopImpersonating();
    navigate('/super-admin');
  };

  return (
    <div style={{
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
    }}>
      <h2 style={{ marginBottom: '2rem', fontSize: '1.5rem', fontWeight: 800 }} className="text-gradient">Manager Portal</h2>
      
      {userRole === 'ceo' && activeBusinessId && (
        <button onClick={handleReturnToAdmin} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', cursor: 'pointer', fontWeight: 600, marginBottom: '1rem' }}>
          <ArrowRight size={20} />
          <span>חזור ללוח מנכ"ל</span>
        </button>
      )}

      <Link to="/manager" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: currentPath === '/manager' ? 'rgba(59, 130, 246, 0.1)' : 'transparent', color: currentPath === '/manager' ? 'var(--accent-primary)' : 'var(--text-primary)', textDecoration: 'none', fontWeight: 600 }}>
        <LayoutDashboard size={20} />
        <span>ניהול עובדים</span>
      </Link>
      <Link to="/manager/calendar" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: currentPath === '/manager/calendar' ? 'rgba(59, 130, 246, 0.1)' : 'transparent', color: currentPath === '/manager/calendar' ? 'var(--accent-primary)' : 'var(--text-primary)', textDecoration: 'none', fontWeight: 600 }}>
        <CalendarDays size={20} />
        <span>לוח משמרות</span>
      </Link>
      <Link to="/manager/schedule" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: currentPath === '/manager/schedule' ? 'rgba(59, 130, 246, 0.1)' : 'transparent', color: currentPath === '/manager/schedule' ? 'var(--accent-primary)' : 'var(--text-primary)', textDecoration: 'none', fontWeight: 600 }}>
        <Settings size={20} />
        <span>שיבוץ חכם AI</span>
      </Link>
      <Link to="/manager/payroll" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: currentPath === '/manager/payroll' ? 'rgba(59, 130, 246, 0.1)' : 'transparent', color: currentPath === '/manager/payroll' ? 'var(--accent-primary)' : 'var(--text-primary)', textDecoration: 'none', fontWeight: 600 }}>
        <Wallet size={20} />
        <span>ייצוא שכר</span>
      </Link>
      <Link to="/manager/cashier" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: currentPath === '/manager/cashier' ? 'rgba(59, 130, 246, 0.1)' : 'transparent', color: currentPath === '/manager/cashier' ? 'var(--accent-primary)' : 'var(--text-primary)', textDecoration: 'none', fontWeight: 600 }}>
        <DollarSign size={20} />
        <span>הזנת קופה וטיפים</span>
      </Link>
      <Link to="/manager/business" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: currentPath === '/manager/business' ? 'rgba(59, 130, 246, 0.1)' : 'transparent', color: currentPath === '/manager/business' ? 'var(--accent-primary)' : 'var(--text-primary)', textDecoration: 'none', fontWeight: 600 }}>
        <Building2 size={20} />
        <span>ניהול עסק</span>
      </Link>
      
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <button onClick={handleLogout} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#fef2f2', color: '#ef4444', border: 'none', padding: '0.75rem', borderRadius: '12px', cursor: 'pointer', fontWeight: 700, transition: 'background 0.2s', width: '100%' }}>
          <LogOut size={18} /> התנתקות מנהל
        </button>
      </div>
    </div>
  );
}

// Side navigation strictly for Super Admin (CEO)
function SuperAdminNav() {
  const location = useLocation();
  const currentPath = location.pathname;
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logoutUser();
      navigate('/login');
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div style={{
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
    }}>
      <h2 style={{ marginBottom: '2rem', fontSize: '1.5rem', fontWeight: 800, color: '#ef4444' }} className="text-gradient">CEO Portal</h2>
      
      <Link to="/super-admin" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderRadius: 'var(--radius-md)', background: currentPath === '/super-admin' ? 'rgba(239, 68, 68, 0.1)' : 'transparent', color: currentPath === '/super-admin' ? '#ef4444' : 'var(--text-primary)', textDecoration: 'none', fontWeight: 600 }}>
        <ShieldAlert size={20} />
        <span>ניהול רשת וסניפים</span>
      </Link>
      
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <button onClick={handleLogout} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#fef2f2', color: '#ef4444', border: 'none', padding: '0.75rem', borderRadius: '12px', cursor: 'pointer', fontWeight: 700, transition: 'background 0.2s', width: '100%' }}>
          <LogOut size={18} /> התנתקות מנכ"ל
        </button>
      </div>
    </div>
  );
}


// Layout wrapper for Employee Interface
function EmployeeLayout({ children }) {
  return (
    <div style={{ paddingBottom: '80px', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      {children}
      <MobileNav />
    </div>
  );
}

function EmployeeAuthGuard({ children }) {
  const { currentUser, loadingAuth } = useAppContext();
  
  if (loadingAuth) return <div style={{display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh'}}>טוען...</div>;
  if (!currentUser) return <Navigate to="/login" />;
  
  if (currentUser.role === 'independent') {
    return <IndependentLayout>{children}</IndependentLayout>;
  }

  return <EmployeeLayout>{children}</EmployeeLayout>;
}

function HomeRoute() {
  const { currentUser } = useAppContext();
  if (currentUser?.role === 'independent') {
    return <IndependentDashboard />;
  }
  return <EmployeeDashboard />;
}

function SettingsRoute() {
  const { currentUser } = useAppContext();
  if (currentUser?.role === 'independent') {
    return <IndependentSettings />;
  }
  return <EmployeeSettings />;
}

// Layout wrapper for Manager Dashboard
function ManagerLayout({ children }) {
  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <ManagerNav />
      <div style={{ flex: 1, padding: '2rem', overflowY: 'auto' }}>
        {children}
      </div>
      <SmartAdvisor />
    </div>
  );
}

// Layout wrapper strictly for Super Admin Dashboard
function SuperAdminLayout({ children }) {
  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      <SuperAdminNav />
      <div style={{ flex: 1, padding: '2rem', overflowY: 'auto' }}>
        {children}
      </div>
    </div>
  );
}

function ManagerAuthGuard({ children }) {
  const { currentUser, userRole, loadingAuth } = useAppContext();
  
  if (loadingAuth) return <div style={{display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh'}}>טוען...</div>;
  if (!currentUser) return <Navigate to="/login" />;

  if (userRole === 'ceo' || userRole === 'manager' || currentUser.email === 'admin@example.com') {
    return <ManagerLayout>{children}</ManagerLayout>;
  }
  
  return <Navigate to="/login" />;
}

function SuperAdminAuthGuard({ children }) {
  const { currentUser, userRole, loadingAuth } = useAppContext();
  
  if (loadingAuth) return <div style={{display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh'}}>טוען...</div>;
  if (!currentUser || userRole !== 'ceo') return <Navigate to="/login" />;
  
  return <SuperAdminLayout>{children}</SuperAdminLayout>;
}

import { ErrorBoundary } from './components/ErrorBoundary';

function App() {
  useEffect(() => {
    // Fetch and cache Shabbat times for exact API-based salary calculations
    fetchAndCacheShabbatTimes();
  }, []);

  return (
    <ErrorBoundary>
      <AppProvider>
        <Router>
          <Routes>
            {/* Employee & Independent Routes */}
            <Route path="/login" element={<EmployeeLogin />} />
          <Route path="/" element={<EmployeeAuthGuard><HomeRoute /></EmployeeAuthGuard>} />
          <Route path="/shifts" element={<EmployeeAuthGuard><IndependentShifts /></EmployeeAuthGuard>} />
          <Route path="/scan" element={<EmployeeAuthGuard><ScheduleScanner /></EmployeeAuthGuard>} />
          <Route path="/swap" element={<EmployeeAuthGuard><ShiftSwap /></EmployeeAuthGuard>} />
          <Route path="/constraints" element={<EmployeeAuthGuard><EmployeeConstraints /></EmployeeAuthGuard>} />
          <Route path="/settings" element={<EmployeeAuthGuard><SettingsRoute /></EmployeeAuthGuard>} />
          
          {/* Manager Routes */}
          <Route path="/manager" element={<ManagerAuthGuard><ManagerDashboard /></ManagerAuthGuard>} />
          <Route path="/manager/calendar" element={<ManagerAuthGuard><ShiftCalendar /></ManagerAuthGuard>} />
          <Route path="/manager/schedule" element={<ManagerAuthGuard><AutoScheduler /></ManagerAuthGuard>} />
          <Route path="/manager/payroll" element={<ManagerAuthGuard><PayrollExport /></ManagerAuthGuard>} />
          <Route path="/manager/cashier" element={<ManagerAuthGuard><CashierManagement /></ManagerAuthGuard>} />
          <Route path="/manager/business" element={<ManagerAuthGuard><BusinessManagement /></ManagerAuthGuard>} />
          
          {/* Super Admin & Self-Employed Routes */}
          <Route path="/super-admin" element={<SuperAdminAuthGuard><SuperAdminDashboard /></SuperAdminAuthGuard>} />
          <Route path="/self-employed" element={<BookkeepingDashboard />} />
        </Routes>
        </Router>
      </AppProvider>
    </ErrorBoundary>
  );
}

export default App;
