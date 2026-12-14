// ייבוא ריאקט והוקים לניהול מצב וטעינת נתונים
import React, { useState, useEffect } from 'react';
// ייבוא הוק ניווט כדי לעבור למסך המנהל בעת התחזות לסניף
import { useNavigate } from 'react-router-dom';
// ייבוא אייקונים לממשק מנהל-העל
import { Building2, Users, User, ChevronDown, ChevronRight, Briefcase, Activity, ShieldAlert, DollarSign, LogOut, UserPlus, Mail, Plus, AlertTriangle, Trash2 } from 'lucide-react';
// ייבוא פונקציות פיירבייס לשליפת עסקים, עובדים ומשמרות ולביצוע פעולות ניהול
import { getAllEmployees, getAllShifts, addEmployee, getAllBusinesses, addBusiness, resetDatabase, deleteBusinessAndEmployees } from '../../services/firebaseService';
// ייבוא הקונטקסט הכללי כדי לקרוא את המשתמש הנוכחי ולהתחזות לסניף
import { useAppContext } from '../../context/AppContext';

// פונקציית עזר לחישוב שכר ברוטו ועלות מעביד של עובד בודד בחודש הנוכחי
function buildEmployeeCostSummary(emp, allShifts, currentMonth, currentYear, calculateMonthly, defaultRole) {
  // מסננים רק משמרות שהסתיימו, שייכות לעובד הזה, שייכות לחודש הנוכחי ולא ממתינות לאישור
  const empShifts = allShifts.filter((shift) => {
    const isSameEmployee = shift.employeeEmail === emp.email || shift.employeeId === emp.id;
    const shiftDate = new Date(shift.start);
    const isCurrentMonth = shiftDate.getMonth() === currentMonth && shiftDate.getFullYear() === currentYear;
    const isCompletedApproved = Boolean(shift.end) && !shift.isActive && shift.status !== 'pending_approval';
    return isSameEmployee && isCurrentMonth && isCompletedApproved;
  });

  // מפעילים את מחשבון השכר החודשי על המשמרות של העובד
  const calcResult = calculateMonthly(
    empShifts,
    emp.baseRate || 40,
    true,
    2.25,
    emp.employmentType || 'hourly',
    emp
  );

  // ממירים את שכר הברוטו ועלות המעביד למספרים בטוחים (ברירת מחדל 0)
  const grossPay = parseFloat(calcResult.totalGrossPay) || 0;
  const employerCost = parseFloat(calcResult.totalEmployerCost) || 0;

  // מחזירים אובייקט מסודר להצגה בתוך עץ הסניפים
  return {
    id: emp.id || emp.email,
    name: emp.name || 'ללא שם',
    role: emp.role || defaultRole,
    grossPay,
    employerCost
  };
}

// קומפוננטת עזר לצומת נפתח/נסגר בעץ הסניפים והעובדים
const TreeNode = ({ label, icon, children, details }) => {
  // סטייט שקובע האם הצומת פתוח כרגע ומציג את העובדים שבתוכו
  const [isOpen, setIsOpen] = useState(false);

  // מחזירים את שורת הצומת ואת הרשימה הפנימית אם הוא פתוח
  return (
    <div style={{ marginBottom: '0.5rem' }}>
      {/* כותרת הסניף - לחיצה עליה פותחת או סוגרת את רשימת העובדים */}
      <div
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem',
          borderRadius: 'var(--radius-md)', border: '1px solid', cursor: 'pointer', transition: 'all 0.2s',
          backgroundColor: isOpen ? '#eff6ff' : '#ffffff',
          borderColor: isOpen ? '#bfdbfe' : '#f1f5f9'
        }}
        onClick={() => setIsOpen(!isOpen)}
      >
        {/* צד ימין: חץ פתיחה/סגירה, אייקון ושם הסניף */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {isOpen ? <ChevronDown size={18} color="#94a3b8" /> : <ChevronRight size={18} color="#94a3b8" />}
          <div style={{
            padding: '0.5rem', borderRadius: '8px',
            backgroundColor: '#dbeafe',
            color: '#2563eb'
          }}>
            {icon}
          </div>
          <span style={{ fontWeight: 'bold', color: '#1e293b' }}>{label}</span>
        </div>

        {/* צד שמאל: פרטי מנהל, עלות חודשית וכפתורי פעולה */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '0.875rem' }}>
          {details}
        </div>
      </div>

      {/* תוכן פנימי (רשימת העובדים של הסניף) שמוצג רק כשהצומת פתוח */}
      {isOpen && children && (
        <div style={{ paddingRight: '2.5rem', paddingLeft: '1rem', marginTop: '0.5rem', borderRight: '2px solid #dbeafe' }}>
          {children}
        </div>
      )}
    </div>
  );
};

