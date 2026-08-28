import React, { useState, useEffect } from 'react';
import { Calendar, ChevronRight, ChevronLeft, Clock, Check, X, Trash2, AlertTriangle, Sun, Moon, Sunset, User, RefreshCw } from 'lucide-react';
import { getAllShifts, getAllEmployees, getAdminSettings, updateShift, removeShift } from '../../services/firebaseService';

const DAY_NAMES = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
const MONTH_NAMES = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

function classifyShift(startHour, dayOfWeek, shiftConfig) {
  const types = shiftConfig?.dailyShifts?.[dayOfWeek] || shiftConfig?.shiftTypes;
  if (!types) {
    if (startHour < 12) return { name: 'בוקר', color: '#f59e0b', icon: 'sun' };
    if (startHour < 18) return { name: 'צהריים', color: '#3b82f6', icon: 'sunset' };
    return { name: 'ערב', color: '#8b5cf6', icon: 'moon' };
  }
  for (const st of types) {
    if (!st.enabled) continue;
    const stStart = parseInt(st.startTime.split(':')[0]);
    const stEnd = parseInt(st.endTime.split(':')[0]);
    if (stEnd > stStart) {
      if (startHour >= stStart && startHour < stEnd) return { name: st.name, color: st.color, icon: st.id === 'morning' ? 'sun' : st.id === 'afternoon' ? 'sunset' : 'moon' };
    } else {
      if (startHour >= stStart || startHour < stEnd) return { name: st.name, color: st.color, icon: 'moon' };
    }
  }
  return { name: 'לא מסווג', color: '#94a3b8', icon: 'sun' };
}

