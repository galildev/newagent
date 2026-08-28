import React, { useState, useEffect } from 'react';
import { DollarSign, Coins, CheckCircle2, CalendarDays, Clock, Trash2, TrendingUp, Sparkles } from 'lucide-react';
import { addRevenue, addTip, getAllRevenues, getAllTips, getAllEmployees } from '../../services/firebaseService';

export default function CashierManagement() {
  const [newRevenueData, setNewRevenueData] = useState({ 
    date: new Date().toISOString().split('T')[0], 
    shiftType: 'יום שלם', 
    amount: '' 
  });
  
  const [newTipsData, setNewTipsData] = useState({ 
    date: new Date().toISOString().split('T')[0], 
    shiftType: 'יום שלם', 
    amount: '' 
  });

  const [recentRevenues, setRecentRevenues] = useState([]);
  const [recentTips, setRecentTips] = useState([]);

  useEffect(() => {
    async function loadData() {
      try {
        const revs = await getAllRevenues();
        const tips = await getAllTips();
        const emps = await getAllEmployees();
        
        setEmployees(emps);
        
        // Sort by most recent
        setRecentRevenues(revs.sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5));
        setRecentTips(tips.sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5));
      } catch(err) {
        console.error(err);
      }
    }
    loadData();
  }, []);

  const handleAddRevenue = async (e) => {
    e.preventDefault();
    const newRev = {
      date: newRevenueData.date,
      shiftType: newRevenueData.shiftType,
      amount: parseFloat(newRevenueData.amount) || 0,
      timestamp: new Date().toISOString()
    };
    try {
      const added = await addRevenue(newRev);
      setRecentRevenues([added, ...recentRevenues].slice(0, 5));
      setNewRevenueData({ date: new Date().toISOString().split('T')[0], shiftType: 'יום שלם', amount: '' });
      alert('הכנסות עודכנו בהצלחה!');
    } catch (err) {
      console.error(err);
      alert('שגיאה בשמירת הכנסות.');
    }
  };

  const [employees, setEmployees] = useState([]);

  const handleAddTips = async (e) => {
    e.preventDefault();
    if (employees.length === 0) {
      alert('שגיאה: אי אפשר לחלק טיפים - אין עובדים פעילים במערכת!');
      return;
    }
    
    try {
      const added = await addTip({
        ...newTipsData,
        amount: parseFloat(newTipsData.amount)
      });
      setRecentTips([added, ...recentTips].slice(0, 5));
      setNewTipsData({ date: new Date().toISOString().split('T')[0], shiftType: 'יום שלם', amount: '' });
      alert('טיפים הוזנו בהצלחה! הכסף חולק לעובדים.');
    } catch(err) {
      console.error(err);
      alert('שגיאה בשמירת טיפים.');
    }
  };

  const getShiftBadge = (shiftType) => {
    switch(shiftType) {
      case 'בוקר': return <span className="bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded text-xs font-bold">בוקר</span>;
      case 'צהריים': return <span className="bg-orange-100 text-orange-700 px-2 py-0.5 rounded text-xs font-bold">צהריים</span>;
      case 'ערב': return <span className="bg-purple-100 text-purple-700 px-2 py-0.5 rounded text-xs font-bold">ערב</span>;
      case 'לילה': return <span className="bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded text-xs font-bold">לילה</span>;
      default: return <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded text-xs font-bold">{shiftType}</span>;
    }
  };

  return (
    <div className="animate-slide-up" style={{ padding: '2rem' }}>
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">קופה וטיפים (סגירת משמרת)</h1>
        <p className="text-secondary">הזן נתוני מכירות וטיפים בסוף כל משמרת כדי לעדכן את השכר והדוחות באופן אוטומטי.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
        
        {/* REVENUE SECTION */}
        <div className="glass-panel" style={{ padding: '2rem' }}>
          <h2 className="text-xl font-bold mb-6 flex items-center gap-2 text-blue-600">
            <DollarSign /> הזנת הכנסות קופה
          </h2>
          
          <form onSubmit={handleAddRevenue} className="flex-col gap-4 mb-8">
            <div>
              <label className="block text-sm font-bold mb-1">תאריך</label>
              <input required type="date" value={newRevenueData.date} onChange={e => setNewRevenueData({...newRevenueData, date: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }} />
            </div>
            <div>
              <label className="block text-sm font-bold mb-1">משמרת</label>
              <select value={newRevenueData.shiftType} onChange={e => setNewRevenueData({...newRevenueData, shiftType: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}>
                <option value="יום שלם">יום שלם</option>
                <option value="בוקר">בוקר</option>
                <option value="צהריים">צהריים</option>
                <option value="ערב">ערב</option>
                <option value="לילה">לילה</option>
                <option value="שבת">סוף שבוע (שבת)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold mb-1">סה"כ הכנסות ברוטו (₪)</label>
              <input required type="number" placeholder="לדוגמה: 4500" value={newRevenueData.amount} onChange={e => setNewRevenueData({...newRevenueData, amount: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }} />
            </div>
            <button type="submit" className="btn-primary w-full py-3 mt-2 flex justify-center items-center gap-2">
              <CheckCircle2 size={18} /> שמור הכנסה
            </button>
          </form>

          <div>
            <h3 className="font-bold text-sm mb-4 text-gray-700 flex items-center gap-2">
              <TrendingUp size={16} /> היסטוריית פדיון קופה (5 אחרונים)
            </h3>
            <div className="flex-col gap-3">
              {recentRevenues.map((rev, idx) => (
                <div key={idx} className="flex justify-between items-center p-4 bg-white rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all">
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
                  <div className="text-left">
                    <div className="font-bold text-lg text-green-600">₪{rev.amount.toLocaleString()}</div>
                  </div>
                </div>
              ))}
              {recentRevenues.length === 0 && (
                <div className="text-center p-6 bg-gray-50 rounded-xl border border-dashed border-gray-200 text-gray-400 text-sm">
                  אין הזנות קופה עדיין.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* TIPS SECTION */}
        <div className="glass-panel" style={{ padding: '2rem' }}>
          <h2 className="text-xl font-bold mb-6 flex items-center gap-2 text-amber-600">
            <Coins /> קופת טיפים / בונוסים
          </h2>
          
          <form onSubmit={handleAddTips} className="flex-col gap-4 mb-8">
            <div>
              <label className="block text-sm font-bold mb-1">תאריך המשמרת</label>
              <input required type="date" value={newTipsData.date} onChange={e => setNewTipsData({...newTipsData, date: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }} />
            </div>
            <div>
              <label className="block text-sm font-bold mb-1">איזו משמרת?</label>
              <select value={newTipsData.shiftType} onChange={e => setNewTipsData({...newTipsData, shiftType: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }}>
                <option value="יום שלם">יום שלם</option>
                <option value="בוקר">בוקר</option>
                <option value="צהריים">צהריים</option>
                <option value="ערב">ערב</option>
                <option value="לילה">לילה</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold mb-1">סך הטיפים לחלוקה (₪)</label>
              <input required type="number" value={newTipsData.amount} onChange={e => setNewTipsData({...newTipsData, amount: e.target.value})} placeholder="לדוגמה: 1500" style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0' }} />
            </div>
            <button type="submit" className="btn-secondary w-full py-3 mt-2 flex justify-center items-center gap-2" style={{ background: '#fffbeb', color: '#d97706', borderColor: '#fcd34d' }}>
              <CheckCircle2 size={18} /> חלק טיפים לעובדים
            </button>
          </form>

          <div>
            <h3 className="font-bold text-sm mb-4 text-amber-700 flex items-center gap-2">
              <Sparkles size={16} /> יומן טרונצ'ו (5 אחרונים)
            </h3>
            <div className="flex-col gap-3">
              {recentTips.map((tip, idx) => (
                <div key={idx} className="flex justify-between items-center p-4 bg-white rounded-xl border border-amber-100 shadow-sm hover:shadow-md transition-all relative overflow-hidden">
                  <div className="absolute left-0 top-0 bottom-0 w-1 bg-amber-400"></div>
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
                  <div className="text-left">
                    <div className="font-bold text-lg text-amber-500">₪{tip.amount.toLocaleString()}</div>
                  </div>
                </div>
              ))}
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