// קומפוננטת לוח הבקרה הראשי של מנהל-העל (Super Admin / CEO)
export default function SuperAdminDashboard() {
  // שולפים מהקונטקסט את המשתמש המחובר ואת הפונקציה להתחזות למנהל סניף
  const { currentUser, impersonateBranch } = useAppContext();
  // הוק ניווט למעבר בין דפים
  const navigate = useNavigate();
  // סטייט טעינה בזמן משיכת כל הנתונים מפיירבייס
  const [loading, setLoading] = useState(true);
  // סטייט מרכזי שמחזיק את סך עלויות השכר ואת רשימת כל הסניפים והעובדים שלהם
  const [data, setData] = useState({
    companyName: 'מערכת ניהול - אדמין ראשי',
    currentCost: 0,
    branches: []
  });

  // האם חלון הפופאפ לפתיחת חנות/מנהל חדש פתוח
  const [showAddManagerModal, setShowAddManagerModal] = useState(false);
  // נתוני הטופס ליצירת מנהל ורשת חדשה
  const [newManagerData, setNewManagerData] = useState({ name: '', email: '', companyName: '' });

  // פונקציה שטוענת את כל העסקים, העובדים והמשמרות ומחשבת עלויות חודשיות לכל סניף
  const loadRealData = async () => {
    // אם אין משתמש מחובר לא מנסים לטעון נתונים
    if (!currentUser) {
      return;
    }

    try {
      // שולפים מפיירבייס את כל העסקים, כל העובדים וכל המשמרות במערכת
      const businesses = await getAllBusinesses();
      const allEmployees = await getAllEmployees();
      const allShifts = await getAllShifts();

      // טוענים דינמית את פונקציית חישוב השכר החודשי
      const salaryModule = await import('../../utils/salaryCalculator');
      const calculateMonthly = salaryModule.calculateMonthly;

      // שומרים את החודש והשנה הנוכחיים כדי לחשב רק עלויות של החודש הזה
      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();

      // משתנה שצובר את סך עלויות השכר בכל המערכת
      let totalCost = 0;

      // עוברים על כל עסק רשום ובונים עבורו אובייקט סניף עם העובדים והעלויות שלו
      const branches = [];
      for (let i = 0; i < businesses.length; i++) {
        const business = businesses[i];
        // מסננים את כל העובדים שמשויכים לסניף הזה
        const branchEmployees = allEmployees.filter((emp) => emp.businessId === business.id);

        // מחשבים את העלות הכוללת של הסניף ומכינים רשימת עובדים מעובדת
        let branchCost = 0;
        const processedEmployees = [];
        for (let j = 0; j < branchEmployees.length; j++) {
          const empSummary = buildEmployeeCostSummary(
            branchEmployees[j],
            allShifts,
            currentMonth,
            currentYear,
            calculateMonthly,
            'כללי'
          );
          branchCost += empSummary.employerCost;
          processedEmployees.push(empSummary);
        }

        // מוסיפים את עלות הסניף לסך הכללי של המערכת
        totalCost += branchCost;

        // מחפשים מי המנהל הפעיל של הסניף
        const manager = branchEmployees.find((e) => e.role === 'manager');
        const managerName = manager ? manager.name : 'אין מנהל פעיל';

        // דוחפים את הסניף המוכן למערך הסניפים
        branches.push({
          id: business.id,
          name: business.name,
          manager: managerName,
          cost: branchCost,
          employees: processedEmployees
        });
      }

      // אוספים את כל מזהי העובדים שכבר שויכו לאחד העסקים
      const assignedIds = new Set();
      for (let i = 0; i < branches.length; i++) {
        const branch = branches[i];
        for (let j = 0; j < branch.employees.length; j++) {
          assignedIds.add(branch.employees[j].id);
        }
      }

      // מאתרים עובדים עצמאיים או משתמשים שלא משויכים לשום עסק (מלבד המנכ"ל עצמו)
      const unassignedEmployees = allEmployees.filter((emp) => {
        const empId = emp.id || emp.email;
        const isNotAssigned = !assignedIds.has(empId);
        const isNotCeo = emp.role !== 'ceo' && emp.email !== currentUser?.email;
        return isNotAssigned && isNotCeo;
      });

      // אם יש עובדים עצמאיים/לא משויכים, מוסיפים עבורם קבוצה וירטואלית בסוף הרשימה
      if (unassignedEmployees.length > 0) {
        let indBranchCost = 0;
        const processedIndEmployees = [];

        for (let i = 0; i < unassignedEmployees.length; i++) {
          const empSummary = buildEmployeeCostSummary(
            unassignedEmployees[i],
            allShifts,
            currentMonth,
            currentYear,
            calculateMonthly,
            'עצמאי/לא משויך'
          );
          indBranchCost += empSummary.employerCost;
          processedIndEmployees.push(empSummary);
        }

        // מוסיפים גם את העלות של העצמאיים לסך הכולל
        totalCost += indBranchCost;

        // מוסיפים את הקבוצה הווירטואלית למערך הסניפים
        branches.push({
          id: 'independent',
          name: 'עובדים עצמאיים ומשתמשים ללא עסק',
          manager: 'ניהול עצמי',
          cost: indBranchCost,
          employees: processedIndEmployees
        });
      }

      // שומרים את כל הנתונים המעובדים בסטייט של העמוד
      setData({
        companyName: 'מערכת ניהול - אדמין ראשי',
        currentCost: totalCost,
        branches: branches
      });

      // מסיימים את מצב הטעינה
      setLoading(false);
    } catch (err) {
      // במקרה של שגיאה מדפיסים לקונסול ומפסיקים את מצב הטעינה
      console.error(err);
      setLoading(false);
    }
  };

  // טוענים את הנתונים האמיתיים ברגע שהמשתמש המחובר זמין
  useEffect(() => {
    if (currentUser) {
      loadRealData();
    }
  }, [currentUser]);

  // פונקציה שיוצרת עסק חדש ומנהל סניף ראשון עבורו מתוך המודאל
  const handleAddManager = async (e) => {
    // מונעים רענון דף בעת שליחת הטופס
    e.preventDefault();
    // מוודאים שהוזן שם לחנות או לרשת
    if (!newManagerData.companyName) {
      alert('נא להזין שם חנות/רשת');
      return;
    }

    try {
      // יוצרים רשומת עסק חדשה בפיירבייס תחת המנכ"ל הנוכחי
      const newBusiness = await addBusiness({
        name: newManagerData.companyName,
        ceoEmail: currentUser.email
      });

      // מרכיבים אובייקט משתמש למנהל החדש ומשייכים אותו לעסק שנוצר
      const newEmp = {
        email: newManagerData.email.toLowerCase(),
        name: newManagerData.name,
        role: 'manager',
        baseRate: 50,
        active: true,
        employmentType: 'global_full',
        businessId: newBusiness.id
      };

      // שומרים את המנהל במסד הנתונים
      await addEmployee(newEmp);
      // סוגרים את המודאל ומאפסים את שדות הטופס
      setShowAddManagerModal(false);
      setNewManagerData({ name: '', email: '', companyName: '' });
      // טוענים מחדש את הנתונים כדי שהסניף החדש יופיע מיד
      loadRealData();
      alert('מנהל ורשת חדשה נוספו בהצלחה!');
    } catch (err) {
      // מציגים שגיאה במקרה שההוספה נכשלה
      console.error(err);
      alert('שגיאה בהוספת מנהל');
    }
  };

  // פונקציה לאיפוס כל המשתמשים במערכת (מלבד המנכ"ל) אחרי אישור כפול מהמשתמש
  const handleResetAllUsers = async () => {
    const confirmed = window.confirm('האם אתה בטוח שברצונך למחוק את כל המשתמשים (מלבד המנכ״ל)? פעולה זו לא ניתנת לביטול!');
    if (!confirmed) {
      return;
    }
    await resetDatabase();
    alert('כל המשתמשים נמחקו בהצלחה. כעת רק המנכ״ל קיים במערכת.');
    loadRealData();
  };

  // פונקציה שמעבירה את מנהל-העל לתצוגת המנהל של סניף ספציפי (התחזות)
  const handleImpersonateBranch = (e, branchId) => {
    // עוצרים את הפצת האירוע כדי שהלחיצה לא תפתח/תסגור את הצומת בעץ
    e.stopPropagation();
    impersonateBranch(branchId);
    navigate('/manager');
  };

  // פונקציה שמוחקת סניף ואת כל העובדים המשויכים אליו לצמיתות
  const handleDeleteBranch = async (e, branch) => {
    // עוצרים את הפצת האירוע כדי שהלחיצה לא תפתח/תסגור את שורת הסניף
    e.stopPropagation();

    // מונעים מחיקה של הקבוצה הווירטואלית של העובדים העצמאיים
    if (branch.id === 'independent') {
      alert('לא ניתן למחוק את הקבוצה הווירטואלית של העובדים העצמאיים מכאן.');
      return;
    }

    // מבקשים אישור מהמשתמש לפני מחיקה בלתי הפיכה
    const confirmed = window.confirm(`האם אתה בטוח שברצונך למחוק את הסניף "${branch.name}" לצמיתות? פעולה זו תמחק גם את כל העובדים המשויכים אליו!`);
    if (!confirmed) {
      return;
    }

    try {
      await deleteBusinessAndEmployees(branch.id);
      alert('הסניף והעובדים נמחקו בהצלחה');
      loadRealData();
    } catch (err) {
      console.error(err);
      alert('שגיאה במחיקת הסניף');
    }
  };

  // מסך טעינה שמוצג כל עוד הנתונים נמשכים מפיירבייס
  if (loading) {
    return <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>טוען נתוני מנכ"ל...</div>;
  }

  // מחזירים את לוח הבקרה המלא של מנהל-העל
  return (
    <div style={{ padding: '2rem', paddingBottom: '6rem', maxWidth: '1200px', margin: '0 auto' }}>

      {/* כותרת עליונה של העמוד וכפתורי פעולה ראשיים (איפוס מערכת ופתיחת חנות חדשה) */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        {/* כותרת לוח הבקרה ותת-כותרת */}
        <div>
          <h1 style={{ fontSize: '1.875rem', fontWeight: 'bold', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ShieldAlert color="#ef4444" /> לוח בקרה למנהל-על (Super Admin)
          </h1>
          <p style={{ color: 'var(--text-secondary)' }}>שירות לקוחות וניהול מערכת | צפייה בנתונים בזמן אמת של כל החנויות</p>
        </div>

        {/* קבוצת כפתורי הניהול העליונים */}
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {/* כפתור איפוס מסד הנתונים ומחיקת כל המשתמשים מלבד המנכ"ל */}
          <button
            className="btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#1f2937', borderColor: '#1f2937' }}
            onClick={handleResetAllUsers}
          >
            <AlertTriangle size={18} color="#ef4444" /> מחיקת כל המשתמשים (איפוס)
          </button>

          {/* כפתור פתיחת מודאל להקמת חנות חדשה ומנהל */}
          <button
            className="btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#ef4444', borderColor: '#ef4444' }}
            onClick={() => setShowAddManagerModal(true)}
          >
            <UserPlus size={18} /> פתיחת חנות חדשה (מנהל)
          </button>
        </div>
      </div>

      {/* כרטיסי מדדים עיקריים (KPI) - עלות שכר כוללת וכמות סניפים רשומים */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
        {/* כרטיס סה"כ עלויות שכר החודש בכל המערכת */}
        <div className="glass-panel" style={{ padding: '1.5rem', borderTop: '4px solid #3b82f6' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
            <p style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>סה״כ עלויות שכר במערכת (החודש הנוכחי)</p>
            <div style={{ background: '#dbeafe', color: '#2563eb', padding: '0.5rem', borderRadius: '50%' }}><DollarSign size={20} /></div>
          </div>
          <h2 style={{ fontSize: '1.875rem', fontWeight: 'bold' }}>₪{data.currentCost.toLocaleString()}</h2>
          <p style={{ fontSize: '0.875rem', marginTop: '0.5rem', color: '#64748b' }}>סה"כ עלויות השכר בכל החנויות הרשומות במערכת</p>
        </div>

        {/* כרטיס כמות החנויות והלקוחות הפעילים במערכת */}
        <div className="glass-panel" style={{ padding: '1.5rem', borderTop: '4px solid #10b981' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
            <p style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>לקוחות / חנויות מנויות</p>
            <div style={{ background: '#d1fae5', color: '#059669', padding: '0.5rem', borderRadius: '50%' }}><Building2 size={20} /></div>
          </div>
          <h2 style={{ fontSize: '1.875rem', fontWeight: 'bold', color: '#16a34a' }}>
            {data.branches.length}
          </h2>
          <p style={{ fontSize: '0.875rem', marginTop: '0.5rem', color: '#64748b' }}>
            סניפים רשומים במערכת
          </p>
        </div>
      </div>

      {/* עץ היררכי של כל החנויות/סניפים והעובדים שבתוך כל סניף */}
      <div className="glass-panel" style={{ padding: '1.5rem' }}>
        {/* כותרת אזור ניהול הלקוחות */}
        <h2 style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Building2 color="#3b82f6" /> ניהול לקוחות במערכת ({data.branches.length})
        </h2>

        {/* אם אין סניפים מציגים הודעה ריקה, אחרת מציגים את רשימת הצמתים */}
        {data.branches.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
            אין סניפים פעילים. הוסף מנהל רשת כדי להתחיל.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {data.branches.map((branch) => (
              <TreeNode
                key={branch.id}
                label={branch.name}
                icon={<Briefcase size={20} />}
                details={
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    {/* שם המנהל של הסניף */}
                    <span style={{ color: '#64748b' }}>מנהל: {branch.manager}</span>
                    {/* תגית עלות השכר החודשית של הסניף */}
                    <span style={{
                      fontWeight: 'bold', padding: '0.25rem 0.75rem', borderRadius: '9999px', fontSize: '0.75rem',
                      background: '#dbeafe', color: '#1e40af'
                    }}>
                      עלות שכר נוכחית: ₪{branch.cost.toLocaleString()}
                    </span>
                    {/* כפתור התחזות למנהל הסניף (מוצג לכל סניף אמיתי, לא לקבוצת העצמאיים) */}
                    {branch.id !== 'independent' && (
                      <button
                        onClick={(e) => handleImpersonateBranch(e, branch.id)}
                        style={{
                          fontSize: '0.75rem', background: '#dbeafe', color: '#1d4ed8', fontWeight: 'bold',
                          padding: '0.25rem 0.75rem', borderRadius: '9999px', border: 'none', cursor: 'pointer',
                          display: 'flex', alignItems: 'center', gap: '0.25rem'
                        }}
                      >
                        היכנס כמנהל <ChevronRight size={14} />
                      </button>
                    )}
                    {/* כפתור מחיקת הסניף והעובדים שלו */}
                    <button
                      onClick={(e) => handleDeleteBranch(e, branch)}
                      style={{
                        fontSize: '0.75rem', background: '#fee2e2', color: '#b91c1c', fontWeight: 'bold',
                        padding: '0.25rem 0.75rem', borderRadius: '9999px', border: 'none', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: '0.25rem'
                      }}
                    >
                      מחיקה <Trash2 size={14} />
                    </button>
                  </div>
                }
              >
                {/* רשימת העובדים בתוך הסניף הנבחר */}
                {branch.employees.length === 0 ? (
                  <div style={{ padding: '0.75rem', fontSize: '0.875rem', color: '#64748b' }}>אין עובדים או מנהלים בסניף זה</div>
                ) : branch.employees.map((emp) => (
                  <div key={emp.id} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem',
                    background: '#f8fafc', border: '1px solid #f1f5f9', borderRadius: 'var(--radius-md)',
                    marginBottom: '0.5rem', marginRight: '1.5rem'
                  }}>
                    {/* פרטי העובד: אייקון, שם, תפקיד ומזהה */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{ padding: '0.5rem', background: '#e2e8f0', color: '#475569', borderRadius: '50%' }}>
                        <User size={16} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 'bold' }}>{emp.name}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{emp.role} | ת.ז: {emp.id}</div>
                      </div>
                    </div>

                    {/* פירוט השכר של העובד: ברוטו ועלות מעביד סופית */}
                    <div style={{ display: 'flex', gap: '1.5rem', textAlign: 'right' }}>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>שכר ברוטו</div>
                        <div style={{ fontWeight: 'bold', color: '#334155' }}>₪{emp.grossPay.toLocaleString()}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: '#3b82f6', fontWeight: 'bold' }}>עלות מעביד סופית</div>
                        <div style={{ fontWeight: 'bold', color: '#1d4ed8' }}>₪{emp.employerCost.toLocaleString()}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </TreeNode>
            ))}
          </div>
        )}
      </div>

      {/* חלון פופאפ (מודאל) לפתיחת עסק חדש והקמת מנהל סניף */}
      {showAddManagerModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="glass-panel animate-slide-up" style={{ padding: '2rem', width: '100%', maxWidth: '400px', background: 'white' }}>
            {/* כותרת והסבר במודאל הוספת המנהל */}
            <h2 style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '1rem' }}>יצירת משתמש למנהל סניף</h2>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>המנהל יוכל להתחבר מיד באמצעות כתובת האימייל שתגדיר כאן ולקבוע לעצמו סיסמה (ברישום ראשון).</p>

            {/* טופס הזנת פרטי העסק והמנהל החדש */}
            <form onSubmit={handleAddManager} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* שדה שם העסק או הרשת */}
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 'bold', marginBottom: '0.25rem' }}>שם העסק / רשת</label>
                <input
                  required
                  type="text"
                  value={newManagerData.companyName}
                  onChange={(e) => setNewManagerData({ ...newManagerData, companyName: e.target.value })}
                  style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0', outline: 'none' }}
                  placeholder="לדוגמה: קפה נגה"
                />
              </div>

              {/* שדה שם המנהל */}
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 'bold', marginBottom: '0.25rem' }}>שם המנהל</label>
                <input
                  required
                  type="text"
                  value={newManagerData.name}
                  onChange={(e) => setNewManagerData({ ...newManagerData, name: e.target.value })}
                  style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0', outline: 'none' }}
                />
              </div>

              {/* שדה כתובת האימייל של המנהל */}
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.875rem', fontWeight: 'bold', marginBottom: '0.25rem' }}>
                  <Mail size={14} /> אימייל מנהל
                </label>
                <input
                  required
                  type="email"
                  value={newManagerData.email}
                  onChange={(e) => setNewManagerData({ ...newManagerData, email: e.target.value })}
                  style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0', fontFamily: 'monospace', outline: 'none' }}
                />
              </div>

              {/* כפתורי אישור וביטול בתחתית הטופס */}
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                <button type="submit" className="btn-primary" style={{ flex: 1, background: '#ef4444', borderColor: '#ef4444' }}>הוסף מנהל</button>
                <button type="button" className="btn-secondary" style={{ flex: 1 }} onClick={() => setShowAddManagerModal(false)}>ביטול</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
