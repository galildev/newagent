// מייבאים את שירות האימות ואת מסד הנתונים מקובץ ההגדרות של פיירבייס
import { auth, db } from '../firebase';
// מייבאים את פונקציות ההתחברות, הרשמה, התנתקות והאזנה לשינויי משתמש מ-firebase/auth
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
// מייבאים את פונקציות הקריאה, כתיבה, עדכון, מחיקה ושאילתות מ-Firestore
import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  writeBatch
} from 'firebase/firestore';

// פונקציית עזר פנימית שממירה תוצאת שאילתה של פיירבייס למערך אובייקטים רגיל עם שדה id
function mapSnapshotToList(querySnapshot) {
  // יוצרים מערך ריק שיכיל את כל הרשומות
  const items = [];
  // עוברים בלולאה על כל המסמכים שהוחזרו מהשאילתה
  for (let i = 0; i < querySnapshot.docs.length; i++) {
    const docSnap = querySnapshot.docs[i];
    // מחברים את המזהה של המסמך יחד עם שאר הנתונים שלו
    items.push({ id: docSnap.id, ...docSnap.data() });
  }
  // מחזירים את המערך המוכן
  return items;
}

// =======================
// אימות משתמשים (Authentication)
// =======================

// נרשמים להאזנה לשינויים במצב ההתחברות של המשתמש
export function subscribeToAuthChanges(callback) {
  // מחזירים את פונקציית ביטול ההאזנה של פיירבייס
  return onAuthStateChanged(auth, callback);
}

// מבצעים התחברות למשתמש קיים באמצעות אימייל וסיסמה
export async function loginUser(email, password) {
  // שולחים בקשת התחברות לשרתי האימות של פיירבייס
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  // מחזירים את אובייקט המשתמש שהתחבר
  return userCredential.user;
}

// יוצרים חשבון משתמש חדש בפיירבייס עם אימייל וסיסמה
export async function registerUser(email, password) {
  // שולחים בקשת הרשמה לפיירבייס
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  // מחזירים את אובייקט המשתמש החדש שנוצר
  return userCredential.user;
}

// מנתקים את המשתמש המחובר כרגע מהמערכת
export async function logoutUser() {
  // מפעילים את פונקציית היציאה של פיירבייס
  await signOut(auth);
}

// =======================
// עסקים וסניפים (Businesses)
// =======================

// מוסיפים עסק או סניף חדש לאוסף businesses במסד הנתונים
export async function addBusiness(businessData) {
  // יוצרים מסמך חדש עם מזהה אוטומטי ושומרים בו את פרטי העסק
  const docRef = await addDoc(collection(db, "businesses"), businessData);
  // מחזירים את פרטי העסק יחד עם המזהה החדש שנוצר
  return { id: docRef.id, ...businessData };
}

// מביאים את כל העסקים ששייכים למנכ"ל מסוים לפי כתובת המייל שלו
export async function getBusinessesByCeo(ceoEmail) {
  // בונים שאילתה שמסננת את אוסף העסקים לפי שדה ceoEmail
  const q = query(collection(db, "businesses"), where("ceoEmail", "==", ceoEmail));
  // מריצים את השאילתה ומביאים את המסמכים התואמים
  const querySnapshot = await getDocs(q);
  // ממירים את התוצאה למערך רגיל ומחזירים
  return mapSnapshotToList(querySnapshot);
}

// מביאים את כל העסקים הקיימים במסד הנתונים
export async function getAllBusinesses() {
  // קוראים את כל המסמכים מאוסף businesses
  const querySnapshot = await getDocs(collection(db, "businesses"));
  // ממירים למערך רגיל ומחזירים
  return mapSnapshotToList(querySnapshot);
}

// מביאים פרטי עסק בודד לפי המזהה שלו
export async function getBusinessById(businessId) {
  // יוצרים הפניה למסמך העסק הספציפי
  const docRef = doc(db, "businesses", businessId);
  // קוראים את המסמך ממסד הנתונים
  const docSnap = await getDoc(docRef);
  // אם המסמך קיים מחזירים אותו יחד עם המזהה
  if (docSnap.exists()) {
    return { id: docSnap.id, ...docSnap.data() };
  }
  // אם לא נמצא מסמך כזה מחזירים null
  return null;
}

