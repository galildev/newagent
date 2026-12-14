// מייבאים את ריאקט ואת ההוקים לניהול מצב וטעינת נתונים
import React, { useState, useEffect } from 'react';
// מייבאים אייקונים לכסף, טיפים, אישורים ותאריכים
import { DollarSign, Coins, CheckCircle2, CalendarDays, Clock, Trash2, TrendingUp, Sparkles } from 'lucide-react';
// מייבאים פונקציות מפיירבייס להוספה ושליפה של הכנסות, טיפים ועובדים
import { addRevenue, addTip, getAllRevenues, getAllTips, getAllEmployees } from '../../services/firebaseService';

// פונקציית עזר שמחזירה את התאריך של היום בפורמט YYYY-MM-DD
function getTodayDateString() {
  return new Date().toISOString().split('T')[0];
}

// קומפוננטת הזנת קופה וטיפים בסגירת משמרת
export default function CashierManagement() {
  // שדות הטופס להזנת הכנסת קופה חדשה
  const [newRevenueData, setNewRevenueData] = useState({
    date: getTodayDateString(),
    shiftType: 'יום שלם',
    amount: ''
  });

  // שדות הטופס להזנת קופת טיפים חדשה לחלוקה
  const [newTipsData, setNewTipsData] = useState({
    date: getTodayDateString(),
    shiftType: 'יום שלם',
    amount: ''
  });

  // 5 רשומות ההכנסות האחרונות להצגה בהיסטוריה
  const [recentRevenues, setRecentRevenues] = useState([]);
  // 5 רשומות הטיפים האחרונות להצגה ביומן
  const [recentTips, setRecentTips] = useState([]);
  // רשימת העובדים הפעילים כדי לוודא שיש למי לחלק טיפים
  const [employees, setEmployees] = useState([]);

  // טעינת היסטוריית ההכנסות, הטיפים והעובדים בעליית העמוד
  useEffect(() => {
    // פונקציה אסינכרונית לשליפת הנתונים מפיירבייס
    async function loadData() {
      try {
        // מושכים הכנסות, טיפים ועובדים מהענן
        const revs = await getAllRevenues();
        const tips = await getAllTips();
        const emps = await getAllEmployees();

        // שומרים את רשימת העובדים בסטייט
        setEmployees(emps);

        // ממיינים את ההכנסות מהחדשה לישנה ולוקחים רק את 5 האחרונות
        const sortedRevs = revs.sort((a, b) => new Date(b.date) - new Date(a.date));
        setRecentRevenues(sortedRevs.slice(0, 5));

        // ממיינים את הטיפים מהחדש לישן ולוקחים רק את 5 האחרונים
        const sortedTips = tips.sort((a, b) => new Date(b.date) - new Date(a.date));
        setRecentTips(sortedTips.slice(0, 5));
      } catch (err) {
        // מדפיסים שגיאה אם הייתה תקלה בטעינה
        console.error(err);
      }
    }
    // מריצים את הטעינה
    loadData();
  }, []);

  // טיפול בשליחת טופס הזנת הכנסת קופה חדשה
  const handleAddRevenue = async (e) => {
    // מונעים רענון ברירת מחדל של הדפדפן
    e.preventDefault();
    // בונים את אובייקט ההכנסה החדש לשמירה בענן
    const newRev = {
      date: newRevenueData.date,
      shiftType: newRevenueData.shiftType,
      amount: parseFloat(newRevenueData.amount) || 0,
      timestamp: new Date().toISOString()
    };
    try {
      // שומרים את ההכנסה בפיירבייס
      const added = await addRevenue(newRev);
      // מוסיפים לראש הרשימה המקומית ושומרים עד 5 אחרונים
      const updatedList = [added, ...recentRevenues].slice(0, 5);
      setRecentRevenues(updatedList);
      // מאפסים את שדות הטופס להזנה הבאה
      setNewRevenueData({ date: getTodayDateString(), shiftType: 'יום שלם', amount: '' });
      // מציגים הודעת הצלחה
      alert('הכנסות עודכנו בהצלחה!');
    } catch (err) {
      // במקרה של תקלה מדפיסים שגיאה ומודיעים למשתמש
      console.error(err);
      alert('שגיאה בשמירת הכנסות.');
    }
  };

  // טיפול בשליחת טופס הזנת טיפים לחלוקה בין העובדים
  const handleAddTips = async (e) => {
    // מונעים רענון עמוד
    e.preventDefault();
    // מוודאים שיש לפחות עובד אחד פעיל במערכת לפני חלוקת טיפים
    if (employees.length === 0) {
      alert('שגיאה: אי אפשר לחלק טיפים - אין עובדים פעילים במערכת!');
      return;
    }

    try {
      // שומרים את רשומת הטיפים החדשה בפיירבייס עם הסכום כמספר
      const added = await addTip({
        ...newTipsData,
        amount: parseFloat(newTipsData.amount)
      });
      // מעדכנים את רשימת 5 הטיפים האחרונים
      const updatedTips = [added, ...recentTips].slice(0, 5);
      setRecentTips(updatedTips);
      // מאפסים את טופס הטיפים
      setNewTipsData({ date: getTodayDateString(), shiftType: 'יום שלם', amount: '' });
      // מציגים הודעת הצלחה
      alert('טיפים הוזנו בהצלחה! הכסף חולק לעובדים.');
    } catch (err) {
      // מדפיסים שגיאה ומודיעים למשתמש
      console.error(err);
      alert('שגיאה בשמירת טיפים.');
    }
  };

  // מחזירה תגית צבעונית מתאימה לפי סוג המשמרת
  const getShiftBadge = (shiftType) => {
    // בודקים איזה סוג משמרת זו ובוחרים צבע מתאים
    if (shiftType === 'בוקר') {
      return <span className="bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded text-xs font-bold">בוקר</span>;
    }
    if (shiftType === 'צהריים') {
      return <span className="bg-orange-100 text-orange-700 px-2 py-0.5 rounded text-xs font-bold">צהריים</span>;
    }
    if (shiftType === 'ערב') {
      return <span className="bg-purple-100 text-purple-700 px-2 py-0.5 rounded text-xs font-bold">ערב</span>;
    }
    if (shiftType === 'לילה') {
      return <span className="bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded text-xs font-bold">לילה</span>;
    }
    // ברירת מחדל לשאר סוגי המשמרות (יום שלם, שבת וכו')
    return <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded text-xs font-bold">{shiftType}</span>;
  };

  return (
    <div className="animate-slide-up" style={{ padding: '2rem' }}>
      {/* כותרת העמוד ותיאור */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">קופה וטיפים (סגירת משמרת)</h1>
        <p className="text-secondary">הזן נתוני מכירות וטיפים בסוף כל משמרת כדי לעדכן את השכר והדוחות באופן אוטומטי.</p>
      </div>

      {/* פריסת שתי עמודות: צד ימין הכנסות קופה, צד שמאל קופת טיפים */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>

        {/* כרטיס הזנת הכנסות קופה והיסטוריית פדיון */}
        <div className="glass-panel" style={{ padding: '2rem' }}>
          {/* כותרת אזור ההכנסות */}
          <h2 className="text-xl font-bold mb-6 flex items-center gap-2 text-blue-600">
            <DollarSign /> הזנת הכנסות קופה
          </h2>

          {/* טופס הזנת פדיון קופה חדש */}
          <form onSubmit={handleAddRevenue} className="flex-col gap-4 mb-8">
            {/* שדה תאריך ההכנסה */}
            <div>
              <label className="block text-sm font-bold mb-1">תאריך</label>
              <input
                required
                type="date"
                value={newRevenueData.date}
                onChange={e => setNewRevenueData({ ...newRevenueData, date: e.target.value })}
                style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}
              />
            </div>
            {/* שדה בחירת משמרת */}
            <div>
              <label className="block text-sm font-bold mb-1">משמרת</label>
              <select
                value={newRevenueData.shiftType}
                onChange={e => setNewRevenueData({ ...newRevenueData, shiftType: e.target.value })}
                style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}
              >
                <option value="יום שלם">יום שלם</option>
                <option value="בוקר">בוקר</option>
                <option value="צהריים">צהריים</option>
                <option value="ערב">ערב</option>
                <option value="לילה">לילה</option>
                <option value="שבת">סוף שבוע (שבת)</option>
              </select>
            </div>
            {/* שדה סכום ההכנסות ברוטו בשקלים */}
            <div>
              <label className="block text-sm font-bold mb-1">סה"כ הכנסות ברוטו (₪)</label>
              <input
                required
                type="number"
                placeholder="לדוגמה: 4500"
                value={newRevenueData.amount}
                onChange={e => setNewRevenueData({ ...newRevenueData, amount: e.target.value })}
                style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}
              />
            </div>
            {/* כפתור שליחה ושמירת ההכנסה */}
            <button type="submit" className="btn-primary w-full py-3 mt-2 flex justify-center items-center gap-2">
              <CheckCircle2 size={18} /> שמור הכנסה
            </button>
          </form>

          {/* רשימת 5 ההכנסות האחרונות שהוזנו */}
          <div>
            {/* כותרת היסטוריית פדיון קופה */}
            <h3 className="font-bold text-sm mb-4 text-gray-700 flex items-center gap-2">
              <TrendingUp size={16} /> היסטוריית פדיון קופה (5 אחרונים)
            </h3>
            {/* כרטיסיות ההכנסות האחרונות */}
            <div className="flex-col gap-3">
              {recentRevenues.map((rev, idx) => (
                <div key={idx} className="flex justify-between items-center p-4 bg-white rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all">
                  {/* צד ימין: אייקון, תאריך ותגית משמרת */}
                  <div className="flex items-center gap-4">
                    <div className="bg-green-50 p-2 rounded-lg text-green-600">
                      <DollarSign size={20} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-gray-800">{new Date(rev.date).toLocaleDateString('he-IL')}</span>
                        {getShiftBadge(rev.shiftType)}
                      </div>
                      <div className="text-xs text-gray-400 flex items-center gap-1">
                        <Clock size={12} /> עודכן לאחרונה
                      </div>
                    </div>
                  </div>
                  {/* צד שמאל: סכום הפדיון */}
                  <div className="text-left">
                    <div className="font-bold text-lg text-green-600">₪{rev.amount.toLocaleString()}</div>
                  </div>
                </div>
              ))}
              {/* הודעת מצב ריק אם עדיין אין הזנות קופה */}
              {recentRevenues.length === 0 && (
                <div className="text-center p-6 bg-gray-50 rounded-xl border border-dashed border-gray-200 text-gray-400 text-sm">
                  אין הזנות קופה עדיין.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* כרטיס קופת טיפים ובונוסים ויומן טרונצ'ו */}
        <div className="glass-panel" style={{ padding: '2rem' }}>
          {/* כותרת אזור הטיפים */}
          <h2 className="text-xl font-bold mb-6 flex items-center gap-2 text-amber-600">
            <Coins /> קופת טיפים / בונוסים
          </h2>

          {/* טופס הזנת טיפים לחלוקה בין עובדי המשמרת */}
          <form onSubmit={handleAddTips} className="flex-col gap-4 mb-8">
            {/* שדה תאריך המשמרת */}
            <div>
              <label className="block text-sm font-bold mb-1">תאריך המשמרת</label>
              <input
                required
                type="date"
                value={newTipsData.date}
                onChange={e => setNewTipsData({ ...newTipsData, date: e.target.value })}
                style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}
              />
            </div>
            {/* שדה בחירת סוג המשמרת */}
            <div>
              <label className="block text-sm font-bold mb-1">איזו משמרת?</label>
              <select
                value={newTipsData.shiftType}
                onChange={e => setNewTipsData({ ...newTipsData, shiftType: e.target.value })}
                style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}
              >
                <option value="יום שלם">יום שלם</option>
                <option value="בוקר">בוקר</option>
                <option value="צהריים">צהריים</option>
                <option value="ערב">ערב</option>
                <option value="לילה">לילה</option>
              </select>
            </div>
            {/* שדה סכום הטיפים לחלוקה */}
            <div>
              <label className="block text-sm font-bold mb-1">סך הטיפים לחלוקה (₪)</label>
              <input
                required
                type="number"
                value={newTipsData.amount}
                onChange={e => setNewTipsData({ ...newTipsData, amount: e.target.value })}
                placeholder="לדוגמה: 1500"
                style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}
              />
            </div>
            {/* כפתור שמירה וחלוקת טיפים */}
            <button type="submit" className="btn-secondary w-full py-3 mt-2 flex justify-center items-center gap-2" style={{ background: '#fffbeb', color: '#d97706', borderColor: '#fcd34d' }}>
              <CheckCircle2 size={18} /> חלק טיפים לעובדים
            </button>
          </form>

          {/* היסטוריית 5 חלוקות הטיפים האחרונות */}
          <div>
            {/* כותרת יומן הטיפים */}
            <h3 className="font-bold text-sm mb-4 text-amber-700 flex items-center gap-2">
              <Sparkles size={16} /> יומן טרונצ'ו (5 אחרונים)
            </h3>
            {/* רשימת כרטיסיות הטיפים */}
            <div className="flex-col gap-3">
              {recentTips.map((tip, idx) => (
                <div key={idx} className="flex justify-between items-center p-4 bg-white rounded-xl border border-amber-100 shadow-sm hover:shadow-md transition-all relative overflow-hidden">
                  {/* פס קישוט צהוב בצד שמאל של הכרטיסייה */}
                  <div className="absolute left-0 top-0 bottom-0 w-1 bg-amber-400"></div>
                  {/* צד ימין: אייקון מטבעות, תאריך, משמרת וסטטוס */}
                  <div className="flex items-center gap-4">
                    <div className="bg-amber-50 p-2 rounded-lg text-amber-500">
                      <Coins size={20} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-gray-800">{new Date(tip.date).toLocaleDateString('he-IL')}</span>
                        {getShiftBadge(tip.shiftType)}
                      </div>
                      <div className="text-xs text-amber-600/60 flex items-center gap-1">
                        <CheckCircle2 size={12} /> חולק לעובדים
                      </div>
                    </div>
                  </div>
                  {/* צד שמאל: סכום הטיפים שחולק */}
                  <div className="text-left">
                    <div className="font-bold text-lg text-amber-500">₪{tip.amount.toLocaleString()}</div>
                  </div>
                </div>
              ))}
              {/* הודעה במקרה שטרם הוזנו טיפים */}
              {recentTips.length === 0 && (
                <div className="text-center p-6 bg-amber-50/30 rounded-xl border border-dashed border-amber-200 text-amber-400 text-sm">
                  טרם הוזנו טיפים.
                </div>
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
