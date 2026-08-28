import React, { useState } from 'react';
import { ArrowLeftRight, User, Clock, CalendarDays } from 'lucide-react';

const AVAILABLE_SHIFTS = [
  { id: 101, user: 'רועי כהן', date: '28/06/2026', time: '16:00 - 23:00', type: 'ערב', estimatedPay: '₪290', urgent: true },
  { id: 102, user: 'שיר אהרון', date: '30/06/2026', time: '08:00 - 16:00', type: 'בוקר', estimatedPay: '₪320', urgent: false },
];

export default function ShiftSwap() {
  const [requested, setRequested] = useState([]);

  const handleRequest = (id) => {
    if (!requested.includes(id)) {
      setRequested([...requested, id]);
    }
  };

  return (
    <div className="animate-slide-up" style={{ padding: '1.5rem', paddingBottom: '6rem' }}>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold mb-1">לוח החלפות</h1>
          <p className="text-secondary text-sm">קח משמרות וקבל בוסט לשכר החודשי.</p>
        </div>
        <button className="btn-secondary" style={{ padding: '0.5rem 1rem', fontSize: '0.85rem' }}>
          הצע משמרת
        </button>
      </div>

      <div className="flex-col gap-4">
        {AVAILABLE_SHIFTS.map(shift => {
          const isRequested = requested.includes(shift.id);
          
          return (
            <div key={shift.id} className="glass-panel" style={{ padding: '1.25rem', position: 'relative', overflow: 'hidden' }}>
              {shift.urgent && (
                <div style={{ position: 'absolute', top: 0, right: 0, background: 'var(--accent-danger)', color: 'white', fontSize: '0.65rem', fontWeight: 'bold', padding: '4px 12px', borderBottomLeftRadius: '8px' }}>
                  דחוף! מחר
                </div>
              )}
              
              <div className="flex items-center gap-3 mb-3">
                <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-secondary)' }}>
                  <User size={20} />
                </div>
                <div>
                  <div className="font-bold text-sm">{shift.user} מציע/ה משמרת {shift.type}</div>
                  <div className="text-xs text-secondary flex gap-2 mt-1">
                    <span className="flex items-center gap-1"><CalendarDays size={12}/> {shift.date}</span>
                    <span className="flex items-center gap-1"><Clock size={12}/> {shift.time}</span>
                  </div>
                </div>
              </div>

              <div className="flex justify-between items-center mt-4 pt-3" style={{ borderTop: '1px solid var(--border-glass)' }}>
                <div>
                  <div className="text-xs text-secondary">שכר צפוי (עבורך)</div>
                  <div className="font-bold number-font text-gradient-green text-lg">{shift.estimatedPay}</div>
                </div>
                
                <button 
                  className={isRequested ? "btn-secondary" : "btn-primary"} 
                  style={{ 
                    padding: '0.5rem 1.25rem', 
                    fontSize: '0.875rem',
                    background: isRequested ? '#f1f5f9' : undefined,
                    color: isRequested ? 'var(--text-secondary)' : undefined,
                    boxShadow: isRequested ? 'none' : undefined
                  }}
                  onClick={() => handleRequest(shift.id)}
                  disabled={isRequested}
                >
                  {isRequested ? 'ממתין לאישור מנהל' : 'אני אקח!'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      
      <div className="mt-8 p-4 bg-blue-50 rounded-2xl text-center" style={{ background: 'rgba(59, 130, 246, 0.05)', borderRadius: 'var(--radius-lg)' }}>
        <p className="text-sm font-medium text-blue-800" style={{ color: 'var(--accent-primary)' }}>
          האלגוריתם מציע לך רק משמרות שלא חופפות ללו"ז שלך ומותאמות להכשרה שלך.
        </p>
      </div>
    </div>
  );
}
