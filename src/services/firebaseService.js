import { auth, db } from '../firebase';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';

export function subscribeToAuthChanges(callback) {
  return onAuthStateChanged(auth, callback);
}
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

// =======================
// Authentication
// =======================

export async function loginUser(email, password) {
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  return userCredential.user;
}

export async function registerUser(email, password) {
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  return userCredential.user;
}

export async function logoutUser() {
  await signOut(auth);
}

// =======================
// Businesses (Firestore)
// =======================

export async function addBusiness(businessData) {
  const docRef = await addDoc(collection(db, "businesses"), businessData);
  return { id: docRef.id, ...businessData };
}

export async function getBusinessesByCeo(ceoEmail) {
  const q = query(collection(db, "businesses"), where("ceoEmail", "==", ceoEmail));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

export async function getAllBusinesses() {
  const querySnapshot = await getDocs(collection(db, "businesses"));
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

export async function getBusinessById(businessId) {
  const docRef = doc(db, "businesses", businessId);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    return { id: docSnap.id, ...docSnap.data() };
  }
  return null;
}

export async function updateBusiness(businessId, updates) {
  const docRef = doc(db, "businesses", businessId);
  await updateDoc(docRef, updates);
}

export async function deleteBusinessAndEmployees(businessId) {
  const emps = await getEmployeesByBusiness(businessId);
  const batch = writeBatch(db);
  
  // Delete all employees in this business
  emps.forEach(emp => {
    batch.delete(doc(db, "employees", emp.email || emp.id));
  });
  
  // Delete the business itself
  batch.delete(doc(db, "businesses", businessId));
  
  await batch.commit();
}

// =======================
// Employees (Firestore)
// =======================

// A mock initial seeder for the DB
export async function seedInitialEmployees() {
  const empRef = collection(db, "employees");
  const defaultEmployees = [
    { email: 'uriaebay@gmail.com', name: 'אוריה (מנכ"ל)', baseRate: 100, active: true, role: 'ceo' },
    { email: 'uri8304@gmail.com', name: 'מנהל סניף', baseRate: 60, active: true, role: 'manager' }
  ];

  for (let emp of defaultEmployees) {
    const dRef = doc(db, "employees", emp.email);
    const snap = await getDoc(dRef);
    if (!snap.exists()) {
      await setDoc(dRef, emp);
    }
  }
}

export async function resetDatabase() {
  const empSnapshot = await getDocs(collection(db, "employees"));
  const batch = writeBatch(db);
  empSnapshot.docs.forEach((docSnap) => {
    batch.delete(docSnap.ref);
  });
  await batch.commit();
  
  await seedInitialEmployees();
}

export async function getEmployeeByEmail(email) {
  const docRef = doc(db, "employees", email);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    return { id: docSnap.id, ...docSnap.data() };
  }
  return null;
}

export async function getAllEmployees() {
  const querySnapshot = await getDocs(collection(db, "employees"));
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

export async function getEmployeesByBusiness(businessId) {
  const q = query(collection(db, "employees"), where("businessId", "==", businessId));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

export async function addEmployee(employeeData) {
  // Use id or email as the document ID for easy lookup
  const docId = employeeData.id || employeeData.email;
  const docRef = doc(db, "employees", docId);
  await setDoc(docRef, employeeData);
  return { id: docRef.id, ...employeeData };
}

export async function updateEmployee(email, updates) {
  const docRef = doc(db, "employees", email);
  await updateDoc(docRef, updates);
}

export async function removeEmployee(email) {
  await deleteDoc(doc(db, "employees", email));
}

export async function addEmployeeDocument(email, docData) {
  const docRef = doc(db, "employees", email);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    const currentDocs = docSnap.data().documents || [];
    await updateDoc(docRef, { documents: [...currentDocs, docData] });
  }
}

export async function removeEmployeeDocument(email, documentId) {
  const docRef = doc(db, "employees", email);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    const currentDocs = docSnap.data().documents || [];
    await updateDoc(docRef, { documents: currentDocs.filter(d => d.id !== documentId) });
  }
}