// מעדכנים שדות מסוימים של עסק קיים
export async function updateBusiness(businessId, updates) {
  // יוצרים הפניה למסמך העסק
  const docRef = doc(db, "businesses", businessId);
  // מעדכנים רק את השדות שהועברו באובייקט updates
  await updateDoc(docRef, updates);
}

// מוחקים עסק ואת כל העובדים שמשויכים אליו בפעולה אטומית אחת
export async function deleteBusinessAndEmployees(businessId) {
  // שולפים קודם את כל העובדים ששייכים לעסק הזה
  const emps = await getEmployeesByBusiness(businessId);
  // פותחים קבוצת כתיבה (batch) כדי שכל המחיקות יקרו יחד
  const batch = writeBatch(db);

  // עוברים על כל העובדים של העסק ומוסיפים מחיקה עבור כל אחד מהם
  for (let i = 0; i < emps.length; i++) {
    const emp = emps[i];
    // משתמשים במייל או במזהה כמפתח המסמך של העובד
    const empDocId = emp.email || emp.id;
    // מסמנים את מסמך העובד למחיקה בתוך ה-batch
    batch.delete(doc(db, "employees", empDocId));
  }

  // מסמנים גם את מסמך העסק עצמו למחיקה
  batch.delete(doc(db, "businesses", businessId));

  // מבצעים את כל המחיקות בפועל מול מסד הנתונים
  await batch.commit();
}

// =======================
// עובדים (Employees)
// =======================

// זורעים עובד ראשוני (מנכ"ל ברירת מחדל) במסד הנתונים אם הוא עדיין לא קיים
export async function seedInitialEmployees() {
  // יוצרים הפניה לאוסף העובדים
  const empRef = collection(db, "employees");
  // רשימת עובדי ברירת המחדל שצריכים להיות במערכת
  const defaultEmployees = [
    { email: 'uriaebay@gmail.com', name: 'אוריה (מנכ"ל)', baseRate: 100, active: true, role: 'ceo' }
  ];

  // עוברים על כל עובד ברירת מחדל ומוודאים שהוא קיים במסד הנתונים
  for (let i = 0; i < defaultEmployees.length; i++) {
    const emp = defaultEmployees[i];
    // יוצרים הפניה למסמך העובד לפי המייל שלו
    const dRef = doc(db, "employees", emp.email);
    // בודקים האם המסמך כבר קיים
    const snap = await getDoc(dRef);
    // אם המסמך לא קיים יוצרים אותו עכשיו
    if (!snap.exists()) {
      await setDoc(dRef, emp);
    }
  }
}

// מאפסים את אוסף העובדים לגמרי ואז מוסיפים מחדש את משתמשי ברירת המחדל
export async function resetDatabase() {
  // מביאים את כל המסמכים באוסף העובדים
  const empSnapshot = await getDocs(collection(db, "employees"));
  // יוצרים batch למחיקה מרוכזת
  const batch = writeBatch(db);
  // עוברים על כל מסמכי העובדים ומוסיפים אותם למחיקה
  for (let i = 0; i < empSnapshot.docs.length; i++) {
    const docSnap = empSnapshot.docs[i];
    batch.delete(docSnap.ref);
  }
  // מפעילים את המחיקה המרוכזת
  await batch.commit();

  // מוסיפים מחדש את עובדי ברירת המחדל
  await seedInitialEmployees();
}

// מביאים פרטי עובד בודד לפי כתובת האימייל שלו
export async function getEmployeeByEmail(email) {
  // יוצרים הפניה למסמך העובד שהמזהה שלו הוא המייל
  const docRef = doc(db, "employees", email);
  // קוראים את המסמך מפיירבייס
  const docSnap = await getDoc(docRef);
  // אם העובד קיים מחזירים את הנתונים שלו עם המזהה
  if (docSnap.exists()) {
    return { id: docSnap.id, ...docSnap.data() };
  }
  // אם לא נמצא עובד מחזירים null
  return null;
}

// מביאים את רשימת כל העובדים במערכת
export async function getAllEmployees() {
  // שולפים את כל המסמכים מאוסף employees
  const querySnapshot = await getDocs(collection(db, "employees"));
  // ממירים למערך רגיל ומחזירים
  return mapSnapshotToList(querySnapshot);
}

