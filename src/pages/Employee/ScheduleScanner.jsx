import React, { useState } from 'react';
import { useAppContext } from '../../context/AppContext';
import { Camera, Image as ImageIcon, UploadCloud, CheckCircle, Zap, Plus, Clock } from 'lucide-react';
import { format } from 'date-fns';

export default function ScheduleScanner() {
  const { addShift } = useAppContext();
  const [activeTab, setActiveTab] = useState('manual'); // 'ai' or 'manual'
  
  // AI State
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);

  // Manual Entry State
  const [manualDate, setManualDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [manualStart, setManualStart] = useState('08:00');
  const [manualEnd, setManualEnd] = useState('16:00');
  const [added, setAdded] = useState(false);

  const handleScan = () => {
    setScanning(true);
    // Simulate AI OCR scanning
    setTimeout(() => {
      setScanning(false);
      setResult({
        detectedName: 'דני השועל',
        shiftsFound: 4,
        estimatedPay: '₪1,240'
      });
      // Mock add one shift
      const mockStart = `${format(new Date(), 'yyyy-MM-dd')}T08:00`;
      const mockEnd = `${format(new Date(), 'yyyy-MM-dd')}T17:30`;
      addShift(mockStart, mockEnd);
    }, 2500);
  };

  const handleManualAdd = async (e) => {
    e.preventDefault();
    if (!manualDate || !manualStart || !manualEnd) return;
    
    // Construct valid Date strings
    const startStr = `${manualDate}T${manualStart}:00`;
    const endStr = `${manualDate}T${manualEnd}:00`;
    
    // Manual shifts require manager approval
    const email = localStorage.getItem('employee_auth');
    if (!email) return;
    
    const { addShift: addShiftToDb } = await import('../../services/firebaseService');
    const shiftData = {
      start: startStr,
      end: endStr,
      employeeEmail: email,
      status: 'pending_approval',
      flagReason: 'הוזן ידנית על ידי העובד',
      createdAt: new Date().toISOString()
    };
    await addShiftToDb(shiftData);
    
    setAdded(true);
    setTimeout(() => setAdded(false), 3000);
  };

  return (
    <div className="animate-slide-up" style={{ padding: '1.5rem', paddingBottom: '6rem' }}>
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-bold mb-2">הוספת משמרות</h1>
        <p className="text-secondary text-sm">סרוק סידור עבודה או הזן משמרת ידנית לחישוב.</p>
      </div>

      <div className="flex justify-center mb-6 bg-gray-100 rounded-full p-1" style={{ background: 'rgba(255,255,255,0.5)', border: '1px solid var(--border-glass)' }}>
        <button 
          className={`flex-1 py-2 rounded-full font-bold text-sm transition-all ${activeTab === 'manual' ? 'bg-white shadow-sm text-primary' : 'text-secondary'}`}
          onClick={() => setActiveTab('manual')}
          style={{ background: activeTab === 'manual' ? 'white' : 'transparent' }}
        >
          הזנה ידנית
        </button>
        <button 
          className={`flex-1 py-2 rounded-full font-bold text-sm transition-all ${activeTab === 'ai' ? 'bg-white shadow-sm text-primary' : 'text-secondary'}`}
          onClick={() => setActiveTab('ai')}
          style={{ background: activeTab === 'ai' ? 'white' : 'transparent', color: activeTab === 'ai' ? 'var(--accent-primary)' : 'var(--text-secondary)' }}
        >
          <Zap size={14} className="inline mr-1" /> סריקת AI
        </button>
      </div>

      {activeTab === 'manual' && (
        <div className="glass-panel" style={{ padding: '2rem' }}>
          <form onSubmit={handleManualAdd}>
            <div className="mb-4">
              <label className="block font-bold text-sm mb-2">תאריך המשמרת</label>
              <input 
                type="date" 
                value={manualDate}
                onChange={(e) => setManualDate(e.target.value)}
                style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)', background: 'white' }}
                required
              />
            </div>
            
            <div className="flex gap-4 mb-6">
              <div className="flex-1">
                <label className="block font-bold text-sm mb-2">שעת התחלה</label>
                <input 
                  type="time" 
                  value={manualStart}
                  onChange={(e) => setManualStart(e.target.value)}
                  style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)', background: 'white' }}
                  required
                />
              </div>
              <div className="flex-1">
                <label className="block font-bold text-sm mb-2">שעת סיום</label>
                <input 
                  type="time" 
                  value={manualEnd}
                  onChange={(e) => setManualEnd(e.target.value)}
                  style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)', background: 'white' }}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn-primary w-full text-lg py-3" style={{ padding: '1rem' }}>
              <Plus size={20} /> הוסף משמרת לחישוב
            </button>
            
            {added && (
              <div className="mt-4 text-center font-bold" style={{ color: '#d97706', background: '#fffbeb', padding: '0.75rem', borderRadius: '12px', border: '1px solid #fde68a', fontSize: '0.9rem' }}>
                ✅ המשמרת נשלחה לאישור מנהל. היא תיכנס לחישוב רק לאחר אישור.
              </div>
            )}
          </form>
        </div>
      )}

      {activeTab === 'ai' && (
        <>
          {!result && !scanning && (
            <div className="glass-panel" style={{ padding: '2rem', textAlign: 'center', borderStyle: 'dashed', borderWidth: '2px', borderColor: 'var(--accent-primary)' }}>
              <div className="flex justify-center gap-4 mb-6">
                <button className="btn-primary flex-col" style={{ padding: '1.5rem', width: '100px', height: '100px' }} onClick={handleScan}>
                  <Camera size={32} />
                  <span style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>מצלמה</span>
                </button>
                <button className="btn-secondary flex-col" style={{ padding: '1.5rem', width: '100px', height: '100px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-primary)' }} onClick={handleScan}>
                  <ImageIcon size={32} />
                  <span style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>גלריה</span>
                </button>
              </div>
              <p className="text-xs text-secondary">סרוק ותן ל-AI למשוך הכל ישר ללוח הבקרה.</p>
            </div>
          )}

          {scanning && (
            <div className="glass-panel pulse-animation" style={{ padding: '3rem 2rem', textAlign: 'center' }}>
              <UploadCloud size={48} color="var(--accent-primary)" style={{ margin: '0 auto 1.5rem auto' }} className="animate-bounce" />
              <h2 className="font-bold text-lg mb-2">מפענח תמונה...</h2>
              
              <div style={{ width: '100%', height: '6px', background: '#e2e8f0', borderRadius: '4px', marginTop: '2rem', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: '50%', background: 'var(--accent-primary)', borderRadius: '4px', animation: 'progress 2.5s ease-in-out forwards' }}></div>
              </div>
            </div>
          )}

          {result && (
            <div className="glass-panel animate-slide-up" style={{ padding: '2rem', textAlign: 'center' }}>
              <CheckCircle size={48} color="var(--accent-secondary)" style={{ margin: '0 auto 1.5rem auto' }} />
              <h2 className="font-bold text-xl mb-4">הסריקה הושלמה!</h2>
              
              <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: 'var(--radius-md)', textAlign: 'right', marginBottom: '1.5rem' }}>
                <p className="text-sm mb-2"><span className="text-secondary">שם שזוהה:</span> <span className="font-bold">{result.detectedName}</span></p>
                <p className="text-sm mb-2"><span className="text-secondary">משמרות שנוספו:</span> <span className="font-bold">משמרת 1 (הדמיה)</span></p>
              </div>
              
              <button className="btn-primary w-full" onClick={() => setResult(null)}>
                סרוק עוד
              </button>
            </div>
          )}
        </>
      )}
      
      <style>{`
        @keyframes progress {
          0% { width: 0%; }
          50% { width: 70%; }
          100% { width: 100%; }
        }
        .animate-bounce {
          animation: bounce 1s infinite alternate;
        }
        @keyframes bounce {
          from { transform: translateY(0px); }
          to { transform: translateY(-10px); }
        }
      `}</style>
    </div>
  );
}