// =======================
// Leave Requests (Firestore)
// =======================

export async function submitLeaveRequest(requestData) {
  const docRef = await addDoc(collection(db, "leaveRequests"), {
    ...requestData,
    createdAt: new Date().toISOString()
  });
  return { id: docRef.id, ...requestData };
}

export async function getLeaveRequests() {
  const querySnapshot = await getDocs(collection(db, "leaveRequests"));
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

export async function updateLeaveRequestStatus(requestId, status) {
  const docRef = doc(db, "leaveRequests", requestId);
  await updateDoc(docRef, { status, updatedAt: new Date().toISOString() });
}

// =======================
// Shifts (Firestore)
// =======================

export async function getEmployeeShifts(email) {
  const q = query(collection(db, "shifts"), where("employeeEmail", "==", email));
  const querySnapshot = await getDocs(q);
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

export async function addShift(shiftData) {
  const docRef = await addDoc(collection(db, "shifts"), shiftData);
  return { id: docRef.id, ...shiftData };
}

export async function removeShift(shiftId) {
  await deleteDoc(doc(db, "shifts", shiftId));
}

export async function updateShift(shiftId, updates) {
  const docRef = doc(db, "shifts", shiftId);
  await updateDoc(docRef, updates);
}

// Global shifts fetch for manager
export async function getAllShifts() {
  const querySnapshot = await getDocs(collection(db, "shifts"));
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

// =======================
// Revenues (Firestore)
// =======================

export async function addRevenue(revenueData) {
  const docRef = await addDoc(collection(db, "revenues"), revenueData);
  return { id: docRef.id, ...revenueData };
}

export async function getAllRevenues() {
  const querySnapshot = await getDocs(collection(db, "revenues"));
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

export async function deleteRevenue(revenueId) {
  await deleteDoc(doc(db, "revenues", revenueId));
}

// =======================
// Tips (Firestore)
// =======================

export async function addTip(tipData) {
  const docRef = await addDoc(collection(db, "tips"), tipData);
  return { id: docRef.id, ...tipData };
}

export async function getAllTips() {
  const querySnapshot = await getDocs(collection(db, "tips"));
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

// =======================
// Admin Settings (Firestore)
// =======================

export async function getAdminSettings() {
  const docRef = doc(db, "admin_settings", "global");
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    return docSnap.data();
  }
  return { monthlyBudget: 150000 }; // default
}

export async function updateAdminSettings(settings) {
  const docRef = doc(db, "admin_settings", "global");
  await setDoc(docRef, settings, { merge: true });
}

// =======================
// Constraints (Firestore)
// =======================

export async function getEmployeeConstraints(email, weekKey) {
  const docRef = doc(db, "constraints", `${email}_${weekKey}`);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    return docSnap.data();
  }
  return null;
}

export async function submitEmployeeConstraints(email, weekKey, constraintsData) {
  const docRef = doc(db, "constraints", `${email}_${weekKey}`);
  await setDoc(docRef, {
    employeeEmail: email,
    weekKey,
    ...constraintsData,
    submittedAt: new Date().toISOString()
  });
}

export async function getAllConstraintsForWeek(weekKey) {
  const q = query(collection(db, "constraints"), where("weekKey", "==", weekKey));
  const querySnapshot = await getDocs(q);
  const data = [];
  querySnapshot.forEach((doc) => {
    data.push({ id: doc.id, ...doc.data() });
  });
  return data;
}

// =======================
// Pension Requests (Firestore)
// =======================

export async function submitPensionRequest(requestData) {
  const docRef = await addDoc(collection(db, "pensionRequests"), {
    ...requestData,
    createdAt: new Date().toISOString()
  });
  return { id: docRef.id, ...requestData };
}

export async function getPensionRequests() {
  const querySnapshot = await getDocs(collection(db, "pensionRequests"));
  return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

export async function updatePensionRequestStatus(requestId, status) {
  const docRef = doc(db, "pensionRequests", requestId);
  await updateDoc(docRef, { status, updatedAt: new Date().toISOString() });
}

