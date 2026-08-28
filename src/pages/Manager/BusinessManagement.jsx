import React, { useState, useEffect } from 'react';
import { Building2, DollarSign, Settings, Trash2, Edit, AlertTriangle, Check } from 'lucide-react';
import { getAllRevenues, deleteRevenue, getAdminSettings, updateAdminSettings, getAllEmployees, getAllShifts, updateEmployee } from '../../services/firebaseService';
import SmartAdvisor from '../../components/SmartAdvisor';
import { calculateMonthly } from '../../utils/salaryCalculator';

export default function BusinessManagement() {
  const [revenues, setRevenues] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [settings, setSettings] = useState({ monthlyBudget: 150000 });
  const [shifts, setShifts] = useState([]);
  
  // Shift structure config
  const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  
  const defaultDayShifts = [
    { id: 'morning', name: 'בוקר', enabled: true, startTime: '06:00', endTime: '14:00', color: '#f59e0b', requiredHourly: 2, requiredGlobal: 1 },
    { id: 'afternoon', name: 'צהריים', enabled: true, startTime: '14:00', endTime: '22:00', color: '#3b82f6', requiredHourly: 2, requiredGlobal: 1 },
    { id: 'evening', name: 'ערב / לילה', enabled: false, startTime: '22:00', endTime: '06:00', color: '#8b5cf6', requiredHourly: 1, requiredGlobal: 0 },
  ];

  const [shiftConfig, setShiftConfig] = useState({
    workingDays: [0, 1, 2, 3, 4, 5], // Sunday-Friday (0=Sunday)
    dailyShifts: {
      0: JSON.parse(JSON.stringify(defaultDayShifts)),
      1: JSON.parse(JSON.stringify(defaultDayShifts)),
      2: JSON.parse(JSON.stringify(defaultDayShifts)),
      3: JSON.parse(JSON.stringify(defaultDayShifts)),
      4: JSON.parse(JSON.stringify(defaultDayShifts)),
      5: JSON.parse(JSON.stringify(defaultDayShifts)),
      6: JSON.parse(JSON.stringify(defaultDayShifts))
    }
  });
  
  const [selectedDayEdit, setSelectedDayEdit] = useState(0);
  
  const [loading, setLoading] = useState(true);
  const [budgetInput, setBudgetInput] = useState('');
  
  // Alert data
  const [complianceAlerts, setComplianceAlerts] = useState([]);
  
  useEffect(() => {
    async function fetchData() {
      try {
        const revData = await getAllRevenues();
        setRevenues(revData.sort((a, b) => new Date(b.date) - new Date(a.date)));
        
        const empData = await getAllEmployees();
        setEmployees(empData);
        
        const shiftData = await getAllShifts();
        setShifts(shiftData);
        
        const setData = await getAdminSettings();
        setSettings(setData);
        setBudgetInput(setData.monthlyBudget || 150000);
        
        // Load shift config if saved
        if (setData.shiftConfig) {
          let config = setData.shiftConfig;
          // Migration from old global shiftTypes to new per-day dailyShifts
          if (config.shiftTypes && !config.dailyShifts) {
            config.dailyShifts = {};
            for (let i = 0; i < 7; i++) {
              config.dailyShifts[i] = JSON.parse(JSON.stringify(config.shiftTypes));
            }
          }
          setShiftConfig(config);
        }
        
        generateComplianceAlerts(empData, shiftData);
      } catch (e) {
        console.error(e);
      }
      setLoading(false);
    }
    fetchData();
  }, []);
  
  const generateComplianceAlerts = (empList, shiftList) => {
    let allAlerts = [];
    empList.forEach(emp => {
      const empShifts = shiftList.filter(s => s.employeeEmail === emp.email);
      if (empShifts.length > 0) {
        const res = calculateMonthly(empShifts, emp.baseRate, true, 2.25, emp.employmentType);
        res.missingMoneyAlerts.forEach(alert => {
          allAlerts.push({
            employeeName: emp.name,
            employeeEmail: emp.email,
            ...alert
          });
        });
      }
    });
    setComplianceAlerts(allAlerts);
  };

  const handleDeleteRevenue = async (id) => {
    if(window.confirm('האם אתה בטוח שברצונך למחוק הכנסה זו?')) {
      await deleteRevenue(id);
      setRevenues(revenues.filter(r => r.id !== id));
    }
  };

  const handleSaveBudget = async () => {
    const newSettings = { ...settings, monthlyBudget: parseFloat(budgetInput) };
    await updateAdminSettings(newSettings);
    setSettings(newSettings);
    alert('תקציב עודכן בהצלחה!');
  };

  const handleSaveShiftConfig = async () => {
    const newSettings = { ...settings, shiftConfig };
    await updateAdminSettings(newSettings);
    setSettings(newSettings);
    alert('מבנה המשמרות נשמר בהצלחה!');
  };

  const toggleWorkingDay = (dayIndex) => {
    setShiftConfig(prev => ({
      ...prev,
      workingDays: prev.workingDays.includes(dayIndex)
        ? prev.workingDays.filter(d => d !== dayIndex)
        : [...prev.workingDays, dayIndex].sort()
    }));
  };

  const toggleShiftType = (shiftId) => {
    setShiftConfig(prev => ({
      ...prev,
      dailyShifts: {
        ...prev.dailyShifts,
        [selectedDayEdit]: prev.dailyShifts[selectedDayEdit].map(st =>
          st.id === shiftId ? { ...st, enabled: !st.enabled } : st
        )
      }
    }));
  };

  const updateShiftField = (shiftId, field, value) => {
    setShiftConfig(prev => ({
      ...prev,
      dailyShifts: {
        ...prev.dailyShifts,
        [selectedDayEdit]: prev.dailyShifts[selectedDayEdit].map(st =>
          st.id === shiftId ? { ...st, [field]: value } : st
        )
      }
    }));
  };

  if (loading) {
    return <div className="p-8 text-center">טוען נתונים...</div>;
  }

  // Calculate total monthly revenue (for current month)
  const currentMonth = new Date().getMonth();
  const currentMonthRevenues = revenues.filter(r => new Date(r.date).getMonth() === currentMonth);
  const totalRevenueThisMonth = currentMonthRevenues.reduce((sum, r) => sum + r.amount, 0);

  // Calculate estimated payroll based on shift config
  let estimatedMonthlyPayroll = 0;
  if (shiftConfig && shiftConfig.dailyShifts) {
    const avgHourlyRate = 45; // Mock average hourly rate
    const avgGlobalRatePerShift = 300; // Mock global rate per shift (assuming ~6000/mo and 20 shifts)
    
    let weeklyCost = 0;
    shiftConfig.workingDays.forEach(dayIdx => {
      const dayShifts = shiftConfig.dailyShifts[dayIdx] || [];
      dayShifts.forEach(st => {
        if (st.enabled) {
          const start = parseInt(st.startTime.split(':')[0]);
          let end = parseInt(st.endTime.split(':')[0]);
          if (end <= start) end += 24; // Cross midnight
          const hours = end - start;
          
          const hourlyCost = (st.requiredHourly || 0) * hours * avgHourlyRate;
          const globalCost = (st.requiredGlobal || 0) * avgGlobalRatePerShift;
          weeklyCost += (hourlyCost + globalCost);
        }
      });
    });
    estimatedMonthlyPayroll = Math.round(weeklyCost * 4.33); // Average weeks in a month
  }

  return (
    <div className="animate-slide-up">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2 flex items-center gap-3">
          <Building2 size={32} className="text-accent-primary" /> ניהול עסק ורווחיות
        </h1>
        <p className="text-secondary">מרכז השליטה הפיננסי של העסק. פה תנהל את ההכנסות, התקציבים והתראות השכר.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
        
        {/* Executive P&L Summary */}
        <div className="glass-panel" style={{ padding: '2rem' }}>
          <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
            <Building2 className="text-blue-500" /> תקציר מנהלים (חודש נוכחי)
          </h2>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            {/* Revenue */}
            <div style={{ padding: '1.5rem', background: 'linear-gradient(to left, #f0fdf4, #ffffff)', borderRadius: '1rem', border: '1px solid #dcfce7', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
              <div>
                <div style={{ fontSize: '0.875rem', color: '#166534', fontWeight: 'bold', marginBottom: '0.25rem' }}>סה"כ הכנסות קופה</div>
                <div style={{ fontSize: '2rem', fontWeight: 800, color: '#15803d' }}>₪{totalRevenueThisMonth.toLocaleString()}</div>
              </div>
              <div style={{ background: '#bbf7d0', padding: '1rem', borderRadius: '50%', color: '#16a34a' }}>
                <DollarSign size={28} />
              </div>
            </div>

            {/* Estimated Payroll */}
            <div style={{ padding: '1.5rem', background: 'linear-gradient(to left, #fef2f2, #ffffff)', borderRadius: '1rem', border: '1px solid #fee2e2', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
              <div>
                <div style={{ fontSize: '0.875rem', color: '#991b1b', fontWeight: 'bold', marginBottom: '0.25rem' }}>הוצאות שכר (משוער)</div>
                <div style={{ fontSize: '2rem', fontWeight: 800, color: '#b91c1c' }}>₪{estimatedMonthlyPayroll.toLocaleString()}</div>
                <div style={{ fontSize: '0.75rem', color: '#ef4444', marginTop: '0.2rem' }}>לפי תקני המשמרות המוגדרים</div>
              </div>
              <div style={{ background: '#fecaca', padding: '1rem', borderRadius: '50%', color: '#dc2626' }}>
                <AlertTriangle size={28} />
              </div>
            </div>

            {/* Net Status */}
            <div style={{ padding: '1.5rem', background: 'linear-gradient(to left, #eff6ff, #ffffff)', borderRadius: '1rem', border: '1px solid #dbeafe', display: 'flex', justifyContent: 'space-between', alignItems: 'center', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)' }}>
              <div>
                <div style={{ fontSize: '0.875rem', color: '#1e40af', fontWeight: 'bold', marginBottom: '0.25rem' }}>סטטוס מול תקציב ({settings.monthlyBudget.toLocaleString()}₪)</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#2563eb' }}>
                  {totalRevenueThisMonth > settings.monthlyBudget ? 'ברווח תפעולי' : 'טרם הגיע ליעד'}
                </div>
              </div>
              <div style={{ background: '#bfdbfe', padding: '1rem', borderRadius: '50%', color: '#2563eb' }}>
                <Building2 size={28} />
              </div>
            </div>
            
            <div style={{ marginTop: '1rem', padding: '1rem', background: '#f8fafc', borderRadius: '0.5rem', border: '1px dashed #cbd5e1', textAlign: 'center', fontSize: '0.875rem', color: '#64748b' }}>
              כדי לראות ולנהל את פירוט ההכנסות היומי, עבור ללשונית "הזנת קופה וטיפים".
            </div>
          </div>
        </div>

        <div className="flex-col" style={{ gap: '1.5rem' }}>
          
          {/* Budget Settings */}
          <div className="glass-panel" style={{ padding: '2rem' }}>
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <Settings className="text-blue-500" /> הגדרות תקציב חודשי
            </h2>
            <p className="text-sm text-secondary mb-4">תקציב זה משמש את מערכת ה-AI להתריע במקרה של חריגות ועלויות שכר גבוהות מדי.</p>
            
            <div className="flex gap-2">
              <input 
                type="number" 
                value={budgetInput} 
                onChange={(e) => setBudgetInput(e.target.value)}
                className="flex-1 p-3 border border-gray-200 rounded-xl outline-none focus:border-blue-500"
                placeholder="הכנס תקציב (לדוגמה: 150000)"
              />
              <button onClick={handleSaveBudget} className="btn-primary px-6 rounded-xl">שמור</button>
            </div>
          </div>

          {/* Shift Structure Config */}
          <div className="glass-panel" style={{ padding: '2rem', borderLeft: '4px solid #6366f1' }}>
            <h2 className="text-xl font-bold mb-2 flex items-center gap-2" style={{ color: '#4f46e5' }}>
              <Settings /> מבנה משמרות בעסק
            </h2>
            <p className="text-sm text-secondary mb-6">הגדר את ימי הפעילות של העסק ואת סוגי המשמרות שלך. הגדרות אלו ישמשו את לוח המשמרות.</p>
            
            {/* Working Days Tabs */}
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ display: 'block', fontWeight: 700, fontSize: '0.9rem', marginBottom: '0.75rem', color: '#334155' }}>בחר יום להגדרה</label>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {DAY_NAMES.map((name, idx) => {
                  const isWorking = shiftConfig.workingDays.includes(idx);
                  const isSelected = selectedDayEdit === idx;
                  return (
                  <button
                    key={idx}
                    onClick={() => setSelectedDayEdit(idx)}
                    style={{
                      padding: '0.5rem 1rem', borderRadius: '10px', cursor: 'pointer',
                      fontWeight: 700, fontSize: '0.85rem', transition: 'all 0.15s',
                      fontFamily: "'Rubik', sans-serif",
                      background: isSelected ? '#eff6ff' : isWorking ? '#f1f5f9' : '#f8fafc',
                      color: isSelected ? '#3b82f6' : isWorking ? '#1e293b' : '#94a3b8',
                      border: isSelected ? '2px solid #3b82f6' : '1px solid #e2e8f0',
                      boxShadow: isSelected ? '0 2px 8px rgba(59,130,246,0.15)' : 'none',
                      textDecoration: isWorking ? 'none' : 'line-through',
                    }}
                  >
                    {name}
                  </button>
                )})}
              </div>
            </div>

            {/* Active Day Panel */}
            <div style={{ padding: '1.5rem', background: '#f8fafc', borderRadius: '16px', border: '1px solid #e2e8f0', marginBottom: '1.5rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
                <div>
                  <h3 style={{ fontWeight: 800, fontSize: '1.1rem', color: '#1e293b' }}>הגדרות משמרות ליום {DAY_NAMES[selectedDayEdit]}</h3>
                  <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.2rem' }}>שינויים אלו ישפיעו רק על יום זה</p>
                </div>
                <button 
                  onClick={() => toggleWorkingDay(selectedDayEdit)} 
                  style={{
                    padding: '0.5rem 1rem', borderRadius: '8px', border: 'none', cursor: 'pointer', fontWeight: 600, fontSize: '0.8rem',
                    background: shiftConfig.workingDays.includes(selectedDayEdit) ? '#fee2e2' : '#dcfce7',
                    color: shiftConfig.workingDays.includes(selectedDayEdit) ? '#ef4444' : '#166534',
                  }}
                >
                  {shiftConfig.workingDays.includes(selectedDayEdit) ? 'הפוך ליום שבתון (סגור)' : 'הגדר כיום עבודה פעיל'}
                </button>
              </div>

              {shiftConfig.workingDays.includes(selectedDayEdit) ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {(shiftConfig.dailyShifts?.[selectedDayEdit] || []).map(st => (
                    <div key={st.id} style={{
                      display: 'flex', alignItems: 'center', gap: '1rem',
                      padding: '0.85rem 1rem', borderRadius: '12px',
                      background: st.enabled ? 'white' : '#f8fafc',
                      border: st.enabled ? `2px solid ${st.color}` : '1px solid #e2e8f0',
                      opacity: st.enabled ? 1 : 0.6,
                      transition: 'all 0.2s',
                    }}>
                      {/* Toggle */}
                      <button
                        onClick={() => toggleShiftType(st.id)}
                        style={{
                          width: 44, height: 24, borderRadius: 12, border: 'none', cursor: 'pointer',
                          background: st.enabled ? st.color : '#cbd5e1',
                          position: 'relative', transition: 'background 0.2s', flexShrink: 0,
                        }}
                      >
                        <div style={{
                          width: 18, height: 18, borderRadius: '50%', background: 'white',
                          position: 'absolute', top: 3,
                          left: st.enabled ? 'auto' : 3,
                          right: st.enabled ? 3 : 'auto',
                          transition: 'all 0.2s',
                          boxShadow: '0 1px 3px rgba(0,0,0,0.15)',
                        }} />
                      </button>
                      
                      {/* Name + Color dot */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: '80px' }}>
                        <div style={{ width: 10, height: 10, borderRadius: '50%', background: st.color }} />
                        <span style={{ fontWeight: 700, fontSize: '0.9rem', color: '#1e293b' }}>{st.name}</span>
                      </div>
                      
                      {/* Time inputs & Quotas */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginRight: 'auto', flex: 1, alignItems: 'flex-end' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <span style={{ fontSize: '0.8rem', fontWeight: 'bold', color: '#64748b' }}>שעות:</span>
                          <input
                            type="time" value={st.startTime}
                            onChange={e => updateShiftField(st.id, 'startTime', e.target.value)}
                            disabled={!st.enabled}
                            style={{ padding: '0.35rem 0.5rem', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.85rem', fontFamily: 'monospace', width: '100px', background: st.enabled ? 'white' : '#f8fafc' }}
                          />
                          <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>עד</span>
                          <input
                            type="time" value={st.endTime}
                            onChange={e => updateShiftField(st.id, 'endTime', e.target.value)}
                            disabled={!st.enabled}
                            style={{ padding: '0.35rem 0.5rem', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.85rem', fontFamily: 'monospace', width: '100px', background: st.enabled ? 'white' : '#f8fafc' }}
                          />
                        </div>
                        
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: '#64748b' }}>תקן שעתי:</span>
                            <input
                              type="number" min="0" value={st.requiredHourly !== undefined ? st.requiredHourly : 2}
                              onChange={e => updateShiftField(st.id, 'requiredHourly', parseInt(e.target.value) || 0)}
                              disabled={!st.enabled}
                              style={{ padding: '0.25rem 0.5rem', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.85rem', width: '60px', textAlign: 'center', background: st.enabled ? 'white' : '#f8fafc' }}
                            />
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <span style={{ fontSize: '0.75rem', fontWeight: 'bold', color: '#64748b' }}>תקן גלובלי:</span>
                            <input
                              type="number" min="0" value={st.requiredGlobal !== undefined ? st.requiredGlobal : 1}
                              onChange={e => updateShiftField(st.id, 'requiredGlobal', parseInt(e.target.value) || 0)}
                              disabled={!st.enabled}
                              style={{ padding: '0.25rem 0.5rem', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.85rem', width: '60px', textAlign: 'center', background: st.enabled ? 'white' : '#f8fafc' }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ textAlign: 'center', color: '#94a3b8', padding: '2rem', fontWeight: 600 }}>
                  יום זה מוגדר כיום שבתון (העסק סגור). לא ניתן להגדיר בו משמרות.
                </div>
              )}
            </div>

            <div style={{ marginTop: '2rem', padding: '1.5rem', background: '#f8fafc', borderRadius: '16px', border: '1px solid #e2e8f0', marginBottom: '1.5rem' }}>
              <h3 style={{ fontWeight: 800, fontSize: '1.1rem', color: '#1e293b', marginBottom: '0.5rem' }}>הגדרת סגירת הגשת אילוצים</h3>
              <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '1rem' }}>קבע עד מתי העובדים יכולים להגיש או לערוך את האילוצים לשבוע הבא. לאחר מועד זה ההגשה ננעלת.</p>
              
              <div style={{ display: 'flex', gap: '1rem' }}>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '0.3rem' }}>יום בשבוע</label>
                  <select
                    value={shiftConfig.deadlineDay !== undefined ? shiftConfig.deadlineDay : 4}
                    onChange={e => setShiftConfig(prev => ({ ...prev, deadlineDay: parseInt(e.target.value) }))}
                    style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}
                  >
                    {DAY_NAMES.map((d, i) => <option key={i} value={i}>{d}</option>)}
                  </select>
                </div>
                <div style={{ flex: 1 }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, marginBottom: '0.3rem' }}>שעת סגירה</label>
                  <input
                    type="time"
                    value={shiftConfig.deadlineTime || '20:00'}
                    onChange={e => setShiftConfig(prev => ({ ...prev, deadlineTime: e.target.value }))}
                    style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}
                  />
                </div>
              </div>
            </div>

            <button onClick={handleSaveShiftConfig} className="btn-primary w-full" style={{ padding: '0.85rem', borderRadius: '12px' }}>
              שמור הגדרות משמרות
            </button>
          </div>

          {/* Compliance Alerts */}
          <div className="glass-panel" style={{ padding: '2rem', borderLeft: '4px solid #f59e0b' }}>
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-amber-600">
              <AlertTriangle /> חריגות שכר (דיני עבודה)
            </h2>
            <p className="text-sm text-secondary mb-4">
              המערכת מנתחת את כל משמרות העובדים ומזהה חריגות שדורשות תשלום שעות נוספות לפי החוק.
            </p>

            <div className="flex-col gap-3" style={{ maxHeight: '250px', overflowY: 'auto' }}>
              {complianceAlerts.length === 0 ? (
                <div className="text-center text-green-600 font-bold p-4 bg-green-50 rounded-xl border border-green-100">
                  <Check size={24} className="mx-auto mb-2" />
                  הכל תקין! אין חריגות שכר כרגע.
                </div>
              ) : (
                complianceAlerts.map((alert, idx) => (
                  <div key={idx} className="p-3 bg-amber-50 border border-amber-100 rounded-xl">
                    <div className="font-bold text-sm mb-1">{alert.employeeName}</div>
                    <div className="text-xs text-amber-800 mb-2">{alert.reason}</div>
                    <div className="text-xs font-bold text-red-600">הפרש משוער לתשלום: ₪{alert.amount}</div>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>
      </div>
      {/* Smart Algorithmic Data Engine */}
      <SmartAdvisor />
    </div>
  );
}
