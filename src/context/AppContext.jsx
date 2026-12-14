// מייבאים מריאקט את הכלים ליצירת קונטקסט, שמירת מצב והפעלת אפקטים
import React, { createContext, useContext, useState, useEffect } from 'react';
// מייבאים את פונקציות העבודה מול פיירבייס (משמרות, אימות ומשתמשים)
import { getEmployeeShifts, addShift as addShiftToDb, removeShift as removeShiftFromDb, updateShift, subscribeToAuthChanges, getEmployeeByEmail, logoutUser } from '../services/firebaseService';

// יוצרים אובייקט קונטקסט משותף שישמור את המידע הגלובלי של האפליקציה
const AppContext = createContext();

// מגדירים ערכי ברירת מחדל להגדרות משתמש חדש
const DEFAULT_SETTINGS = {
  name: 'משתמש חדש',
  baseRate: 40,
  receivesTravel: true,
  email: ''
};

// פונקציית עזר שטוענת את ההגדרות מהזיכרון המקומי של הדפדפן
function loadInitialSettings() {
  try {
    // מנסים לקרוא את מחרוזת ההגדרות השמורה ב-localStorage
    const saved = localStorage.getItem('ai_settings');
    // אם נמצאו הגדרות שמורות ממירים אותן חזרה לאובייקט
    if (saved) {
      return JSON.parse(saved);
    }
    // אם אין כלום שמור מחזירים את ברירת המחדל
    return DEFAULT_SETTINGS;
  } catch (e) {
    // אם הקריאה או הפענוח נכשלו מדפיסים שגיאה ומחזירים ברירת מחדל
    console.error('Failed to parse settings from localStorage', e);
    return DEFAULT_SETTINGS;
  }
}

