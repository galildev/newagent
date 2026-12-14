// מייבאים את ספריית ריאקט כדי שנוכל להריץ קומפוננטות
import React from 'react';
// מייבאים את ReactDOM כדי לחבר את האפליקציה ל-HTML שבדפדפן
import ReactDOM from 'react-dom/client';
// מייבאים את הקומפוננטה הראשית של כל האפליקציה
import App from './App.jsx';
// מייבאים את קובץ העיצוב הראשי של המערכת
import './index.css';
// מייבאים את הפונקציה שמעדכנת פרטי עובד במסד הנתונים
import { updateEmployee } from './services/firebaseService';

// תיקון זמני: מורידים את המשתמש uri8304@gmail.com מתפקיד מנכ"ל לתפקיד מנהל
updateEmployee('uri8304@gmail.com', { role: 'manager' }).catch(function (e) {
  // אם התיקון כבר התבצע או שהמשתמש לא קיים מדפיסים הודעה לקונסול
  console.log('fix already applied or user not found');
});

// מאתרים בדף ה-HTML את האלמנט עם המזהה root שבו תוצג האפליקציה
const rootElement = document.getElementById('root');

// יוצרים שורש של ריאקט ומציירים בתוכו את האפליקציה
ReactDOM.createRoot(rootElement).render(
  // עוטפים ב-StrictMode כדי לקבל אזהרות עזר במהלך הפיתוח
  <React.StrictMode>
    {/* הקומפוננטה הראשית של המערכת */}
    <App />
  </React.StrictMode>,
);
