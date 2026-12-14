// מייבאים את ריאקט וההוקים לניהול מצב וטעינת נתונים
import React, { useState, useEffect } from 'react';
// מייבאים אייקונים לעמוד תלושי השכר וייצוא ה-CSV
import { DownloadCloud, FileText, CheckCircle2, Calculator, Users, DollarSign, Clock, TrendingUp, FileSpreadsheet, ChevronDown, ChevronUp, Briefcase, AlertTriangle } from 'lucide-react';
// מייבאים את מחשבון השכר הברוטו החודשי
import { calculateMonthly } from '../../utils/salaryCalculator';
// מייבאים את מנוע חישוב המס, הניכויים ועלות המעביד לשנת 2026
import { calculateNetSalary } from '../../utils/taxCalculator2026';
// מייבאים פונקציות מפיירבייס לשליפת עובדים, משמרות, טיפים ופרטי העסק
import { getAllEmployees, getAllShifts, getAllTips, getEmployeesByBusiness, getBusinessById } from '../../services/firebaseService';
// מייבאים את קונטקסט המשתמש המחובר
import { useAppContext } from '../../context/AppContext';
// מייבאים פונקציות תאריך לחישוב שעות בין התחלה לסיום משמרת
import { differenceInHours, format } from 'date-fns';

// שמות חודשי השנה בעברית לכותרת הדוח ושם קובץ ה-CSV
const MONTH_NAMES = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

// פונקציית עזר שמסווגת משמרת לבוקר, צהריים, ערב או לילה לפי שעת ההתחלה
function getShiftTypeByHour(startString) {
  const hour = new Date(startString).getHours();
  if (hour >= 4 && hour < 12) return 'בוקר';
  if (hour >= 12 && hour < 16) return 'צהריים';
  if (hour >= 16 && hour < 20) return 'ערב';
  return 'לילה';
}

// פונקציית עזר שממירה קוד סוג העסקה לטקסט בעברית עבור כרטיסי העובדים
function getEmploymentLabel(type) {
  if (type === 'hourly') return 'שעתי';
  if (type === 'global_full') return 'משרה מלאה';
  if (type === 'global_part') return 'חצי משרה';
  if (type === 'temporary') return 'עובד זמני';
  return 'שעתי';
}

// פונקציית עזר שממירה קוד סוג העסקה לטקסט בעברית עבור עמודת קובץ ה-CSV
function getCsvEmploymentLabel(type) {
  if (type === 'hourly') return 'שעתי';
  if (type === 'global_full') return 'משרה מלאה';
  if (type === 'global_part') return 'חצי משרה';
  return 'אחר';
}