export default function ShiftCalendar() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(null);
  const [allShifts, setAllShifts] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [shiftConfig, setShiftConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [swappingShift, setSwappingShift] = useState(null);
  const [swapTargetEmail, setSwapTargetEmail] = useState('');

  const loadData = async () => {
    try {
      const [shiftsData, empsData, settingsData] = await Promise.all([
        getAllShifts(), getAllEmployees(), getAdminSettings()
      ]);
      setAllShifts(shiftsData);
      setEmployees(empsData);
      if (settingsData.shiftConfig) setShiftConfig(settingsData.shiftConfig);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  useEffect(() => { loadData(); }, []);

  const handleApprove = async (shiftId) => {
    await updateShift(shiftId, { status: 'approved', flagReason: '' });
    loadData();
  };

  const handleReject = async (shiftId) => {
    if (!window.confirm('למחוק/דחות משמרת זו?')) return;
    await removeShift(shiftId);
    loadData();
  };

  const handleSwapConfirm = async (shift) => {
    if (!swapTargetEmail) return;
    const targetEmp = employees.find(e => e.email === swapTargetEmail);
    if (!targetEmp) return;
    
    await updateShift(shift.id, {
      employeeEmail: targetEmp.email,
      employeeName: targetEmp.name,
      status: 'approved',
      flagReason: ''
    });
    setSwappingShift(null);
    setSwapTargetEmail('');
    loadData();
  };

  // Calendar logic
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));

  // Group shifts by day
  const shiftsByDay = {};
  allShifts.forEach(s => {
    const d = new Date(s.start);
    if (d.getMonth() === month && d.getFullYear() === year) {
      const day = d.getDate();
      if (!shiftsByDay[day]) shiftsByDay[day] = [];
      shiftsByDay[day].push(s);
    }
  });

  const getEmpName = (email) => {
    const emp = employees.find(e => e.email === email || e.id === email);
    return emp?.name || email || 'לא ידוע';
  };

  // Selected day shifts grouped by type
  const selectedDayShifts = selectedDay ? (shiftsByDay[selectedDay] || []) : [];
  const groupedShifts = {};
  
  let isWorkingDay = true;
  if (selectedDay && shiftConfig) {
    const d = new Date(year, month, selectedDay);
    const dayOfWeek = d.getDay();
    isWorkingDay = shiftConfig.workingDays?.includes(dayOfWeek);
    
    if (isWorkingDay) {
      const types = shiftConfig.dailyShifts?.[dayOfWeek] || shiftConfig.shiftTypes || [];
      types.forEach(st => {
        if (st.enabled) {
          groupedShifts[st.name] = {
            name: st.name,
            color: st.color,
            icon: st.id === 'morning' ? 'sun' : st.id === 'afternoon' ? 'sunset' : 'moon',
            shifts: [],
            expected: true,
            timeRange: `${st.startTime} - ${st.endTime}`
          };
        }
      });
    }
  }

  selectedDayShifts.forEach(s => {
    const d = new Date(s.start);
    const h = d.getHours();
    const dayOfWeek = d.getDay();
    const type = classifyShift(h, dayOfWeek, shiftConfig);
    
    if (!groupedShifts[type.name]) {
      groupedShifts[type.name] = { ...type, shifts: [], expected: false };
    }
    groupedShifts[type.name].shifts.push(s);
  });

  const pendingCount = allShifts.filter(s => s.status === 'pending_approval').length;

  if (loading) return <div style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>טוען לוח משמרות...</div>;

  return (
    <div style={{ animation: 'slideUp 0.4s ease' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.25rem' }}>לוח משמרות</h1>
          <p style={{ fontSize: '0.85rem', color: '#94a3b8' }}>צפה, אשר ונהל משמרות מכל הצוות במקום אחד</p>
        </div>
        {pendingCount > 0 && (
          <div style={{ background: '#fef2f2', color: '#dc2626', padding: '0.5rem 1rem', borderRadius: '12px', fontWeight: 700, fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem', border: '1px solid #fecaca' }}>
            <AlertTriangle size={16} /> {pendingCount} ממתינות לאישור
          </div>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: selectedDay ? '1fr 1fr' : '1fr', gap: '2rem' }}>
        {/* Calendar Grid */}
        <div style={{ background: 'white', borderRadius: '20px', padding: '1.5rem', border: '1px solid #e2e8f0', boxShadow: '0 4px 20px rgba(0,0,0,0.04)' }}>
          {/* Month navigation */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
            <button onClick={nextMonth} style={{ background: '#f1f5f9', border: 'none', borderRadius: '10px', padding: '0.5rem', cursor: 'pointer', display: 'flex' }}><ChevronRight size={20} color="#475569" /></button>
            <h2 style={{ fontWeight: 800, fontSize: '1.2rem', color: '#1e293b' }}>
              {MONTH_NAMES[month]} {year}
            </h2>
            <button onClick={prevMonth} style={{ background: '#f1f5f9', border: 'none', borderRadius: '10px', padding: '0.5rem', cursor: 'pointer', display: 'flex' }}><ChevronLeft size={20} color="#475569" /></button>
          </div>

          {/* Day headers */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.25rem', marginBottom: '0.5rem' }}>
            {DAY_NAMES.map(d => (
              <div key={d} style={{ textAlign: 'center', fontWeight: 700, fontSize: '0.75rem', color: '#94a3b8', padding: '0.4rem 0' }}>{d}</div>
            ))}
          </div>

          {/* Day cells */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '0.25rem' }}>
            {/* Empty cells for offset */}
            {Array.from({ length: firstDay }).map((_, i) => <div key={`empty-${i}`} />)}
            
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dayShifts = shiftsByDay[day] || [];
              const hasPending = dayShifts.some(s => s.status === 'pending_approval');
              const isSelected = selectedDay === day;
              const isToday = day === new Date().getDate() && month === new Date().getMonth() && year === new Date().getFullYear();

              return (
                <button
                  key={day}
                  onClick={() => setSelectedDay(isSelected ? null : day)}
                  style={{
                    aspectRatio: '1', border: 'none', borderRadius: '12px', cursor: 'pointer',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                    gap: '0.15rem', fontSize: '0.85rem', fontWeight: isToday ? 800 : 600,
                    fontFamily: "'Rubik', sans-serif",
                    background: isSelected ? 'linear-gradient(135deg, #6366f1, #4f46e5)' 
                      : hasPending ? '#fef2f2'
                      : isToday ? '#eff6ff' : 'transparent',
                    color: isSelected ? 'white' : isToday ? '#2563eb' : '#334155',
                    border: isToday && !isSelected ? '2px solid #93c5fd' : hasPending && !isSelected ? '2px solid #fca5a5' : '2px solid transparent',
                    transition: 'all 0.15s',
                    position: 'relative',
                  }}
                >
                  {day}
                  {dayShifts.length > 0 && (
                    <div style={{ display: 'flex', gap: '2px' }}>
                      {dayShifts.slice(0, 3).map((s, idx) => {
                        const d = new Date(s.start);
                        const h = d.getHours();
                        const dayOfWeek = d.getDay();
                        const type = classifyShift(h, dayOfWeek, shiftConfig);
                        return <div key={idx} style={{ width: 5, height: 5, borderRadius: '50%', background: s.status === 'pending_approval' ? '#ef4444' : type.color }} />;
                      })}
                      {dayShifts.length > 3 && <span style={{ fontSize: '0.55rem', color: isSelected ? 'rgba(255,255,255,0.7)' : '#94a3b8' }}>+{dayShifts.length - 3}</span>}
                    </div>
                  )}
                  {hasPending && !isSelected && (
                    <div style={{ position: 'absolute', top: 2, left: 2, width: 7, height: 7, borderRadius: '50%', background: '#ef4444', border: '1px solid white' }} />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Day Detail Panel */}
        {selectedDay && (
          <div style={{ background: 'white', borderRadius: '20px', padding: '1.5rem', border: '1px solid #e2e8f0', boxShadow: '0 4px 20px rgba(0,0,0,0.04)', animation: 'slideUp 0.3s ease' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
              <h3 style={{ fontWeight: 800, fontSize: '1.1rem', color: '#1e293b' }}>
                {selectedDay} ב{MONTH_NAMES[month]}
              </h3>
              <button onClick={() => setSelectedDay(null)} style={{ background: '#f1f5f9', border: 'none', borderRadius: '8px', padding: '0.35rem', cursor: 'pointer', display: 'flex' }}>
                <X size={16} color="#64748b" />
              </button>
            </div>

            {Object.keys(groupedShifts).length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem 1rem', color: '#94a3b8', fontSize: '0.85rem' }}>
                <Calendar size={32} style={{ color: '#e2e8f0', marginBottom: '0.5rem' }} />
                <div style={{ fontWeight: 700 }}>{!isWorkingDay ? 'יום שבתון' : 'אין משמרות ביום זה'}</div>
                {!isWorkingDay && <div style={{ fontSize: '0.75rem', marginTop: '0.2rem' }}>העסק מוגדר כסגור ביום זה.</div>}
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {Object.values(groupedShifts).map(group => (
                  <div key={group.name}>
                    {/* Group header */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.5rem', paddingBottom: '0.4rem', borderBottom: `2px solid ${group.color}20` }}>
                      <div style={{ width: 28, height: 28, borderRadius: '8px', background: `${group.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: group.color }}>
                        {group.icon === 'sun' ? <Sun size={15} /> : group.icon === 'sunset' ? <Sunset size={15} /> : <Moon size={15} />}
                      </div>
                      <span style={{ fontWeight: 700, fontSize: '0.9rem', color: group.color }}>{group.name}</span>
                      <span style={{ fontSize: '0.72rem', color: '#94a3b8', marginRight: '0.25rem' }}>
                        {group.shifts.length === 0 ? '(0 עובדים)' : `(${group.shifts.length} משמרות)`}
                      </span>
                    </div>

                    {/* Shift items */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {group.shifts.length === 0 ? (
                        <div style={{ padding: '1rem', borderRadius: '12px', background: '#f8fafc', border: '1px dashed #cbd5e1', textAlign: 'center', color: '#94a3b8', display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                          <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>משמרת ריקה משיבוץ</span>
                          {group.timeRange && <span style={{ fontSize: '0.75rem', fontFamily: 'monospace' }}>{group.timeRange}</span>}
                        </div>
                      ) : (
                        group.shifts.map(shift => {
                          const isPending = shift.status === 'pending_approval';
                          const start = new Date(shift.start);
                          const end = shift.end ? new Date(shift.end) : null;
                          return (
                            <div key={shift.id} style={{
                              padding: '0.75rem 1rem', borderRadius: '12px',
                              background: isPending ? '#fef2f2' : '#f8fafc',
                              border: isPending ? '1px solid #fca5a5' : '1px solid #f1f5f9',
                              display: 'flex', alignItems: 'center', gap: '0.75rem',
                            }}>
                              {/* Avatar */}
                              <div style={{ width: 34, height: 34, borderRadius: '10px', background: isPending ? '#fee2e2' : `${group.color}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: isPending ? '#ef4444' : group.color, flexShrink: 0 }}>
                                <User size={16} />
                              </div>
                              
                              {/* Info */}
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ fontWeight: 700, fontSize: '0.85rem', color: '#1e293b', marginBottom: '0.1rem' }}>
                                  {getEmpName(shift.employeeEmail)}
                                </div>
                                <div style={{ fontSize: '0.75rem', color: '#64748b', fontFamily: 'monospace' }}>
                                  {start.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}
                                  {end ? ` – ${end.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}` : ' – פעילה...'}
                                </div>
                                {isPending && (
                                  <div style={{ fontSize: '0.68rem', color: '#ef4444', fontWeight: 700, marginTop: '0.2rem' }}>
                                    ⚠️ {shift.flagReason || 'דורש אישור מנהל'}
                                  </div>
                                )}
                              </div>

                              {/* Actions */}
                              {swappingShift === shift.id ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                                  <select 
                                    value={swapTargetEmail} 
                                    onChange={e => setSwapTargetEmail(e.target.value)}
                                    style={{ padding: '0.2rem', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.75rem' }}
                                  >
                                    <option value="">בחר עובד מחליף...</option>
                                    {employees.filter(e => e.email !== shift.employeeEmail && e.active !== false).map(e => (
                                      <option key={e.email} value={e.email}>{e.name}</option>
                                    ))}
                                  </select>
                                  <button onClick={() => handleSwapConfirm(shift)} style={{ background: '#10b981', color: 'white', border: 'none', borderRadius: '6px', padding: '0.2rem 0.5rem', cursor: 'pointer', fontSize: '0.7rem', fontWeight: 'bold' }}>שמור</button>
                                  <button onClick={() => setSwappingShift(null)} style={{ background: '#f1f5f9', color: '#64748b', border: 'none', borderRadius: '6px', padding: '0.2rem 0.5rem', cursor: 'pointer', fontSize: '0.7rem' }}>בטל</button>
                                </div>
                              ) : isPending ? (
                                <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                                  <button onClick={() => handleApprove(shift.id)} style={{
                                    background: '#10b981', color: 'white', border: 'none', borderRadius: '8px',
                                    padding: '0.35rem 0.6rem', cursor: 'pointer', fontWeight: 700, fontSize: '0.72rem',
                                    display: 'flex', alignItems: 'center', gap: '0.2rem',
                                  }}>
                                    <Check size={13} /> אשר
                                  </button>
                                  <button onClick={() => handleReject(shift.id)} style={{
                                    background: '#fee2e2', color: '#ef4444', border: 'none', borderRadius: '8px',
                                    padding: '0.35rem 0.5rem', cursor: 'pointer', display: 'flex',
                                  }}>
                                    <Trash2 size={13} />
                                  </button>
                                  <button onClick={() => setSwappingShift(shift.id)} style={{
                                    background: '#e0e7ff', color: '#4f46e5', border: 'none', borderRadius: '8px',
                                    padding: '0.35rem 0.5rem', cursor: 'pointer', display: 'flex',
                                  }}>
                                    <RefreshCw size={13} />
                                  </button>
                                </div>
                              ) : (
                                <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0, alignItems: 'center' }}>
                                  <div style={{ background: '#ecfdf5', color: '#059669', fontSize: '0.68rem', fontWeight: 700, padding: '0.2rem 0.5rem', borderRadius: '6px' }}>
                                    ✓ מאושר
                                  </div>
                                  <button onClick={() => setSwappingShift(shift.id)} style={{
                                    background: '#f1f5f9', color: '#64748b', border: 'none', borderRadius: '8px',
                                    padding: '0.35rem 0.5rem', cursor: 'pointer', display: 'flex', title: 'החלף עובד'
                                  }}>
                                    <RefreshCw size={13} />
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <style>{`
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