// מביאים את כל העובדים שמשויכים לעסק ספציפי
export async function getEmployeesByBusiness(businessId) {
  // בונים שאילתה שמסננת עובדים לפי businessId
  const q = query(collection(db, "employees"), where("businessId", "==", businessId));
  // מריצים את השאילתה
  const querySnapshot = await getDocs(q);
  // ממירים למערך ומחזירים
  return mapSnapshotToList(querySnapshot);
}

// מוסיפים או שומרים עובד חדש במסד הנתונים
export async function addEmployee(employeeData) {
  // משתמשים במזהה או במייל כמזהה המסמך כדי שיהיה קל לחפש את העובד אחר כך
  const docId = employeeData.id || employeeData.email;
  // יוצרים הפניה למסמך העובד
  const docRef = doc(db, "employees", docId);
  // שומרים את פרטי העובד במסמך
  await setDoc(docRef, employeeData);
  // מחזירים את האובייקט שנשמר יחד עם המזהה
  return { id: docRef.id, ...employeeData };
}

// מעדכנים פרטים של עובד קיים לפי כתובת האימייל שלו
export async function updateEmployee(email, updates) {
  // יוצרים הפניה למסמך העובד
  const docRef = doc(db, "employees", email);
  // מעדכנים את השדות שנשלחו
  await updateDoc(docRef, updates);
}

// מוחקים עובד ממסד הנתונים לפי האימייל שלו
export async function removeEmployee(email) {
  // מוחקים את המסמך מאוסף employees
  await deleteDoc(doc(db, "employees", email));
}

// מוסיפים מסמך (כמו טופס 101 או צילום ת"ז) לרשימת המסמכים של עובד
export async function addEmployeeDocument(email, docData) {
  // יוצרים הפניה למסמך העובד
  const docRef = doc(db, "employees", email);
  // קוראים את נתוני העובד הנוכחיים
  const docSnap = await getDoc(docRef);
  // אם העובד קיים מוסיפים את המסמך החדש למערך המסמכים שלו
  if (docSnap.exists()) {
    const currentDocs = docSnap.data().documents || [];
    // מעדכנים את המערך עם המסמך החדש בסופו
    await updateDoc(docRef, { documents: [...currentDocs, docData] });
  }
}

// מסירים מסמך ספציפי מרשימת המסמכים של עובד לפי מזהה המסמך
export async function removeEmployeeDocument(email, documentId) {
  // יוצרים הפניה למסמך העובד
  const docRef = doc(db, "employees", email);
  // קוראים את נתוני העובד
  const docSnap = await getDoc(docRef);
  // אם העובד קיים מסננים החוצה את המסמך שנבחר למחיקה
  if (docSnap.exists()) {
    const currentDocs = docSnap.data().documents || [];
    const filteredDocs = [];
    // עוברים על כל המסמכים ושומרים רק את אלה שלא נמחקו
    for (let i = 0; i < currentDocs.length; i++) {
      if (currentDocs[i].id !== documentId) {
        filteredDocs.push(currentDocs[i]);
      }
    }
    // שומרים את המערך המעודכן בפיירבייס
    await updateDoc(docRef, { documents: filteredDocs });
  }
}

// =======================
// בקשות חופשה ומחלה (Leave Requests)
// =======================

// שולחים בקשת חופשה או מחלה חדשה למסד הנתונים
export async function submitLeaveRequest(requestData) {
  // מוסיפים מסמך חדש לאוסף leaveRequests יחד עם חותמת זמן יצירה
  const docRef = await addDoc(collection(db, "leaveRequests"), {
    ...requestData,
    createdAt: new Date().toISOString()
  });
  // מחזירים את הבקשה עם המזהה שנוצר לה
  return { id: docRef.id, ...requestData };
}

// מביאים את כל בקשות החופשה והמחלה מהמערכת
export async function getLeaveRequests() {
  // שולפים את כל המסמכים מאוסף leaveRequests
  const querySnapshot = await getDocs(collection(db, "leaveRequests"));
  // ממירים למערך רגיל ומחזירים
  return mapSnapshotToList(querySnapshot);
}

