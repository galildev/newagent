import React, { useState } from 'react';
import { Calendar, X, Plus, Trash2, CheckCircle2, RefreshCw } from 'lucide-react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, getDay, setHours, setMinutes } from 'date-fns';

export default function RecurringShiftsModal({ isOpen, onClose, onGenerate }) {
  const [recurringRules, setRecurringRules] = useState([
    { dayOfWeek: 0, startTime: '08:00', endTime: '16:00' }, // Sunday
    { dayOfWeek: 1, startTime: '08:00', endTime: '16:00' }, // Monday
    { dayOfWeek: 2, startTime: '08:00', endTime: '16:00' }, // Tuesday
    { dayOfWeek: 3, startTime: '08:00', endTime: '16:00' }, // Wednesday
    { dayOfWeek: 4, startTime: '08:00', endTime: '16:00' }  // Thursday
  ]);

  const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

  if (!isOpen) return null;

  const handleAddRule = () => {
    setRecurringRules(prev => [...prev, { dayOfWeek: 0, startTime: '08:00', endTime: '16:00' }]);
  };

  const handleRemoveRule = (index) => {
    setRecurringRules(prev => prev.filter((_, i) => i !== index));
  };

  const handleRuleChange = (index, field, value) => {
    setRecurringRules(prev => prev.map((rule, i) => {
      if (i === index) {
        return { ...rule, [field]: value };
      }
      return rule;
    }));
  };

  const handleGenerateShifts = (e) => {
    e.preventDefault();
    const now = new Date();
    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);
    const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });

    const generatedShifts = [];

    daysInMonth.forEach(date => {
      const dayOfWeek = getDay(date); // 0 = Sun
      const matchingRules = recurringRules.filter(r => parseInt(r.dayOfWeek) === dayOfWeek);

      matchingRules.forEach(rule => {
        const [startH, startM] = rule.startTime.split(':').map(Number);
        const [endH, endM] = rule.endTime.split(':').map(Number);

        const startDate = setMinutes(setHours(new Date(date), startH), startM);
        let endDate = setMinutes(setHours(new Date(date), endH), endM);

        if (endDate <= startDate) {
          endDate = setMinutes(setHours(addDays(new Date(date), 1), endH), endM);
        }

        generatedShifts.push({
          startISO: startDate.toISOString(),
          endISO: endDate.toISOString()
        });
      });
    });

    if (generatedShifts.length === 0) {
      alert('לא הוגדרו ימים תקינים');
      return;
    }

    onGenerate(generatedShifts);
    onClose();
  };

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={onClose}>
      <div style={{ background: 'white', borderRadius: '24px', padding: '1.75rem', width: '100%', maxWidth: '440px', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }} onClick={e => e.stopPropagation()}>
        
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <div style={{ fontWeight: 800, fontSize: '1.15rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <RefreshCw size={22} color="#8b5cf6" /> מחולל משמרות קבועות
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><X size={20}/></button>
        </div>

        <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '1rem' }}>
          הגדר ימים ושעות עבודה קבועות בשבוע, והמערכת תולל אותן אוטומטית לכל ימי החודש הנוכחי בקליק אחד!
        </p>

        <form onSubmit={handleGenerateShifts} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
          {recurringRules.map((rule, idx) => (
            <div key={idx} style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <select 
                value={rule.dayOfWeek}
                onChange={e => handleRuleChange(idx, 'dayOfWeek', e.target.value)}
                style={{ padding: '0.5rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem', background: 'white', fontWeight: 700 }}
              >
                {DAY_NAMES.map((name, dIdx) => (
                  <option key={dIdx} value={dIdx}>יום {name}</option>
                ))}
              </select>

              <input 
                type="time" 
                value={rule.startTime}
                onChange={e => handleRuleChange(idx, 'startTime', e.target.value)}
                style={{ padding: '0.45rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
              />

              <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>עד</span>

              <input 
                type="time" 
                value={rule.endTime}
                onChange={e => handleRuleChange(idx, 'endTime', e.target.value)}
                style={{ padding: '0.45rem', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
              />

              <button 
                type="button" 
                onClick={() => handleRemoveRule(idx)}
                style={{ background: '#fef2f2', color: '#ef4444', border: 'none', borderRadius: '8px', padding: '0.45rem', cursor: 'pointer', marginRight: 'auto' }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}

          <button 
            type="button"
            onClick={handleAddRule}
            style={{ background: '#f5f3ff', color: '#7c3aed', border: '1px dashed #c4b5fd', borderRadius: '12px', padding: '0.65rem', fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem' }}
          >
            <Plus size={16} /> הוסף יום קבוע נוסף
          </button>

          <div style={{ display: 'flex', gap: '0.6rem', marginTop: '1rem' }}>
            <button 
              type="submit" 
              style={{ flex: 1, padding: '0.85rem', background: 'linear-gradient(135deg, #8b5cf6, #6d28d9)', color: 'white', border: 'none', borderRadius: '14px', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer' }}
            >
              הפק משמרות לחודש זה
            </button>
            <button type="button" onClick={onClose} style={{ flex: 1, padding: '0.85rem', background: '#f1f5f9', color: '#64748b', border: 'none', borderRadius: '14px', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer' }}>
              ביטול
            </button>
          </div>
        </form>

      </div>
    </div>
  );
}
