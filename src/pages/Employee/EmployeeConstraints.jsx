import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, CheckCircle2, AlertCircle, Calendar, Send, Sun, Sunset, Moon, Loader2 } from 'lucide-react';
import { getAdminSettings, submitEmployeeConstraints, getEmployeeConstraints } from '../../services/firebaseService';
import { useAppContext } from '../../context/AppContext';

const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

export default function EmployeeConstraints() {
  const navigate = useNavigate();
  const { currentUser } = useAppContext();
  const email = currentUser?.email;
  
  const [shiftConfig, setShiftConfig] = useState(null);
  const [weekDays, setWeekDays] = useState([]);
  const [weekKey, setWeekKey] = useState('');
  
  const [constraints, setConstraints] = useState({}); // { 0: { morning: true, afternoon: false }, ... }
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const [deadlineStr, setDeadlineStr] = useState('');

  useEffect(() => {
    if (!email) {
      navigate('/login');
      return;
    }

    const initData = async () => {
      try {
        // Calculate next week dates (Sunday to Saturday)
        const today = new Date();
        const currentDay = today.getDay();
        const daysUntilNextSunday = 7 - currentDay;
        const nextSunday = new Date(today);
        nextSunday.setDate(today.getDate() + daysUntilNextSunday);
        
        const key = nextSunday.toISOString().split('T')[0];
        setWeekKey(key);

        const daysArr = [];
        for (let i = 0; i < 7; i++) {
          const d = new Date(nextSunday);
          d.setDate(nextSunday.getDate() + i);
          daysArr.push(d);
        }
        setWeekDays(daysArr);

        // Fetch settings and existing constraints
        const [settings, existingData] = await Promise.all([
          getAdminSettings(),
          getEmployeeConstraints(email, key)
        ]);

        if (settings.shiftConfig) {
          setShiftConfig(settings.shiftConfig);
          
          // Initialize empty constraints based on config
          const initialConstraints = {};
          if (existingData?.constraints) {
            setConstraints(existingData.constraints);
            setSubmitted(true);
          } else {
            const workingDays = settings.shiftConfig.workingDays || [];
            workingDays.forEach(dayIdx => {
              initialConstraints[dayIdx] = {};
              const types = settings.shiftConfig.dailyShifts?.[dayIdx] || settings.shiftConfig.shiftTypes || [];
              types.forEach(st => {
                if (st.enabled) {
                  // Default available
                  initialConstraints[dayIdx][st.id] = true;
                }
              });
            });
            setConstraints(initialConstraints);
          }
          // Deadline logic
          const dDay = settings.shiftConfig.deadlineDay !== undefined ? settings.shiftConfig.deadlineDay : 4; // default Thursday
          const dTime = settings.shiftConfig.deadlineTime || '20:00';
          
          const dlDate = new Date(nextSunday);
          dlDate.setDate(nextSunday.getDate() - 7 + dDay);
          const [hours, minutes] = dTime.split(':');
          dlDate.setHours(parseInt(hours, 10), parseInt(minutes, 10), 0, 0);
          
          if (new Date() > dlDate) {
            setIsLocked(true);
          }
          
          setDeadlineStr(`יום ${DAY_NAMES[dDay]} בשעה ${dTime}`);
        }
      } catch (error) {
        console.error('Error fetching data:', error);
      }
      setLoading(false);
    };

    initData();
  }, [email, navigate]);

  const toggleAvailability = (dayIdx, shiftId) => {
    if (isLocked) return;
    setConstraints(prev => {
      const dayConstraints = prev[dayIdx] || {};
      const currentVal = dayConstraints[shiftId] !== undefined ? dayConstraints[shiftId] : true;
      return {
        ...prev,
        [dayIdx]: {
          ...dayConstraints,
          [shiftId]: !currentVal
        }
      };
    });
  };

  const handleSubmit = async () => {
    if (isLocked) return;
    setSubmitting(true);
    try {
      await submitEmployeeConstraints(email, weekKey, { constraints });
      setTimeout(() => {
        setSubmitting(false);
        setSubmitted(true);
      }, 800);
    } catch (e) {
      console.error(e);
      setSubmitting(false);
      alert('שגיאה בשליחת אילוצים');
    }
  };

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', background: '#f8fafc' }}>
        <Loader2 className="animate-spin text-blue-500" size={48} />
      </div>
    );
  }

  // Calculate progress
  const workingDaysCount = shiftConfig?.workingDays?.length || 0;
  const daysTouched = Object.keys(constraints).length;
  const progressPercent = workingDaysCount ? (daysTouched / workingDaysCount) * 100 : 0;

  return (
    <div style={{ padding: '1rem 1rem 6rem 1rem', maxWidth: '500px', margin: '0 auto', minHeight: '100vh', background: '#f8fafc' }}>
      
      {/* Header */}
      <div style={{ background: 'linear-gradient(135deg, #4f46e5, #3b82f6)', borderRadius: '24px', padding: '1.5rem', color: 'white', marginBottom: '1.5rem', boxShadow: '0 10px 25px rgba(59,130,246,0.3)', position: 'relative', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: -20, right: -20, width: 100, height: 100, background: 'rgba(255,255,255,0.1)', borderRadius: '50%', filter: 'blur(20px)' }} />
        
        <h1 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: '0.25rem', position: 'relative' }}>הגשת אילוצים</h1>
        <p style={{ fontSize: '0.85rem', opacity: 0.9, position: 'relative' }}>מערכת שיבוץ AI לשבוע הבא</p>
        
        <div style={{ marginTop: '1.25rem', background: 'rgba(255,255,255,0.2)', padding: '0.75rem', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '0.5rem', backdropFilter: 'blur(10px)' }}>
          <Calendar size={18} />
          <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>
            {weekDays[0] && `${weekDays[0].getDate()}/${weekDays[0].getMonth()+1} - ${weekDays[6].getDate()}/${weekDays[6].getMonth()+1}`}
          </span>
        </div>
      </div>

      {isLocked ? (
        <div style={{ background: '#fef2f2', border: '2px solid #fecaca', borderRadius: '20px', padding: '1.5rem', textAlign: 'center', animation: 'slideUp 0.5s ease', marginBottom: '1.5rem' }}>
          <div style={{ width: 48, height: 48, background: '#ef4444', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem auto', boxShadow: '0 4px 15px rgba(239,68,68,0.3)' }}>
            <AlertCircle size={24} color="white" />
          </div>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#991b1b', marginBottom: '0.5rem' }}>הגשת אילוצים ננעלה</h2>
          <p style={{ color: '#b91c1c', fontSize: '0.9rem', lineHeight: 1.5 }}>
            מועד סגירת ההגשה היה ב{deadlineStr}. לא ניתן יותר לעדכן אילוצים לשבוע זה.
          </p>
        </div>
      ) : submitted && (
        <div style={{ background: '#ecfdf5', border: '2px solid #10b981', borderRadius: '20px', padding: '1.5rem', textAlign: 'center', animation: 'slideUp 0.5s ease', marginBottom: '1.5rem' }}>
          <div style={{ width: 48, height: 48, background: '#10b981', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 0.75rem auto', boxShadow: '0 4px 15px rgba(16,185,129,0.3)' }}>
            <CheckCircle2 size={24} color="white" />
          </div>
          <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#065f46', marginBottom: '0.25rem' }}>האילוצים נשלחו!</h2>
          <p style={{ color: '#047857', fontSize: '0.85rem' }}>
            ניתן להמשיך לערוך עד מועד הסגירה ב{deadlineStr}.
          </p>
        </div>
      )}

      {/* Progress */}
          <div style={{ marginBottom: '1.5rem', padding: '0 0.5rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.85rem', fontWeight: 700, color: '#334155' }}>
              <span>התקדמות שבועית</span>
              <span style={{ color: '#3b82f6' }}>{workingDaysCount} ימי עבודה</span>
            </div>
            <div style={{ height: 8, background: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
              <div style={{ width: `100%`, height: '100%', background: 'linear-gradient(90deg, #3b82f6, #60a5fa)', borderRadius: '4px', transition: 'width 0.4s' }} />
            </div>
            <p style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.5rem', textAlign: 'center' }}>
              סמן אילו משמרות אתה יכול לעבוד. ברירת המחדל היא פנוי.
            </p>
          </div>

          {/* Days List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {weekDays.map((date, idx) => {
              const isWorkingDay = shiftConfig?.workingDays?.includes(idx);
              const dayShifts = shiftConfig?.dailyShifts?.[idx] || shiftConfig?.shiftTypes || [];
              const activeShifts = dayShifts.filter(st => st.enabled);

              if (!isWorkingDay || activeShifts.length === 0) {
                return (
                  <div key={idx} style={{ background: '#f1f5f9', borderRadius: '16px', padding: '1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', opacity: 0.7 }}>
                    <div>
                      <div style={{ fontWeight: 800, color: '#64748b', fontSize: '1rem' }}>{DAY_NAMES[idx]}</div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{date.toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' })}</div>
                    </div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 700, color: '#94a3b8', background: '#e2e8f0', padding: '0.3rem 0.8rem', borderRadius: '8px' }}>
                      העסק סגור
                    </div>
                  </div>
                );
              }

              return (
                <div key={idx} style={{ background: 'white', borderRadius: '20px', padding: '1.25rem', boxShadow: '0 2px 10px rgba(0,0,0,0.03)', border: '1px solid #f1f5f9' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                    <div style={{ width: 40, height: 40, borderRadius: '12px', background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#3b82f6', fontWeight: 800 }}>
                      {DAY_NAMES[idx].replace('׳','').charAt(0)}
                    </div>
                    <div>
                      <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '1.1rem' }}>{DAY_NAMES[idx]}</div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{date.toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' })}</div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    {activeShifts.map(st => {
                      const isAvailable = constraints[idx]?.[st.id] === true;
                      return (
                        <button
                          key={st.id}
                          onClick={() => toggleAvailability(idx, st.id)}
                          style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            padding: '0.85rem 1rem', borderRadius: '12px', border: 'none', cursor: 'pointer',
                            background: isAvailable ? '#ecfdf5' : '#f8fafc',
                            border: isAvailable ? `1px solid #10b981` : '1px solid #e2e8f0',
                            transition: 'all 0.2s',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            {st.id === 'morning' ? <Sun size={16} color={isAvailable ? '#059669' : '#94a3b8'} /> : st.id === 'afternoon' ? <Sunset size={16} color={isAvailable ? '#059669' : '#94a3b8'} /> : <Moon size={16} color={isAvailable ? '#059669' : '#94a3b8'} />}
                            <span style={{ fontWeight: 700, fontSize: '0.9rem', color: isAvailable ? '#065f46' : '#64748b' }}>
                              {st.name}
                            </span>
                          </div>
                          
                          {/* Custom Checkbox UI */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: isAvailable ? '#10b981' : '#94a3b8' }}>
                              {isAvailable ? 'פנוי' : 'לא פנוי'}
                            </span>
                            <div style={{
                              width: 24, height: 24, borderRadius: '6px',
                              background: isAvailable ? '#10b981' : '#f1f5f9',
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              transition: 'all 0.2s'
                            }}>
                              {isAvailable && <CheckCircle2 size={16} color="white" />}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {!isLocked && (
            <button
              onClick={handleSubmit}
              disabled={submitting}
              style={{
                width: '100%', padding: '1.2rem', marginTop: '2rem', borderRadius: '16px', border: 'none',
                background: 'linear-gradient(135deg, #10b981, #059669)', color: 'white',
                fontWeight: 800, fontSize: '1.1rem', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                boxShadow: '0 8px 25px rgba(16,185,129,0.4)', transition: 'transform 0.1s',
                opacity: submitting ? 0.7 : 1
              }}
            >
              {submitting ? <Loader2 className="animate-spin" /> : <><Send size={20} /> {submitted ? 'עדכן אילוצים מחדש' : 'שלח אילוצים למנהל'}</>}
            </button>
          )}
      
      <style>{`
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
