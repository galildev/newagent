// מייבאים את ריאקט וההוקים לניהול מצב וטעינת נתונים
import React, { useState, useEffect } from 'react';
// מייבאים אייקונים לממשק לוח הבקרה של המנהל
import { Users, AlertTriangle, TrendingDown, TrendingUp, Clock, Check, X, UserPlus, Fingerprint, Calendar, Settings, PieChart as PieChartIcon, DollarSign, Activity, Mail, Trash2, FileText, Upload } from 'lucide-react';
// מייבאים רכיבי גרפים מספריית recharts להצגת רווחיות משמרות
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, PieChart, Pie, Cell } from 'recharts';
// מייבאים את אלגוריתם השיבוץ האוטומטי המהיר
import { generateSchedule } from '../../utils/shiftSchedulerAlgorithm';
// מייבאים פונקציות בינה עסקית לתחזית שכר חודשית ורווחיות
import { forecastMonthlyPayroll, calculateShiftROI } from '../../utils/businessIntelligence';
// מייבאים את רכיב היועץ החכם
import SmartAdvisor from '../../components/SmartAdvisor';
// מייבאים את כל פונקציות השירות של פיירבייס לניהול עובדים, משמרות, הכנסות ובקשות
import { getAllEmployees, getEmployeesByBusiness, getBusinessById, addEmployee, updateEmployee, removeEmployee, addEmployeeDocument, removeEmployeeDocument, getAllShifts, addRevenue, getAllRevenues, removeShift, updateShift, getLeaveRequests, updateLeaveRequestStatus, addShift, getPensionRequests, updatePensionRequestStatus } from '../../services/firebaseService';
// מייבאים את קונטקסט המשתמש המחובר
import { useAppContext } from '../../context/AppContext';

// פונקציית עזר שמחזירה תיאור בעברית לפי סוג ההעסקה של העובד
function getEmploymentTypeLabel(employmentType) {
  if (employmentType === 'global_full') return 'משרה מלאה';
  if (employmentType === 'global_part') return 'חצי משרה';
  if (employmentType === 'temporary') return 'עובד זמני';
  if (employmentType === 'global') return 'גלובלי';
  return 'שעתי';
}

// פונקציית עזר שמחשבת את סך ההכנסות עבור סוג משמרת מסוים, או מחזירה ערך ברירת מחדל
function getRevenueForShiftType(revenuesList, shiftType, fallbackAmount) {
  let total = 0;
  for (let i = 0; i < revenuesList.length; i++) {
    if (revenuesList[i].shiftType === shiftType) {
      total += revenuesList[i].amount;
    }
  }
  if (total > 0) {
    return total;
  }
  return fallbackAmount;
}