// קומפוננטת הספק שעוטפת את כל האפליקציה ומשתפת איתה נתונים ופונקציות
export function AppProvider({ children }) {
  // רשימת המשמרות של המשתמש המחובר
  const [shifts, setShifts] = useState([]);
  // אובייקט המשתמש המחובר כרגע ממסד הנתונים
  const [currentUser, setCurrentUser] = useState(null);
  // תפקיד המשתמש המחובר (employee, independent, manager, ceo)
  const [userRole, setUserRole] = useState(null);
  // דגל שמציין האם עדיין בודקים את מצב ההתחברות מול פיירבייס
  const [loadingAuth, setLoadingAuth] = useState(true);
  // מזהה העסק הפעיל כשהמנכ"ל נכנס לצפות בסניף מסוים
  const [activeBusinessId, setActiveBusinessId] = useState(null);
  // הגדרות המשתמש שנטענות בהתחלה מהזיכרון המקומי
  const [settings, setSettings] = useState(loadInitialSettings);

  // מאזינים לשינויים במצב ההתחברות של פיירבייס בעליית האפליקציה
  useEffect(() => {
    // נרשמים להאזנה לשינויי התחברות ושומרים את פונקציית ביטול ההרשמה
    const unsubscribe = subscribeToAuthChanges(async (user) => {
      // בודקים אם יש משתמש מחובר עם כתובת אימייל
      if (user && user.email) {
        try {
          // קוראים איזו סביבת עבודה נבחרה (עצמאי או שכיר)
          let workspace = localStorage.getItem('active_workspace');
          // אם לא שמור כלום, ברירת המחדל היא סביבת עצמאי
          if (!workspace) {
            workspace = 'independent';
          }

          // ממירים את המייל לאותיות קטנות כדי למנוע בעיות התאמה
          const lowerEmail = user.email.toLowerCase();
          // אם המשתמש בסביבת עצמאי מוסיפים למייל את הסיומת _ind
          let virtualEmail = lowerEmail;
          if (workspace === 'independent') {
            virtualEmail = lowerEmail + '_ind';
          }

          // מביאים ממסד הנתונים את רשומת העובד לפי המייל הווירטואלי
          const employeeData = await getEmployeeByEmail(virtualEmail);
          // אם נמצא עובד תואם במסד הנתונים
          if (employeeData) {
            // שומרים את פרטי העובד במצב האפליקציה
            setCurrentUser(employeeData);
            // קובעים את התפקיד שלו (ברירת מחדל employee)
            const role = employeeData.role || 'employee';
            setUserRole(role);
            // מעדכנים את ההגדרות המקומיות בפרטים שהגיעו מהענן
            setSettings((prev) => {
              return {
                ...prev,
                name: employeeData.name,
                email: employeeData.email,
                baseRate: employeeData.baseRate
              };
            });

            // טוענים משמרות אוטומטית רק לעובדים רגילים או עצמאים ולא למנהלים או מנכ"ל
            if (employeeData.role !== 'ceo' && employeeData.role !== 'manager') {
              // שולפים את המשמרות של העובד מפיירבייס
              const fbShifts = await getEmployeeShifts(employeeData.email);
              // שומרים את המשמרות במצב המקומי
              setShifts(fbShifts);
            }
          } else {
            // אם המשתמש לא נמצא בטבלת העובדים מאפסים את המשתמש והתפקיד
            setCurrentUser(null);
            setUserRole(null);
          }
        } catch (e) {
          // מדפיסים שגיאה אם טעינת פרטי המשתמש נכשלה
          console.error("Error fetching user data", e);
        }
      } else {
        // אם המשתמש התנתק מאפסים את כל הנתונים האישיים
        setCurrentUser(null);
        setUserRole(null);
        setShifts([]);
      }
      // מסמנים שסיימנו לבדוק את מצב ההתחברות
      setLoadingAuth(false);
    });

    // מנקים את ההאזנה כשקומפוננטת הספק יורדת מהמסך
    return () => {
      unsubscribe();
    };
  }, []);

  // שומרים את ההגדרות ב-localStorage בכל פעם שהן משתנות
  useEffect(() => {
    // ממירים את האובייקט לטקסט JSON ושומרים בדפדפן
    localStorage.setItem('ai_settings', JSON.stringify(settings));
  }, [settings]);

  // פונקציה להוספת משמרת חדשה לענן ולרשימה המקומית
  const addShift = async (start, end) => {
    // אם אין משתמש מחובר לא ממשיכים
    if (!currentUser) {
      return;
    }
    // בונים את אובייקט המשמרת החדשה
    const newShift = { start, end, employeeEmail: currentUser.email };
    try {
      // שומרים את המשמרת במסד הנתונים ומקבלים אותה בחזרה עם מזהה
      const added = await addShiftToDb(newShift);
      // מוסיפים את המשמרת החדשה לסוף רשימת המשמרות במצב
      setShifts((prev) => {
        return [...prev, added];
      });
    } catch (e) {
      // מדפיסים שגיאה ומציגים הודעה למשתמש במקרה של תקלה
      console.error(e);
      alert('שגיאה בשמירת משמרת בענן');
    }
  };

  // פונקציה למחיקת משמרת לפי המזהה שלה
  const deleteShift = async (id) => {
    try {
      // מוחקים את המשמרת ממסד הנתונים
      await removeShiftFromDb(id);
      // בונים רשימה חדשה בלי המשמרת שנמחקה
      const remainingShifts = [];
      for (let i = 0; i < shifts.length; i++) {
        if (shifts[i].id !== id) {
          remainingShifts.push(shifts[i]);
        }
      }
      // מעדכנים את רשימת המשמרות במסך
      setShifts(remainingShifts);
    } catch (e) {
      // מדפיסים שגיאה ומודיעים למשתמש
      console.error(e);
      alert('שגיאה במחיקת משמרת מהענן');
    }
  };

  // פונקציה לעדכון פרטים של משמרת קיימת
  const editShift = async (id, updates) => {
    try {
      // מעדכנים את המשמרת במסד הנתונים
      await updateShift(id, updates);
      // יוצרים רשימה מעודכנת של המשמרות
      const updatedShifts = [];
      for (let i = 0; i < shifts.length; i++) {
        const shift = shifts[i];
        // אם זו המשמרת שעודכנה ממזגים לתוכה את השינויים
        if (shift.id === id) {
          updatedShifts.push({ ...shift, ...updates });
        } else {
          updatedShifts.push(shift);
        }
      }
      // מעדכנים את מצב המשמרות
      setShifts(updatedShifts);
    } catch (e) {
      // מדפיסים שגיאה ומציגים התראה
      console.error(e);
      alert('שגיאה בעדכון משמרת');
    }
  };

  // פונקציה לעדכון הגדרות המשתמש ופרטיו הנוכחיים במצב המקומי
  const updateSettings = (newSettings) => {
    // ממזגים את ההגדרות החדשות עם הקיימות
    setSettings((prev) => {
      return { ...prev, ...newSettings };
    });
    // מעדכנים גם את אובייקט המשתמש המחובר
    setCurrentUser((prev) => {
      if (prev) {
        return { ...prev, ...newSettings };
      }
      return newSettings;
    });
  };

  // פונקציה שמאפשרת למנכ"ל להיכנס לממשק של סניף ספציפי
  const impersonateBranch = (businessId) => {
    // שומרים את מזהה הסניף הפעיל
    setActiveBusinessId(businessId);
  };

  // פונקציה שמסיימת את הצפייה של המנכ"ל בסניף ספציפי
  const stopImpersonating = () => {
    // מאפסים את מזהה הסניף הפעיל
    setActiveBusinessId(null);
  };

  // מרכזים את כל הערכים והפונקציות שיועברו בקונטקסט
  const contextValue = {
    shifts,
    settings,
    currentUser,
    userRole,
    loadingAuth,
    activeBusinessId,
    impersonateBranch,
    stopImpersonating,
    addShift,
    deleteShift,
    editShift,
    updateSettings
  };

  // עוטפים את רכיבי הבנים בקונטקסט כדי שיוכלו לגשת לנתונים
  return (
    <AppContext.Provider value={contextValue}>
      {/* מציגים את כל הקומפוננטות הפנימיות */}
      {children}
    </AppContext.Provider>
  );
}

// פונקציית עזר נוחה לשליפת הנתונים מהקונטקסט בכל קומפוננטה
export function useAppContext() {
  // מחזירים את הערכים הנוכחיים מתוך AppContext
  return useContext(AppContext);
}