// מעדכנים את הסטטוס של בקשת חופשה (למשל מאושר או נדחה)
export async function updateLeaveRequestStatus(requestId, status) {
  // יוצרים הפניה למסמך הבקשה
  const docRef = doc(db, "leaveRequests", requestId);
  // מעדכנים את הסטטוס ואת זמן העדכון האחרון
  await updateDoc(docRef, { status, updatedAt: new Date().toISOString() });
}

// =======================
// משמרות (Shifts)
// =======================

// מביאים את כל המשמרות של עובד מסוים לפי כתובת המייל שלו
export async function getEmployeeShifts(email) {
  // יוצרים שאילתה שמסננת את המשמרות לפי employeeEmail
  const q = query(collection(db, "shifts"), where("employeeEmail", "==", email));
  // מריצים את השאילתה
  const querySnapshot = await getDocs(q);
  // ממירים למערך ומחזירים
  return mapSnapshotToList(querySnapshot);
}

// מוסיפים משמרת חדשה לאוסף shifts
export async function addShift(shiftData) {
  // שומרים את המשמרת במסמך חדש עם מזהה אוטומטי
  const docRef = await addDoc(collection(db, "shifts"), shiftData);
  // מחזירים את המשמרת עם המזהה החדש
  return { id: docRef.id, ...shiftData };
}

// מוחקים משמרת לפי המזהה שלה
export async function removeShift(shiftId) {
  // מוחקים את מסמך המשמרת מאוסף shifts
  await deleteDoc(doc(db, "shifts", shiftId));
}

// מעדכנים פרטים של משמרת קיימת
export async function updateShift(shiftId, updates) {
  // יוצרים הפניה למסמך המשמרת
  const docRef = doc(db, "shifts", shiftId);
  // מעדכנים את השדות שנשלחו
  await updateDoc(docRef, updates);
}

// מביאים את כל המשמרות במערכת (עבור מסכי המנהל)
export async function getAllShifts() {
  // שולפים את כל המסמכים מאוסף shifts
  const querySnapshot = await getDocs(collection(db, "shifts"));
  // ממירים למערך ומחזירים
  return mapSnapshotToList(querySnapshot);
}

// =======================
// הכנסות וקופה (Revenues)
// =======================

// מוסיפים רשומת הכנסה חדשה לאוסף revenues
export async function addRevenue(revenueData) {
  // יוצרים מסמך הכנסה חדש בפיירבייס
  const docRef = await addDoc(collection(db, "revenues"), revenueData);
  // מחזירים את הנתונים עם המזהה שנוצר
  return { id: docRef.id, ...revenueData };
}

// מביאים את כל רשומות ההכנסות מהענן
export async function getAllRevenues() {
  // שולפים את כל המסמכים מאוסף revenues
  const querySnapshot = await getDocs(collection(db, "revenues"));
  // ממירים למערך ומחזירים
  return mapSnapshotToList(querySnapshot);
}

// מוחקים רשומת הכנסה לפי המזהה שלה
export async function deleteRevenue(revenueId) {
  // מוחקים את המסמך מאוסף revenues
  await deleteDoc(doc(db, "revenues", revenueId));
}

// =======================
// טיפים (Tips)
// =======================

// מוסיפים רשומת טיפים חדשה לאוסף tips
export async function addTip(tipData) {
  // יוצרים מסמך חדש באוסף tips
  const docRef = await addDoc(collection(db, "tips"), tipData);
  // מחזירים את הנתונים עם המזהה שנוצר
  return { id: docRef.id, ...tipData };
}

// מביאים את כל רשומות הטיפים ממסד הנתונים
export async function getAllTips() {
  // קוראים את כל המסמכים באוסף tips
  const querySnapshot = await getDocs(collection(db, "tips"));
  // ממירים למערך ומחזירים
  return mapSnapshotToList(querySnapshot);
}

// =======================
// הגדרות מנהל גלובליות (Admin Settings)
// =======================