// קומפוננטת סיכום תלושי השכר החודשיים וייצוא לקובץ CSV
export default function PayrollExport() {
  // שולפים את פרטי המשתמש המחובר
  const { currentUser } = useAppContext();
  // שורות דוח השכר המחושב לכל עובד
  const [reportData, setReportData] = useState([]);
  // כל המשמרות שנטענו מהענן
  const [allShifts, setAllShifts] = useState([]);
  // כל העובדים שנטענו מהענן
  const [allEmployees, setAllEmployees] = useState([]);
  // שם הסניף או העסק
  const [businessName, setBusinessName] = useState('');
  // האימייל של כרטיס העובד שפתוח כרגע לפירוט מורחב
  const [expandedCard, setExpandedCard] = useState(null);
  // מצב טעינה בזמן חישוב תלושי השכר
  const [loading, setLoading] = useState(true);

  // החודש והשנה הנוכחיים שעבורם מפיקים את דוח השכר
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();

  // טעינת העובדים, המשמרות והטיפים וחישוב מלא של דוח השכר החודשי
  useEffect(() => {
    async function loadData() {
      try {
        // מפעילים מצב טעינה
        setLoading(true);
        // טוענים את כל העובדים של הסניף מהענן (או את כל העובדים אם אין סניף ספציפי)
        let employees;
        if (currentUser && currentUser.businessId) {
          employees = await getEmployeesByBusiness(currentUser.businessId);
          const biz = await getBusinessById(currentUser.businessId);
          if (biz) {
            setBusinessName(biz.name);
          }
        } else {
          employees = await getAllEmployees();
        }
        // מסננים החוצה את המנכ"ל מדוח השכר של הצוות
        employees = employees.filter(e => e.role !== 'ceo');
        setAllEmployees(employees);

        // טוענים את כל המשמרות ואת קופת הטיפים מהענן
        const shifts = await getAllShifts();
        setAllShifts(shifts);
        let tips = [];
        try {
          tips = await getAllTips();
        } catch (e) {
          // אם אין טיפים או הייתה שגיאה נקודתית, ממשיכים עם מערך ריק
        }

        // מאפסים מילון שיסכום את הטיפים לכל עובד לפי אימייל
        const employeeTips = {};
        for (let i = 0; i < employees.length; i++) {
          employeeTips[employees[i].email] = 0;
        }

        // עוברים על כל הטיפים ומחלקים אותם לפי שעות העבודה של הזכאים
        for (let tIdx = 0; tIdx < tips.length; tIdx++) {
          const tip = tips[tIdx];
          const tipDate = tip.date;
          const tipShiftType = tip.shiftType;

          // מוצאים את כל המשמרות שהתחילו באותו תאריך של הטיפ
          let shiftsOnDate = shifts.filter(s => s.start && s.start.startsWith(tipDate));
          // אם הטיפ הוא למשמרת ספציפית ולא ליום שלם, מסננים לפי סוג המשמרת
          if (tipShiftType !== 'יום שלם') {
            shiftsOnDate = shiftsOnDate.filter(s => getShiftTypeByHour(s.start) === tipShiftType);
          }

          // מחשבים כמה שעות עבד כל עובד שזכאי לטיפים במשמרת הזו
          const eligibleHours = {};
          let totalEligibleHours = 0;
          for (let sIdx = 0; sIdx < shiftsOnDate.length; sIdx++) {
            const s = shiftsOnDate[sIdx];
            const emp = employees.find(e => e.email === s.employeeEmail || e.id === s.employeeId);
            if (emp && emp.isTipEligible) {
              const hours = differenceInHours(new Date(s.end), new Date(s.start));
              eligibleHours[emp.email] = (eligibleHours[emp.email] || 0) + hours;
              totalEligibleHours += hours;
            }
          }

          // אם היו שעות זכאיות, מחלקים את קופת הטיפים באופן יחסי לשעות העבודה
          if (totalEligibleHours > 0) {
            const tipPerHour = parseFloat(tip.amount) / totalEligibleHours;
            const eligibleEmails = Object.keys(eligibleHours);
            for (let eIdx = 0; eIdx < eligibleEmails.length; eIdx++) {
              const email = eligibleEmails[eIdx];
              employeeTips[email] += eligibleHours[email] * tipPerHour;
            }
          }
        }

        // בונים את דוח השכר המפורט לכל עובד עבור החודש הנוכחי
        const generated = employees.map(emp => {
          // אוספים את כל המשמרות שהסתיימו של העובד
          const empShifts = shifts.filter(s => {
            const belongsToEmp = s.employeeEmail === emp.email || s.employeeId === emp.id;
            const isFinished = Boolean(s.end) && !s.isActive;
            return belongsToEmp && isFinished;
          });

          // מסננים רק משמרות מהחודש והשנה הנוכחיים
          const thisMonthShifts = empShifts.filter(s => {
            const d = new Date(s.start);
            return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
          });

          // מחשבים שכר ברוטו, טיפים, מסים, ניכויים, נטו ועלות מעביד
          const creditPoints = parseFloat(emp.taxCreditPoints) || 2.25;
          const monthlyGross = calculateMonthly(thisMonthShifts, emp.baseRate, true, creditPoints, emp.employmentType, emp);
          const grossNum = parseFloat(monthlyGross.totalGrossPay) || 0;
          const tipsAmount = employeeTips[emp.email] || 0;
          const netCalc = calculateNetSalary(grossNum, creditPoints, emp);
          const totalHours = parseFloat(monthlyGross.totalHours) || 0;
          const shiftCount = thisMonthShifts.length;
          const netWithTips = parseFloat(netCalc.net) + tipsAmount;

          // שולפים את פירוט הניכויים ועלות המעביד עם ברירת מחדל של 0
          const deductions = netCalc.deductions || {};
          const employerCostObj = netCalc.employerCost || {};

          // מחזירים אובייקט שורת דוח מוכן לתצוגה ולייצוא CSV
          return {
            email: emp.email,
            name: emp.name,
            role: emp.role || 'כללי',
            employmentType: emp.employmentType,
            baseRate: emp.baseRate,
            startDate: emp.startDate,
            gross: grossNum.toFixed(2),
            tips: tipsAmount.toFixed(2),
            net: netWithTips.toFixed(2),
            tax: deductions.tax || '0',
            btl: deductions.btl || '0',
            health: deductions.health || '0',
            pension_emp: deductions.pension || '0',
            hishtalmut_emp: deductions.hishtalmut || '0',
            total_deductions: deductions.total || '0',
            employer_cost: employerCostObj.totalCost || '0',
            totalHours: totalHours.toFixed(1),
            shiftCount,
            empObj: emp,
            thisMonthShifts,
          };
        });

        // שומרים את הדוח המוכן ומסיימים את הטעינה
        setReportData(generated);
        setLoading(false);
      } catch (err) {
        // מדפיסים שגיאה ומכבים את מסך הטעינה
        console.error('Failed to load payroll data', err);
        setLoading(false);
      }
    }
    // מריצים את חישוב הנתונים כשהמשתמש זמין
    loadData();
  }, [currentUser]);

  // ייצוא והורדה של דוח השכר החודשי כקובץ CSV תומך עברית לאקסל
  const handleExportCSV = () => {
    // מוסיפים BOM כדי שאקסל יזהה אוטומטית קידוד עברית UTF-8
    let csvContent = 'data:text/csv;charset=utf-8,\uFEFF';
    // מוסיפים את שורת הכותרות של העמודות
    csvContent += 'אימייל,שם עובד,תפקיד,סוג העסקה,שכר בסיס,שעות עבודה,משמרות,שכר ברוטו,טיפים,מס הכנסה,ביטוח לאומי,ביטוח בריאות,פנסיה עובד,קרן השתלמות עובד,סה"כ ניכויים,שכר נטו,עלות מעביד\n';
    // עוברים על כל עובד בדוח ומוסיפים שורה מופרדת בפסיקים
    for (let i = 0; i < reportData.length; i++) {
      const row = reportData[i];
      const empType = getCsvEmploymentLabel(row.employmentType);
      csvContent += `${row.email},${row.name},${row.role},${empType},${row.baseRate},${row.totalHours},${row.shiftCount},${row.gross},${row.tips},${row.tax},${row.btl},${row.health},${row.pension_emp},${row.hishtalmut_emp},${row.total_deductions},${row.net},${row.employer_cost}\n`;
    }
    // מקודדים את התוכן ל-URI ויוצרים קישור נסתר להורדת הקובץ
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `דוח_שכר_${MONTH_NAMES[currentMonth]}_${currentYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // מחשבים את הסכומים הכוללים של כל העובדים לכרטיסיות הסיכום בראש העמוד
  let totalGross = 0;
  let totalNet = 0;
  let totalEmployerCost = 0;
  let totalHoursAll = 0;
  for (let i = 0; i < reportData.length; i++) {
    const r = reportData[i];
    totalGross += parseFloat(r.gross);
    totalNet += parseFloat(r.net);
    totalEmployerCost += parseFloat(r.employer_cost || 0);
    totalHoursAll += parseFloat(r.totalHours);
  }

  // מסך טעינה בזמן שמחשבון השכר מעבד את כל התלושים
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

      {/* כותרת העמוד וכפתור ייצוא הדוח ל-CSV */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        {/* כותרת החודש והשנה ותיאור הסניף */}
        <div>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <FileText style={{ color: '#3b82f6' }} size={32} /> תלושי שכר — {MONTH_NAMES[currentMonth]} {currentYear}
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.95rem' }}>
            {businessName ? `${businessName} • ` : ''}{reportData.length} עובדים • סיכום שכר חודשי וייצוא לקובץ CSV
          </p>
        </div>
        {/* כפתור להורדת דוח השכר המלא בקובץ CSV */}
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <button
            onClick={handleExportCSV}
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', padding: '0.75rem 1.5rem', borderRadius: '14px', border: 'none', background: 'linear-gradient(135deg, #10b981, #059669)', color: 'white', fontWeight: 700, cursor: 'pointer', boxShadow: '0 4px 15px rgba(16,185,129,0.3)', transition: 'all 0.2s' }}
          >
            <FileSpreadsheet size={18} /> ייצוא CSV
          </button>
        </div>
      </div>

      {/* שורת 4 כרטיסיות הסיכום הכללי לחודש: עובדים, ברוטו, נטו ועלות מעביד */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
        {/* כרטיסיית כמות עובדים */}
        <div style={{ background: 'linear-gradient(135deg, #eff6ff, #dbeafe)', padding: '1.5rem', borderRadius: '20px', border: '1px solid #bfdbfe' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <div style={{ background: '#3b82f6', color: 'white', padding: '0.6rem', borderRadius: '12px' }}><Users size={20} /></div>
            <span style={{ color: '#64748b', fontWeight: 600, fontSize: '0.85rem' }}>עובדים</span>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#1e40af' }}>{reportData.length}</div>
        </div>
        {/* כרטיסיית סך השכר ברוטו */}
        <div style={{ background: 'linear-gradient(135deg, #f0fdf4, #dcfce7)', padding: '1.5rem', borderRadius: '20px', border: '1px solid #bbf7d0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <div style={{ background: '#10b981', color: 'white', padding: '0.6rem', borderRadius: '12px' }}><DollarSign size={20} /></div>
            <span style={{ color: '#64748b', fontWeight: 600, fontSize: '0.85rem' }}>סה"כ ברוטו</span>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#166534' }}>₪{totalGross.toLocaleString('he-IL', { maximumFractionDigits: 0 })}</div>
        </div>
        {/* כרטיסיית סך השכר נטו */}
        <div style={{ background: 'linear-gradient(135deg, #fefce8, #fef9c3)', padding: '1.5rem', borderRadius: '20px', border: '1px solid #fde68a' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <div style={{ background: '#f59e0b', color: 'white', padding: '0.6rem', borderRadius: '12px' }}><TrendingUp size={20} /></div>
            <span style={{ color: '#64748b', fontWeight: 600, fontSize: '0.85rem' }}>סה"כ נטו</span>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#92400e' }}>₪{totalNet.toLocaleString('he-IL', { maximumFractionDigits: 0 })}</div>
        </div>
        {/* כרטיסיית סך עלות המעביד */}
        <div style={{ background: 'linear-gradient(135deg, #fef2f2, #fecaca)', padding: '1.5rem', borderRadius: '20px', border: '1px solid #fca5a5' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <div style={{ background: '#ef4444', color: 'white', padding: '0.6rem', borderRadius: '12px' }}><Briefcase size={20} /></div>
            <span style={{ color: '#64748b', fontWeight: 600, fontSize: '0.85rem' }}>עלות מעביד</span>
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: '#991b1b' }}>₪{totalEmployerCost.toLocaleString('he-IL', { maximumFractionDigits: 0 })}</div>
        </div>
      </div>

      {/* רשימת כרטיסי התלושים של העובדים (או הודעת מצב ריק) */}
      {reportData.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8' }}>
          <Calculator size={56} style={{ margin: '0 auto 1rem', opacity: 0.4 }} />
          <div style={{ fontSize: '1.2rem', fontWeight: 700 }}>אין נתוני שכר להצגה לחודש זה</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {reportData.map((row) => {
            // בודקים האם הכרטיס של העובד הזה פתוח כרגע
            const isExpanded = expandedCard === row.email;
            // שולפים תווית סוג העסקה ובודקים אם יש שכר לחודש
            const empTypeLabel = getEmploymentLabel(row.employmentType);
            const grossNum = parseFloat(row.gross);
            const hasData = grossNum > 0;
            // קובעים יחידת תשלום לשכר היסוד (חודש או שעה)
            const baseRateUnit = row.employmentType && row.employmentType.startsWith('global') ? 'חודש' : 'שעה';

            return (
              <div key={row.email} style={{ background: 'white', borderRadius: '20px', overflow: 'hidden', boxShadow: '0 2px 12px rgba(0,0,0,0.04)', border: '1px solid #e2e8f0', transition: 'all 0.3s' }}>

                {/* כותרת הכרטיס הלחיצה לפתיחת וסגירת פירוט התלוש */}
                <div
                  onClick={() => setExpandedCard(isExpanded ? null : row.email)}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1.25rem 1.5rem', cursor: 'pointer', transition: 'background 0.2s' }}
                >
                  {/* פרטי העובד ואות ראשונה באווטר */}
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

                  {/* נתונים מהירים (שעות, ברוטו, נטו) וחץ פתיחה */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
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

                    {/* חץ שמסתובב כשהכרטיס נפתח */}
                    <div style={{ color: '#94a3b8', transition: 'transform 0.3s', transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)' }}>
                      <ChevronDown size={20} />
                    </div>
                  </div>
                </div>

                {/* פירוט מלא של התלוש כשהכרטיס פתוח */}
                {isExpanded && (
                  <div style={{ padding: '0 1.5rem 1.5rem', borderTop: '1px solid #f1f5f9', animation: 'slideUp 0.3s ease' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginTop: '1.25rem' }}>

                      {/* קופסת פירוט תשלומים וברוטו */}
                      <div style={{ background: '#f0fdf4', padding: '1.25rem', borderRadius: '16px', border: '1px solid #bbf7d0' }}>
                        <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#166534', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <DollarSign size={16} /> תשלומים
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem', fontSize: '0.85rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: '#64748b' }}>שכר בסיס:</span>
                            <span style={{ fontWeight: 700 }}>₪{row.baseRate}/{baseRateUnit}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: '#64748b' }}>שעות עבודה:</span>
                            <span style={{ fontWeight: 700 }}>{row.totalHours}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: '#64748b' }}>משמרות:</span>
                            <span style={{ fontWeight: 700 }}>{row.shiftCount}</span>
                          </div>
                          {/* מציגים שורת טיפים רק אם לעובד יש טיפים החודש */}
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

                      {/* קופסת פירוט ניכויי חובה (מס, ביטוח לאומי, בריאות, פנסיה והשתלמות) */}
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

                      {/* קופסת סיכום סופי: נטו להעברה לבנק ועלות מעביד כוללת */}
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

      {/* פס תחתון שמציין שהחישובים תואמים למנוע המס של 2026 */}
      <div style={{ marginTop: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', color: '#16a34a', background: '#f0fdf4', padding: '0.85rem 1rem', borderRadius: '12px', border: '1px solid #bbf7d0' }}>
        <CheckCircle2 size={16} />
        כל החישובים מסונכרנים למנוע המס של 2026 (כולל רפורמת קרנות השתלמות ופנסיית חובה).
      </div>
    </div>
  );
}
