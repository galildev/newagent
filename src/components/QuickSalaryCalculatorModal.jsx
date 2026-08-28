import React, { useState } from 'react';
import { calculateNetSalary } from '../utils/taxCalculator2026';
import { Calculator, X, DollarSign, Award, ShieldCheck, CheckCircle2 } from 'lucide-react';

export default function QuickSalaryCalculatorModal({ isOpen, onClose }) {
  const [grossInput, setGrossInput] = useState(10000);
  const [creditPoints, setCreditPoints] = useState(2.25);
  const [isPeripheral, setIsPeripheral] = useState(false);

  if (!isOpen) return null;

  const result = calculateNetSalary(parseFloat(grossInput) || 0, parseFloat(creditPoints) || 2.25, {
    isPeripheralResident: isPeripheral
  });

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={onClose}>
      <div style={{ background: 'white', borderRadius: '24px', padding: '1.75rem', width: '100%', maxWidth: '420px', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }} onClick={e => e.stopPropagation()}>
        
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          <div style={{ fontWeight: 800, fontSize: '1.15rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Calculator size={22} color="#2563eb" /> מחשבון שכר מהיר (ברוטו ⇆ נטו)
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><X size={20}/></button>
        </div>

        {/* Inputs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.25rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.35rem' }}>שכר ברוטו חודשי (₪)</label>
            <input 
              type="number" step="100" 
              value={grossInput} onChange={e => setGrossInput(e.target.value)}
              style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '1.1rem', fontWeight: 800, color: '#2563eb', outline: 'none' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.35rem' }}>נקודות זיכוי במס</label>
            <input 
              type="number" step="0.25" 
              value={creditPoints} onChange={e => setCreditPoints(e.target.value)}
              style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', outline: 'none' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', background: '#f5f3ff', padding: '0.75rem', borderRadius: '12px', border: '1px solid #ddd6fe' }}>
            <input 
              type="checkbox" id="calcPeripheral" 
              checked={isPeripheral} onChange={e => setIsPeripheral(e.target.checked)}
              style={{ width: '1.1rem', height: '1.1rem', accentColor: '#7c3aed' }}
            />
            <label htmlFor="calcPeripheral" style={{ fontSize: '0.85rem', fontWeight: 800, color: '#5b21b6', cursor: 'pointer' }}>
              תושב יישוב מוטב 🏔️ (פטור ממס הכנסה)
            </label>
          </div>
        </div>

        {/* Live Calculation Results Card */}
        <div style={{ background: 'linear-gradient(135deg, #0f172a, #1e1b4b)', borderRadius: '20px', padding: '1.25rem', color: 'white', textAlgin: 'center' }}>
          <div style={{ fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 700, textAlign: 'center', marginBottom: '0.2rem' }}>שכר נטו מחושב לחודש</div>
          <div style={{ fontSize: '2.2rem', fontWeight: 800, textAlign: 'center', color: '#34d399', fontFamily: "'Heebo', sans-serif", lineHeight: 1, marginBottom: '1rem' }}>
            ₪{result.net}
          </div>

          <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.78rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#e2e8f0' }}>
              <span>שכר ברוטו:</span>
              <span style={{ fontWeight: 800 }}>₪{result.gross}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#fca5a5' }}>
              <span>מס הכנסה:</span>
              <span style={{ fontWeight: 800 }}>-₪{result.deductions.tax}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#fca5a5' }}>
              <span>ביטוח לאומי + בריאות:</span>
              <span style={{ fontWeight: 800 }}>-₪{(parseFloat(result.deductions.btl) + parseFloat(result.deductions.health)).toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', color: '#fca5a5' }}>
              <span>פנסיה (6%):</span>
              <span style={{ fontWeight: 800 }}>-₪{result.deductions.pension}</span>
            </div>
            <div style={{ borderTop: '1px dashed rgba(255,255,255,0.2)', paddingTop: '0.4rem', marginTop: '0.2rem', display: 'flex', justifyContent: 'space-between', color: '#93c5fd' }}>
              <span>עלות מעביד כוללת:</span>
              <span style={{ fontWeight: 800 }}>₪{result.employerCost.totalCost}</span>
            </div>
          </div>
        </div>

        <button onClick={onClose} style={{ width: '100%', marginTop: '1rem', padding: '0.85rem', background: '#f1f5f9', color: '#475569', border: 'none', borderRadius: '14px', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer' }}>
          סגור מחשבון
        </button>

      </div>
    </div>
  );
}