// מביאים את הגדרות האדמין הכלליות של המערכת
export async function getAdminSettings() {
  // יוצרים הפניה למסמך הגלובלי בתוך אוסף admin_settings
  const docRef = doc(db, "admin_settings", "global");
  // קוראים את המסמך מפיירבייס
  const docSnap = await getDoc(docRef);
  // אם המסמך קיים מחזירים את התוכן שלו
  if (docSnap.exists()) {
    return docSnap.data();
  }
  // אם עדיין לא הוגדר כלום מחזירים תקציב חודשי כברירת מחדל
  return { monthlyBudget: 150000 };
}

// מעדכנים את הגדרות האדמין הכלליות (תוך מיזוג עם שדות קיימים)
export async function updateAdminSettings(settings) {
  // יוצרים הפניה למסמך הגלובלי
  const docRef = doc(db, "admin_settings", "global");
  // שומרים את השינויים בלי למחוק שדות אחרים שכבר קיימים במסמך
  await setDoc(docRef, settings, { merge: true });
}

// =======================
// אילוצי עובדים שבועיים (Constraints)
// =======================

// מביאים את האילוצים שהגיש עובד ספציפי עבור שבוע מסוים
export async function getEmployeeConstraints(email, weekKey) {
  // בונים מזהה ייחודי למסמך מהמייל ומהמפתח של השבוע
  const docId = `${email}_${weekKey}`;
  // יוצרים הפניה למסמך האילוצים
  const docRef = doc(db, "constraints", docId);
  // קוראים את המסמך מפיירבייס
  const docSnap = await getDoc(docRef);
  // אם קיימים אילוצים שמורים מחזירים אותם
  if (docSnap.exists()) {
    return docSnap.data();
  }
  // אחרת מחזירים null
  return null;
}

// שומרים או מעדכנים אילוצי עובד לשבוע מסוים
export async function submitEmployeeConstraints(email, weekKey, constraintsData) {
  // בונים מזהה ייחודי לפי מייל העובד והשבוע
  const docId = `${email}_${weekKey}`;
  // יוצרים הפניה למסמך
  const docRef = doc(db, "constraints", docId);
  // שומרים את כל נתוני האילוצים יחד עם זמן ההגשה
  await setDoc(docRef, {
    employeeEmail: email,
    weekKey,
    ...constraintsData,
    submittedAt: new Date().toISOString()
  });
}

// מביאים את כל האילוצים של כל העובדים עבור שבוע מסוים
export async function getAllConstraintsForWeek(weekKey) {
  // בונים שאילתה שמסננת אילוצים לפי weekKey
  const q = query(collection(db, "constraints"), where("weekKey", "==", weekKey));
  // מריצים את השאילתה
  const querySnapshot = await getDocs(q);
  // מערך לאיסוף כל האילוצים שהתקבלו
  const data = [];
  // עוברים על כל התוצאות ומוסיפים למערך עם המזהה של המסמך
  querySnapshot.forEach((docItem) => {
    data.push({ id: docItem.id, ...docItem.data() });
  });
  // מחזירים את רשימת האילוצים לשבוע הזה
  return data;
}

// =======================
// בקשות פנסיה (Pension Requests)
// =======================

// שולחים בקשה חדשה הקשורה לפנסיה למסד הנתונים
export async function submitPensionRequest(requestData) {
  // מוסיפים מסמך חדש לאוסף pensionRequests עם זמן יצירה
  const docRef = await addDoc(collection(db, "pensionRequests"), {
    ...requestData,
    createdAt: new Date().toISOString()
  });
  // מחזירים את הבקשה עם המזהה שנוצר לה
  return { id: docRef.id, ...requestData };
}

// מביאים את כל בקשות הפנסיה מהמערכת
export async function getPensionRequests() {
  // קוראים את כל המסמכים באוסף pensionRequests
  const querySnapshot = await getDocs(collection(db, "pensionRequests"));
  // ממירים למערך רגיל ומחזירים
  return mapSnapshotToList(querySnapshot);
}

// מעדכנים סטטוס של בקשת פנסיה קיימת
export async function updatePensionRequestStatus(requestId, status) {
  // יוצרים הפניה למסמך בקשת הפנסיה
  const docRef = doc(db, "pensionRequests", requestId);
  // מעדכנים את הסטטוס ואת זמן העדכון
  await updateDoc(docRef, { status, updatedAt: new Date().toISOString() });
}
