import React, { useState, useEffect } from 'react';
import { calculateOsekZairTaxes, checkPaturLimit, OSEK_PATUR_LIMIT } from '../../utils/selfEmployedCalculator';
import { Calculator, AlertCircle, FileCheck2, DollarSign, TrendingUp, DownloadCloud } from 'lucide-react';

export default function BookkeepingDashboard() {
  const [incomes, setIncomes] = useState([
    { id: 1, date: '2026-06-01', amount: 15000, desc: 'פרויקט פיתוח חודשי' },
    { id: 2, date: '2026-06-15', amount: 8000, desc: 'ייעוץ חברת הייטק' }
  ]);
  const [newAmount, setNewAmount] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const totalIncome = incomes.reduce((sum, item) => sum + parseFloat(item.amount), 0);
  const taxData = calculateOsekZairTaxes(totalIncome);
  const limitStatus = checkPaturLimit(totalIncome);

  const handleAddIncome = (e) => {
    e.preventDefault();
    if (!newAmount || !newDesc) return;
    
    const newInc = {
      id: Date.now(),
      date: new Date().toISOString().split('T')[0],
      amount: parseFloat(newAmount),
      desc: newDesc
    };
    setIncomes([...incomes, newInc]);
    setNewAmount('');
    setNewDesc('');
  };

  return (
    <div className="animate-slide-up" style={{ padding: '2rem', paddingBottom: '6rem' }}>
      
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
            <Calculator className="text-blue-500" /> הנהלת חשבונות - עוסק זעיר / פטור
          </h1>
          <p className="text-secondary">הכן את הדוח השנתי למס הכנסה בקליק אחד.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        
        {/* Left Column - Income Entry */}
        <div className="flex-col gap-6">
          <div className="glass-panel p-6">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <DollarSign className="text-green-500" /> הזנת הכנסות (קבלות)
            </h2>
            <form onSubmit={handleAddIncome} className="flex gap-4 mb-6">
              <input 
                type="text" 
                placeholder="תיאור (למשל: ייעוץ)" 
                value={newDesc}
                onChange={e => setNewDesc(e.target.value)}
                className="flex-1 p-3 rounded-lg border border-gray-200"
              />
              <input 
                type="number" 
                placeholder="סכום (₪)" 
                value={newAmount}
                onChange={e => setNewAmount(e.target.value)}
                className="w-32 p-3 rounded-lg border border-gray-200"
              />
              <button type="submit" className="bg-green-500 text-white px-6 py-3 rounded-lg font-bold hover:bg-green-600 transition-colors">
                הוסף קבלה
              </button>
            </form>

            <div className="max-h-60 overflow-y-auto pr-2">
              {incomes.map(inc => (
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

          <button className="w-full bg-blue-600 text-white p-4 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-blue-700 shadow-lg transition-transform hover:scale-105">
            <DownloadCloud size={24} /> 
            הפק נתונים לשידור דוח שנתי 2026
          </button>
        </div>

        {/* Right Column - Dashboard & AI Calculations */}
        <div className="flex-col gap-6">
          
          {/* Limit Tracker */}
          <div className={`glass-panel p-6 border-t-4 ${limitStatus.isExceeded ? 'border-red-500 bg-red-50' : 'border-blue-500'}`}>
            <h3 className="font-bold mb-2 flex items-center gap-2">
              <TrendingUp className={limitStatus.isExceeded ? 'text-red-500' : 'text-blue-500'} /> 
              תקרת עוסק פטור 2026
            </h3>
            <div className="flex justify-between mb-1 text-sm">
              <span>₪{totalIncome.toLocaleString()} הכנסות</span>
              <span>תקרה: ₪{OSEK_PATUR_LIMIT.toLocaleString()}</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3 mb-2 overflow-hidden">
              <div 
                className={`h-3 rounded-full transition-all ${limitStatus.isExceeded ? 'bg-red-500' : 'bg-blue-500'}`}
                style={{ width: `${Math.min(limitStatus.percentage, 100)}%` }}
              ></div>
            </div>
            {limitStatus.percentage > 85 && !limitStatus.isExceeded && (
              <p className="text-orange-500 text-xs font-bold mt-2 flex items-center gap-1">
                <AlertCircle size={14}/> אזהרה: אתה מתקרב לתקרת עוסק פטור! 
              </p>
            )}
            {limitStatus.isExceeded && (
              <p className="text-red-600 text-sm font-bold mt-2 flex items-center gap-1">
                <AlertCircle size={16}/> חריגה! עליך לפתוח תיק עוסק מורשה במע"מ לאלתר.
              </p>
            )}
          </div>

          {/* AI Tax Calculator */}
          <div className="glass-panel p-6 bg-gradient-to-br from-white to-blue-50">
            <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
              <FileCheck2 className="text-blue-600" /> סיכום שנת מס (אלגוריתם עוסק זעיר)
            </h2>
            
            <div className="flex-col gap-3">
              <div className="flex justify-between items-center p-3 bg-white rounded-lg border border-gray-100 shadow-sm">
                <span className="text-gray-600">סך הכנסות ברוטו (מחזור עסקאות):</span>
                <span className="font-bold text-lg">₪{taxData.totalIncome.toLocaleString()}</span>
              </div>
              
              <div className="flex justify-between items-center p-3 bg-green-50 rounded-lg border border-green-100 text-green-800">
                <span className="flex items-center gap-1">
                  הוצאות מוכרות אוטומטית (30%) 
                  <span className="text-xs bg-green-200 px-2 py-0.5 rounded-full">רפורמה 2024</span>
                </span>
                <span className="font-bold">- ₪{taxData.recognizedExpenses.toLocaleString()}</span>
              </div>

              <div className="border-t border-gray-200 my-2"></div>

              <div className="flex justify-between items-center text-sm">
                <span className="text-gray-500">הכנסה חייבת מס:</span>
                <span className="font-bold">₪{taxData.netIncomeBeforeTax.toLocaleString()}</span>
              </div>
              
              <div className="flex justify-between items-center text-sm text-red-500 mt-2">
                <span>צפי תשלום מס הכנסה (שנתי):</span>
                <span className="font-bold">- ₪{taxData.estimatedIncomeTax.toLocaleString()}</span>
              </div>
              
              <div className="flex justify-between items-center text-sm text-red-500 mt-2">
                <span>צפי דמי ביטוח לאומי (שנתי):</span>
                <span className="font-bold">- ₪{taxData.estimatedBTL.toLocaleString()}</span>
              </div>

              <div className="border-t border-gray-200 my-4"></div>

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
