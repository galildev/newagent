// מייבאים את ריאקט ואת useState לניהול רשימת הקבלות ושדות הזנת ההכנסה החדשה
import React, { useState } from 'react';
// מייבאים את פונקציות החישוב של עוסק זעיר ופטור ואת תקרת ההכנסה השנתית
import { calculateOsekZairTaxes, checkPaturLimit, OSEK_PATUR_LIMIT } from '../../utils/selfEmployedCalculator';
// מייבאים אייקונים מתאימים לכותרות, להתראות ולכפתור הפקת הדוח
import { Calculator, AlertCircle, FileCheck2, DollarSign, TrendingUp, DownloadCloud } from 'lucide-react';

// עמוד הנהלת החשבונות לעוסק זעיר / פטור: הזנת קבלות, מעקב תקרת פטור וחישוב מס שנתי
export default function BookkeepingDashboard() {
  // רשימת ההכנסות (קבלות) שכבר הוזנו במערכת, עם שתי דוגמאות התחלתיות
  const [incomes, setIncomes] = useState([
    { id: 1, date: '2026-06-01', amount: 15000, desc: 'פרויקט פיתוח חודשי' },
    { id: 2, date: '2026-06-15', amount: 8000, desc: 'ייעוץ חברת הייטק' }
  ]);
  // סטייט לסכום הקבלה החדשה שהמשתמש מקליד
  const [newAmount, setNewAmount] = useState('');
  // סטייט לתיאור העבודה או הקבלה החדשה
  const [newDesc, setNewDesc] = useState('');

  // מחשבים בלולאה פשוטה את סך כל ההכנסות מכל הקבלות שברשימה
  let totalIncome = 0;
  for (let i = 0; i < incomes.length; i++) {
    totalIncome += parseFloat(incomes[i].amount) || 0;
  }

  // מחשבים את נתוני המס השנתיים לפי מודל עוסק זעיר (הוצאות מוכרות 30%, מס הכנסה, ביטוח לאומי ורווח נקי)
  const taxData = calculateOsekZairTaxes(totalIncome);
  // בודקים מה מצב ההכנסות ביחס לתקרת עוסק פטור השנתית
  const limitStatus = checkPaturLimit(totalIncome);

  // פונקציה שמוסיפה קבלה חדשה לרשימת ההכנסות
  const handleAddIncome = (e) => {
    // מונעים מהטופס לרענן את העמוד
    e.preventDefault();
    // אם המשתמש לא הזין סכום או תיאור לא מוסיפים קבלה ריקה
    if (!newAmount || !newDesc) {
      return;
    }

    // שומרים את התאריך של היום בפורמט YYYY-MM-DD
    const todayDate = new Date().toISOString().split('T')[0];
    // יוצרים אובייקט קבלה חדש עם מזהה ייחודי
    const newIncomeItem = {
      id: Date.now(),
      date: todayDate,
      amount: parseFloat(newAmount),
      desc: newDesc
    };

    // מוסיפים את הקבלה החדשה לסוף רשימת ההכנסות
    setIncomes([...incomes, newIncomeItem]);
    // מנקים את שני שדות הטופס כדי שאפשר יהיה להזין את הקבלה הבאה
    setNewAmount('');
    setNewDesc('');
  };

  // מחשבים מחלקות CSS ורוחב לפס ההתקדמות של תקרת העוסק הפטור
  const limitCardStyle = limitStatus.isExceeded ? 'border-red-500 bg-red-50' : 'border-blue-500';
  const limitIconStyle = limitStatus.isExceeded ? 'text-red-500' : 'text-blue-500';
  const progressBarColor = limitStatus.isExceeded ? 'bg-red-500' : 'bg-blue-500';
  // מגבילים את רוחב פס ההתקדמות ל-100% לכל היותר כדי שלא יגלוש מהמסגרת
  const progressWidthPercent = Math.min(limitStatus.percentage, 100);
  // בודקים האם להציג אזהרת התקרבות לתקרה (מעל 85% אך עדיין לא עבר את התקרה)
  const isNearLimit = limitStatus.percentage > 85 && !limitStatus.isExceeded;

  // מחזירים את ממשק לוח הנהלת החשבונות לעצמאים
  return (
    <div className="animate-slide-up" style={{ padding: '2rem', paddingBottom: '6rem' }}>

      {/* כותרת ראשית של עמוד הנהלת החשבונות */}
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
            <Calculator className="text-blue-500" /> הנהלת חשבונות - עוסק זעיר / פטור
          </h1>
          <p className="text-secondary">הכן את הדוח השנתי למס הכנסה בקליק אחד.</p>
        </div>
      </div>

      {/* פריסת שתי עמודות: צד אחד להזנת קבלות וצד שני למעקב תקרה וחישוב מיסים */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">

        {/* עמודה ראשונה: טופס הזנת קבלות, רשימת הכנסות וכפתור הפקת דוח שנתי */}
        <div className="flex-col gap-6">
          {/* כרטיסיית הזנת ורשימת ההכנסות */}
          <div className="glass-panel p-6">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <DollarSign className="text-green-500" /> הזנת הכנסות (קבלות)
            </h2>

            {/* טופס הוספת קבלה חדשה */}
            <form onSubmit={handleAddIncome} className="flex gap-4 mb-6">
              {/* שדה תיאור ההכנסה */}
              <input
                type="text"
                placeholder="תיאור (למשל: ייעוץ)"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                className="flex-1 p-3 rounded-lg border border-gray-200"
              />
              {/* שדה סכום הקבלה בשקלים */}
              <input
                type="number"
                placeholder="סכום (₪)"
                value={newAmount}
                onChange={(e) => setNewAmount(e.target.value)}
                className="w-32 p-3 rounded-lg border border-gray-200"
              />
              {/* כפתור שמירה להוספת הקבלה לרשימה */}
              <button type="submit" className="bg-green-500 text-white px-6 py-3 rounded-lg font-bold hover:bg-green-600 transition-colors">
                הוסף קבלה
              </button>
            </form>

            {/* רשימה נגללת של כל הקבלות שהוזנו */}
            <div className="max-h-60 overflow-y-auto pr-2">
              {incomes.map((inc) => (
                <div key={inc.id} className="flex justify-between items-center p-3 border-b border-gray-100 last:border-0 hover:bg-gray-50">
                  <div>
                    <div className="font-bold">{inc.desc}</div>
                    <div className="text-xs text-gray-500">{inc.date}</div>
                  </div>
                  <div className="font-bold text-green-600">₪{inc.amount.toLocaleString()}</div>
                </div>
              ))}
            </div>
          </div>

          {/* כפתור הפקת נתונים לשידור הדוח השנתי למס הכנסה */}
          <button className="w-full bg-blue-600 text-white p-4 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-blue-700 shadow-lg transition-transform hover:scale-105">
            <DownloadCloud size={24} />
            הפק נתונים לשידור דוח שנתי 2026
          </button>
        </div>

        {/* עמודה שנייה: מד תקרת עוסק פטור וסיכום חישוב מס עוסק זעיר */}
        <div className="flex-col gap-6">

          {/* כרטיסיית מעקב אחרי תקרת עוסק פטור השנתית */}
          <div className={`glass-panel p-6 border-t-4 ${limitCardStyle}`}>
            <h3 className="font-bold mb-2 flex items-center gap-2">
              <TrendingUp className={limitIconStyle} />
              תקרת עוסק פטור 2026
            </h3>
            {/* הצגת סכום ההכנסות עד כה מול סכום התקרה המותרת */}
            <div className="flex justify-between mb-1 text-sm">
              <span>₪{totalIncome.toLocaleString()} הכנסות</span>
              <span>תקרה: ₪{OSEK_PATUR_LIMIT.toLocaleString()}</span>
            </div>
            {/* פס התקדמות ויזואלי שממחיש כמה אחוז מהתקרה נוצלו */}
            <div className="w-full bg-gray-200 rounded-full h-3 mb-2 overflow-hidden">
              <div
                className={`h-3 rounded-full transition-all ${progressBarColor}`}
                style={{ width: `${progressWidthPercent}%` }}
              ></div>
            </div>
            {/* אזהרה כתומה כשמתקרבים מעל 85% מהתקרה */}
            {isNearLimit && (
              <p className="text-orange-500 text-xs font-bold mt-2 flex items-center gap-1">
                <AlertCircle size={14} /> אזהרה: אתה מתקרב לתקרת עוסק פטור!
              </p>
            )}
            {/* התראה אדומה במקרה של חריגה מתקרת עוסק פטור */}
            {limitStatus.isExceeded && (
              <p className="text-red-600 text-sm font-bold mt-2 flex items-center gap-1">
                <AlertCircle size={16} /> חריגה! עליך לפתוח תיק עוסק מורשה במע"מ לאלתר.
              </p>
            )}
          </div>

          {/* כרטיסיית סיכום שנת המס לפי אלגוריתם עוסק זעיר */}
          <div className="glass-panel p-6 bg-gradient-to-br from-white to-blue-50">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <FileCheck2 className="text-blue-600" /> סיכום שנת מס (אלגוריתם עוסק זעיר)
            </h2>

            {/* פירוט כל שורות החישוב מהכנסה ברוטו ועד לרווח הנקי */}
            <div className="flex-col gap-3">
              {/* שורת מחזור עסקאות ברוטו */}
              <div className="flex justify-between items-center p-3 bg-white rounded-lg border border-gray-100 shadow-sm">
                <span className="text-gray-600">סך הכנסות ברוטו (מחזור עסקאות):</span>
                <span className="font-bold text-lg">₪{taxData.totalIncome.toLocaleString()}</span>
              </div>

              {/* שורת הוצאות מוכרות אוטומטיות של 30% לפי רפורמת עוסק זעיר */}
              <div className="flex justify-between items-center p-3 bg-green-50 rounded-lg border border-green-100 text-green-800">
                <span className="flex items-center gap-1">
                  הוצאות מוכרות אוטומטית (30%)
                  <span className="text-xs bg-green-200 px-2 py-0.5 rounded-full">רפורמה 2024</span>
                </span>
                <span className="font-bold">- ₪{taxData.recognizedExpenses.toLocaleString()}</span>
              </div>

              {/* קו מפריד לפני חישוב המיסים */}
              <div className="border-t border-gray-200 my-2"></div>

              {/* שורת ההכנסה החייבת במס */}
              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-500">הכנסה חייבת מס:</span>
                <span className="font-bold">₪{taxData.netIncomeBeforeTax.toLocaleString()}</span>
              </div>

              {/* שורת צפי מס הכנסה שנתי */}
              <div className="flex justify-between items-center text-sm text-red-500 mt-2">
                <span>צפי תשלום מס הכנסה (שנתי):</span>
                <span className="font-bold">- ₪{taxData.estimatedIncomeTax.toLocaleString()}</span>
              </div>

              {/* שורת צפי דמי ביטוח לאומי שנתיים */}
              <div className="flex justify-between items-center text-sm text-red-500 mt-2">
                <span>צפי דמי ביטוח לאומי (שנתי):</span>
                <span className="font-bold">- ₪{taxData.estimatedBTL.toLocaleString()}</span>
              </div>

              {/* קו מפריד לפני התוצאה הסופית */}
              <div className="border-t border-gray-200 my-4"></div>

              {/* קופסת התוצאה הסופית: הרווח הנקי המשוער שנותר בכיס */}
              <div className="flex justify-between items-center bg-blue-600 text-white p-4 rounded-xl shadow-inner">
                <span className="text-lg font-bold">רווח נקי משוער נותר בכיס:</span>
                <span className="text-2xl font-bold">₪{taxData.finalNetIncome.toLocaleString()}</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
