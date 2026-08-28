import React, { createContext, useContext, useState, useEffect } from 'react';
import { getEmployeeShifts, addShift as addShiftToDb, removeShift as removeShiftFromDb, updateShift, subscribeToAuthChanges, getEmployeeByEmail, logoutUser } from '../services/firebaseService';

const AppContext = createContext();

export function AppProvider({ children }) {
  const [shifts, setShifts] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [userRole, setUserRole] = useState(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [activeBusinessId, setActiveBusinessId] = useState(null);
  
  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('ai_settings');
      return saved ? JSON.parse(saved) : { name: 'משתמש חדש', baseRate: 40, receivesTravel: true, email: '' };
    } catch (e) {
      console.error('Failed to parse settings from localStorage', e);
      return { name: 'משתמש חדש', baseRate: 40, receivesTravel: true, email: '' };
    }
  });

  // Listen to Firebase Auth
  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges(async (user) => {
      if (user && user.email) {
        try {
          const workspace = localStorage.getItem('active_workspace') || 'independent';
          const virtualEmail = workspace === 'independent' ? user.email.toLowerCase() + '_ind' : user.email.toLowerCase();
          
          const employeeData = await getEmployeeByEmail(virtualEmail);
          if (employeeData) {
            setCurrentUser(employeeData);
            setUserRole(employeeData.role || 'employee');
            setSettings(prev => ({ ...prev, name: employeeData.name, email: employeeData.email, baseRate: employeeData.baseRate }));
            
            // Only load shifts automatically if they are not manager/ceo
            if (employeeData.role !== 'ceo' && employeeData.role !== 'manager') {
              const fbShifts = await getEmployeeShifts(employeeData.email);
              setShifts(fbShifts);
            }
          } else {
            setCurrentUser(null);
            setUserRole(null);
            // Force logout from Firebase Auth if DB record was deleted
            logoutUser();
          }
        } catch (e) {
          console.error("Error fetching user data", e);
        }
      } else {
        setCurrentUser(null);
        setUserRole(null);
        setShifts([]);
      }
      setLoadingAuth(false);
    });
    
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    localStorage.setItem('ai_settings', JSON.stringify(settings));
  }, [settings]);

  const addShift = async (start, end) => {
    if (!currentUser) return;
    const newShift = { start, end, employeeEmail: currentUser.email };
    try {
      const added = await addShiftToDb(newShift);
      setShifts(prev => [...prev, added]);
    } catch (e) {
      console.error(e);
      alert('שגיאה בשמירת משמרת בענן');
    }
  };

  const deleteShift = async (id) => {
    try {
      await removeShiftFromDb(id);
      setShifts(shifts.filter(s => s.id !== id));
    } catch (e) {
      console.error(e);
      alert('שגיאה במחיקת משמרת מהענן');
    }
  };

  const editShift = async (id, updates) => {
    try {
      await updateShift(id, updates);
      setShifts(shifts.map(s => s.id === id ? { ...s, ...updates } : s));
    } catch (e) {
      console.error(e);
      alert('שגיאה בעדכון משמרת');
    }
  };

  const updateSettings = (newSettings) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
    setCurrentUser(prev => (prev ? { ...prev, ...newSettings } : newSettings));
  };

  const impersonateBranch = (businessId) => {
    setActiveBusinessId(businessId);
  };
  
  const stopImpersonating = () => {
    setActiveBusinessId(null);
  };

  return (
    <AppContext.Provider value={{ shifts, settings, currentUser, userRole, loadingAuth, activeBusinessId, impersonateBranch, stopImpersonating, addShift, deleteShift, editShift, updateSettings }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  return useContext(AppContext);
}
