import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, Wand2, Users, FileCheck2, AlertTriangle, Check, CheckCircle2, Save, ExternalLink } from 'lucide-react';
import { getAllEmployees, getAdminSettings, getAllConstraintsForWeek, addShift } from '../../services/firebaseService';

const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

export default function AutoScheduler() {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState([]);
  const [shiftConfig, setShiftConfig] = useState(null);
  const [allConstraints, setAllConstraints] = useState([]);
  const [weekKey, setWeekKey] = useState('');
  const [weekDays, setWeekDays] = useState([]);
  const [loading, setLoading] = useState(true);

  const [generating, setGenerating] = useState(false);
  const [generatedSchedule, setGeneratedSchedule] = useState(null);
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const today = new Date();
        const currentDay = today.getDay();
        const daysUntilNextSunday = 7 - currentDay;
        const nextSunday = new Date(today);
        nextSunday.setDate(today.getDate() + daysUntilNextSunday);
        
        const key = `${nextSunday.getFullYear()}-${String(nextSunday.getMonth()+1).padStart(2, '0')}-${String(nextSunday.getDate()).padStart(2, '0')}`;
        setWeekKey(key);

        const daysArr = [];
        for (let i = 0; i < 7; i++) {
          const d = new Date(nextSunday);
          d.setDate(nextSunday.getDate() + i);
          daysArr.push(d);
        }
        setWeekDays(daysArr);

        const [empsData, settingsData, constraintsData] = await Promise.all([
          getAllEmployees(),
          getAdminSettings(),
          getAllConstraintsForWeek(key)
        ]);

        setEmployees(empsData.filter(e => e.role !== 'ceo'));
        if (settingsData.shiftConfig) setShiftConfig(settingsData.shiftConfig);
        setAllConstraints(constraintsData);
      } catch (err) {
        console.error("Error fetching data for scheduler:", err);
      }
      setLoading(false);
    };
    fetchData();
  }, []);

  const handleGenerate = () => {
    setGenerating(true);
    setGeneratedSchedule(null);

    setTimeout(() => {
      // AI Logic implementation
      const schedule = [];
      const employeeShiftsCount = {};
      employees.forEach(e => employeeShiftsCount[e.email] = 0);

      // Map constraints
      const constraintsMap = {};
      allConstraints.forEach(c => {
        constraintsMap[c.employeeEmail] = c.constraints;
      });

      // Loop days
      const workingDays = shiftConfig?.workingDays || [];
      workingDays.forEach(dayIdx => {
        const types = shiftConfig?.dailyShifts?.[dayIdx] || shiftConfig?.shiftTypes || [];
        const activeTypes = types.filter(t => t.enabled);
        
        const currentDate = weekDays[dayIdx];
        const currentDateStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth()+1).padStart(2, '0')}-${String(currentDate.getDate()).padStart(2, '0')}`;

        activeTypes.forEach(st => {
          // Find available employees
          let availableEmps = employees.filter(emp => {
            const empConstraints = constraintsMap[emp.email];
            if (empConstraints && empConstraints[dayIdx]) {
              return empConstraints[dayIdx][st.id] === true;
            }
            // If they didn't submit constraints for this specific shift, assume available (or you can assume unavailable, but usually available is better fallback)
            return true; 
          });

          if (availableEmps.length > 0) {
            const reqHourly = st.requiredHourly !== undefined ? st.requiredHourly : 2;
            const reqGlobal = st.requiredGlobal !== undefined ? st.requiredGlobal : 1;
            
            // Separate by employment type
            const hourlyEmps = availableEmps.filter(e => e.employmentType === 'hourly' || !e.employmentType?.startsWith('global') && e.employmentType !== 'temporary');
            const globalEmps = availableEmps.filter(e => e.employmentType?.startsWith('global'));
            
            // Sort logic: fewest shifts first, then highest rating
            const sortEmps = (emps) => emps.sort((a, b) => {
              const aCount = employeeShiftsCount[a.email];
              const bCount = employeeShiftsCount[b.email];
              if (aCount !== bCount) return aCount - bCount;
              const aRating = a.rating || 5;
              const bRating = b.rating || 5;
              return bRating - aRating;
            });
            
            sortEmps(hourlyEmps);
            sortEmps(globalEmps);
            
            const selectedEmps = [];
            for (let i=0; i<reqHourly && i<hourlyEmps.length; i++) selectedEmps.push(hourlyEmps[i]);
            for (let i=0; i<reqGlobal && i<globalEmps.length; i++) selectedEmps.push(globalEmps[i]);

            selectedEmps.forEach(selectedEmp => {
              employeeShiftsCount[selectedEmp.email]++;

              const startStr = `${currentDateStr}T${st.startTime}:00`;
              const endStr = `${currentDateStr}T${st.endTime}:00`;

              schedule.push({
                employeeEmail: selectedEmp.email,
                employeeName: selectedEmp.name,
                dayIdx,
                shiftType: st.id,
                shiftName: st.name,
                color: st.color,
                start: startStr,
                end: endStr,
                status: 'approved',
                totalPay: 0,
                totalHours: 0
              });
            });
          }
        });
      });

      setGeneratedSchedule(schedule);
      setGenerating(false);
    }, 2500); // Fake heavy AI calculation time
  };

  const handlePublish = async () => {
    if (!generatedSchedule || generatedSchedule.length === 0) return;
    setPublishing(true);
    try {
      // Save all shifts to firebase
      const promises = generatedSchedule.map(shiftData => {
        const { employeeName, dayIdx, shiftType, shiftName, color, ...dbShift } = shiftData;
        return addShift(dbShift);
      });
      await Promise.all(promises);
      alert('הסידור פורסם בהצלחה!');
      navigate('/manager/calendar');
    } catch (e) {
      console.error(e);
      alert('שגיאה בפרסום הסידור.');
      setPublishing(false);
    }
  };

  if (loading) {
    return <div style={{ padding: '3rem', textAlign: 'center' }}>טוען נתונים...</div>;
  }

  const submittedCount = allConstraints.length;
  const totalEmps = employees.length;

  return (
    <div className="animate-slide-up" style={{ paddingBottom: '3rem' }}>
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-2">שיבוץ חכם (AI Scheduler)</h1>
          <p className="text-secondary">מחולל המשמרות החכם לשבוע הבא: מתחשב באילוצים, דירוגי עובדים והוגנות.</p>
        </div>
        {!generating && !generatedSchedule && (
          <button className="btn-primary" onClick={handleGenerate} style={{ padding: '0.75rem 2rem', fontSize: '1.1rem', background: 'linear-gradient(135deg, #8b5cf6, #6366f1)', boxShadow: '0 4px 15px rgba(99, 102, 241, 0.4)' }}>
            <Wand2 size={20} /> הפעל מודל שיבוץ AI
          </button>
        )}
      </div>

      {!generating && !generatedSchedule && (
        <>
          {/* Constraints Dashboard */}
          <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem' }}>
            <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
              <CalendarDays className="text-blue-500" /> לוח אילוצים קבוצתי לשבוע הבא ({weekDays[0] ? `${weekDays[0].getDate()}/${weekDays[0].getMonth()+1}` : ''})
            </h2>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
              <div style={{ background: '#f8fafc', padding: '1.5rem', borderRadius: '16px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#3b82f6', lineHeight: 1 }}>{submittedCount} / {totalEmps}</div>
                <div style={{ color: '#64748b', fontSize: '0.9rem', marginTop: '0.5rem', fontWeight: 600 }}>עובדים הגישו אילוצים</div>
              </div>
              <div style={{ background: '#f8fafc', padding: '1.5rem', borderRadius: '16px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                <div style={{ fontSize: '2.5rem', fontWeight: 800, color: '#10b981', lineHeight: 1 }}>{shiftConfig?.workingDays?.length || 0}</div>
                <div style={{ color: '#64748b', fontSize: '0.9rem', marginTop: '0.5rem', fontWeight: 600 }}>ימי פעילות בשבוע</div>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <h3 className="font-bold text-sm mb-3 text-secondary">פירוט אילוצים לפי עובד ויום:</h3>
              <table className="w-full" style={{ textAlign: 'right', borderCollapse: 'collapse', minWidth: '900px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid var(--border-glass)' }}>
                    <th style={{ padding: '1rem', width: '150px' }}>עובד</th>
                    {weekDays.map((d, i) => (
                      <th key={i} style={{ padding: '0.5rem', textAlign: 'center' }}>
                         {DAY_NAMES[i]}<br/><span style={{fontSize:'0.7rem', color:'#64748b'}}>{d.getDate()}/{d.getMonth()+1}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {employees.map(emp => {
                    const cDoc = allConstraints.find(c => c.employeeEmail === emp.email);
                    const empConstraints = cDoc ? cDoc.constraints : null;
                    
                    return (
                      <tr key={emp.email} style={{ borderBottom: '1px solid var(--border-glass)', background: cDoc ? 'transparent' : '#fef2f2' }}>
                        <td style={{ padding: '1rem' }}>
                          <div style={{ fontWeight: 700 }}>{emp.name}</div>
                          <div style={{ fontSize: '0.75rem', color: '#64748b' }}>דירוג: {emp.rating || 5}</div>
                          {!cDoc && <div style={{ fontSize: '0.7rem', color: '#ef4444', marginTop: '0.2rem', fontWeight: 600 }}>לא הגיש אילוצים</div>}
                        </td>
                        {!cDoc ? (
                          <td colSpan={weekDays.length} style={{ padding: '1rem', textAlign: 'center', color: '#ef4444', fontWeight: 600, fontSize: '0.9rem' }}>
                            לא נשלחו אילוצים עדיין
                          </td>
                        ) : (
                          weekDays.map((d, dayIdx) => {
                            const isWorkingDay = shiftConfig?.workingDays?.includes(dayIdx);
                            if (!isWorkingDay) {
                              return <td key={dayIdx} style={{ padding: '0.5rem', textAlign: 'center', background: '#f1f5f9', color: '#94a3b8', fontSize: '0.75rem' }}>סגור</td>;
                            }
                            
                            const dayShifts = shiftConfig?.dailyShifts?.[dayIdx] || shiftConfig?.shiftTypes || [];
                            const activeTypes = dayShifts.filter(st => st.enabled);
                            
                            if (activeTypes.length === 0) {
                              return <td key={dayIdx} style={{ padding: '0.5rem', textAlign: 'center', background: '#f1f5f9', color: '#94a3b8', fontSize: '0.75rem' }}>אין משמרות</td>;
                            }
                            
                            return (
                              <td key={dayIdx} style={{ padding: '0.5rem', textAlign: 'center', verticalAlign: 'top' }}>
                                {activeTypes.map(st => {
                                  // Default to true if not submitted (only reached if cDoc exists but maybe partial)
                                  const isAvail = empConstraints ? empConstraints[dayIdx]?.[st.id] === true : true;
                                  return (
                                    <div key={st.id} style={{
                                      fontSize: '0.7rem', fontWeight: 600, padding: '0.25rem', marginBottom: '0.3rem', borderRadius: '4px',
                                      background: isAvail ? '#ecfdf5' : '#fef2f2',
                                      color: isAvail ? '#059669' : '#ef4444',
                                      border: `1px solid ${isAvail ? '#a7f3d0' : '#fecaca'}`
                                    }}>
                                      {st.name}: {isAvail ? 'פנוי ✓' : 'לא ✕'}
                                    </div>
                                  );
                                })}
                              </td>
                            );
                          })
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {generating && (
        <div className="glass-panel pulse-animation" style={{ padding: '4rem', textAlign: 'center', marginTop: '2rem' }}>
          <Wand2 size={56} className="animate-spin text-purple-500" style={{ margin: '0 auto 2rem auto' }} />
          <h2 className="text-2xl font-bold mb-3">ה-AI משבץ משמרות...</h2>
          <p className="text-secondary mb-2">1. קורא את אילוצי העובדים לשבוע הבא</p>
          <p className="text-secondary mb-2">2. מתעדף עובדים לפי הדירוג שהגדרת בניהול העסק</p>
          <p className="text-secondary">3. מוודא פיזור הוגן של משמרות לכולם</p>
        </div>
      )}

      {generatedSchedule && (
        <div className="animate-slide-up">
          <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem', background: 'linear-gradient(to left, rgba(16, 185, 129, 0.1), transparent)', borderRight: '4px solid var(--accent-secondary)' }}>
            <h2 className="text-xl font-bold text-green-700 mb-2" style={{ color: '#059669' }}>הסידור הושלם בהצלחה! 🎯</h2>
            <p className="text-sm text-secondary">סך הכל שובצו {generatedSchedule.length} משמרות.</p>
          </div>

          <div className="glass-panel" style={{ overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              <table className="w-full" style={{ textAlign: 'right', borderCollapse: 'collapse', minWidth: '800px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid var(--border-glass)' }}>
                    <th style={{ padding: '1rem' }}>יום</th>
                    <th style={{ padding: '1rem' }}>תאריך</th>
                    <th style={{ padding: '1rem' }}>משמרת</th>
                    <th style={{ padding: '1rem' }}>עובד שובץ</th>
                    <th style={{ padding: '1rem' }}>דירוג עובד</th>
                  </tr>
                </thead>
                <tbody>
                  {generatedSchedule.sort((a, b) => a.dayIdx - b.dayIdx || a.shiftType.localeCompare(b.shiftType)).map((shift, idx) => {
                    const emp = employees.find(e => e.email === shift.employeeEmail);
                    return (
                      <tr key={idx} style={{ borderBottom: '1px solid var(--border-glass)' }}>
                        <td style={{ padding: '1rem', fontWeight: 'bold' }}>{DAY_NAMES[shift.dayIdx]}</td>
                        <td style={{ padding: '1rem', color: '#64748b' }}>{new Date(shift.start).toLocaleDateString('he-IL')}</td>
                        <td style={{ padding: '1rem' }}>
                          <span style={{ fontSize: '0.75rem', background: `${shift.color}20`, color: shift.color, padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: 600 }}>
                            {shift.shiftName}
                          </span>
                        </td>
                        <td style={{ padding: '1rem', fontWeight: 700, color: '#0f172a' }}>{shift.employeeName}</td>
                        <td style={{ padding: '1rem' }}>
                          <span style={{ background: '#f1f5f9', padding: '0.2rem 0.5rem', borderRadius: '4px', fontSize: '0.8rem', fontWeight: 600 }}>
                            ⭐ {emp?.rating || 5}/10
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            
            <div style={{ padding: '1.5rem', background: '#f8fafc', borderTop: '1px solid var(--border-glass)', display: 'flex', justifyContent: 'flex-end', gap: '1rem' }}>
               <button className="btn-secondary" onClick={() => setGeneratedSchedule(null)}>בטל וחשב מחדש</button>
               <button className="btn-primary" onClick={handlePublish} disabled={publishing} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                 {publishing ? 'מפרסם...' : <><Save size={18} /> פרסם משמרות ללוח</>}
               </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .animate-spin { animation: spin 2s linear infinite; }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
