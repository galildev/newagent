import React, { useState, useEffect } from 'react';
import { useAppContext } from '../../context/AppContext';
import { calculateMonthly } from '../../utils/salaryCalculator';
import { AlertCircle, Calendar, Trash2, TrendingUp, DollarSign, Clock, Play, Square, AlertTriangle, ChevronDown, Zap, Moon, Sun, Star, CalendarDays, LogOut, User, Umbrella, Stethoscope, Upload, X, Printer } from 'lucide-react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { logoutUser, submitLeaveRequest, submitPensionRequest } from '../../services/firebaseService';
import PayslipRenderer from '../../components/PayslipRenderer';

// ─── STYLE CONSTANTS ────────────────────────────────────────────
const S = {
  page: {
    padding: '1rem 1rem 7rem 1rem',
    maxWidth: '520px',
    margin: '0 auto',
    minHeight: '100vh',
  },

  // Header
  headerWrap: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: '1.5rem', padding: '0.25rem 0',
  },
  greeting: { fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', lineHeight: 1.2, marginBottom: '0.15rem' },
  subtitle: { fontSize: '0.82rem', color: '#94a3b8', fontWeight: 500 },
  avatar: {
    width: 44, height: 44, borderRadius: '14px',
    background: 'linear-gradient(135deg, #6366f1, #a855f7)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    color: 'white', fontWeight: 800, fontSize: '1.1rem',
    boxShadow: '0 4px 14px rgba(99, 102, 241, 0.35)',
  },

  // Live Clock — idle
  clockIdle: {
    background: 'linear-gradient(160deg, #f0fdf4, #ecfdf5)',
    border: '1px solid #bbf7d0',
    borderRadius: '20px',
    padding: '2rem 1.5rem',
    textAlign: 'center',
    marginBottom: '1.25rem',
    position: 'relative',
    overflow: 'hidden',
  },
  clockIdleIcon: {
    width: 64, height: 64, borderRadius: '50%',
    background: 'rgba(16, 185, 129, 0.12)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    margin: '0 auto 0.75rem auto', color: '#059669',
  },
  punchBtn: {
    width: '100%', padding: '0.9rem', fontSize: '1rem', fontWeight: 700,
    border: 'none', borderRadius: '14px', cursor: 'pointer',
    background: 'linear-gradient(135deg, #10b981, #059669)',
    color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
    boxShadow: '0 6px 20px rgba(16, 185, 129, 0.35)',
    transition: 'transform 0.15s, box-shadow 0.15s',
    fontFamily: "'Rubik', sans-serif",
  },

  // Live Clock — active
  clockActive: {
    background: 'linear-gradient(160deg, #0f172a 0%, #1e1b4b 50%, #0f172a 100%)',
    borderRadius: '20px',
    padding: '2rem 1.5rem',
    textAlign: 'center',
    marginBottom: '1.25rem',
    position: 'relative',
    overflow: 'hidden',
    border: '1px solid rgba(99, 102, 241, 0.25)',
    boxShadow: '0 0 40px rgba(99, 102, 241, 0.15), inset 0 1px 0 rgba(255,255,255,0.05)',
  },
  liveBadge: {
    display: 'inline-flex', alignItems: 'center', gap: '0.4rem',
    background: 'rgba(239, 68, 68, 0.15)', color: '#fca5a5',
    padding: '0.3rem 0.9rem', borderRadius: '2rem',
    fontSize: '0.78rem', fontWeight: 700, marginBottom: '0.75rem',
  },
  liveDot: {
    width: 7, height: 7, background: '#ef4444', borderRadius: '50%',
    boxShadow: '0 0 6px #ef4444',
    animation: 'pulse 1.5s ease-in-out infinite',
  },
  timerText: {
    fontSize: '3.2rem', fontWeight: 800, color: 'white', letterSpacing: '0.06em',
    fontFamily: "'Heebo', sans-serif",
    textShadow: '0 0 30px rgba(99, 102, 241, 0.5), 0 2px 8px rgba(0,0,0,0.3)',
    marginBottom: '1.5rem', lineHeight: 1,
  },
  btnRow: { display: 'flex', gap: '0.75rem' },
  exitBtn: {
    flex: 1, padding: '0.85rem', border: 'none', borderRadius: '12px',
    fontWeight: 700, cursor: 'pointer', fontSize: '0.9rem',
    background: 'linear-gradient(135deg, #ef4444, #b91c1c)',
    color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
    boxShadow: '0 4px 16px rgba(239, 68, 68, 0.3)',
    fontFamily: "'Rubik', sans-serif",
  },
  forgotBtn: {
    flex: 1, padding: '0.85rem', border: '1px solid rgba(255,255,255,0.15)', borderRadius: '12px',
    fontWeight: 600, cursor: 'pointer', fontSize: '0.85rem',
    background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.8)',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
    fontFamily: "'Rubik', sans-serif",
  },

  // Salary hero card
  salaryCard: {
    background: 'linear-gradient(160deg, #ffffff 0%, #f8fafc 100%)',
    borderRadius: '20px',
    padding: '1.75rem',
    textAlign: 'center',
    marginBottom: '1.25rem',
    border: '1px solid #e2e8f0',
    boxShadow: '0 4px 20px rgba(0,0,0,0.04)',
    position: 'relative',
    overflow: 'hidden',
  },
  salaryLabel: {
    fontSize: '0.82rem', color: '#94a3b8', fontWeight: 600,
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem',
    marginBottom: '0.3rem',
  },
  salaryAmount: {
    fontSize: '2.8rem', fontWeight: 800, lineHeight: 1,
    fontFamily: "'Heebo', sans-serif",
    background: 'linear-gradient(135deg, #6366f1, #3b82f6)',
    WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
    marginBottom: '0.6rem',
  },
  pillRow: {
    display: 'flex', justifyContent: 'center', gap: '0.5rem', flexWrap: 'wrap',
    marginBottom: '0.75rem',
  },
  pill: (bg, color) => ({
    background: bg, color: color,
    padding: '0.25rem 0.75rem', borderRadius: '2rem',
    fontSize: '0.75rem', fontWeight: 600,
  }),

  // Deductions mini-table
  deductionsWrap: {
    background: '#f8fafc', borderRadius: '12px',
    padding: '0.75rem 1rem', textAlign: 'right',
    border: '1px solid #f1f5f9',
  },
  deductionsTitle: { fontSize: '0.75rem', fontWeight: 700, color: '#475569', marginBottom: '0.5rem', borderBottom: '1px solid #e2e8f0', paddingBottom: '0.4rem' },
  deductRow: { display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#64748b', marginBottom: '0.25rem' },
  deductVal: { fontWeight: 700, color: '#ef4444' },

  // AI Alerts
  alertCard: {
    background: 'linear-gradient(135deg, #fef2f2, #fff1f2)',
    borderRadius: '16px', padding: '1rem 1.25rem',
    marginBottom: '1.25rem',
    border: '1px solid #fecaca',
  },
  alertHeader: { display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#dc2626', fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.5rem' },
  alertItem: { background: 'white', padding: '0.75rem', borderRadius: '10px', marginTop: '0.5rem', boxShadow: '0 1px 4px rgba(0,0,0,0.04)' },

  // Manager shortcut
  managerLink: {
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
    padding: '0.75rem', marginBottom: '1.25rem',
    background: 'linear-gradient(135deg, #4f46e5, #6366f1)',
    color: 'white', fontWeight: 700, borderRadius: '14px',
    textDecoration: 'none', fontSize: '0.9rem',
    boxShadow: '0 4px 14px rgba(79, 70, 229, 0.3)',
  },

  // Section header
  sectionTitle: { fontSize: '1rem', fontWeight: 700, color: '#1e293b', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' },

  // Shift card
  shiftCard: (isPending) => ({
    background: isPending ? '#fffbeb' : 'white',
    borderRadius: '16px',
    padding: '1rem 1.1rem',
    marginBottom: '0.75rem',
    border: isPending ? '1px solid #fed7aa' : '1px solid #f1f5f9',
    boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
    transition: 'transform 0.15s, box-shadow 0.15s',
  }),
  shiftTop: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' },
  shiftLeft: { display: 'flex', alignItems: 'center', gap: '0.75rem' },
  shiftIcon: (isShabbat) => ({
    width: 40, height: 40, borderRadius: '12px',
    background: isShabbat ? 'linear-gradient(135deg, #ede9fe, #f5f3ff)' : 'linear-gradient(135deg, #eff6ff, #dbeafe)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    color: isShabbat ? '#7c3aed' : '#3b82f6',
  }),
  shiftDate: { fontWeight: 700, fontSize: '0.88rem', color: '#1e293b', marginBottom: '0.15rem' },
  shiftTime: { fontSize: '0.75rem', color: '#94a3b8', fontWeight: 500, display: 'flex', alignItems: 'center', gap: '0.3rem' },
  shiftRight: { textAlign: 'left', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' },
  shiftPay: {
    fontWeight: 800, fontSize: '1.05rem',
    fontFamily: "'Heebo', sans-serif",
    background: 'linear-gradient(135deg, #10b981, #059669)',
    WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
    marginBottom: '0.1rem',
  },
  shiftHours: { fontSize: '0.72rem', color: '#94a3b8', fontWeight: 500, marginBottom: '0.35rem' },
  deleteBtn: {
    background: 'none', border: 'none', cursor: 'pointer',
    color: '#cbd5e1', padding: '0.2rem',
    transition: 'color 0.15s',
  },
  badgeRow: { display: 'flex', flexWrap: 'wrap', gap: '0.35rem', marginTop: '0.6rem' },
  badge: (bg, color) => ({
    fontSize: '0.65rem', fontWeight: 700, padding: '0.15rem 0.55rem',
    borderRadius: '4px', background: bg, color: color,
  }),
  pendingStrip: {
    background: '#fff7ed', color: '#ea580c',
    fontSize: '0.7rem', fontWeight: 700,
    padding: '0.3rem 0.6rem', borderRadius: '6px',
    display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
    marginBottom: '0.5rem',
  },

  // Empty state
  emptyState: {
    textAlign: 'center', padding: '2.5rem 1rem',
    background: 'white', borderRadius: '16px',
    border: '1px dashed #e2e8f0', color: '#94a3b8',
    fontSize: '0.9rem',
  },

  // Forgot modal
  modalOverlay: {
    position: 'fixed', inset: 0, zIndex: 1000,
    background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(6px)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: '1rem',
  },
  modalCard: {
    background: 'white', borderRadius: '24px',
    padding: '2rem', width: '100%', maxWidth: '380px',
    boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
  },
  modalTitle: { display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#d97706', fontWeight: 700, fontSize: '1.15rem', marginBottom: '0.75rem' },
  modalDesc: { fontSize: '0.82rem', color: '#64748b', lineHeight: 1.6, marginBottom: '1.25rem' },
  inputLabel: { display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.5rem' },
  timeInput: {
    width: '100%', padding: '0.85rem', borderRadius: '12px',
    border: '1px solid #e2e8f0', fontSize: '1.1rem',
    fontFamily: "'Heebo', monospace", textAlign: 'center',
    marginBottom: '1.25rem',
  },
  modalBtnRow: { display: 'flex', gap: '0.6rem' },
  modalSubmit: {
    flex: 1, padding: '0.8rem', border: 'none', borderRadius: '12px',
    fontWeight: 700, cursor: 'pointer',
    background: 'linear-gradient(135deg, #f59e0b, #d97706)',
    color: 'white', fontSize: '0.9rem',
    fontFamily: "'Rubik', sans-serif",
  },
  modalCancel: {
    flex: 1, padding: '0.8rem', border: '1px solid #e2e8f0', borderRadius: '12px',
    fontWeight: 600, cursor: 'pointer', background: 'white',
    color: '#64748b', fontSize: '0.9rem',
    fontFamily: "'Rubik', sans-serif",
  },
};

// ─── COMPONENT ──────────────────────────────────────────────────
export default function EmployeeDashboard() {
  const { shifts, addShift, editShift, deleteShift, settings, currentUser } = useAppContext();
  const navigate = useNavigate();

  // Profile
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  // Active shift states
  const activeShift = shifts?.find(s => !s.end || s.isActive);
  const [liveDuration, setLiveDuration] = useState('');
  
  // Salary
  const [salaryData, setSalaryData] = useState(null);
  
  // Forgot out
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [manualEndTime, setManualEndTime] = useState('16:00');

  // Leave Requests
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaveDate, setLeaveDate] = useState('');
  const [leaveType, setLeaveType] = useState('vacation');
  const [leaveNote, setLeaveNote] = useState('');
  const [leaveDoc, setLeaveDoc] = useState(''); // Base64 string for sick leave document
  const [isSubmittingLeave, setIsSubmittingLeave] = useState(false);

  // Pension Requests
  const [showPensionModal, setShowPensionModal] = useState(false);
  const [selectedFund, setSelectedFund] = useState('');
  const [isSubmittingPension, setIsSubmittingPension] = useState(false);
  const [monthsSeniority, setMonthsSeniority] = useState(0);
  const [isPensionEligiblePrompt, setIsPensionEligiblePrompt] = useState(false);

  // Edit Shift (Independent Employees)
  const [showEditShiftModal, setShowEditShiftModal] = useState(false);
  const [editingShiftId, setEditingShiftId] = useState(null);
  const [editShiftStart, setEditShiftStart] = useState('');
  const [editShiftEnd, setEditShiftEnd] = useState('');
  const [editShiftBreak, setEditShiftBreak] = useState(0);
  const [editShiftBonus, setEditShiftBonus] = useState(0);

  useEffect(() => {
    if (currentUser?.startDate) {
      const start = new Date(currentUser.startDate);
      const now = new Date();
      const months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
      setMonthsSeniority(months);
      
      const requiredMonths = currentUser.hasExistingPension ? 3 : 6;
      // Prompt 1 month before requirement (or after) if no pension is active
      if (months >= requiredMonths - 1 && !currentUser.pensionActive && !currentUser.pensionRequestSubmitted) {
        setIsPensionEligiblePrompt(true);
      } else {
        setIsPensionEligiblePrompt(false);
      }
    }
  }, [currentUser]);

  const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

  const getWeeklyDates = () => {
    const today = new Date();
    const currentDay = today.getDay();
    const sunday = new Date(today);
    sunday.setDate(today.getDate() - currentDay);
    
    const week = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(sunday);
      d.setDate(sunday.getDate() + i);
      week.push(d);
    }
    return week;
  };
  const currentWeekDays = getWeeklyDates();

  // Live timer
  useEffect(() => {
    let interval;
    if (activeShift) {
      const tick = () => {
        const start = new Date(activeShift.start);
        const diff = Date.now() - start.getTime();
        const h = Math.floor(diff / 3600000);
        const m = Math.floor((diff / 60000) % 60);
        const s = Math.floor((diff / 1000) % 60);
        setLiveDuration(`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`);
      };
      tick();
      interval = setInterval(tick, 1000);
    }
    return () => clearInterval(interval);
  }, [activeShift]);

  const handleLogout = async () => {
    try {
      await logoutUser();
      localStorage.removeItem('employee_auth');
      navigate('/login');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  const handlePunchIn = () => addShift(new Date().toISOString(), null);

  const handlePunchOutLive = () => {
    if (!activeShift) return;
    editShift(activeShift.id, { end: new Date().toISOString(), isActive: false });
  };

  const handleForgotClockOutSubmit = (e) => {
    e.preventDefault();
    if (!activeShift) return;
    const startDate = new Date(activeShift.start);
    const dateString = format(startDate, 'yyyy-MM-dd');
    const manualEndISO = new Date(`${dateString}T${manualEndTime}:00`).toISOString();
    
    const isIndependent = currentUser?.role === 'independent';
    
    editShift(activeShift.id, {
      end: manualEndISO, isActive: false,
      status: isIndependent ? 'approved' : 'pending_approval',
      flagReason: isIndependent ? '' : 'הוזן בדיעבד על ידי העובד (שכח לצאת)'
    });
    setShowForgotModal(false);
  };

  const handleEditShiftSubmit = (e) => {
    e.preventDefault();
    if (!editingShiftId) return;
    
    const startISO = new Date(editShiftStart).toISOString();
    const endISO = new Date(editShiftEnd).toISOString();
    
    editShift(editingShiftId, {
      start: startISO,
      end: endISO,
      breakMinutes: parseInt(editShiftBreak) || 0,
      bonusAmount: parseFloat(editShiftBonus) || 0,
      status: 'approved',
      isActive: false
    });
    setShowEditShiftModal(false);
  };

  const openEditShift = (shift) => {
    setEditingShiftId(shift.id);
    const formatDate = (iso) => {
      if (!iso) return '';
      const d = new Date(iso);
      return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    };
    setEditShiftStart(formatDate(shift.start));
    setEditShiftEnd(shift.end ? formatDate(shift.end) : formatDate(new Date()));
    setEditShiftBreak(shift.breakMinutes || 0);
    setEditShiftBonus(shift.bonusAmount || 0);
    setShowEditShiftModal(true);
  };

  const handleDocUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => setLeaveDoc(event.target.result);
    reader.readAsDataURL(file);
  };

  const handleLeaveSubmit = async (e) => {
    e.preventDefault();
    if (!leaveDate) return alert('נא לבחור תאריך');
    if (leaveType === 'sick' && !leaveDoc) return alert('חובה לצרף אישור מחלה מהרופא');
    
    setIsSubmittingLeave(true);
    try {
      await submitLeaveRequest({
        employeeEmail: currentUser.email,
        employeeName: currentUser.name,
        date: leaveDate,
        type: leaveType,
        note: leaveNote,
        document: leaveDoc,
        status: 'pending' // pending, approved, rejected
      });
      alert('בקשת ההיעדרות נשלחה בהצלחה למנהל');
      setShowLeaveModal(false);
      setLeaveDate('');
      setLeaveNote('');
      setLeaveDoc('');
    } catch (err) {
      console.error(err);
      alert('שגיאה בשליחת הבקשה');
    }
    setIsSubmittingLeave(false);
  };

  const handlePensionSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFund) return alert('נא לבחור קרן פנסיה');
    setIsSubmittingPension(true);
    try {
      await submitPensionRequest({
        employeeEmail: currentUser.email,
        employeeName: currentUser.name || settings?.name,
        selectedFund: selectedFund,
        seniority: monthsSeniority,
        startDate: currentUser.startDate,
        status: 'pending'
      });
      alert('הבקשה נשלחה בהצלחה למנהל. נעדכן אותך כשהקרן תיפתח.');
      setShowPensionModal(false);
      setIsPensionEligiblePrompt(false);
      // Ideally we would update currentUser.pensionRequestSubmitted = true here to hide it persistently
    } catch (err) {
      console.error(err);
      alert('שגיאה בשליחת הבקשה');
    }
    setIsSubmittingPension(false);
  };

  // Salary calculation
  useEffect(() => {
    const completedShifts = (shifts || []).filter(s => s.end && !s.isActive);
    if (completedShifts.length === 0) {
      setSalaryData({ totalGrossPay: "0.00", totalHours: "0.00", missingMoneyAlerts: [], processedShifts: [] });
      return;
    }
    try {
      const data = calculateMonthly(completedShifts, settings?.baseRate || 40, settings?.receivesTravel, currentUser?.taxCreditPoints || 2.25, currentUser?.employmentType || 'hourly', currentUser || {});
      data.processedShifts.sort((a, b) => new Date(b.start) - new Date(a.start));
      setSalaryData(data);
    } catch (err) {
      console.error('Salary calc error:', err);
      setSalaryData({ totalGrossPay: "0.00", totalHours: "0.00", missingMoneyAlerts: [], processedShifts: [] });
    }
  }, [shifts, settings]);

  if (!salaryData) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', color: '#94a3b8', fontSize: '0.9rem' }}>
      <Clock size={18} style={{ marginLeft: '0.4rem', animation: 'pulse 1.5s infinite' }} /> טוען נתונים...
    </div>
  );

  const userName = settings?.name || 'עובד יקר';
  const completedCount = (shifts || []).filter(s => s.end && !s.isActive).length;

  return (
    <div style={S.page}>
      {/* ─── HEADER ─── */}
      <div style={{ ...S.headerWrap, position: 'relative' }}>
        <div>
          <h1 style={S.greeting}>היי {userName} 👋</h1>
          <p style={S.subtitle}>המערכת עוקבת אחרי השכר שלך בזמן אמת</p>
        </div>
        <div style={{ position: 'relative' }}>
          <button 
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            style={{ ...S.avatar, border: 'none', cursor: 'pointer', outline: 'none' }}
          >
            {userName.charAt(0)}
          </button>
          
          {showProfileMenu && (
            <>
              <div 
                style={{ position: 'fixed', inset: 0, zIndex: 90 }} 
                onClick={() => setShowProfileMenu(false)}
              />
              <div style={{ position: 'absolute', top: '120%', left: 0, background: 'white', borderRadius: '16px', padding: '0.5rem', width: '200px', boxShadow: '0 10px 40px rgba(0,0,0,0.15)', border: '1px solid #e2e8f0', zIndex: 100, animation: 'slideUp 0.2s ease' }}>
                <div style={{ padding: '0.75rem', borderBottom: '1px solid #f1f5f9', marginBottom: '0.5rem' }}>
                  <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.9rem' }}>{userName}</div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>אזור אישי</div>
                </div>
                <button onClick={handleLogout} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem', background: '#fef2f2', color: '#ef4444', border: 'none', borderRadius: '12px', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', transition: 'background 0.2s' }}>
                  <LogOut size={16} /> התנתק מהמערכת
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ─── MANAGER SHORTCUT ─── */}
      {userName.includes('מנהל') && (
        <a href="/manager" style={S.managerLink}>
          מעבר לפורטל מנהלים ←
        </a>
      )}

      {/* Pension Eligibility Banner */}
      {isPensionEligiblePrompt && (
        <div style={{ background: 'linear-gradient(135deg, #f5f3ff, #ede9fe)', border: '1px solid #c4b5fd', borderRadius: '16px', padding: '1rem', marginBottom: '1.25rem', boxShadow: '0 4px 12px rgba(139,92,246,0.1)' }}>
          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
            <div style={{ background: '#8b5cf6', color: 'white', padding: '0.4rem', borderRadius: '50%' }}>
              <Umbrella size={18} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 800, color: '#4c1d95', fontSize: '0.95rem' }}>הגיע הזמן לפתוח קרן פנסיה! 🎉</div>
              <div style={{ fontSize: '0.8rem', color: '#6d28d9', marginTop: '0.2rem', marginBottom: '0.75rem', lineHeight: 1.4 }}>
                לפי חוק, אנו מחויבים לפתוח עבורך קרן פנסיה בקרוב (ותק של {monthsSeniority} חודשים). אנא בחר את הקרן המועדפת עליך.
              </div>
              <button 
                onClick={() => setShowPensionModal(true)}
                style={{ background: '#7c3aed', color: 'white', border: 'none', borderRadius: '8px', padding: '0.5rem 1rem', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}
              >
                בחר קרן פנסיה כעת
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── LIVE CLOCK (Active or Idle) ─── */}
      {!activeShift ? (
        <div style={S.clockIdle}>
          <div style={S.clockIdleIcon}><Play size={28} /></div>
          <h2 style={{ fontWeight: 700, fontSize: '1.15rem', color: '#1e293b', marginBottom: '0.3rem' }}>מוכן למשמרת?</h2>
          <p style={{ fontSize: '0.82rem', color: '#94a3b8', marginBottom: '1rem' }}>לחץ כדי להתחיל לתעד את הזמן שלך</p>
          <button style={S.punchBtn} onClick={handlePunchIn}
            onMouseDown={e => { e.currentTarget.style.transform = 'scale(0.97)'; }}
            onMouseUp={e => { e.currentTarget.style.transform = 'scale(1)'; }}
          >
            <Play size={18} /> התחל משמרת
          </button>
        </div>
      ) : (
        <div style={S.clockActive}>
          {/* Decorative glow */}
          <div style={{ position: 'absolute', top: '-40%', left: '30%', width: '40%', height: '120%', background: 'radial-gradient(circle, rgba(99, 102, 241, 0.15) 0%, transparent 70%)', pointerEvents: 'none' }} />
          <div style={S.liveBadge}>
            <div style={S.liveDot} /> במשמרת פעילה
          </div>
          <div style={S.timerText}>{liveDuration || '00:00:00'}</div>
          <div style={S.btnRow}>
            <button style={S.exitBtn} onClick={handlePunchOutLive}
              onMouseDown={e => { e.currentTarget.style.transform = 'scale(0.97)'; }}
              onMouseUp={e => { e.currentTarget.style.transform = 'scale(1)'; }}
            >
              <Square size={16} /> יציאה חיה
            </button>
            <button style={S.forgotBtn} onClick={() => setShowForgotModal(true)}>
              <AlertTriangle size={14} /> שכחתי לצאת
            </button>
          </div>
        </div>
      )}

      {/* ─── FORGOT MODAL ─── */}
      {showForgotModal && (
        <div style={S.modalOverlay} onClick={() => setShowForgotModal(false)}>
          <div style={S.modalCard} onClick={e => e.stopPropagation()}>
            <div style={S.modalTitle}>
              <AlertTriangle size={22} /> שכחתי לצאת
            </div>
            <p style={S.modalDesc}>
              המערכת תסגור את המשמרת לפי השעה שתזין, <strong>אך היא לא תשולם עד לאישור מנהל</strong> (הוזן בדיעבד).
            </p>
            <form onSubmit={handleForgotClockOutSubmit}>
              <label style={S.inputLabel}>באיזו שעה סיימת באמת?</label>
              <input
                type="time" required
                value={manualEndTime}
                onChange={e => setManualEndTime(e.target.value)}
                style={S.timeInput}
              />
              <div style={S.modalBtnRow}>
                <button type="submit" style={S.modalSubmit}>שמור בקשה</button>
                <button type="button" style={S.modalCancel} onClick={() => setShowForgotModal(false)}>ביטול</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── LEAVE REQUEST BUTTON & MODAL ─── */}
      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.25rem' }}>
        <button 
          onClick={() => { setLeaveType('vacation'); setShowLeaveModal(true); }}
          style={{ flex: 1, padding: '0.85rem', borderRadius: '14px', border: 'none', background: 'linear-gradient(135deg, #f59e0b, #d97706)', color: 'white', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', boxShadow: '0 4px 15px rgba(245, 158, 11, 0.3)' }}
        >
          <Umbrella size={18} /> בקשת חופש
        </button>
        <button 
          onClick={() => { setLeaveType('sick'); setShowLeaveModal(true); }}
          style={{ flex: 1, padding: '0.85rem', borderRadius: '14px', border: 'none', background: 'linear-gradient(135deg, #ec4899, #be185d)', color: 'white', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', boxShadow: '0 4px 15px rgba(236, 72, 153, 0.3)' }}
        >
          <Stethoscope size={18} /> דיווח מחלה
        </button>
      </div>

      {showLeaveModal && (
        <div style={S.modalOverlay} onClick={() => setShowLeaveModal(false)}>
          <div style={S.modalCard} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: leaveType === 'vacation' ? '#d97706' : '#be185d', fontWeight: 800, fontSize: '1.2rem' }}>
                {leaveType === 'vacation' ? <Umbrella size={24} /> : <Stethoscope size={24} />} 
                {leaveType === 'vacation' ? 'בקשת פדיון יום חופש' : 'דיווח יום מחלה'}
              </div>
              <button onClick={() => setShowLeaveModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><X size={20}/></button>
            </div>
            
            <p style={{ fontSize: '0.85rem', color: '#64748b', marginBottom: '1.5rem', lineHeight: 1.5 }}>
              {leaveType === 'vacation' 
                ? 'בקשת החופש תישלח למנהל לאישור. במידה ותאושר, יום החופש יצטרף למשכורת שלך.'
                : 'דיווח המחלה יישלח למנהל. חובה לצרף אישור רפואי להצדקת ההיעדרות.'}
            </p>
            
            <form onSubmit={handleLeaveSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={S.inputLabel}>תאריך ההיעדרות</label>
                <input 
                  type="date" required value={leaveDate} onChange={e => setLeaveDate(e.target.value)}
                  style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '1rem', fontFamily: 'inherit' }}
                />
              </div>
              
              <div>
                <label style={S.inputLabel}>הערה למנהל (אופציונלי)</label>
                <textarea 
                  value={leaveNote} onChange={e => setLeaveNote(e.target.value)} rows={2}
                  placeholder="הזן סיבה או פירוט נוסף..."
                  style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '0.9rem', fontFamily: 'inherit', resize: 'none' }}
                />
              </div>
              
              {leaveType === 'sick' && (
                <div style={{ background: '#fdf2f8', padding: '1rem', borderRadius: '12px', border: '1px dashed #fbcfe8' }}>
                  <label style={{ ...S.inputLabel, color: '#be185d' }}>צרף אישור רפואי (חובה)</label>
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', background: 'white', padding: '0.85rem', borderRadius: '8px', border: '1px solid #fbcfe8', cursor: 'pointer', color: '#db2777', fontWeight: 700, fontSize: '0.9rem' }}>
                    <Upload size={18} />
                    {leaveDoc ? 'המסמך הועלה בהצלחה' : 'בחר תמונה / צלם מסמך'}
                    <input type="file" accept="image/*,application/pdf" capture="environment" style={{ display: 'none' }} onChange={handleDocUpload} />
                  </label>
                </div>
              )}
              
              <button type="submit" disabled={isSubmittingLeave} style={{ ...S.modalSubmit, background: leaveType === 'vacation' ? 'linear-gradient(135deg, #f59e0b, #d97706)' : 'linear-gradient(135deg, #ec4899, #be185d)', marginTop: '0.5rem', opacity: isSubmittingLeave ? 0.7 : 1 }}>
                {isSubmittingLeave ? 'שולח...' : 'שלח בקשה'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ─── WEEKLY SCHEDULE ─── */}
      <div style={{ marginBottom: '1.5rem', background: 'white', padding: '1.25rem', borderRadius: '20px', boxShadow: '0 4px 15px rgba(0,0,0,0.03)' }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#1e293b', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <CalendarDays size={20} color="#4f46e5" /> המשמרות שלי השבוע
        </h2>
        <div style={{ display: 'flex', gap: '0.75rem', overflowX: 'auto', paddingBottom: '0.5rem', scrollbarWidth: 'none' }}>
          {currentWeekDays.map((d, i) => {
             const dayShifts = (shifts || []).filter(s => {
                if (s.status !== 'approved' && !s.isActive && s.status !== 'pending_approval' && !s.end) return false;
                const sDate = new Date(s.start);
                return sDate.getDate() === d.getDate() && sDate.getMonth() === d.getMonth() && sDate.getFullYear() === d.getFullYear();
             });
             
             const isToday = d.getDate() === new Date().getDate() && d.getMonth() === new Date().getMonth();
             
             return (
               <div key={i} style={{ 
                 minWidth: '85px', padding: '0.85rem 0.5rem', borderRadius: '16px', 
                 background: isToday ? '#eff6ff' : '#f8fafc', 
                 border: isToday ? '1px solid #bfdbfe' : '1px solid #e2e8f0',
                 textAlign: 'center', flexShrink: 0,
                 boxShadow: isToday ? '0 4px 10px rgba(59, 130, 246, 0.1)' : 'none'
               }}>
                 <div style={{ fontWeight: 800, fontSize: '0.9rem', color: isToday ? '#2563eb' : '#475569' }}>{DAY_NAMES[i]}</div>
                 <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginBottom: '0.75rem' }}>{d.getDate()}/{d.getMonth()+1}</div>
                 
                 {dayShifts.length > 0 ? (
                   dayShifts.map((s, idx) => (
                     <div key={idx} style={{ background: s.color ? `${s.color}20` : '#dbeafe', color: s.color || '#2563eb', fontSize: '0.75rem', fontWeight: 800, padding: '0.3rem', borderRadius: '6px', marginBottom: '0.3rem' }}>
                       {s.shiftName || 'משמרת'}
                     </div>
                   ))
                 ) : (
                   <div style={{ fontSize: '0.75rem', color: '#cbd5e1', fontWeight: 600, marginTop: '0.5rem' }}>- פנוי -</div>
                 )}
               </div>
             );
          })}
        </div>
      </div>

      {/* ─── SALARY HERO ─── */}
      <div style={S.salaryCard}>
        {/* Decorative corner accent */}
        <div style={{ position: 'absolute', top: 0, left: 0, width: 80, height: 80, background: 'linear-gradient(135deg, rgba(99,102,241,0.06), transparent)', borderRadius: '0 0 80px 0', pointerEvents: 'none' }} />
        <p style={S.salaryLabel}>
          <DollarSign size={15} /> צפי שכר נטו לחודש זה
        </p>
        <h2 style={S.salaryAmount}>
          ₪{salaryData?.netSalaryBreakdown?.net || salaryData?.totalGrossPay || "0.00"}
        </h2>
        <div style={S.pillRow}>
          <span style={S.pill('rgba(16, 185, 129, 0.1)', '#059669')}>
            <Clock size={11} style={{ display: 'inline', verticalAlign: 'text-bottom', marginLeft: '0.15rem' }} />
            {salaryData?.totalHours || "0.00"} שעות
          </span>
          <span style={S.pill('rgba(99, 102, 241, 0.08)', '#6366f1')}>
            ברוטו: ₪{salaryData?.totalGrossPay || "0.00"}
          </span>
          <span style={S.pill('rgba(244, 63, 94, 0.08)', '#f43f5e')}>
            {completedCount} משמרות
          </span>
        </div>

        {(currentUser?.employmentType === 'global' || currentUser?.employmentType === 'global_full' || currentUser?.employmentType === 'global_part') && salaryData?.totalHours > 0 && (
          <div style={{ marginTop: '0.5rem', marginBottom: '1rem', padding: '0.5rem', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>מדד תשלום שעתי (שכר בסיס ÷ שעות פועל):</div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#3b82f6', fontFamily: "'Heebo', sans-serif" }}>
              ₪{(parseFloat(salaryData.totalGrossPay) / parseFloat(salaryData.totalHours)).toFixed(2)} לשעה
            </div>
          </div>
        )}

        {salaryData?.netSalaryBreakdown && (
          <div style={S.deductionsWrap}>
            <div style={S.deductionsTitle}>פירוט ניכויים (מנוע מס 2026)</div>
            <div style={S.deductRow}>
              <span>מס הכנסה:</span>
              <span style={S.deductVal}>-₪{salaryData.netSalaryBreakdown.deductions?.tax || '0'}</span>
            </div>
            <div style={S.deductRow}>
              <span>ביטוח לאומי + בריאות:</span>
              <span style={S.deductVal}>
                -₪{(parseFloat(salaryData.netSalaryBreakdown.deductions?.btl || 0) + parseFloat(salaryData.netSalaryBreakdown.deductions?.health || 0)).toFixed(2)}
              </span>
            </div>
            <div style={S.deductRow}>
              <span>פנסיה (6%):</span>
              <span style={S.deductVal}>-₪{salaryData.netSalaryBreakdown.deductions?.pension || '0'}</span>
            </div>
            
            <button 
              onClick={() => window.print()} 
              style={{ marginTop: '1rem', width: '100%', padding: '0.75rem', borderRadius: '12px', border: '1px solid #bfdbfe', background: '#eff6ff', color: '#2563eb', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', cursor: 'pointer' }}
            >
              <Printer size={18} /> הפק תלוש שכר רשמי (PDF)
            </button>
          </div>
        )}
      </div>

      <div id="print-root">
        <PayslipRenderer employee={currentUser} shifts={(shifts || []).filter(s => s.end && !s.isActive)} businessName="Antigravity AutoScheduler" />
      </div>

      {/* ─── AI ALERTS ─── */}
      {salaryData?.missingMoneyAlerts?.length > 0 && (
        <div style={S.alertCard}>
          <div style={S.alertHeader}>
            <Zap size={16} /> זיהוי מחדל בשכר (AI Guard)
          </div>
          {salaryData.missingMoneyAlerts.map((alert, idx) => (
            <div key={idx} style={S.alertItem}>
              <p style={{ fontSize: '0.82rem', fontWeight: 500, color: '#475569', marginBottom: '0.35rem' }}>{alert.reason}</p>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>{format(new Date(alert.date), 'dd/MM/yyyy')}</span>
                <span style={{ fontWeight: 800, color: '#dc2626', fontFamily: "'Heebo', sans-serif", fontSize: '0.85rem' }}>הפסדת ₪{alert.amount}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ─── SHIFTS LIST ─── */}
      <div>
        <div style={S.sectionTitle}>
          <Calendar size={16} color="#6366f1" /> פירוט משמרות ({completedCount})
        </div>

        {completedCount === 0 ? (
          <div style={S.emptyState}>
            <Clock size={32} style={{ color: '#e2e8f0', marginBottom: '0.75rem' }} />
            <div>לא הוזנו משמרות עדיין</div>
            <div style={{ fontSize: '0.78rem', marginTop: '0.3rem' }}>לחץ "התחל משמרת" למעלה או עבור ללשונית "הוספת משמרות"</div>
          </div>
        ) : (
          <div>
            {salaryData?.processedShifts?.map(shift => {
              const isPending = shift.status === 'pending_approval';
              return (
                <div key={shift.id} style={S.shiftCard(isPending)}>
                  {isPending && (
                    <div style={S.pendingStrip}>
                      <AlertTriangle size={12} /> ממתין לאישור מנהל
                    </div>
                  )}
                  <div style={S.shiftTop}>
                    <div style={S.shiftLeft}>
                      <div style={S.shiftIcon(shift.isShabbat)}>
                        {shift.isShabbat ? <Star size={18} /> : shift.isNightShift ? <Moon size={18} /> : <Sun size={18} />}
                      </div>
                      <div>
                        <div style={S.shiftDate}>{format(new Date(shift.start), 'dd/MM/yyyy')}</div>
                        <div style={S.shiftTime}>
                          <Clock size={11} />
                          {format(new Date(shift.start), 'HH:mm')} – {shift.end ? format(new Date(shift.end), 'HH:mm') : '...'}
                        </div>
                      </div>
                    </div>
                    <div style={S.shiftRight}>
                      <div style={S.shiftPay}>₪{shift.finalShiftPay || shift.totalPay?.toFixed?.(2) || '0'}</div>
                      <div style={S.shiftHours}>{parseFloat(shift.totalHours || 0).toFixed(1)} שעות</div>
                      
                      <div style={{display:'flex', gap:'0.5rem', marginTop: '0.2rem'}}>
                        {currentUser?.role === 'independent' && (
                          <button style={{...S.deleteBtn, color: '#3b82f6'}} onClick={() => openEditShift(shift)}>
                            ערוך
                          </button>
                        )}
                        <button style={S.deleteBtn} onClick={() => deleteShift(shift.id)}
                          onMouseEnter={e => { e.currentTarget.style.color = '#ef4444'; }}
                          onMouseLeave={e => { e.currentTarget.style.color = '#cbd5e1'; }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Badges */}
                  <div style={S.badgeRow}>
                    {parseFloat(shift.overtime125) > 0 && (
                      <span style={S.badge('#fef3c7', '#b45309')}>⚡ 125% ({parseFloat(shift.overtime125).toFixed(1)}h)</span>
                    )}
                    {parseFloat(shift.overtime150) > 0 && (
                      <span style={S.badge('#fee2e2', '#dc2626')}>🔥 150% ({parseFloat(shift.overtime150).toFixed(1)}h)</span>
                    )}
                    {shift.weeklyOTAdjustment > 0 && (
                      <span style={S.badge('#fef08a', '#854d0e')}>📊 42 שעות שבועיות</span>
                    )}
                    {shift.isNightShift && (
                      <span style={S.badge('#e0e7ff', '#4338ca')}>🌙 לילה</span>
                    )}
                    {shift.shabbatPayTotal > 0 && (
                      <span style={S.badge('#ede9fe', '#6d28d9')}>✡️ שבת (₪{parseFloat(shift.shabbatPayTotal).toFixed(0)})</span>
                    )}
                    {shift.shabbatPayTotal > 0 && shift.regularPayTotal > 0 && (
                      <span style={S.badge('#f1f5f9', '#475569')}>רגיל (₪{parseFloat(shift.regularPayTotal).toFixed(0)})</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {/* ─── PENSION SELECTION MODAL ─── */}
      {showPensionModal && (
        <div style={S.modalOverlay} onClick={() => setShowPensionModal(false)}>
          <div style={S.modalCard} onClick={e => e.stopPropagation()}>
            <h2 style={{ ...S.modalTitle, color: '#7c3aed' }}>
              <Umbrella size={24} /> בחירת קרן פנסיה
            </h2>
            <p style={S.modalDesc}>אנא בחר אחת מהקרנות המובילות איתן אנו עובדים, והמנהל יפתח עבורך את הקרן.</p>
            
            <form onSubmit={handlePensionSubmit}>
              <div style={{ marginBottom: '1.25rem' }}>
                <label style={S.inputLabel}>קרן פנסיה מועדפת:</label>
                <select 
                  required
                  value={selectedFund}
                  onChange={e => setSelectedFund(e.target.value)}
                  style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #e2e8f0', fontSize: '0.9rem' }}
                >
                  <option value="">בחר קרן...</option>
                  <option value="מנורה מבטחים">מנורה מבטחים (מומלץ)</option>
                  <option value="הראל">הראל פנסיה</option>
                  <option value="מגדל מקפת">מגדל מקפת</option>
                  <option value="כלל פנסיה">כלל פנסיה</option>
                  <option value="אלטשולר שחם">אלטשולר שחם</option>
                  <option value="הפניקס">הפניקס פנסיה</option>
                </select>
              </div>

              <div style={S.modalBtnRow}>
                <button type="submit" disabled={isSubmittingPension} style={{ ...S.modalSubmit, background: 'linear-gradient(135deg, #8b5cf6, #7c3aed)' }}>
                  {isSubmittingPension ? 'שולח...' : 'שלח בקשה למנהל'}
                </button>
                <button type="button" onClick={() => setShowPensionModal(false)} style={S.modalCancel}>
                  ביטול
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── EDIT SHIFT MODAL (INDEPENDENT) ─── */}
      {showEditShiftModal && (
        <div style={S.modalOverlay} onClick={() => setShowEditShiftModal(false)}>
          <div style={S.modalCard} onClick={e => e.stopPropagation()}>
            <div style={S.modalTitle}>
              <Clock size={22} /> עריכת משמרת (מעקב אישי)
            </div>
            
            <form onSubmit={handleEditShiftSubmit}>
              <label style={S.inputLabel}>שעת התחלה</label>
              <input
                type="datetime-local" required
                value={editShiftStart}
                onChange={e => setEditShiftStart(e.target.value)}
                style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '1rem', fontFamily: 'inherit' }}
              />
              <label style={S.inputLabel}>שעת סיום</label>
              <input
                type="datetime-local" required
                value={editShiftEnd}
                onChange={e => setEditShiftEnd(e.target.value)}
                style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '1rem', fontFamily: 'inherit' }}
              />
              
              <label style={S.inputLabel}>הפסקה (בדקות, יקוזז מהשכר)</label>
              <input
                type="number" min="0"
                value={editShiftBreak}
                onChange={e => setEditShiftBreak(e.target.value)}
                style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '1rem' }}
              />
              
              <label style={S.inputLabel}>תוספות / בונוס כספי (₪)</label>
              <input
                type="number" min="0" step="0.01"
                value={editShiftBonus}
                onChange={e => setEditShiftBonus(e.target.value)}
                style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '1rem' }}
              />
              
              <div style={S.modalBtnRow}>
                <button type="submit" style={{ ...S.modalSubmit, background: '#3b82f6' }}>שמור משמרת</button>
                <button type="button" style={S.modalCancel} onClick={() => setShowEditShiftModal(false)}>ביטול</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
