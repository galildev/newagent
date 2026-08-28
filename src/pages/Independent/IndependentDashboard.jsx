import React, { useState, useEffect } from 'react';
import { useAppContext } from '../../context/AppContext';
import { calculateMonthly, calculateShift } from '../../utils/salaryCalculator';
import { 
  Play, Square, Clock, Plus, Trash2, Edit3, DollarSign, Calendar, 
  TrendingUp, Zap, LogOut, CheckCircle2, ShieldCheck, Printer, AlertTriangle, X, Award, MessageSquare, Sparkles,
  Menu, BookOpen, Calculator, RefreshCw, Sliders, FileText, HelpCircle, User, Briefcase
} from 'lucide-react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { logoutUser } from '../../services/firebaseService';
import PayslipRenderer from '../../components/PayslipRenderer';
import { parseTextSchedule } from '../../utils/textScheduleParser';
import QuickSalaryCalculatorModal from '../../components/QuickSalaryCalculatorModal';
import EmployeeRightsGuideModal from '../../components/EmployeeRightsGuideModal';
import RecurringShiftsModal from '../../components/RecurringShiftsModal';

export default function IndependentDashboard() {
  const { shifts, addShift, editShift, deleteShift, settings, currentUser } = useAppContext();
  const navigate = useNavigate();

  // Active shift states
  const activeShift = shifts?.find(s => !s.end || s.isActive);
  const [liveDuration, setLiveDuration] = useState('');
  const [liveEarned, setLiveEarned] = useState('0.00');

  // Profile menu
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  // Salary calculation
  const [salaryData, setSalaryData] = useState(null);

  // Edit Shift Modal
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingShiftId, setEditingShiftId] = useState(null);
  const [editStart, setEditStart] = useState('');
  const [editEnd, setEditEnd] = useState('');

  // Side Drawer & New Tools Modals
  const [showDrawer, setShowDrawer] = useState(false);
  const [showQuickCalcModal, setShowQuickCalcModal] = useState(false);
  const [showRightsGuideModal, setShowRightsGuideModal] = useState(false);
  const [showRecurringModal, setShowRecurringModal] = useState(false);

  const baseRate = parseFloat(currentUser?.baseRate || settings?.baseRate || 40);

  // Live clock & live earnings counter
  useEffect(() => {
    let interval;
    if (activeShift) {
      const tick = () => {
        const start = new Date(activeShift.start);
        const now = new Date();
        const diffMs = now.getTime() - start.getTime();
        
        const h = Math.floor(diffMs / 3600000);
        const m = Math.floor((diffMs / 60000) % 60);
        const s = Math.floor((diffMs / 1000) % 60);
        setLiveDuration(`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`);

        // Live shift money calculation
        const shiftCalc = calculateShift(activeShift.start, now.toISOString(), baseRate, false, activeShift.breakMinutes || 0);
        const earned = shiftCalc ? shiftCalc.totalPay : 0;
        setLiveEarned(earned.toFixed(2));
      };
      tick();
      interval = setInterval(tick, 1000);
    }
    return () => clearInterval(interval);
  }, [activeShift, baseRate]);

  // Monthly salary calculation
  useEffect(() => {
    const completedShifts = (shifts || []).filter(s => s.end && !s.isActive);
    if (completedShifts.length === 0) {
      setSalaryData({ totalGrossPay: "0.00", totalHours: "0.00", missingMoneyAlerts: [], processedShifts: [] });
      return;
    }
    try {
      const data = calculateMonthly(
        completedShifts, 
        baseRate, 
        currentUser?.receivesTravel !== false, 
        currentUser?.taxCreditPoints || 2.25,
        currentUser?.employmentType || 'hourly', 
        currentUser || {}
      );
      data.processedShifts.sort((a, b) => new Date(b.start) - new Date(a.start));
      setSalaryData(data);
    } catch (err) {
      console.error('Salary calc error:', err);
      setSalaryData({ totalGrossPay: "0.00", totalHours: "0.00", missingMoneyAlerts: [], processedShifts: [] });
    }
  }, [shifts, baseRate, currentUser]);

  const handleLogout = async () => {
    try {
      await logoutUser();
      localStorage.removeItem('employee_auth');
      navigate('/login');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const handlePunchIn = () => {
    addShift(new Date().toISOString(), null);
  };

  const handlePunchOutLive = () => {
    if (!activeShift) return;
    editShift(activeShift.id, { 
      end: new Date().toISOString(), 
      isActive: false, 
      status: 'approved' 
    });
  };

  const userName = currentUser?.name || settings?.name || 'משתמש עצמאי';
  const completedCount = (shifts || []).filter(s => s.end && !s.isActive).length;

  return (
    <div style={{ padding: '1rem 1rem 6rem 1rem', maxWidth: '520px', margin: '0 auto', fontFamily: "'Rubik', sans-serif" }}>
      
      {/* ─── HEADER ─── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <button 
            onClick={() => setShowDrawer(true)}
            style={{ background: '#f1f5f9', border: 'none', borderRadius: '12px', padding: '0.6rem', cursor: 'pointer', color: '#1e293b', display: 'flex', alignItems: 'center' }}
          >
            <Menu size={22} />
          </button>
          <img 
            src="/logo.png" 
            alt="StaffHub" 
            style={{ width: '36px', height: '36px', borderRadius: '50%', border: '1.5 solid #000', boxShadow: '0 2px 8px rgba(0,0,0,0.15)' }} 
          />
          <div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 900, color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              StaffHub
            </h1>
            <p style={{ fontSize: '0.75rem', color: '#64748b', margin: '0.1rem 0 0 0' }}>שלום {userName} 👋</p>
          </div>
        </div>

        <div style={{ position: 'relative' }}>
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

          {showProfileMenu && (
            <>
              <div style={{ position: 'fixed', inset: 0, zIndex: 90 }} onClick={() => setShowProfileMenu(false)} />
              <div style={{ position: 'absolute', top: '120%', left: 0, background: 'white', borderRadius: '16px', padding: '0.5rem', width: '200px', boxShadow: '0 10px 40px rgba(0,0,0,0.15)', border: '1px solid #e2e8f0', zIndex: 100 }}>
                <div style={{ padding: '0.75rem', borderBottom: '1px solid #f1f5f9', marginBottom: '0.5rem' }}>
                  <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.9rem' }}>{userName}</div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>מעקב עצמאי</div>
                </div>
                <button onClick={() => navigate('/settings')} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem', background: '#f8fafc', color: '#1e293b', border: 'none', borderRadius: '12px', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', marginBottom: '0.25rem' }}>
                  ⚙️ הגדרות שכר
                </button>
                <button onClick={handleLogout} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem', background: '#fef2f2', color: '#ef4444', border: 'none', borderRadius: '12px', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer' }}>
                  <LogOut size={16} /> התנתק
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ─── LIVE CLOCK & REAL-TIME EARNINGS COUNTER ─── */}
      {!activeShift ? (
        <div style={{ background: 'linear-gradient(160deg, #f0fdf4, #ecfdf5)', border: '1px solid #bbf7d0', borderRadius: '20px', padding: '1.75rem 1.25rem', textAlign: 'center', marginBottom: '1.25rem', boxShadow: '0 4px 15px rgba(16, 185, 129, 0.08)' }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(16, 185, 129, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 0.75rem auto', color: '#059669' }}>
            <Play size={24} />
          </div>
          <h2 style={{ fontWeight: 800, fontSize: '1.1rem', color: '#065f46', marginBottom: '0.2rem' }}>מתחיל משמרת חדשה?</h2>
          <p style={{ fontSize: '0.8rem', color: '#047857', marginBottom: '1rem' }}>השעון יחשב את הרווח הכספי שלך בלייב ₪</p>
          <button 
            onClick={handlePunchIn}
            style={{ width: '100%', padding: '0.9rem', fontSize: '1rem', fontWeight: 800, border: 'none', borderRadius: '14px', cursor: 'pointer', background: 'linear-gradient(135deg, #10b981, #059669)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', boxShadow: '0 6px 20px rgba(16, 185, 129, 0.35)', fontFamily: 'inherit' }}
          >
            <Play size={18} /> התחל משמרת כעת
          </button>
        </div>
      ) : (
        <div style={{ background: 'linear-gradient(160deg, #0f172a 0%, #1e1b4b 100%)', borderRadius: '24px', padding: '1.75rem 1.25rem', textAlign: 'center', marginBottom: '1.25rem', border: '1px solid rgba(99, 102, 241, 0.3)', boxShadow: '0 10px 30px rgba(15, 23, 42, 0.4)', position: 'relative', overflow: 'hidden' }}>
          
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', background: 'rgba(239, 68, 68, 0.2)', color: '#fca5a5', padding: '0.3rem 0.8rem', borderRadius: '2rem', fontSize: '0.75rem', fontWeight: 800, marginBottom: '0.75rem' }}>
            <span style={{ width: 8, height: 8, background: '#ef4444', borderRadius: '50%', boxShadow: '0 0 8px #ef4444' }} /> במשמרת פעילה
          </div>

          <div style={{ fontSize: '2.8rem', fontWeight: 800, color: 'white', fontFamily: "'Heebo', sans-serif", letterSpacing: '0.04em', lineHeight: 1, marginBottom: '0.75rem' }}>
            {liveDuration || '00:00:00'}
          </div>

          <div style={{ background: 'rgba(255, 255, 255, 0.08)', borderRadius: '14px', padding: '0.6rem 1rem', display: 'inline-flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem', border: '1px solid rgba(255, 255, 255, 0.12)' }}>
            <span style={{ fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 600 }}>הרווחת עד כה:</span>
            <span style={{ fontSize: '1.3rem', fontWeight: 800, color: '#34d399', fontFamily: "'Heebo', sans-serif" }}>₪{liveEarned}</span>
          </div>

          <button 
            onClick={handlePunchOutLive}
            style={{ width: '100%', padding: '0.85rem', border: 'none', borderRadius: '14px', fontWeight: 800, cursor: 'pointer', fontSize: '0.95rem', background: 'linear-gradient(135deg, #ef4444, #b91c1c)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', boxShadow: '0 4px 16px rgba(239, 68, 68, 0.35)', fontFamily: 'inherit' }}
          >
            <Square size={16} /> סיום משמרת ויציאה
          </button>
        </div>
      )}

      {/* ─── SALARY HERO CARD ─── */}
      <div style={{ background: 'white', borderRadius: '24px', padding: '1.5rem', textAlign: 'center', marginBottom: '1.25rem', border: '1px solid #e2e8f0', boxShadow: '0 4px 20px rgba(0,0,0,0.03)', position: 'relative' }}>
        <p style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem', marginBottom: '0.3rem' }}>
          <DollarSign size={15} color="#3b82f6" /> צפי שכר נטו לחודש זה
        </p>
        <h2 style={{ fontSize: '2.6rem', fontWeight: 800, lineHeight: 1, fontFamily: "'Heebo', sans-serif", background: 'linear-gradient(135deg, #2563eb, #3b82f6)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', marginBottom: '0.6rem' }}>
          ₪{salaryData?.netSalaryBreakdown?.net || salaryData?.totalGrossPay || "0.00"}
        </h2>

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

        {salaryData?.netSalaryBreakdown && (
          <div style={{ background: '#f8fafc', borderRadius: '16px', padding: '1rem', textAlign: 'right', border: '1px solid #e2e8f0', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)' }}>
            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#059669', marginBottom: '0.4rem', borderBottom: '1px solid #d1fae5', paddingBottom: '0.3rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>🟩 מה שנכנס לשכר (ברוטו)</span>
              <span style={{ color: '#059669', fontSize: '0.8rem' }}>+₪{salaryData.totalGrossPay}</span>
            </div>

            {parseFloat(salaryData.totalShabbatPay) > 0 ? (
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
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#475569', marginBottom: '0.25rem' }}>
                <span>שכר בסיס/יסוד:</span>
                <span style={{ fontWeight: 700, color: '#059669' }}>+₪{salaryData.totalBasePay || '0.00'}</span>
              </div>
            )}

            {parseFloat(salaryData.totalOTPay) > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#475569', marginBottom: '0.25rem' }}>
                <span>שעות נוספות (125%/150%):</span>
                <span style={{ fontWeight: 700, color: '#d97706' }}>+₪{salaryData.totalOTPay}</span>
              </div>
            )}

            {parseFloat(salaryData.totalTravelPay) > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#475569', marginBottom: '0.25rem' }}>
                <span>החזר נסיעות:</span>
                <span style={{ fontWeight: 700, color: '#2563eb' }}>+₪{salaryData.totalTravelPay}</span>
              </div>
            )}

            {parseFloat(salaryData.totalBonusPay) > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#475569', marginBottom: '0.25rem' }}>
                <span>תוספות, בונוסים וארוחות:</span>
                <span style={{ fontWeight: 700, color: '#059669' }}>+₪{salaryData.totalBonusPay}</span>
              </div>
            )}

            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#dc2626', margin: '0.65rem 0 0.4rem 0', borderBottom: '1px solid #fee2e2', paddingBottom: '0.3rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>🟥 מה שירד מהשכר (ניכויים)</span>
              <span style={{ color: '#dc2626', fontSize: '0.75rem' }}>
                -₪{salaryData.netSalaryBreakdown.deductions?.total || '0'}
              </span>
            </div>

            <button 
              onClick={() => window.print()} 
              style={{ marginTop: '0.65rem', width: '100%', padding: '0.65rem', borderRadius: '10px', border: '1px solid #bfdbfe', background: '#eff6ff', color: '#2563eb', fontWeight: 800, fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', cursor: 'pointer' }}
            >
              <Printer size={15} /> הפק תלוש שכר רשמי (PDF)
            </button>
          </div>
        )}
      </div>

      <div id="print-root" style={{ display: 'none' }}>
        <PayslipRenderer employee={currentUser} shifts={(shifts || []).filter(s => s.end && !s.isActive)} businessName="מעקב שכר אישי (עצמאי)" />
      </div>

      {/* ─── AI ALERTS ─── */}
      {salaryData?.missingMoneyAlerts?.length > 0 && (
        <div style={{ background: 'linear-gradient(135deg, #fef2f2, #fff1f2)', borderRadius: '16px', padding: '1rem', marginBottom: '1.25rem', border: '1px solid #fecaca' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#dc2626', fontWeight: 800, fontSize: '0.88rem', marginBottom: '0.4rem' }}>
            <Zap size={16} /> התראות AI לשכר שלך
          </div>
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

      {/* ─── SIDE DRAWER MENU (MATCHING TOP ISRAELI APP) ─── */}
      {showDrawer && (
        <>
          <div style={{ position: 'fixed', inset: 0, zIndex: 2000, background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(3px)' }} onClick={() => setShowDrawer(false)} />
          
          <div style={{ 
            position: 'fixed', top: 0, right: 0, bottom: 0, width: '280px', zIndex: 2001, 
            background: '#1e1e24', color: 'white', display: 'flex', flexDirection: 'column', 
            boxShadow: '-10px 0 30px rgba(0,0,0,0.4)', transition: 'all 0.3s ease',
            fontFamily: "'Rubik', sans-serif"
          }}>
            {/* Drawer Profile Header */}
            <div style={{ padding: '1.5rem 1.25rem', borderBottom: '1px solid rgba(255,255,255,0.1)', background: '#16161a' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{ width: 44, height: 44, borderRadius: '14px', background: '#3b82f6', color: 'white', fontWeight: 800, fontSize: '1.2rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {userName.charAt(0)}
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>{userName}</div>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{currentUser?.email || 'מעקב אישי'}</div>
                  </div>
                </div>
                <button onClick={() => setShowDrawer(false)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer' }}><X size={20}/></button>
              </div>
            </div>

            {/* Drawer Menu Options */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '1rem 0.75rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
              
              <button onClick={() => { setShowDrawer(false); navigate('/settings'); }} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem 1rem', borderRadius: '12px', background: 'transparent', color: '#f1f5f9', border: 'none', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', textAlign: 'right', width: '100%' }}>
                <User size={18} color="#3b82f6" /> מידע אישי והגדרות
              </button>

              <button onClick={() => { setShowDrawer(false); navigate('/settings'); }} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem 1rem', borderRadius: '12px', background: 'transparent', color: '#f1f5f9', border: 'none', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', textAlign: 'right', width: '100%' }}>
                <DollarSign size={18} color="#10b981" /> תעריפי שכר ותנאים
              </button>

              <button onClick={() => { setShowDrawer(false); navigate('/settings'); }} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem 1rem', borderRadius: '12px', background: 'transparent', color: '#f1f5f9', border: 'none', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', textAlign: 'right', width: '100%' }}>
                <TrendingUp size={18} color="#f59e0b" /> תוספות, נסיעות ובונוסים
              </button>

              <button onClick={() => { setShowDrawer(false); navigate('/settings'); }} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem 1rem', borderRadius: '12px', background: 'transparent', color: '#f1f5f9', border: 'none', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', textAlign: 'right', width: '100%' }}>
                <ShieldCheck size={18} color="#ec4899" /> ניכויים, פנסיה והשתלמות
              </button>

              <button onClick={() => { setShowDrawer(false); navigate('/settings'); }} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem 1rem', borderRadius: '12px', background: 'transparent', color: '#f1f5f9', border: 'none', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', textAlign: 'right', width: '100%' }}>
                <Award size={18} color="#8b5cf6" /> מיסים, זיכויים ופטור מוטב
              </button>

              <div style={{ height: '1px', background: 'rgba(255,255,255,0.1)', margin: '0.5rem 0' }} />

              <button onClick={() => { setShowDrawer(false); setShowRecurringModal(true); }} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem 1rem', borderRadius: '12px', background: 'rgba(139, 92, 246, 0.15)', color: '#c4b5fd', border: 'none', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', textAlign: 'right', width: '100%' }}>
                <RefreshCw size={18} color="#a78bfa" /> משמרות קבועות
              </button>

              <button onClick={() => { setShowDrawer(false); setShowQuickCalcModal(true); }} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem 1rem', borderRadius: '12px', background: 'rgba(59, 130, 246, 0.15)', color: '#93c5fd', border: 'none', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', textAlign: 'right', width: '100%' }}>
                <Calculator size={18} color="#60a5fa" /> מחשבון שכר מהיר (ברוטו לנטו)
              </button>

              <button onClick={() => { setShowDrawer(false); setShowRightsGuideModal(true); }} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.8rem 1rem', borderRadius: '12px', background: 'rgba(16, 185, 129, 0.15)', color: '#6ee7b7', border: 'none', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', textAlign: 'right', width: '100%' }}>
                <BookOpen size={18} color="#34d399" /> מדריך זכויות עובדים
              </button>

            </div>

            {/* Logout Footer */}
            <div style={{ padding: '1rem', borderTop: '1px solid rgba(255,255,255,0.1)', background: '#16161a' }}>
              <button onClick={handleLogout} style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '0.75rem', background: '#fef2f2', color: '#ef4444', border: 'none', borderRadius: '12px', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer' }}>
                <LogOut size={16} /> התנתק מהמערכת
              </button>
            </div>

          </div>
        </>
      )}

      {/* ─── MODALS ─── */}
      <QuickSalaryCalculatorModal isOpen={showQuickCalcModal} onClose={() => setShowQuickCalcModal(false)} />
      <EmployeeRightsGuideModal isOpen={showRightsGuideModal} onClose={() => setShowRightsGuideModal(false)} />
      <RecurringShiftsModal 
        isOpen={showRecurringModal} 
        onClose={() => setShowRecurringModal(false)} 
        onGenerate={(newShifts) => {
          newShifts.forEach(s => addShift(s.startISO, s.endISO));
          alert(`הופקו ${newShifts.length} משמרות קבועות בהצלחה ליומן החודשי!`);
        }} 
      />

    </div>
  );
}
