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

  // Manual Add Shift Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [newStart, setNewStart] = useState('');
  const [newEnd, setNewEnd] = useState('');
  const [newBreak, setNewBreak] = useState(0);
  const [newBonus, setNewBonus] = useState(0);

  // Edit Shift Modal
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingShiftId, setEditingShiftId] = useState(null);
  const [editStart, setEditStart] = useState('');
  const [editEnd, setEditEnd] = useState('');
  const [editBreak, setEditBreak] = useState(0);
  const [editBonus, setEditBonus] = useState(0);

  // WhatsApp / Text Message Importer Modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const [parsedPreview, setParsedPreview] = useState([]);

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

  const handleManualAddSubmit = (e) => {
    e.preventDefault();
    if (!newStart || !newEnd) return alert('נא לבחור שעת התחלה ושעת סיום');

    const startISO = new Date(newStart).toISOString();
    const endISO = new Date(newEnd).toISOString();

    addShift(startISO, endISO);
    
    // Find the newly added shift or apply updates directly
    setShowAddModal(false);
    setNewStart('');
    setNewEnd('');
    setNewBreak(0);
    setNewBonus(0);
  };

  const handleEditSubmit = (e) => {
    e.preventDefault();
    if (!editingShiftId) return;

    const startISO = new Date(editStart).toISOString();
    const endISO = new Date(editEnd).toISOString();

    editShift(editingShiftId, {
      start: startISO,
      end: endISO,
      breakMinutes: parseInt(editBreak) || 0,
      bonusAmount: parseFloat(editBonus) || 0,
      status: 'approved',
      isActive: false
    });

    setShowEditModal(false);
  };

  const openEditModal = (shift) => {
    setEditingShiftId(shift.id);
    const formatDate = (iso) => {
      if (!iso) return '';
      const d = new Date(iso);
      return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    };
    setEditStart(formatDate(shift.start));
    setEditEnd(shift.end ? formatDate(shift.end) : formatDate(new Date()));
    setEditBreak(shift.breakMinutes || 0);
    setEditBonus(shift.bonusAmount || 0);
    setShowEditModal(true);
  };

  const handleTextChange = (text) => {
    setImportText(text);
    const parsed = parseTextSchedule(text);
    setParsedPreview(parsed);
  };

  const handleBatchImportSubmit = (e) => {
    e.preventDefault();
    if (parsedPreview.length === 0) return alert('לא זוהו משמרות תקינות בטקסט');

    parsedPreview.forEach(shift => {
      addShift(shift.startISO, shift.endISO);
    });

    alert(`התווספו ${parsedPreview.length} משמרות בהצלחה ליומן!`);
    setShowImportModal(false);
    setImportText('');
    setParsedPreview([]);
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

          {/* Real-time money earnings counter */}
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

        {/* Full Additions & Deductions Breakdown Table */}
        {salaryData?.netSalaryBreakdown && (
          <div style={{ background: '#f8fafc', borderRadius: '16px', padding: '1rem', textAlign: 'right', border: '1px solid #e2e8f0', boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)' }}>
            
            {/* 🟩 ADDITIONS (מה שעלה) */}
            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#059669', marginBottom: '0.4rem', borderBottom: '1px solid #d1fae5', paddingBottom: '0.3rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>🟩 מה שנכנס לשכר (ברוטו)</span>
              <span style={{ color: '#059669', fontSize: '0.8rem' }}>+₪{salaryData.totalGrossPay}</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#475569', marginBottom: '0.25rem' }}>
              <span>שכר בסיס/יסוד:</span>
              <span style={{ fontWeight: 700, color: '#059669' }}>+₪{salaryData.totalBasePay || '0.00'}</span>
            </div>

            {parseFloat(salaryData.totalOTPay) > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#475569', marginBottom: '0.25rem' }}>
                <span>שעות נוספות (125%/150%):</span>
                <span style={{ fontWeight: 700, color: '#d97706' }}>+₪{salaryData.totalOTPay}</span>
              </div>
            )}

            {parseFloat(salaryData.totalTravelPay) > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#475569', marginBottom: '0.25rem' }}>
                <span>החזר נסיעות ({currentUser?.travelMode === 'km' ? `${currentUser?.travelKmDistance || 30} ק"מ` : 'יומי'}):</span>
                <span style={{ fontWeight: 700, color: '#2563eb' }}>+₪{salaryData.totalTravelPay}</span>
              </div>
            )}

            {parseFloat(salaryData.totalBonusPay) > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#475569', marginBottom: '0.25rem' }}>
                <span>תוספות, בונוסים וארוחות:</span>
                <span style={{ fontWeight: 700, color: '#059669' }}>+₪{salaryData.totalBonusPay}</span>
              </div>
            )}

            {/* 🟥 DEDUCTIONS (מה שירד) */}
            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#dc2626', margin: '0.65rem 0 0.4rem 0', borderBottom: '1px solid #fee2e2', paddingBottom: '0.3rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>🟥 מה שירד מהשכר (ניכויים)</span>
              <span style={{ color: '#dc2626', fontSize: '0.75rem' }}>
                -₪{salaryData.netSalaryBreakdown.deductions?.total || '0'}
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748b', marginBottom: '0.2rem' }}>
              <span>מס הכנסה:</span>
              <span style={{ fontWeight: 700, color: currentUser?.isPeripheralResident ? '#059669' : '#ef4444' }}>
                {currentUser?.isPeripheralResident ? '₪0.00 (פטור יישוב מוטב)' : `-₪${salaryData.netSalaryBreakdown.deductions?.tax || '0'}`}
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748b', marginBottom: '0.2rem' }}>
              <span>ביטוח לאומי:</span>
              <span style={{ fontWeight: 700, color: '#ef4444' }}>
                -₪{salaryData.netSalaryBreakdown.deductions?.btl || '0.00'}
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748b', marginBottom: '0.2rem' }}>
              <span>מס בריאות:</span>
              <span style={{ fontWeight: 700, color: '#ef4444' }}>
                -₪{salaryData.netSalaryBreakdown.deductions?.health || '0.00'}
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748b', marginBottom: '0.4rem' }}>
              <span>פנסיה ({currentUser?.hasPensionDeduction !== false ? `${currentUser?.pensionRate || 6}%` : '0%'}):</span>
              <span style={{ fontWeight: 700, color: (currentUser?.hasPensionDeduction === false || parseFloat(salaryData.netSalaryBreakdown.deductions?.pension || 0) === 0) ? '#059669' : '#ef4444' }}>
                {(currentUser?.hasPensionDeduction === false || parseFloat(salaryData.netSalaryBreakdown.deductions?.pension || 0) === 0) ? '₪0.00 (לא זכאי/0%)' : `-₪${salaryData.netSalaryBreakdown.deductions?.pension}`}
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

      <div id="print-root">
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

      {/* ─── ACTION BUTTONS: MANUAL ADD & WHATSAPP IMPORT ─── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ fontSize: '1rem', fontWeight: 800, color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <Calendar size={18} color="#3b82f6" /> פירוט משמרות ({completedCount})
        </div>
        
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <button 
            onClick={() => setShowImportModal(true)}
            style={{ background: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0', borderRadius: '10px', padding: '0.45rem 0.75rem', fontSize: '0.78rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
          >
            <Sparkles size={14} color="#059669" /> יבוא מוואטסאפ
          </button>
          <button 
            onClick={() => {
              const now = new Date();
              const dateStr = format(now, 'yyyy-MM-dd');
              setNewStart(`${dateStr}T08:00`);
              setNewEnd(`${dateStr}T16:00`);
              setShowAddModal(true);
            }}
            style={{ background: '#3b82f6', color: 'white', border: 'none', borderRadius: '10px', padding: '0.45rem 0.75rem', fontSize: '0.78rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', boxShadow: '0 2px 8px rgba(59, 130, 246, 0.3)' }}
          >
            <Plus size={14} /> הוסף משמרת
          </button>
        </div>
      </div>

      {/* ─── SHIFTS LIST ─── */}
      {completedCount === 0 ? (
        <div style={{ textAlign: 'center', padding: '2.5rem 1rem', background: 'white', borderRadius: '20px', border: '1px dashed #cbd5e1', color: '#94a3b8', fontSize: '0.85rem' }}>
          <Clock size={32} style={{ color: '#cbd5e1', marginBottom: '0.5rem' }} />
          <div style={{ fontWeight: 700, color: '#64748b' }}>אין משמרות שמורות עדיין</div>
          <div style={{ marginTop: '0.2rem' }}>לחץ "התחל משמרת" או "הוסף משמרת לעבר" כדי להתחיל</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {salaryData?.processedShifts?.map(shift => (
            <div key={shift.id} style={{ background: 'white', borderRadius: '18px', padding: '1rem', border: '1px solid #f1f5f9', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <div style={{ width: 40, height: 40, borderRadius: '12px', background: shift.isShabbat ? '#ede9fe' : '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: shift.isShabbat ? '#7c3aed' : '#3b82f6' }}>
                    <Calendar size={18} />
                  </div>
                  <div>
                    <div style={{ fontWeight: 800, fontSize: '0.9rem', color: '#1e293b' }}>{format(new Date(shift.start), 'dd/MM/yyyy')}</div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem', marginTop: '0.1rem' }}>
                      <Clock size={11} />
                      {format(new Date(shift.start), 'HH:mm')} – {shift.end ? format(new Date(shift.end), 'HH:mm') : '...'}
                      {shift.breakMinutes > 0 && <span style={{ color: '#ef4444' }}> (הפסקה: {shift.breakMinutes}ד')</span>}
                    </div>
                  </div>
                </div>

                <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                  <div style={{ fontWeight: 800, fontSize: '1.05rem', fontFamily: "'Heebo', sans-serif", color: '#059669' }}>
                    ₪{shift.finalShiftPay || shift.totalPay?.toFixed?.(2) || '0'}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 600, marginBottom: '0.3rem' }}>
                    {parseFloat(shift.totalHours || 0).toFixed(1)} שעות
                  </div>

                  <div style={{ display: 'flex', gap: '0.4rem' }}>
                    <button 
                      onClick={() => openEditModal(shift)}
                      style={{ background: '#eff6ff', color: '#2563eb', border: 'none', borderRadius: '6px', padding: '0.25rem 0.5rem', fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer' }}
                    >
                      ערוך
                    </button>
                    <button 
                      onClick={() => {
                        if (window.confirm('האם למחוק משמרת זו?')) deleteShift(shift.id);
                      }}
                      style={{ background: '#fef2f2', color: '#ef4444', border: 'none', borderRadius: '6px', padding: '0.25rem 0.5rem', fontSize: '0.72rem', fontWeight: 800, cursor: 'pointer' }}
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Badges */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginTop: '0.6rem' }}>
                {parseFloat(shift.overtime125) > 0 && (
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '0.15rem 0.45rem', borderRadius: '4px', background: '#fef3c7', color: '#b45309' }}>⚡ 125% ({parseFloat(shift.overtime125).toFixed(1)} ש')</span>
                )}
                {parseFloat(shift.overtime150) > 0 && (
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '0.15rem 0.45rem', borderRadius: '4px', background: '#fee2e2', color: '#dc2626' }}>🔥 150% ({parseFloat(shift.overtime150).toFixed(1)} ש')</span>
                )}
                {shift.bonusAmount > 0 && (
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '0.15rem 0.45rem', borderRadius: '4px', background: '#dcfce7', color: '#15803d' }}>🎁 בונוס: ₪{shift.bonusAmount}</span>
                )}
                {shift.isNightShift && (
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '0.15rem 0.45rem', borderRadius: '4px', background: '#e0e7ff', color: '#4338ca' }}>🌙 לילה</span>
                )}
                {shift.isShabbat && (
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '0.15rem 0.45rem', borderRadius: '4px', background: '#ede9fe', color: '#6d28d9' }}>✡️ שבת</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ─── MANUAL ADD MODAL ─── */}
      {showAddModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={() => setShowAddModal(false)}>
          <div style={{ background: 'white', borderRadius: '24px', padding: '1.75rem', width: '100%', maxWidth: '380px', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Plus size={20} color="#3b82f6" /> הוספת משמרת ידנית
              </div>
              <button onClick={() => setShowAddModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><X size={20}/></button>
            </div>

            <form onSubmit={handleManualAddSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '0.3rem' }}>שעת התחלה</label>
                <input 
                  type="datetime-local" required value={newStart} onChange={e => setNewStart(e.target.value)}
                  style={{ width: '100%', padding: '0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.95rem', fontFamily: 'inherit' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '0.3rem' }}>שעת סיום</label>
                <input 
                  type="datetime-local" required value={newEnd} onChange={e => setNewEnd(e.target.value)}
                  style={{ width: '100%', padding: '0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.95rem', fontFamily: 'inherit' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.6rem' }}>
                <button type="submit" style={{ flex: 1, padding: '0.8rem', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer' }}>
                  שמור משמרת
                </button>
                <button type="button" onClick={() => setShowAddModal(false)} style={{ flex: 1, padding: '0.8rem', background: '#f1f5f9', color: '#64748b', border: 'none', borderRadius: '12px', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer' }}>
                  ביטול
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── EDIT SHIFT MODAL ─── */}
      {showEditModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={() => setShowEditModal(false)}>
          <div style={{ background: 'white', borderRadius: '24px', padding: '1.75rem', width: '100%', maxWidth: '380px', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Edit3 size={20} color="#3b82f6" /> עריכת משמרת
              </div>
              <button onClick={() => setShowEditModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><X size={20}/></button>
            </div>

            <form onSubmit={handleEditSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '0.3rem' }}>שעת התחלה</label>
                <input 
                  type="datetime-local" required value={editStart} onChange={e => setEditStart(e.target.value)}
                  style={{ width: '100%', padding: '0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.95rem', fontFamily: 'inherit' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '0.3rem' }}>שעת סיום</label>
                <input 
                  type="datetime-local" required value={editEnd} onChange={e => setEditEnd(e.target.value)}
                  style={{ width: '100%', padding: '0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.95rem', fontFamily: 'inherit' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '0.3rem' }}>הפסקה (בדקות - יקוזז מהשכר)</label>
                <input 
                  type="number" min="0" value={editBreak} onChange={e => setEditBreak(e.target.value)}
                  style={{ width: '100%', padding: '0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.95rem' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '0.3rem' }}>תוספת / בונוס כספי למשמרת (₪)</label>
                <input 
                  type="number" min="0" step="0.01" value={editBonus} onChange={e => setEditBonus(e.target.value)}
                  style={{ width: '100%', padding: '0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.95rem' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.5rem' }}>
                <button type="submit" style={{ flex: 1, padding: '0.8rem', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer' }}>
                  שמור שינויים
                </button>
                <button type="button" onClick={() => setShowEditModal(false)} style={{ flex: 1, padding: '0.8rem', background: '#f1f5f9', color: '#64748b', border: 'none', borderRadius: '12px', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer' }}>
                  ביטול
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── WHATSAPP / TEXT IMPORTER MODAL ─── */}
      {showImportModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={() => setShowImportModal(false)}>
          <div style={{ background: 'white', borderRadius: '24px', padding: '1.75rem', width: '100%', maxWidth: '420px', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#059669', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <MessageSquare size={20} color="#059669" /> יבוא משמרות מוואטסאפ / טקסט
              </div>
              <button onClick={() => setShowImportModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><X size={20}/></button>
            </div>

            <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.85rem', lineHeight: 1.4 }}>
              הדבק כאן את סידור העבודה שקיבלת בוואטסאפ, והמערכת תזהה את המשמרות ותוסיף אותן אוטומטית ליומן!
            </p>

            <form onSubmit={handleBatchImportSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div>
                <textarea
                  rows={4}
                  value={importText}
                  onChange={e => handleTextChange(e.target.value)}
                  placeholder="הדבק הודעה כאן...&#10;לדוגמה:&#10;20/08 08:00-16:00&#10;21/08 16:00-00:00&#10;יום ראשון 8-16"
                  style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.88rem', fontFamily: 'inherit', resize: 'none' }}
                />
              </div>

              {/* Quick sample button */}
              <button 
                type="button"
                onClick={() => {
                  const sample = `20/08 08:00-16:00\n21/08 16:00-00:00\n22/08 09:00-17:00`;
                  handleTextChange(sample);
                }}
                style={{ background: '#f0fdf4', color: '#047857', border: '1px dashed #6ee7b7', borderRadius: '8px', padding: '0.4rem', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', alignSelf: 'flex-start' }}
              >
                + הכנס דוגמה להודעה
              </button>

              {/* Parsed Preview Table */}
              {parsedPreview.length > 0 && (
                <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: '12px', border: '1px solid #e2e8f0', maxHeight: '160px', overflowY: 'auto' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#334155', marginBottom: '0.4rem' }}>
                    זיהינו {parsedPreview.length} משמרות:
                  </div>
                  {parsedPreview.map((item, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#475569', background: 'white', padding: '0.4rem 0.6rem', borderRadius: '6px', marginBottom: '0.3rem', border: '1px solid #f1f5f9' }}>
                      <span style={{ fontWeight: 700 }}>{item.dateFormatted}</span>
                      <span>{item.startFormatted} - {item.endFormatted}</span>
                      <span style={{ fontWeight: 800, color: '#059669' }}>{item.totalHours} ש'</span>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.5rem' }}>
                <button 
                  type="submit" 
                  disabled={parsedPreview.length === 0}
                  style={{ flex: 1, padding: '0.8rem', background: 'linear-gradient(135deg, #10b981, #059669)', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 800, fontSize: '0.9rem', cursor: parsedPreview.length === 0 ? 'not-allowed' : 'pointer', opacity: parsedPreview.length === 0 ? 0.6 : 1 }}
                >
                  אשר והוסף {parsedPreview.length} משמרות
                </button>
                <button type="button" onClick={() => setShowImportModal(false)} style={{ flex: 1, padding: '0.8rem', background: '#f1f5f9', color: '#64748b', border: 'none', borderRadius: '12px', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer' }}>
                  ביטול
                </button>
              </div>
            </form>
          </div>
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
