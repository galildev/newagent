import React, { useState, useEffect, useRef } from 'react';
import { DownloadCloud, FileText, CheckCircle2, Calculator, Users, DollarSign, Clock, TrendingUp, Printer, FileSpreadsheet, ChevronDown, ChevronUp, Briefcase, AlertTriangle } from 'lucide-react';
import { calculateMonthly } from '../../utils/salaryCalculator';
import { calculateNetSalary } from '../../utils/taxCalculator2026';
import { getAllEmployees, getAllShifts, getAllTips, getEmployeesByBusiness, getBusinessById } from '../../services/firebaseService';
import { useAppContext } from '../../context/AppContext';
import { differenceInHours, format } from 'date-fns';
import PayslipRenderer from '../../components/PayslipRenderer';

export default function PayrollExport() {
  const { currentUser } = useAppContext();
  const [reportData, setReportData] = useState([]);
  const [allShifts, setAllShifts] = useState([]);
  const [allEmployees, setAllEmployees] = useState([]);
  const [businessName, setBusinessName] = useState('');
  const [expandedCard, setExpandedCard] = useState(null);
  const [printTarget, setPrintTarget] = useState(null); // 'all' | employee email
  const [loading, setLoading] = useState(true);
  const printRef = useRef();

  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();
  const monthNames = ['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'];

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        let employees;
        if (currentUser?.businessId) {
          employees = await getEmployeesByBusiness(currentUser.businessId);
          const biz = await getBusinessById(currentUser.businessId);
          if (biz) setBusinessName(biz.name);
        } else {
          employees = await getAllEmployees();
        }
        employees = employees.filter(e => e.role !== 'ceo');
        setAllEmployees(employees);

        const shifts = await getAllShifts();
        setAllShifts(shifts);
        let tips = [];
        try { tips = await getAllTips(); } catch(e) {}
        
        // Tips calculation
        let employeeTips = {};
        employees.forEach(e => employeeTips[e.email] = 0);
        
        const getShiftType = (startString) => {
          const hour = new Date(startString).getHours();
          if (hour >= 4 && hour < 12) return 'בוקר';
          if (hour >= 12 && hour < 16) return 'צהריים';
          if (hour >= 16 && hour < 20) return 'ערב';
          return 'לילה';
        };

        tips.forEach(tip => {
          const tipDate = tip.date;
          const tipShiftType = tip.shiftType;
          let shiftsOnDate = shifts.filter(s => s.start && s.start.startsWith(tipDate));
          if (tipShiftType !== 'יום שלם') {
            shiftsOnDate = shiftsOnDate.filter(s => getShiftType(s.start) === tipShiftType);
          }
          let eligibleHours = {};
          let totalEligibleHours = 0;
          shiftsOnDate.forEach(s => {
            const emp = employees.find(e => e.email === s.employeeEmail || e.id === s.employeeId);
            if (emp && emp.isTipEligible) {
              const hours = differenceInHours(new Date(s.end), new Date(s.start));
              eligibleHours[emp.email] = (eligibleHours[emp.email] || 0) + hours;
              totalEligibleHours += hours;
            }
          });
          if (totalEligibleHours > 0) {
            const tipPerHour = parseFloat(tip.amount) / totalEligibleHours;
            Object.keys(eligibleHours).forEach(email => {
              employeeTips[email] += eligibleHours[email] * tipPerHour;
            });
          }
        });

        // Generate Report
        const generated = employees.map(emp => {
          const empShifts = shifts.filter(s => 
            (s.employeeEmail === emp.email || s.employeeId === emp.id) && 
            s.end && !s.isActive
          );
          
          const thisMonthShifts = empShifts.filter(s => {
            const d = new Date(s.start);
            return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
          });

          const creditPoints = parseFloat(emp.taxCreditPoints) || 2.25;
          const monthlyGross = calculateMonthly(thisMonthShifts, emp.baseRate, true, creditPoints, emp.employmentType, emp);
          const grossNum = parseFloat(monthlyGross.totalGrossPay) || 0;
          const tipsAmount = employeeTips[emp.email] || 0;
          const netCalc = calculateNetSalary(grossNum, creditPoints, emp);
          const totalHours = parseFloat(monthlyGross.totalHours) || 0;
          const shiftCount = thisMonthShifts.length;

          return {
            email: emp.email,
            name: emp.name,
            role: emp.role || 'כללי',
            employmentType: emp.employmentType,
            baseRate: emp.baseRate,
            startDate: emp.startDate,
            gross: grossNum.toFixed(2),
            tips: tipsAmount.toFixed(2),
            net: (parseFloat(netCalc.net) + tipsAmount).toFixed(2),
            tax: netCalc.deductions?.tax || '0',
            btl: netCalc.deductions?.btl || '0',
            health: netCalc.deductions?.health || '0',
            pension_emp: netCalc.deductions?.pension || '0',
            hishtalmut_emp: netCalc.deductions?.hishtalmut || '0',
            total_deductions: netCalc.deductions?.total || '0',
            employer_cost: netCalc.employerCost?.totalCost || '0',
            totalHours: totalHours.toFixed(1),
            shiftCount,
            empObj: emp,
            thisMonthShifts,
          };
        });

        setReportData(generated);
        setLoading(false);
      } catch (err) {
        console.error("Failed to load payroll data", err);
        setLoading(false);
      }
    }
    loadData();
  }, [currentUser]);

  // CSV Export
  const handleExportCSV = () => {
    let csvContent = "data:text/csv;charset=utf-8,\uFEFF";
    csvContent += "אימייל,שם עובד,תפקיד,סוג העסקה,שכר בסיס,שעות עבודה,משמרות,שכר ברוטו,טיפים,מס הכנסה,ביטוח לאומי,ביטוח בריאות,פנסיה עובד,קרן השתלמות עובד,סה\"כ ניכויים,שכר נטו,עלות מעביד\n";
    reportData.forEach(row => {
      const empType = row.employmentType === 'hourly' ? 'שעתי' : row.employmentType === 'global_full' ? 'משרה מלאה' : row.employmentType === 'global_part' ? 'חצי משרה' : 'אחר';
      csvContent += `${row.email},${row.name},${row.role},${empType},${row.baseRate},${row.totalHours},${row.shiftCount},${row.gross},${row.tips},${row.tax},${row.btl},${row.health},${row.pension_emp},${row.hishtalmut_emp},${row.total_deductions},${row.net},${row.employer_cost}\n`;
    });
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `דוח_שכר_${monthNames[currentMonth]}_${currentYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Print single payslip
  const handlePrintSingle = (empEmail) => {
    setPrintTarget(empEmail);
    setTimeout(() => window.print(), 300);
  };

  // Print all payslips
  const handlePrintAll = () => {
    setPrintTarget('all');
    setTimeout(() => window.print(), 300);
  };

  const getEmploymentLabel = (type) => {
    switch(type) {
      case 'hourly': return 'שעתי';
      case 'global_full': return 'משרה מלאה';
      case 'global_part': return 'חצי משרה';
      case 'temporary': return 'עובד זמני';
      default: return 'שעתי';
    }
  };

  // Totals
  const totalGross = reportData.reduce((sum, r) => sum + parseFloat(r.gross), 0);
  const totalNet = reportData.reduce((sum, r) => sum + parseFloat(r.net), 0);
  const totalEmployerCost = reportData.reduce((sum, r) => sum + parseFloat(r.employer_cost || 0), 0);
  const totalHoursAll = reportData.reduce((sum, r) => sum + parseFloat(r.totalHours), 0);

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh', flexDirection: 'column', gap: '1rem' }}>
        <Calculator size={48} style={{ color: '#3b82f6', animation: 'pulse 1.5s infinite' }} />
        <div style={{ fontSize: '1.2rem', fontWeight: 700, color: '#475569' }}>מחשב תלושי שכר...</div>
      </div>
    );
  }

  return (
    <div className="animate-slide-up" style={{ paddingBottom: '3rem' }}>
      
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <FileText style={{ color: '#3b82f6' }} size={32} /> תלושי שכר — {monthNames[currentMonth]} {currentYear}
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.95rem' }}>
            {businessName ? `${businessName} • ` : ''}{reportData.length} עובדים • ייצוא PDF בודד / מרוכז / CSV
          </p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button onClick={handlePrintAll} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1.5rem', borderRadius: '14px', border: 'none', background: 'linear-gradient(135deg, #6366f1, #4f46e5)', color: 'white', fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 15px rgba(99,102,241,0.3)', transition: 'all 0.2s' }}>
            <Printer size={18} /> הדפס הכל (PDF)
          </button>
          <button onClick={handleExportCSV} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1.5rem', borderRadius: '14px', border: 'none', background: 'linear-gradient(135deg, #10b981, #059669)', color: 'white', fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 15px rgba(16,185,129,0.3)', transition: 'all 0.2s' }}>
            <FileSpreadsheet size={18} /> ייצוא CSV
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        <div style={{ background: 'linear-gradient(135deg, #eff6ff, #dbeafe)', padding: '1.5rem', borderRadius: '20px', border: '1px solid #bfdbfe' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <div style={{ background: '#3b82f6', color: 'white', padding: '0.6rem', borderRadius: '12px' }}><Users size={20} /></div>
            <span style={{ color: '#64748b', fontWeight: 600, fontSize: '0.85rem' }}>עובדים</span>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#1e40af' }}>{reportData.length}</div>
        </div>
        <div style={{ background: 'linear-gradient(135deg, #f0fdf4, #dcfce7)', padding: '1.5rem', borderRadius: '20px', border: '1px solid #bbf7d0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <div style={{ background: '#10b981', color: 'white', padding: '0.6rem', borderRadius: '12px' }}><DollarSign size={20} /></div>
            <span style={{ color: '#64748b', fontWeight: 600, fontSize: '0.85rem' }}>סה"כ ברוטו</span>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#166534' }}>₪{totalGross.toLocaleString('he-IL', {maximumFractionDigits: 0})}</div>
        </div>
        <div style={{ background: 'linear-gradient(135deg, #fefce8, #fef9c3)', padding: '1.5rem', borderRadius: '20px', border: '1px solid #fde68a' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <div style={{ background: '#f59e0b', color: 'white', padding: '0.6rem', borderRadius: '12px' }}><TrendingUp size={20} /></div>
            <span style={{ color: '#64748b', fontWeight: 600, fontSize: '0.85rem' }}>סה"כ נטו</span>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#92400e' }}>₪{totalNet.toLocaleString('he-IL', {maximumFractionDigits: 0})}</div>
        </div>
        <div style={{ background: 'linear-gradient(135deg, #fef2f2, #fecaca)', padding: '1.5rem', borderRadius: '20px', border: '1px solid #fca5a5' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <div style={{ background: '#ef4444', color: 'white', padding: '0.6rem', borderRadius: '12px' }}><Briefcase size={20} /></div>
            <span style={{ color: '#64748b', fontWeight: 600, fontSize: '0.85rem' }}>עלות מעביד</span>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#991b1b' }}>₪{totalEmployerCost.toLocaleString('he-IL', {maximumFractionDigits: 0})}</div>
        </div>
      </div>

      {/* Employee Cards */}
      {reportData.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8' }}>
          <Calculator size={56} style={{ margin: '0 auto 1rem', opacity: 0.4 }} />
          <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>אין נתוני שכר להצגה לחודש זה</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {reportData.map((row) => {
            const isExpanded = expandedCard === row.email;
            const empTypeLabel = getEmploymentLabel(row.employmentType);
            const grossNum = parseFloat(row.gross);
            const hasData = grossNum > 0;
            
            return (
              <div key={row.email} style={{ background: 'white', borderRadius: '20px', overflow: 'hidden', boxShadow: '0 2px 12px rgba(0,0,0,0.04)', border: '1px solid #e2e8f0', transition: 'all 0.3s' }}>
                
                {/* Card Header */}
                <div 
                  onClick={() => setExpandedCard(isExpanded ? null : row.email)}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.25rem 1.5rem', cursor: 'pointer', transition: 'background 0.2s' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ width: 52, height: 52, borderRadius: '16px', background: hasData ? 'linear-gradient(135deg, #6366f1, #4f46e5)' : '#e2e8f0', color: hasData ? 'white' : '#94a3b8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.1rem' }}>
                      {row.name.charAt(0)}
                    </div>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#1e293b' }}>{row.name}</div>
                      <div style={{ fontSize: '0.8rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span>{row.role}</span>
                        <span style={{ width: 4, height: 4, borderRadius: '50%', background: '#cbd5e1', display: 'inline-block' }} />
                        <span>{empTypeLabel}</span>
                        <span style={{ width: 4, height: 4, borderRadius: '50%', background: '#cbd5e1', display: 'inline-block' }} />
                        <span style={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>{row.email}</span>
                      </div>
                    </div>
                  </div>
                  
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
                    {/* Quick Stats */}
                    <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 600 }}>שעות</div>
                        <div style={{ fontSize: '1rem', fontWeight: 800, color: '#475569' }}>{row.totalHours}</div>
                      </div>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 600 }}>ברוטו</div>
                        <div style={{ fontSize: '1rem', fontWeight: 800, color: '#1e293b' }}>₪{parseFloat(row.gross).toLocaleString()}</div>
                      </div>
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '0.7rem', color: '#10b981', fontWeight: 600 }}>נטו</div>
                        <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#10b981' }}>₪{parseFloat(row.net).toLocaleString()}</div>
                      </div>
                    </div>
                    
                    <button 
                      onClick={(e) => { e.stopPropagation(); handlePrintSingle(row.email); }}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.5rem 1rem', borderRadius: '10px', border: '1px solid #e2e8f0', background: '#f8fafc', color: '#3b82f6', fontWeight: 700, fontSize: '0.8rem', cursor: 'pointer', transition: 'all 0.2s', whiteSpace: 'nowrap' }}
                    >
                      <Printer size={14} /> תלוש PDF
                    </button>
                    
                    <div style={{ color: '#94a3b8', transition: 'transform 0.3s', transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)' }}>
                      <ChevronDown size={20} />
                    </div>
                  </div>
                </div>

                {/* Expanded Details */}
                {isExpanded && (
                  <div style={{ padding: '0 1.5rem 1.5rem', borderTop: '1px solid #f1f5f9', animation: 'slideUp 0.3s ease' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginTop: '1.25rem' }}>
                      
                      {/* תשלומים */}
                      <div style={{ background: '#f0fdf4', padding: '1.25rem', borderRadius: '16px', border: '1px solid #bbf7d0' }}>
                        <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#166534', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <DollarSign size={16} /> תשלומים
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.85rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: '#64748b' }}>שכר בסיס:</span>
                            <span style={{ fontWeight: 700 }}>₪{row.baseRate}/{row.employmentType?.startsWith('global') ? 'חודש' : 'שעה'}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: '#64748b' }}>שעות עבודה:</span>
                            <span style={{ fontWeight: 700 }}>{row.totalHours}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: '#64748b' }}>משמרות:</span>
                            <span style={{ fontWeight: 700 }}>{row.shiftCount}</span>
                          </div>
                          {parseFloat(row.tips) > 0 && (
                            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#d97706' }}>
                              <span>טיפים:</span>
                              <span style={{ fontWeight: 700 }}>₪{row.tips}</span>
                            </div>
                          )}
                          <div style={{ borderTop: '1px solid #bbf7d0', paddingTop: '0.5rem', display: 'flex', justifyContent: 'space-between', fontWeight: 800, color: '#166534' }}>
                            <span>סה"כ ברוטו:</span>
                            <span>₪{row.gross}</span>
                          </div>
                        </div>
                      </div>

                      {/* ניכויים */}
                      <div style={{ background: '#fef2f2', padding: '1.25rem', borderRadius: '16px', border: '1px solid #fecaca' }}>
                        <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#991b1b', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <AlertTriangle size={16} /> ניכויים
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.85rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: '#64748b' }}>מס הכנסה:</span>
                            <span style={{ fontWeight: 700, color: '#dc2626' }}>-₪{row.tax}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: '#64748b' }}>ביטוח לאומי:</span>
                            <span style={{ fontWeight: 700, color: '#dc2626' }}>-₪{row.btl}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: '#64748b' }}>ביטוח בריאות:</span>
                            <span style={{ fontWeight: 700, color: '#dc2626' }}>-₪{row.health}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: '#64748b' }}>פנסיה (עובד):</span>
                            <span style={{ fontWeight: 700, color: '#dc2626' }}>-₪{row.pension_emp}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: '#64748b' }}>קרן השתלמות:</span>
                            <span style={{ fontWeight: 700, color: '#dc2626' }}>-₪{row.hishtalmut_emp}</span>
                          </div>
                          <div style={{ borderTop: '1px solid #fecaca', paddingTop: '0.5rem', display: 'flex', justifyContent: 'space-between', fontWeight: 800, color: '#991b1b' }}>
                            <span>סה"כ ניכויים:</span>
                            <span>-₪{row.total_deductions}</span>
                          </div>
                        </div>
                      </div>

                      {/* סיכום */}
                      <div style={{ background: 'linear-gradient(135deg, #f8fafc, #eef2ff)', padding: '1.25rem', borderRadius: '16px', border: '1px solid #c7d2fe', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                        <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#4338ca', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <CheckCircle2 size={16} /> סיכום
                        </div>
                        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '1rem' }}>
                          <div style={{ textAlign: 'center' }}>
                            <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>נטו להעברה לבנק</div>
                            <div style={{ fontSize: '2rem', fontWeight: 800, color: '#10b981' }}>₪{row.net}</div>
                          </div>
                          <div style={{ textAlign: 'center', paddingTop: '0.5rem', borderTop: '1px solid #c7d2fe' }}>
                            <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600 }}>עלות מעביד כוללת</div>
                            <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#ef4444' }}>₪{row.employer_cost}</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Footer */}
      <div style={{ marginTop: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: '#16a34a', background: '#f0fdf4', padding: '0.85rem 1rem', borderRadius: '12px', border: '1px solid #bbf7d0' }}>
        <CheckCircle2 size={16} />
        כל החישובים מסונכרנים למנוע המס של 2026 (כולל רפורמת קרנות השתלמות ופנסיית חובה).
      </div>

      {/* Hidden Print Area */}
      <div id="print-root" ref={printRef}>
        {printTarget === 'all' ? (
          reportData.map((row, idx) => (
            <div key={row.email} style={{ pageBreakAfter: idx < reportData.length - 1 ? 'always' : 'auto' }}>
              <PayslipRenderer employee={row.empObj} shifts={row.thisMonthShifts} businessName={businessName || 'Antigravity AutoScheduler'} />
            </div>
          ))
        ) : printTarget ? (
          (() => {
            const row = reportData.find(r => r.email === printTarget);
            if (!row) return null;
            return <PayslipRenderer employee={row.empObj} shifts={row.thisMonthShifts} businessName={businessName || 'Antigravity AutoScheduler'} />;
          })()
        ) : null}
      </div>
    </div>
  );
}