// קומפוננטת לוח הבקרה הראשי של המנהל
export default function ManagerDashboard() {
  // שולפים את פרטי המנהל המחובר מהקונטקסט
  const { currentUser } = useAppContext();
  // רשימת עובדי הסניף
  const [employees, setEmployees] = useState([]);
  // רשימת הכנסות הקופה
  const [revenues, setRevenues] = useState([]);
  // רשימת בקשות חופשה ומחלה שממתינות לאישור
  const [leaveRequests, setLeaveRequests] = useState([]);
  // רשימת בקשות פתיחת קרן פנסיה שממתינות לאישור
  const [pensionRequests, setPensionRequests] = useState([]);
  // שם הסניף או העסק שמוצג בכותרת
  const [businessName, setBusinessName] = useState('סניף ראשי');
  // יעד הכנסות חודשי שהמנכ"ל הגדיר לסניף
  const [revenueTarget, setRevenueTarget] = useState(0);

  // מצבי פתיחה וסגירה של החלונות הקופצים (הוספה, עריכה ופרופיל עובד)
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);

  // נתוני הטופס להקמת עובד חדש
  const [newEmpData, setNewEmpData] = useState({
    name: '',
    email: '',
    baseRate: '',
    employmentType: 'hourly',
    role: 'מלצר',
    isTipEligible: true,
    startDate: new Date().toISOString().split('T')[0],
    hasStudyFund: false,
    hasExistingPension: false,
    taxCreditPoints: 2.25,
    hasResidenceCertificate: false
  });
  // נתוני העובד שנמצא כרגע בעריכה
  const [editingEmpData, setEditingEmpData] = useState(null);
  // העובד שנבחר לצפייה בתיק האישי שלו
  const [selectedProfileEmp, setSelectedProfileEmp] = useState(null);
  // היסטוריית המשמרות של העובד שנבחר בפרופיל
  const [profileShifts, setProfileShifts] = useState([]);
  // תוצאת חישוב השכר החודשי של העובד שנבחר בפרופיל
  const [profileCalcResult, setProfileCalcResult] = useState(null);
  // תוצאת השיבוץ האוטומטי המהיר
  const [scheduleResult, setScheduleResult] = useState(null);

  // טוענים את כל העובדים, ההכנסות והבקשות הממתינות של הסניף מהענן
  useEffect(() => {
    async function loadData() {
      // אם אין משתמש מחובר לא מבצעים טעינה
      if (!currentUser) return;
      try {
        // אם למנהל משויך סניף מסוים, מושכים רק את העובדים ופרטי הסניף שלו
        if (currentUser.businessId) {
          const empList = await getEmployeesByBusiness(currentUser.businessId);
          if (empList.length > 0) {
            const nonCeoEmps = empList.filter(e => e.role !== 'ceo');
            setEmployees(nonCeoEmps);
          }

          // טוענים את שם הסניף ויעד ההכנסות שלו
          const businessInfo = await getBusinessById(currentUser.businessId);
          if (businessInfo) {
            setBusinessName(businessInfo.name);
            setRevenueTarget(Number(businessInfo.revenueTarget) || 0);
          }
        } else {
          // אחרת מושכים את כל העובדים במערכת (למעט המנכ"ל)
          const empList = await getAllEmployees();
          if (empList.length > 0) {
            const nonCeoEmps = empList.filter(e => e.role !== 'ceo');
            setEmployees(nonCeoEmps);
          }
        }

        // טוענים את רשימת ההכנסות לחישוב רווחיות ויעדים
        const revList = await getAllRevenues();
        if (revList.length > 0) {
          setRevenues(revList);
        }

        // טוענים בקשות היעדרות ומסננים רק את אלו שממתינות לאישור
        const leaves = await getLeaveRequests();
        setLeaveRequests(leaves.filter(l => l.status === 'pending'));

        // טוענים בקשות פנסיה ומסננים רק את הממתינות לאישור
        const pensions = await getPensionRequests();
        setPensionRequests(pensions.filter(p => p.status === 'pending'));
      } catch (err) {
        // מדפיסים שגיאה אם הייתה בעיה במשיכת הנתונים
        console.error('Failed to load data from Firestore', err);
      }
    }
    // מפעילים את טעינת הנתונים בכל שינוי של המשתמש המחובר
    loadData();
  }, [currentUser]);

  // פתיחת חלון הפרופיל של עובד וטעינת המשמרות ואומדן השכר החודשי שלו
  const openEmployeeProfile = async (emp) => {
    // מגדירים את העובד הנבחר ומאפסים נתונים ישנים לפני הטעינה
    setSelectedProfileEmp(emp);
    setProfileShifts([]);
    setProfileCalcResult(null);
    setShowProfileModal(true);

    try {
      // שולפים את כל המשמרות ומסננים את אלו ששייכות לעובד הזה
      const allShifts = await getAllShifts();
      const empShifts = allShifts.filter(s => s.employeeEmail === emp.email || s.employeeId === emp.id);
      // ממיינים מהמשמרת הכי חדשה לישנה
      empShifts.sort((a, b) => new Date(b.start) - new Date(a.start));

      // שומרים את המשמרות להצגה בטבלת ההיסטוריה
      setProfileShifts(empShifts);

      // מסננים רק משמרות מהחודש והשנה הנוכחיים לחישוב השכר החודשי
      const currentMonth = new Date().getMonth();
      const currentYear = new Date().getFullYear();
      const thisMonthShifts = empShifts.filter(s => {
        const d = new Date(s.start);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
      });

      // טוענים את מודול חישוב השכר ומחשבים את אומדן השכר החודשי לעובד
      import('../../utils/salaryCalculator').then(module => {
        const creditPoints = emp.taxCreditPoints || 2.25;
        const result = module.calculateMonthly(thisMonthShifts, emp.baseRate, true, creditPoints, emp.employmentType, emp);
        setProfileCalcResult(result);
      });
    } catch (err) {
      // מדפיסים שגיאה אם טעינת המשמרות נכשלה
      console.error(err);
    }
  };

  // אישור או דחייה של בקשת חופשה או מחלה של עובד
  const handleLeaveAction = async (reqId, status, req) => {
    // אם המנהל דוחה בקשה, מבקשים אישור נוסף לפני הפעולה
    if (status === 'rejected') {
      const confirm = window.confirm('האם אתה בטוח שברצונך לדחות את הבקשה?');
      if (!confirm) return;
    }

    try {
      // מעדכנים את סטטוס הבקשה בפיירבייס
      await updateLeaveRequestStatus(reqId, status);

      // אם הבקשה אושרה, מוסיפים אוטומטית משמרת היעדרות של 8 שעות בלוח
      if (status === 'approved') {
        const dateStr = req.date;
        const startISO = new Date(`${dateStr}T08:00:00`).toISOString();
        const endISO = new Date(`${dateStr}T16:00:00`).toISOString();
        const leaveLabel = req.type === 'vacation' ? 'יום חופש' : 'יום מחלה';
        const leaveColor = req.type === 'vacation' ? '#d97706' : '#be185d';

        await addShift({
          employeeEmail: req.employeeEmail,
          start: startISO,
          end: endISO,
          shiftName: leaveLabel,
          isLeave: true,
          leaveType: req.type,
          status: 'approved',
          color: leaveColor
        });
      }

      // מסירים את הבקשה שטופלה מרשימת הבקשות הממתינות
      setLeaveRequests(prev => prev.filter(r => r.id !== reqId));
      // מציגים הודעה למנהל על סיום הטיפול
      const statusText = status === 'approved' ? 'אושרה' : 'נדחתה';
      alert(`הבקשה ${statusText}`);
    } catch (err) {
      // מדווחים במקרה של שגיאה
      console.error(err);
      alert('שגיאה בעדכון הבקשה');
    }
  };

  // אישור או דחייה של בקשת עובד לפתיחת קרן פנסיה
  const handlePensionAction = async (reqId, status, req) => {
    try {
      // מעדכנים את סטטוס הבקשה בענן
      await updatePensionRequestStatus(reqId, status);

      // אם אושר, מפעילים את הפנסיה בכרטיס העובד בענן ובסטייט המקומי
      if (status === 'approved') {
        await updateEmployee(req.employeeEmail, {
          pensionActive: true,
          pensionFundName: req.selectedFund,
          hasExistingPension: true
        });
        // מעדכנים את העובד ברשימה המקומית כדי שהשינוי ישתקף מיד
        setEmployees(prev => prev.map(e => {
          if (e.email === req.employeeEmail) {
            return { ...e, pensionActive: true, pensionFundName: req.selectedFund, hasExistingPension: true };
          }
          return e;
        }));
      }

      // מסירים את הבקשה מהממתינות ומודיעים למנהל
      setPensionRequests(prev => prev.filter(r => r.id !== reqId));
      const msg = status === 'approved' ? 'אושרה - קרן הפנסיה הופעלה לעובד' : 'נדחתה';
      alert(`בקשת הפנסיה ${msg}`);
    } catch (err) {
      // מטפלים בשגיאה
      console.error(err);
      alert('שגיאה בעדכון הבקשה');
    }
  };

  // עריכת שעות התחלה וסיום של משמרת קיימת דרך חלון הזנה מהיר
  const handleEditShift = async (shiftId, currentStart, currentEnd) => {
    // מכינים את השעות הקיימות כברירת מחדל בחלונות ההזנה
    const startStr = new Date(currentStart).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
    const endStr = currentEnd ? new Date(currentEnd).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) : '';

    // מבקשים מהמנהל שעת התחלה חדשה
    const newStartStr = window.prompt('הכנס שעת התחלה חדשה (HH:MM):', startStr);
    if (!newStartStr) return;
    // מבקשים מהמנהל שעת סיום חדשה
    const newEndStr = window.prompt('הכנס שעת סיום חדשה (HH:MM):', endStr);
    if (!newEndStr) return;

    // שומרים על אותו תאריך ובונים מחדש את זמני ההתחלה והסיום
    const dateStr = new Date(currentStart).toLocaleDateString('en-CA');
    const newStartISO = new Date(`${dateStr}T${newStartStr}:00`).toISOString();
    const newEndISO = new Date(`${dateStr}T${newEndStr}:00`).toISOString();

    try {
      // מעדכנים את המשמרת בענן ומרעננים את טבלת המשמרות בפרופיל
      await updateShift(shiftId, { start: newStartISO, end: newEndISO });
      refreshProfileShifts();
    } catch (err) {
      alert('שגיאה בעדכון המשמרת');
    }
  };

  // אישור משמרת שהוזנה בדיעבד ומסומנת כממתינה לאישור
  const handleApproveShift = async (shiftId) => {
    if (!window.confirm('האם לאשר משמרת זו (שהוזנה בדיעבד)?')) return;
    try {
      // מעדכנים סטטוס למאושר ומנקים את סיבת החריגה
      await updateShift(shiftId, { status: 'approved', flagReason: '' });
      refreshProfileShifts();
    } catch (err) {
      alert('שגיאה באישור המשמרת');
    }
  };

  // מחיקת משמרת של עובד לצמיתות אחרי אישור
  const handleDeleteShift = async (shiftId) => {
    if (!window.confirm('האם אתה בטוח שברצונך למחוק משמרת זו? (הפעולה בלתי הפיכה)')) return;

    try {
      // מוחקים את המשמרת מפיירבייס ומרעננים את הנתונים בפרופיל
      await removeShift(shiftId);
      refreshProfileShifts();
    } catch (err) {
      console.error(err);
      alert('שגיאה במחיקת המשמרת');
    }
  };

  // רענון משמרות העובד וחישוב מחדש של השכר החודשי בתוך חלון הפרופיל
  const refreshProfileShifts = async () => {
    try {
      // מושכים את כל המשמרות ומסננים לפי העובד הפתוח כרגע
      const allShifts = await getAllShifts();
      const empShifts = allShifts.filter(s => s.employeeEmail === selectedProfileEmp.email || s.employeeId === selectedProfileEmp.id);
      empShifts.sort((a, b) => new Date(b.start) - new Date(a.start));

      // מעדכנים את רשימת המשמרות בפרופיל
      setProfileShifts(empShifts);

      // מסננים משמרות מאושרות שהסתיימו בחודש הנוכחי לצורך חישוב השכר
      const currentMonth = new Date().getMonth();
      const currentYear = new Date().getFullYear();
      const thisMonthShifts = empShifts.filter(s => {
        const d = new Date(s.start);
        const isThisMonth = d.getMonth() === currentMonth && d.getFullYear() === currentYear;
        const isCompletedAndApproved = s.end && !s.isActive && s.status !== 'pending_approval';
        return isThisMonth && isCompletedAndApproved;
      });

      // מחשבים מחדש את השכר החודשי של העובד
      import('../../utils/salaryCalculator').then(module => {
        const result = module.calculateMonthly(thisMonthShifts, selectedProfileEmp.baseRate, true, 2.25, selectedProfileEmp.employmentType);
        setProfileCalcResult(result);
      });
    } catch (e) {
      console.error(e);
    }
  };

  // הוספת עובד חדש למערכת ושמירתו בענן
  const handleAddEmployee = async (e) => {
    // מונעים רענון עמוד בשליחת הטופס
    e.preventDefault();
    // בונים את אובייקט העובד החדש עם כל השדות וברירות המחדל
    const newEmp = {
      email: newEmpData.email.toLowerCase(),
      name: newEmpData.name,
      baseRate: parseFloat(newEmpData.baseRate) || 40,
      employmentType: newEmpData.employmentType,
      role: newEmpData.role || 'מלצר',
      isTipEligible: newEmpData.isTipEligible,
      startDate: newEmpData.startDate,
      hasStudyFund: newEmpData.hasStudyFund || false,
      hasExistingPension: newEmpData.hasExistingPension || false,
      taxCreditPoints: parseFloat(newEmpData.taxCreditPoints) || 2.25,
      hasResidenceCertificate: newEmpData.hasResidenceCertificate || false,
      active: true,
      availability: ['shift_1', 'shift_2', 'shift_3', 'shift_4', 'shift_5'],
      businessId: currentUser && currentUser.businessId ? currentUser.businessId : null
    };
    try {
      // מוסיפים את העובד לפיירבייס
      const added = await addEmployee(newEmp);
      // מוסיפים לרשימת העובדים בסטייט המקומי
      setEmployees(prev => [...prev, added]);
      // סוגרים את החלון ומאפסים את שדות הטופס
      setShowAddModal(false);
      setNewEmpData({ name: '', email: '', baseRate: '', employmentType: 'hourly' });
    } catch (err) {
      console.error(err);
      alert('שגיאה בשמירת עובד לענן.');
    }
  };

  // שמירת שינויים בעריכת פרטי עובד קיים
  const handleEditEmployee = async (e) => {
    // מונעים רענון דף
    e.preventDefault();
    try {
      // מרכזים את כל השדות המעודכנים של העובד
      const updates = {
        name: editingEmpData.name,
        baseRate: parseFloat(editingEmpData.baseRate) || 40,
        employmentType: editingEmpData.employmentType,
        role: editingEmpData.role || 'כללי',
        isTipEligible: editingEmpData.isTipEligible || false,
        rating: parseInt(editingEmpData.rating) || 5,
        startDate: editingEmpData.startDate || '',
        hasStudyFund: editingEmpData.hasStudyFund || false,
        hasExistingPension: editingEmpData.hasExistingPension || false,
        taxCreditPoints: parseFloat(editingEmpData.taxCreditPoints) || 2.25,
        hasResidenceCertificate: editingEmpData.hasResidenceCertificate || false,
        pensionFundName: editingEmpData.pensionFundName || '',
        pensionActive: editingEmpData.pensionActive || false
      };
      // שומרים את העדכון בפיירבייס לפי האימייל של העובד
      await updateEmployee(editingEmpData.email, updates);
      // מעדכנים את העובד גם ברשימה המקומית
      setEmployees(employees.map(emp => {
        if (emp.email === editingEmpData.email) {
          return { ...emp, ...updates };
        }
        return emp;
      }));
      // סוגרים את חלון העריכה ומנקים את הבחירה
      setShowEditModal(false);
      setEditingEmpData(null);
    } catch (err) {
      console.error(err);
      alert('שגיאה בעדכון עובד.');
    }
  };

  // מחיקת עובד לצמיתות מהמערכת
  const handleDeleteEmployee = async (email) => {
    if (window.confirm('האם אתה בטוח שברצונך למחוק עובד זה לצמיתות? פעולה זו תסיר את העובד מהמערכת.')) {
      try {
        // מוחקים מפיירבייס ומסירים מהרשימה המקומית
        await removeEmployee(email);
        setEmployees(employees.filter(emp => emp.email !== email));
        setShowEditModal(false);
        setEditingEmpData(null);
      } catch (err) {
        console.error(err);
        alert('שגיאה במחיקת עובד.');
      }
    }
  };

  // העלאת מסמך (טופס 101, אישור תושב וכו') לתיק האישי של העובד
  const handleUploadDocument = async (e) => {
    // לוקחים את הקובץ שנבחר מהקלט
    const file = e.target.files[0];
    if (!file) return;

    // ממירים את הקובץ ל-Base64 כדי לשמור אותו ישירות במסמך העובד בפיירסטור
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64data = reader.result;
      // יוצרים אובייקט מסמך חדש עם מזהה ייחודי ותאריך יצירה
      const newDoc = {
        id: Date.now().toString(),
        name: file.name,
        type: file.type,
        data: base64data,
        createdAt: new Date().toISOString()
      };

      try {
        // שומרים את המסמך תחת העובד בענן
        await addEmployeeDocument(selectedProfileEmp.email, newDoc);
        // מעדכנים את העובד הפתוח בחלון ואת רשימת העובדים הכללית
        const updatedEmp = { ...selectedProfileEmp };
        updatedEmp.documents = [...(updatedEmp.documents || []), newDoc];
        setSelectedProfileEmp(updatedEmp);
        setEmployees(employees.map(emp => (emp.email === updatedEmp.email ? updatedEmp : emp)));
      } catch (err) {
        console.error('Error uploading document:', err);
        alert('שגיאה בהעלאת המסמך.');
      }
    };
    // מתחילים קריאה של הקובץ כ-Data URL
    reader.readAsDataURL(file);
  };

  // מחיקת מסמך מהתיק האישי של העובד
  const handleDeleteDocument = async (docId) => {
    if (!window.confirm('האם למחוק מסמך זה?')) return;
    try {
      // מוחקים מהענן ומעדכנים את הסטייט המקומי
      await removeEmployeeDocument(selectedProfileEmp.email, docId);
      const updatedEmp = { ...selectedProfileEmp };
      updatedEmp.documents = updatedEmp.documents.filter(d => d.id !== docId);
      setSelectedProfileEmp(updatedEmp);
      setEmployees(employees.map(emp => (emp.email === updatedEmp.email ? updatedEmp : emp)));
    } catch (err) {
      console.error(err);
      alert('שגיאה במחיקת מסמך.');
    }
  };

  // הפעלת הדמיית שיבוץ אוטומטי חכם מהירה ישירות מלוח הבקרה
  const handleAutoSchedule = () => {
    // מוודאים שיש עובדים לפני הרצת האלגוריתם
    if (employees.length === 0) {
      alert('לא ניתן להריץ שיבוץ חכם - המערכת לא זיהתה עובדים פעילים. אנא הוסף עובדים קודם.');
      return;
    }

    // משמרות לדוגמה להדגמת מנוע השיבוץ החוקי
    const mockShifts = [
      { id: 'shift_1', start: '2026-07-05T08:00:00', end: '2026-07-05T16:00:00', label: 'ראשון בוקר' },
      { id: 'shift_2', start: '2026-07-05T16:00:00', end: '2026-07-05T23:00:00', label: 'ראשון ערב' },
      { id: 'shift_3', start: '2026-07-06T23:00:00', end: '2026-07-07T07:00:00', label: 'שני לילה' },
      { id: 'shift_4', start: '2026-07-07T08:00:00', end: '2026-07-07T16:00:00', label: 'שלישי בוקר' },
      { id: 'shift_5', start: '2026-07-10T19:00:00', end: '2026-07-11T03:00:00', label: 'שישי לילה (שבת)' }
    ];

    // מוודאים שלכל עובד יש מערך זמינות כדי שהאלגוריתם יוכל לשבץ אותו
    const empsWithAvail = employees.map(emp => ({
      ...emp,
      availability: emp.availability || ['shift_1', 'shift_2', 'shift_3', 'shift_4', 'shift_5']
    }));

    // מריצים את אלגוריתם השיבוץ ושומרים את התוצאה להצגה
    const result = generateSchedule(mockShifts, empsWithAvail);
    setScheduleResult(result);
  };

  // נתוני משמרות לדוגמה לחישוב תחזית עלות שכר לסוף החודש
  const currentMonthShifts = [
    { start: '2026-06-01T08:00', end: '2026-06-01T17:00' },
    { start: '2026-06-02T08:00', end: '2026-06-02T17:00' },
    { start: '2026-06-03T14:00', end: '2026-06-03T23:00' },
    { start: '2026-06-04T08:00', end: '2026-06-04T20:00' }
  ];

  // מחשבים תחזית הוצאות שכר חודשית
  const forecast = forecastMonthlyPayroll(currentMonthShifts, 40);

  // נתוני פילוח עלויות שכר לתצוגה סטטיסטית
  const costDistribution = [
    { name: 'שכר יסוד', value: 85000, color: '#3b82f6' },
    { name: 'שעות נוספות (125%)', value: 15000, color: '#f59e0b' },
    { name: 'שעות שבת/חג (150%)', value: 22000, color: '#ef4444' },
    { name: 'הפרשות סוציאליות', value: 25000, color: '#10b981' }
  ];

  // גרף שמציג את ההכנסות מול הוצאות השכר לפי סוג משמרת
  const shiftRoiData = [
    { name: 'יום שלם', revenue: getRevenueForShiftType(revenues, 'יום שלם', 35000), cost: 20000 },
    { name: 'בוקר', revenue: getRevenueForShiftType(revenues, 'בוקר', 15000), cost: 8000 },
    { name: 'ערב', revenue: getRevenueForShiftType(revenues, 'ערב', 12000), cost: 9500 },
    { name: 'לילה', revenue: getRevenueForShiftType(revenues, 'לילה', 6000), cost: 7200 },
    { name: 'שבת', revenue: getRevenueForShiftType(revenues, 'שבת', 20000), cost: 18000 }
  ];

  // מחשבים את סך ההכנסות של החודש הנוכחי פעם אחת עבור מד יעד ההכנסות
  const nowDate = new Date();
  let currentMonthRevenueTotal = 0;
  for (let i = 0; i < revenues.length; i++) {
    const rev = revenues[i];
    const revDate = new Date(rev.date || rev.createdAt);
    if (revDate.getMonth() === nowDate.getMonth() && revDate.getFullYear() === nowDate.getFullYear()) {
      currentMonthRevenueTotal += Number(rev.amount) || 0;
    }
  }

  // מחשבים את אחוז העמידה ביעד ההכנסות החודשי ורוחב פס ההתקדמות (עד 100%)
  let revenueTargetPercent = 0;
  if (revenueTarget > 0) {
    revenueTargetPercent = Math.round((currentMonthRevenueTotal / revenueTarget) * 100);
  }
  const revenueProgressWidth = Math.min(100, revenueTargetPercent);

  // מסננים את רשימת הצוות כך שלא יופיעו בה מנהלים או מנכ"לים
  const teamEmployees = employees.filter(emp => emp.role !== 'manager' && emp.role !== 'ceo');

  return (
    <div className="animate-slide-up">
      {/* כותרת לוח הבקרה וכפתורי הפעולות המהירות (שיבוץ והוספת עובד) */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-2">סקירה ניהולית - מרחב אישי</h1>
          <p className="text-secondary">{businessName} | {employees.length} עובדים פעילים</p>
        </div>
        {/* כפתורי שיבוץ אוטומטי מהיר והוספת עובד חדש */}
        <div className="flex gap-4">
          <button className="btn-secondary flex items-center gap-2" onClick={handleAutoSchedule} style={{ background: 'var(--accent-primary)', color: 'white' }}>
            <Calendar size={18} /> שיבוץ אוטומטי חכם (AI Scheduler)
          </button>
          <button className="btn-primary flex items-center gap-2" onClick={() => setShowAddModal(true)}>
            <UserPlus size={18} /> הוסף עובד
          </button>
        </div>
      </div>

      {/* כרטיס התקדמות מול יעד ההכנסות החודשי (מוצג רק אם המנכ"ל הגדיר יעד) */}
      {revenueTarget > 0 && (
        <div className="glass-panel p-6 mb-8 border-t-4 border-purple-500">
          {/* כותרת הכרטיס ואייקון דולר */}
          <div className="flex justify-between items-start mb-2">
            <h2 className="text-xl font-bold">יעד הכנסות חודשי (הוגדר ע"י המנכ"ל)</h2>
            <div className="bg-purple-100 text-purple-600 p-2 rounded-full"><DollarSign size={20} /></div>
          </div>
          {/* סכום ההכנסות שהושג מול היעד החודשי */}
          <div className="flex justify-between items-end mb-2">
            <div>
              <p className="text-3xl font-bold text-purple-600">₪{currentMonthRevenueTotal.toLocaleString()}</p>
              <p className="text-sm text-gray-500">הכנסות החודש הנוכחי</p>
            </div>
            <div className="text-right">
              <p className="text-xl font-bold text-gray-700">₪{revenueTarget.toLocaleString()}</p>
              <p className="text-sm text-gray-500">יעד חודשי</p>
            </div>
          </div>
          {/* פס התקדמות ויזואלי ליעד ההכנסות */}
          <div className="w-full bg-gray-200 rounded-full h-4 mb-1">
            <div
              className="bg-purple-500 h-4 rounded-full transition-all duration-1000"
              style={{ width: `${revenueProgressWidth}%` }}
            ></div>
          </div>
          {/* טקסט אחוז ההתקדמות שהושג */}
          <p className="text-xs text-gray-500 text-left">{revenueTargetPercent}% הושגו</p>
        </div>
      )}

      {/* פריסת העמוד הראשית: רשימת הצוות מימין, בקשות וגרפים משמאל */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem' }}>

        {/* כרטיס רשימת עובדי הצוות */}
        <div className="glass-panel" style={{ padding: '2rem' }}>
          {/* כותרת אזור ניהול הצוות */}
          <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
            <Users className="text-secondary" /> ניהול צוות (גישה למערכת)
          </h2>

          {/* רשימת כרטיסי העובדים - לחיצה פותחת את התיק האישי */}
          <div className="flex-col gap-3">
            {teamEmployees.map(emp => {
              // קובעים האם להציג תעריף לחודש או לשעה
              const rateUnit = emp.employmentType && emp.employmentType.startsWith('global') ? 'חודש' : 'שעה';
              // תווית סוג ההעסקה בעברית
              const empTypeLabel = getEmploymentTypeLabel(emp.employmentType);

              return (
                <div
                  key={emp.id}
                  style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', border: '1px solid var(--border-glass)', borderRadius: 'var(--radius-md)', background: 'white', cursor: 'pointer', transition: 'all 0.2s' }}
                  className="hover:shadow-md hover:border-blue-200"
                  onClick={() => openEmployeeProfile(emp)}
                >
                  {/* צד ימין: אווטר, שם, תגיות ותפקיד */}
                  <div className="flex items-center gap-3">
                    <div style={{ width: 48, height: 48, borderRadius: '12px', background: 'var(--accent-secondary)', color: 'var(--accent-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Users size={24} />
                    </div>
                    <div>
                      <div className="font-bold flex items-center gap-2">
                        {emp.name}
                        {/* תגית זכאות לטיפים */}
                        {emp.isTipEligible && <span className="text-[10px] bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full">טיפים</span>}
                        {/* אזהרה אם לא צורף אישור תושב */}
                        {!emp.hasResidenceCertificate && <span className="text-[10px] bg-red-100 text-red-600 px-2 py-0.5 rounded-full">⚠ לא צורף אישור תושב</span>}
                      </div>
                      <div className="text-xs text-secondary font-mono">{emp.role || 'כללי'} • {empTypeLabel}</div>
                    </div>
                  </div>
                  {/* צד שמאל: שכר יסוד וכפתור הגדרות לעריכת העובד */}
                  <div style={{ textAlign: 'left', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div>
                      <div className="font-bold text-gradient-green text-lg">₪{emp.baseRate}/{rateUnit}</div>
                      <div className="text-xs text-secondary">שכר יסוד (מוגן)</div>
                    </div>
                    <button
                      onClick={(e) => { e.stopPropagation(); setEditingEmpData(emp); setShowEditModal(true); }}
                      className="p-2 text-gray-400 hover:text-blue-500 hover:bg-blue-50 rounded-full transition-colors"
                    >
                      <Settings size={18} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* עמודה צדדית: בקשות לאישור, תוצאות שיבוץ, תחזית שכר וגרף רווחיות */}
        <div className="flex-col gap-4">

          {/* כרטיס בקשות היעדרות (חופש ומחלה) שממתינות לאישור מנהל */}
          {leaveRequests.length > 0 && (
            <div className="glass-panel" style={{ padding: '1.5rem', border: '2px solid #fecaca', background: '#fff1f2' }}>
              <h2 className="text-lg font-bold mb-3 flex items-center gap-2 text-red-600">
                <AlertTriangle size={20} /> בקשות היעדרות ממתינות ({leaveRequests.length})
              </h2>
              <div className="flex-col gap-3">
                {leaveRequests.map(req => {
                  // קובעים צבע וכיתוב לפי סוג ההיעדרות (חופש או מחלה)
                  const isVacation = req.type === 'vacation';
                  const reqColor = isVacation ? '#d97706' : '#be185d';
                  const reqTitle = isVacation ? 'בקשת חופש' : 'דיווח מחלה';

                  return (
                    <div key={req.id} style={{ background: 'white', padding: '1rem', borderRadius: '12px', border: '1px solid #fecdd3', boxShadow: '0 2px 8px rgba(225,29,72,0.05)' }}>
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <div className="font-bold text-gray-800">{req.employeeName}</div>
                          <div className="text-sm font-bold" style={{ color: reqColor }}>
                            {reqTitle} - {new Date(req.date).toLocaleDateString('he-IL')}
                          </div>
                        </div>
                      </div>
                      {/* הערת העובד אם צורפה לבקשה */}
                      {req.note && <div className="text-xs text-gray-500 mb-2 p-2 bg-gray-50 rounded">"{req.note}"</div>}
                      {/* קישור לאישור רפואי אם הועלה */}
                      {req.document && (
                        <div className="mb-3">
                          <a href={req.document} target="_blank" rel="noreferrer" className="text-xs text-blue-600 font-bold underline flex items-center gap-1">
                            <FileText size={14} /> צפה באישור הרפואי
                          </a>
                        </div>
                      )}
                      {/* כפתורי אישור ודחייה */}
                      <div className="flex gap-2">
                        <button onClick={() => handleLeaveAction(req.id, 'approved', req)} className="flex-1 bg-green-500 text-white font-bold rounded-lg py-1.5 text-sm hover:bg-green-600 flex justify-center items-center gap-1 transition-colors">
                          <Check size={16} /> אשר
                        </button>
                        <button onClick={() => handleLeaveAction(req.id, 'rejected', req)} className="flex-1 bg-red-100 text-red-600 font-bold rounded-lg py-1.5 text-sm hover:bg-red-200 flex justify-center items-center gap-1 transition-colors">
                          <X size={16} /> דחה
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* כרטיס בקשות פתיחת קרן פנסיה שממתינות לאישור */}
          {pensionRequests.length > 0 && (
            <div className="glass-panel" style={{ padding: '1.5rem', border: '2px solid #c4b5fd', background: '#f5f3ff' }}>
              <h2 className="text-lg font-bold mb-3 flex items-center gap-2 text-purple-700">
                <AlertTriangle size={20} /> בקשות פתיחת קרן פנסיה ({pensionRequests.length})
              </h2>
              <div className="flex-col gap-3">
                {pensionRequests.map(req => (
                  <div key={req.id} style={{ background: 'white', padding: '1rem', borderRadius: '12px', border: '1px solid #ddd6fe', boxShadow: '0 2px 8px rgba(139,92,246,0.05)' }}>
                    <div className="font-bold text-gray-800">{req.employeeName}</div>
                    <div className="text-sm text-purple-700 font-bold mb-1">
                      בחר בקרן: {req.selectedFund}
                    </div>
                    <div className="text-xs text-gray-500 mb-2">
                      עובד מאז: {req.startDate ? new Date(req.startDate).toLocaleDateString('he-IL') : 'לא ידוע'} • ותק: {req.seniority || '?'} חודשים
                    </div>
                    {/* כפתורי אישור ודחייה לבקשת הפנסיה */}
                    <div className="flex gap-2">
                      <button onClick={() => handlePensionAction(req.id, 'approved', req)} className="flex-1 bg-green-500 text-white font-bold rounded-lg py-1.5 text-sm hover:bg-green-600 flex justify-center items-center gap-1 transition-colors">
                        <Check size={16} /> אשר ופתח קרן
                      </button>
                      <button onClick={() => handlePensionAction(req.id, 'rejected', req)} className="flex-1 bg-red-100 text-red-600 font-bold rounded-lg py-1.5 text-sm hover:bg-red-200 flex justify-center items-center gap-1 transition-colors">
                        <X size={16} /> דחה
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* כרטיס תוצאות השיבוץ האוטומטי המהיר (מוצג אחרי לחיצה על כפתור השיבוץ) */}
          {scheduleResult && (
            <div className="glass-panel" style={{ padding: '2rem', border: '2px solid var(--accent-primary)' }}>
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-gradient-blue">
                <Settings className="animate-spin-slow" /> תוצאות שיבוץ אוטומטי
              </h2>

              {/* רשימת המשמרות ששובצו בהצלחה */}
              <h3 className="font-bold mb-2 text-sm">משמרות ששובצו ({scheduleResult.scheduledShifts.length}):</h3>
              <div className="flex-col gap-2 mb-4">
                {scheduleResult.scheduledShifts.map(s => (
                  <div key={s.id} className="text-sm p-2 bg-gray-50 rounded border">
                    <span className="font-bold">{s.label}</span> ➔ שובץ: <span className="text-blue-600 font-bold">{s.employeeName}</span>
                  </div>
                ))}
              </div>

              {/* רשימת משמרות שלא נמצא להן שיבוץ חוקי */}
              {scheduleResult.unassignedShifts.length > 0 && (
                <>
                  <h3 className="font-bold mb-2 text-sm text-red-500">משמרות ללא שיבוץ חוקי ({scheduleResult.unassignedShifts.length}):</h3>
                  <div className="flex-col gap-2 mb-4">
                    {scheduleResult.unassignedShifts.map(s => (
                      <div key={s.id} className="text-sm p-2 bg-red-50 rounded border border-red-200">
                        <span className="font-bold">{s.label}</span> ➔ לא נמצא עובד (אילוצי חוק או זמינות)
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* כרטיס תחזית תקציב שכר לסוף החודש */}
          {forecast && (
            <div className="glass-panel" style={{ padding: '2rem', border: '2px solid var(--accent-tertiary)', background: 'linear-gradient(to bottom right, #ffffff, #f5f3ff)' }}>
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2 text-gradient-purple">
                <TrendingUp /> AI Budget Forecaster
              </h2>
              <p className="text-sm text-secondary mb-4">המערכת מזהה קצב עבודה מהיר. הנה תחזית לסוף החודש הנוכחי:</p>

              {/* שתי קוביות: הוצאה עד היום ותחזית לסוף החודש */}
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="bg-white p-3 rounded-lg shadow-sm border border-purple-100">
                  <div className="text-xs text-secondary mb-1">הוצאה עד היום</div>
                  <div className="font-bold text-lg">₪{parseFloat(forecast.currentEmployerCost).toLocaleString()}</div>
                </div>
                <div className="bg-white p-3 rounded-lg shadow-sm border border-purple-100">
                  <div className="text-xs text-purple-600 font-bold mb-1">תחזית תקציב לסוף החודש</div>
                  <div className="font-bold text-xl text-purple-700">₪{parseFloat(forecast.forecastedEmployerCost).toLocaleString()}</div>
                </div>
              </div>

              {/* המלצה קצרה לחיסכון בתקציב */}
              <div className="text-xs p-2 bg-purple-100 text-purple-800 rounded flex items-center gap-2 font-bold">
                <Activity size={14} /> המלצת AI: צמצם משמרות לילה בסוף השבוע הקרוב כדי לא לחרוג מ-150,000₪.
              </div>
            </div>
          )}

          {/* כרטיס גרף ניתוח רווחיות משמרות - הכנסות מול עלות שכר מעביד */}
          <div className="glass-panel" style={{ padding: '1.5rem', marginBottom: '2rem' }}>
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold flex items-center gap-2">
                <PieChartIcon className="text-accent-primary" /> ניתוח רווחיות משמרות (ROI)
              </h2>
            </div>
            {/* אזור גרף העמודות ההשוואתי */}
            <div style={{ height: '300px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={shiftRoiData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis />
                  <Tooltip formatter={(value) => `₪${value.toLocaleString()}`} />
                  <Legend />
                  <Bar dataKey="revenue" name="הכנסות משוערות" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="cost" name="עלות שכר מעביד" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            {/* תובנת אזהרה על משמרות לילה לא רווחיות */}
            <p className="text-xs text-red-500 font-bold text-center mt-2 flex items-center justify-center gap-1">
              <AlertTriangle size={14} /> שים לב: משמרות הלילה מייצרות הפסד תפעולי (העלות עולה על ההכנסות)
            </p>
          </div>

          {/* כרטיס התראות שמירה על תקציב ושחיקת עובדים */}
          <div className="glass-panel" style={{ padding: '2rem' }}>
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <AlertTriangle className="text-orange-500" style={{ color: 'var(--accent-warning)' }} /> Budget Guard
            </h2>
            <div className="flex-col gap-4">
              <div style={{ padding: '1rem', borderLeft: '4px solid var(--accent-warning)', background: 'white', borderRadius: 'var(--radius-md)', boxShadow: '0 2px 5px rgba(0,0,0,0.02)' }}>
                <div className="font-bold text-sm mb-1">התרעת שחיקה (Burnout)</div>
                <p className="text-xs text-secondary mb-2">דני שובץ ל-3 משמרות לילה השבוע. לפי החוק לא ניתן לשבץ יותר משבוע אחד של לילות בשבועיים.</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* חלון קופץ להקמת משתמש לעובד חדש */}
      {showAddModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="glass-panel animate-slide-up" style={{ padding: '2rem', width: '100%', maxWidth: '400px', background: 'white' }}>
            <h2 className="text-xl font-bold mb-4">יצירת משתמש לעובד חדש</h2>
            <p className="text-sm text-secondary mb-6">העובד יוכל להתחבר לאפליקציה שלו רק באמצעות כתובת האימייל שתגדיר כאן (כניסת ענן).</p>

            {/* טופס פרטי העובד החדש */}
            <form onSubmit={handleAddEmployee} className="flex-col gap-4">
              {/* שדה שם מלא */}
              <div>
                <label className="block text-sm font-bold mb-1">שם מלא</label>
                <input required type="text" value={newEmpData.name} onChange={e => setNewEmpData({ ...newEmpData, name: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }} />
              </div>
              {/* שדה אימייל מורשה להתחברות */}
              <div>
                <label className="block text-sm font-bold mb-1 flex items-center gap-1"><Mail size={14} /> אימייל מורשה</label>
                <input required type="email" value={newEmpData.email} onChange={e => setNewEmpData({ ...newEmpData, email: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0', fontFamily: 'monospace' }} />
              </div>
              {/* שורת תפקיד וזכאות לטיפים */}
              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-bold mb-1">תפקיד</label>
                  <select value={newEmpData.role} onChange={e => setNewEmpData({ ...newEmpData, role: e.target.value, isTipEligible: ['מלצר', 'ברמן'].includes(e.target.value) })} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}>
                    <option value="מלצר">מלצר</option>
                    <option value="ברמן">ברמן</option>
                    <option value="אחמ״ש">אחמ״ש</option>
                    <option value="טבח">טבח</option>
                    <option value="עובד כללי">עובד כללי</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-1">האם זכאי לטיפים?</label>
                  <select
                    value={newEmpData.isTipEligible}
                    onChange={e => setNewEmpData({ ...newEmpData, isTipEligible: e.target.value === 'true' })}
                    className="w-full p-3 rounded-xl border border-gray-200 outline-none focus:border-blue-500 transition-colors"
                  >
                    <option value="true">כן (מקבל השלמה)</option>
                    <option value="false">לא</option>
                  </select>
                </div>
              </div>
              {/* שדה בחירת סוג העסקה */}
              <div>
                <label className="block text-sm font-bold mb-1">סוג העסקה</label>
                <select value={newEmpData.employmentType} onChange={e => setNewEmpData({ ...newEmpData, employmentType: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}>
                  <option value="hourly">שעתי (משמרות)</option>
                  <option value="global_full">משרה מלאה (גלובלי)</option>
                  <option value="global_part">חצי משרה (גלובלי)</option>
                  <option value="temporary">עובד זמני / פרויקטור</option>
                </select>
              </div>
              {/* שורת שכר בסיס ודירוג העובד */}
              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-bold mb-1">{newEmpData.employmentType && newEmpData.employmentType.startsWith('global') ? 'משכורת בסיס (₪ לחודש)' : 'שכר בסיס לשעה (₪)'}</label>
                  <input required type="number" value={newEmpData.baseRate} onChange={e => setNewEmpData({ ...newEmpData, baseRate: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }} />
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-bold mb-1">דירוג עובד (1-10)</label>
                  <input type="number" min="1" max="10" value={newEmpData.rating || 5} onChange={e => setNewEmpData({ ...newEmpData, rating: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }} />
                </div>
              </div>
              {/* שדה תאריך תחילת עבודה */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">תאריך תחילת עבודה</label>
                <input
                  type="date"
                  value={newEmpData.startDate || new Date().toISOString().split('T')[0]}
                  onChange={e => setNewEmpData({ ...newEmpData, startDate: e.target.value })}
                  className="w-full p-3 rounded-xl border border-gray-200 outline-none focus:border-blue-500 transition-colors"
                />
              </div>
              {/* תיבות סימון לתנאים סוציאליים (פנסיה קודמת וקרן השתלמות) */}
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-1">תנאים סוציאליים</label>
                <div className="flex flex-col gap-2 mt-2">
                  <label className="flex items-center gap-2 text-sm text-gray-700">
                    <input type="checkbox" checked={newEmpData.hasExistingPension} onChange={e => setNewEmpData({ ...newEmpData, hasExistingPension: e.target.checked })} />
                    יש קופת פנסיה קודמת פעילה? (הפרשה אחרי 3 חודשים במקום 6)
                  </label>
                  <label className="flex items-center gap-2 text-sm text-gray-700">
                    <input type="checkbox" checked={newEmpData.hasStudyFund} onChange={e => setNewEmpData({ ...newEmpData, hasStudyFund: e.target.checked })} />
                    זכאי לקרן השתלמות?
                  </label>
                </div>
              </div>

              {/* כפתורי הקמת המשתמש וביטול */}
              <div className="flex gap-2 mt-4">
                <button type="submit" className="btn-primary flex-1">הקם משתמש</button>
                <button type="button" className="btn-secondary flex-1" onClick={() => setShowAddModal(false)}>ביטול</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* חלון קופץ לעריכת פרטי עובד קיים ומחיקתו */}
      {showEditModal && editingEmpData && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="glass-panel animate-slide-up" style={{ padding: '2rem', width: '100%', maxWidth: '400px', background: 'white' }}>
            <h2 className="text-xl font-bold mb-4">עריכת פרטי עובד</h2>

            {/* טופס עריכת פרטי העובד */}
            <form onSubmit={handleEditEmployee} className="flex-col gap-4">
              {/* שדה שם מלא */}
              <div>
                <label className="block text-sm font-bold mb-1">שם מלא</label>
                <input required type="text" value={editingEmpData.name} onChange={e => setEditingEmpData({ ...editingEmpData, name: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }} />
              </div>
              {/* שדה אימייל נעול לקריאה בלבד */}
              <div>
                <label className="block text-sm font-bold mb-1">אימייל (לא ניתן לשינוי)</label>
                <input disabled type="email" value={editingEmpData.email} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0', background: '#f8fafc', color: '#94a3b8' }} />
              </div>
              {/* שורת תפקיד וזכאות לטיפים */}
              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-bold mb-1">תפקיד</label>
                  <select value={editingEmpData.role || 'עובד כללי'} onChange={e => setEditingEmpData({ ...editingEmpData, role: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}>
                    <option value="מלצר">מלצר</option>
                    <option value="ברמן">ברמן</option>
                    <option value="אחמ״ש">אחמ״ש</option>
                    <option value="טבח">טבח</option>
                    <option value="עובד כללי">עובד כללי</option>
                  </select>
                </div>
                <div className="flex-1 mt-6">
                  <label className="block text-sm font-bold mb-1">האם זכאי לטיפים?</label>
                  <select
                    value={editingEmpData.isTipEligible}
                    onChange={e => setEditingEmpData({ ...editingEmpData, isTipEligible: e.target.value === 'true' })}
                    className="w-full p-3 rounded-xl border border-gray-200 outline-none focus:border-blue-500 transition-colors"
                  >
                    <option value="true">כן (מקבל השלמה)</option>
                    <option value="false">לא</option>
                  </select>
                </div>
              </div>
              {/* בחירת סוג העסקה */}
              <div>
                <label className="block text-sm font-bold mb-1">סוג העסקה</label>
                <select value={editingEmpData.employmentType} onChange={e => setEditingEmpData({ ...editingEmpData, employmentType: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}>
                  <option value="hourly">שעתי (משמרות)</option>
                  <option value="global_full">משרה מלאה (גלובלי)</option>
                  <option value="global_part">חצי משרה (גלובלי)</option>
                  <option value="temporary">עובד זמני / פרויקטור</option>
                </select>
              </div>
              {/* שכר בסיס ודירוג העובד */}
              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-bold mb-1">{editingEmpData.employmentType && editingEmpData.employmentType.startsWith('global') ? 'משכורת בסיס (₪ לחודש)' : 'שכר בסיס לשעה (₪)'}</label>
                  <input required type="number" value={editingEmpData.baseRate} onChange={e => setEditingEmpData({ ...editingEmpData, baseRate: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }} />
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-bold mb-1">דירוג עובד (1-10)</label>
                  <input type="number" min="1" max="10" value={editingEmpData.rating || 5} onChange={e => setEditingEmpData({ ...editingEmpData, rating: e.target.value })} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }} />
                  <p style={{ fontSize: '0.65rem', color: '#94a3b8', marginTop: '0.25rem' }}>משפיע על עדיפות השיבוץ ב-AI</p>
                </div>
              </div>

              {/* שדה תאריך תחילת עבודה */}
              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-bold mb-1">תאריך תחילת עבודה</label>
                  <input
                    type="date"
                    value={editingEmpData.startDate || ''}
                    onChange={e => setEditingEmpData({ ...editingEmpData, startDate: e.target.value })}
                    style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}
                  />
                </div>
              </div>

              {/* תנאים סוציאליים */}
              <div className="mt-2 mb-4">
                <label className="block text-sm font-bold mb-1">תנאים סוציאליים</label>
                <div className="flex flex-col gap-2 mt-2">
                  <label className="flex items-center gap-2 text-sm text-gray-700 font-bold">
                    <input type="checkbox" checked={editingEmpData.hasExistingPension || false} onChange={e => setEditingEmpData({ ...editingEmpData, hasExistingPension: e.target.checked })} className="w-4 h-4 rounded text-blue-600" />
                    יש קופת פנסיה קודמת פעילה? (מפריש אחרי 3 חודשים)
                  </label>
                  <label className="flex items-center gap-2 text-sm text-gray-700 font-bold">
                    <input type="checkbox" checked={editingEmpData.hasStudyFund || false} onChange={e => setEditingEmpData({ ...editingEmpData, hasStudyFund: e.target.checked })} className="w-4 h-4 rounded text-blue-600" />
                    זכאי לקרן השתלמות?
                  </label>
                </div>
              </div>

              {/* אזור הגדרות מס הכנסה: נקודות זיכוי ואישור תושב */}
              <div style={{ background: '#eff6ff', padding: '1rem', borderRadius: '12px', border: '1px solid #bfdbfe', marginBottom: '1rem' }}>
                <label className="block text-sm font-bold mb-2" style={{ color: '#1e40af' }}>הגדרות מס הכנסה</label>
                <div className="flex gap-4 mb-2">
                  <div className="flex-1">
                    <label className="block text-xs font-bold mb-1 text-gray-600">נקודות זיכוי ממס</label>
                    <input
                      type="number"
                      step="0.25"
                      min="0"
                      max="10"
                      value={editingEmpData.taxCreditPoints || 2.25}
                      onChange={e => setEditingEmpData({ ...editingEmpData, taxCreditPoints: e.target.value })}
                      style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', border: '1px solid #93c5fd', fontSize: '0.9rem' }}
                    />
                    <p style={{ fontSize: '0.65rem', color: '#64748b', marginTop: '0.2rem' }}>ברירת מחדל: 2.25 (גבר) / 2.75 (אישה). ישובי פיתוח מקבלים תוספת.</p>
                  </div>
                </div>
                <label className="flex items-center gap-2 text-sm text-gray-700 font-bold">
                  <input type="checkbox" checked={editingEmpData.hasResidenceCertificate || false} onChange={e => setEditingEmpData({ ...editingEmpData, hasResidenceCertificate: e.target.checked })} className="w-4 h-4 rounded text-blue-600" />
                  צורף אישור תושב (ישוב מוטב / ישוב פיתוח)
                </label>
                {/* אזהרה במקרה שלא סומן אישור תושב */}
                {!editingEmpData.hasResidenceCertificate && (
                  <div style={{ marginTop: '0.5rem', fontSize: '0.75rem', color: '#dc2626', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                    ⚠ לא צורף אישור תושב — מס הכנסה יחושב ללא הטבות ישוב
                  </div>
                )}
              </div>

              {/* כפתורי שמירת שינויים וביטול */}
              <div className="flex gap-2 mt-4">
                <button type="submit" className="btn-primary flex-1 py-2">שמור שינויים</button>
                <button type="button" className="btn-secondary flex-1 py-2 bg-gray-100 text-gray-700 rounded-xl hover:bg-gray-200" onClick={() => { setShowEditModal(false); setEditingEmpData(null); }}>ביטול</button>
              </div>

              {/* כפתור מחיקת עובד לצמיתות */}
              <div className="mt-4 pt-4 border-t border-gray-100">
                <button type="button" onClick={() => handleDeleteEmployee(editingEmpData.email)} className="w-full flex items-center justify-center gap-2 py-2 text-red-600 bg-red-50 hover:bg-red-100 rounded-xl transition-colors font-bold text-sm">
                  <Trash2 size={16} /> מחק עובד לצמיתות
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* חלון פרופיל עובד מלא: סטטיסטיקה חודשית, היסטוריית משמרות ותיק מסמכים */}
      {showProfileModal && selectedProfileEmp && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={() => setShowProfileModal(false)}>
          <div className="glass-panel animate-slide-up" style={{ padding: 0, width: '100%', maxWidth: '800px', background: 'white', overflow: 'hidden', display: 'flex', flexDirection: 'column', maxHeight: '90vh', borderRadius: '24px' }} onClick={e => e.stopPropagation()}>

            {/* כותרת כחולה עליונה עם שם העובד, האימייל ותגיות תפקיד */}
            <div style={{ background: 'linear-gradient(to left, #2563eb, #4338ca)', color: 'white', padding: '1.5rem', position: 'relative' }}>
              {/* כפתור סגירה של חלון הפרופיל */}
              <button onClick={() => setShowProfileModal(false)} style={{ position: 'absolute', top: '1.2rem', left: '1.2rem', padding: '0.5rem', background: 'rgba(255,255,255,0.15)', borderRadius: '50%', color: 'white', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={20} />
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
                <div style={{ background: 'rgba(255,255,255,0.2)', padding: '1.2rem', borderRadius: '1.2rem' }}>
                  <Users size={36} />
                </div>
                <div>
                  <h2 style={{ fontSize: '1.75rem', fontWeight: 'bold', margin: 0, marginBottom: '0.4rem', color: 'white' }}>{selectedProfileEmp.name}</h2>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.9rem', color: '#e0e7ff' }}>
                    <span>{selectedProfileEmp.email}</span>
                    <span>•</span>
                    <span style={{ fontWeight: 'bold', background: 'rgba(59, 130, 246, 0.6)', padding: '0.2rem 0.6rem', borderRadius: '0.3rem', color: 'white' }}>{selectedProfileEmp.role || 'כללי'}</span>
                    {selectedProfileEmp.isTipEligible && <span style={{ background: '#fbbf24', color: '#78350f', padding: '0.2rem 0.6rem', borderRadius: '0.3rem', fontWeight: 'bold' }}>שותף בטיפים</span>}
                  </div>
                </div>
              </div>
            </div>

            {/* תוכן גוף הפרופיל עם גלילה אנכית */}
            <div style={{ padding: '2rem', overflowY: 'auto', background: '#f8fafc', flex: 1 }}>

              {/* שורת 3 כרטיסיות סיכום חודשי לעובד */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.5rem', marginBottom: '2rem' }}>
                {/* כרטיסיית כמות משמרות החודש */}
                <div style={{ background: 'white', padding: '1.2rem', borderRadius: '1.2rem', boxShadow: '0 2px 4px rgba(0,0,0,0.02)', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '1.2rem' }}>
                  <div style={{ background: '#eff6ff', color: '#2563eb', padding: '1rem', borderRadius: '1rem' }}><Calendar size={28} /></div>
                  <div>
                    <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold', marginBottom: '0.2rem' }}>משמרות החודש</div>
                    <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#1e293b' }}>{profileCalcResult ? profileCalcResult.processedShifts.length : <span style={{ color: '#cbd5e1' }}>...</span>}</div>
                  </div>
                </div>
                {/* כרטיסיית סך שעות עבודה חודשי */}
                <div style={{ background: 'white', padding: '1.2rem', borderRadius: '1.2rem', boxShadow: '0 2px 4px rgba(0,0,0,0.02)', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '1.2rem' }}>
                  <div style={{ background: '#ecfdf5', color: '#10b981', padding: '1rem', borderRadius: '1rem' }}><Clock size={28} /></div>
                  <div>
                    <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold', marginBottom: '0.2rem' }}>שעות עבודה (חודשי)</div>
                    <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#1e293b' }}>{profileCalcResult ? parseFloat(profileCalcResult.totalHours).toFixed(1) : <span style={{ color: '#cbd5e1' }}>...</span>}</div>
                  </div>
                </div>
                {/* כרטיסיית אומדן שכר ברוטו לחודש */}
                <div style={{ background: 'white', padding: '1.2rem', borderRadius: '1.2rem', boxShadow: '0 2px 4px rgba(0,0,0,0.02)', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '1.2rem' }}>
                  <div style={{ background: '#fffbeb', color: '#d97706', padding: '1rem', borderRadius: '1rem' }}><DollarSign size={28} /></div>
                  <div>
                    <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 'bold', marginBottom: '0.2rem' }}>אומדן שכר (ברוטו)</div>
                    <div style={{ fontSize: '1.75rem', fontWeight: 'bold', color: '#d97706' }}>{profileCalcResult ? `₪${parseFloat(profileCalcResult.totalGrossPay).toLocaleString()}` : <span style={{ color: '#cbd5e1' }}>...</span>}</div>
                  </div>
                </div>
              </div>

              {/* טבלת היסטוריית המשמרות של העובד עם פעולות אישור, עריכה ומחיקה */}
              <div style={{ background: 'white', borderRadius: '1.2rem', boxShadow: '0 2px 4px rgba(0,0,0,0.02)', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
                <div style={{ padding: '1.2rem', borderBottom: '1px solid #f1f5f9', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ fontWeight: 'bold', color: '#334155', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0, fontSize: '1.1rem' }}>
                    <Activity size={20} color="#3b82f6" /> היסטוריית משמרות
                  </h3>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', textAlign: 'right', borderCollapse: 'collapse' }}>
                    {/* כותרות טבלת המשמרות */}
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #f1f5f9', color: '#64748b', fontSize: '0.85rem' }}>
                        <th style={{ padding: '1rem', fontWeight: 'bold' }}>תאריך</th>
                        <th style={{ padding: '1rem', fontWeight: 'bold' }}>שעות עבודה</th>
                        <th style={{ padding: '1rem', fontWeight: 'bold' }}>סך שעות</th>
                        <th style={{ padding: '1rem', fontWeight: 'bold' }}>סוג משמרת</th>
                        <th style={{ padding: '1rem', fontWeight: 'bold', width: '90px' }}>פעולות</th>
                      </tr>
                    </thead>
                    {/* שורות המשמרות */}
                    <tbody>
                      {profileShifts.length === 0 ? (
                        <tr>
                          <td colSpan="5" style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }}>אין רישומי נוכחות לעובד זה.</td>
                        </tr>
                      ) : (
                        profileShifts.map((shift, idx) => {
                          // מחשבים התחלה, סיום, משך שעות והאם זו משמרת שבת
                          const start = new Date(shift.start);
                          const end = shift.end ? new Date(shift.end) : new Date();
                          const diffHours = shift.end ? (end - start) / (1000 * 60 * 60) : 0;
                          const isWeekend = start.getDay() === 6 || (start.getDay() === 5 && start.getHours() >= 16);
                          const isPending = shift.status === 'pending_approval';
                          const defaultRowBg = isPending ? '#fef2f2' : 'white';

                          // קובעים תגית מתאימה לסוג המשמרת (שבת / שעות נוספות / רגילה)
                          let shiftTypeBadge = (
                            <span style={{ background: '#f1f5f9', color: '#475569', padding: '0.2rem 0.6rem', borderRadius: '0.3rem', fontSize: '0.8rem', fontWeight: 'bold' }}>רגילה</span>
                          );
                          if (isWeekend) {
                            shiftTypeBadge = (
                              <span style={{ background: '#fef2f2', color: '#dc2626', padding: '0.2rem 0.6rem', borderRadius: '0.3rem', fontSize: '0.8rem', fontWeight: 'bold' }}>שבת (150%)</span>
                            );
                          } else if (diffHours > 8) {
                            shiftTypeBadge = (
                              <span style={{ background: '#fff7ed', color: '#ea580c', padding: '0.2rem 0.6rem', borderRadius: '0.3rem', fontSize: '0.8rem', fontWeight: 'bold' }}>שעות נוספות</span>
                            );
                          }

                          return (
                            <React.Fragment key={idx}>
                              <tr
                                style={{ borderBottom: '1px solid #f8fafc', transition: 'background 0.2s', background: defaultRowBg }}
                                onMouseOver={e => e.currentTarget.style.background = '#f8fafc'}
                                onMouseOut={e => e.currentTarget.style.background = defaultRowBg}
                              >
                                {/* תאריך המשמרת */}
                                <td style={{ padding: '1rem', color: '#1e293b', fontWeight: 'bold', fontSize: '0.9rem' }}>
                                  {start.toLocaleDateString('he-IL', { weekday: 'short', day: 'numeric', month: 'numeric', year: '2-digit' })}
                                </td>
                                {/* טווח שעות התחלה וסיום */}
                                <td style={{ padding: '1rem', fontSize: '0.9rem', fontFamily: 'monospace', color: '#475569' }}>
                                  {start.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })} - {shift.end ? end.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' }) : 'פעילה...'}
                                </td>
                                {/* סך שעות עבודה */}
                                <td style={{ padding: '1rem', fontWeight: 'bold', color: '#2563eb' }}>
                                  {shift.end ? `${diffHours.toFixed(1)} ש'` : '---'}
                                </td>
                                {/* תגית סיווג משמרת */}
                                <td style={{ padding: '1rem' }}>
                                  {shiftTypeBadge}
                                </td>
                                {/* כפתורי אישור, עריכת שעות ומחיקה */}
                                <td style={{ padding: '1rem', textAlign: 'center', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                  {isPending && (
                                    <button onClick={(e) => { e.stopPropagation(); handleApproveShift(shift.id); }} style={{ background: '#10b981', border: 'none', color: 'white', cursor: 'pointer', padding: '0.25rem 0.5rem', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 'bold' }} title="אשר משמרת">
                                      <Check size={14} /> אשר
                                    </button>
                                  )}
                                  <button onClick={(e) => { e.stopPropagation(); handleEditShift(shift.id, shift.start, shift.end); }} style={{ background: 'transparent', border: 'none', color: '#3b82f6', cursor: 'pointer', padding: '0.25rem' }} title="ערוך שעות">
                                    <Settings size={16} />
                                  </button>
                                  <button onClick={(e) => { e.stopPropagation(); handleDeleteShift(shift.id); }} style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.25rem' }} title="מחק משמרת">
                                    <Trash2 size={16} />
                                  </button>
                                </td>
                              </tr>
                              {/* שורת הערת חריגה אם המשמרת ממתינה לאישור מנהל */}
                              {isPending && (
                                <tr style={{ background: '#fef2f2' }}>
                                  <td colSpan="5" style={{ padding: '0.5rem 1rem', fontSize: '0.8rem', color: '#ef4444', fontWeight: 'bold' }}>
                                    <AlertTriangle size={12} className="inline mr-1" /> דורש אישור: {shift.flagReason}
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* אזור התיק האישי והמסמכים של העובד (טופס 101, אישור תושב וכו') */}
              <div style={{ background: 'white', borderRadius: '1.2rem', boxShadow: '0 2px 4px rgba(0,0,0,0.02)', border: '1px solid #e2e8f0', marginTop: '2rem', overflow: 'hidden' }}>
                {/* כותרת תיק המסמכים וכפתור העלאת מסמך חדש */}
                <div style={{ padding: '1.2rem', borderBottom: '1px solid #f1f5f9', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h3 style={{ fontWeight: 'bold', color: '#334155', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0, fontSize: '1.1rem' }}>
                    <FileText size={20} color="#8b5cf6" /> תיק אישי ומסמכים (טופס 101, אישור תושב וכו')
                  </h3>
                  <div>
                    <input type="file" id="docUpload" accept="image/*,application/pdf" capture="environment" style={{ display: 'none' }} onChange={handleUploadDocument} />
                    <label htmlFor="docUpload" style={{ background: '#8b5cf6', color: 'white', padding: '0.5rem 1rem', borderRadius: '8px', fontSize: '0.85rem', fontWeight: 'bold', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <Upload size={16} /> סרוק / העלה מסמך
                    </label>
                  </div>
                </div>

                {/* גריד המסמכים השמורים או הודעת מצב ריק */}
                <div style={{ padding: '1.5rem', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: '1rem' }}>
                  {(!selectedProfileEmp.documents || selectedProfileEmp.documents.length === 0) ? (
                    <div style={{ gridColumn: '1 / -1', textAlign: 'center', color: '#94a3b8', padding: '2rem 0' }}>
                      <FileText size={48} style={{ margin: '0 auto 1rem auto', opacity: 0.2 }} />
                      <p>אין מסמכים בתיק האישי של העובד.</p>
                      <p style={{ fontSize: '0.8rem', marginTop: '0.5rem' }}>ניתן לצלם ישירות מהנייד כמסמך קריא (כמו CamScanner).</p>
                    </div>
                  ) : (
                    selectedProfileEmp.documents.map(doc => (
                      <div key={doc.id} style={{ border: '1px solid #e2e8f0', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', position: 'relative', background: '#f8fafc' }}>
                        {/* כפתור מחיקת מסמך */}
                        <button onClick={() => handleDeleteDocument(doc.id)} style={{ position: 'absolute', top: '0.5rem', left: '0.5rem', background: '#fee2e2', color: '#ef4444', border: 'none', borderRadius: '50%', width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                          <Trash2 size={12} />
                        </button>
                        {/* תצוגה מקדימה של תמונה או אייקון מסמך PDF */}
                        <div style={{ width: '100%', height: '100px', background: 'white', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                          {doc.type.startsWith('image/') ? (
                            <img src={doc.data} alt={doc.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : (
                            <FileText size={32} color="#94a3b8" />
                          )}
                        </div>
                        {/* שם המסמך ותאריך ההעלאה */}
                        <div style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#334155', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={doc.name}>
                          {doc.name}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                          {new Date(doc.createdAt).toLocaleDateString('he-IL')}
                        </div>
                        {/* קישור להורדת המסמך למחשב */}
                        <a href={doc.data} download={doc.name} style={{ display: 'block', textAlign: 'center', fontSize: '0.8rem', color: '#3b82f6', textDecoration: 'none', fontWeight: 'bold', marginTop: '0.5rem' }}>
                          הורד מסמך
                        </a>
                      </div>
                    ))
                  )}
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* מנוע התובנות והייעוץ החכם של המערכת */}
      <SmartAdvisor />
    </div>
  );
}
