import React from 'react';
import { BookOpen, X, ShieldAlert, Award, Clock, DollarSign, HeartHandshake, CheckCircle2 } from 'lucide-react';

export default function EmployeeRightsGuideModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={onClose}>
      <div style={{ background: 'white', borderRadius: '24px', padding: '1.75rem', width: '100%', maxWidth: '440px', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }} onClick={e => e.stopPropagation()}>
        
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.85rem' }}>
          <div style={{ fontWeight: 800, fontSize: '1.15rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <BookOpen size={22} color="#059669" /> זכויות עובדים ומדריך שכר (דיני עבודה)
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><X size={20}/></button>
        </div>

        {/* Content sections */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.85rem', color: '#334155' }}>
          
          <div style={{ background: '#eff6ff', padding: '1rem', borderRadius: '16px', border: '1px solid #bfdbfe' }}>
            <div style={{ fontWeight: 800, color: '#1d4ed8', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Clock size={16} /> שעות נוספות ושעות עבודה
            </div>
            <ul style={{ margin: 0, paddingRight: '1.2rem', lineHeight: 1.5, color: '#1e3a8a' }}>
              <li><strong>שבוע 5 ימים:</strong> יום רגיל עד 9 שעות. שעה 10-11 ב-125%, משעה 11+ ב-150%.</li>
              <li><strong>שבוע 6 ימים:</strong> יום רגיל עד 8 שעות. שעה 9-10 ב-125%, משעה 10+ ב-150%.</li>
              <li><strong>משמרת לילה (מעל 2 שעות בלילה):</strong> יום רגיל הוא 7 שעות בלבד.</li>
            </ul>
          </div>

          <div style={{ background: '#f5f3ff', padding: '1rem', borderRadius: '16px', border: '1px solid #ddd6fe' }}>
            <div style={{ fontWeight: 800, color: '#6d28d9', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Award size={16} /> שבתות וחגים
            </div>
            <ul style={{ margin: 0, paddingRight: '1.2rem', lineHeight: 1.5, color: '#4c1d95' }}>
              <li>שעות עבודה בשבת/חג מזכות בתשלום של לפחות <strong>150%</strong>.</li>
              <li>שעות נוספות בשבת: שעתיים ראשונות ב-<strong>175%</strong>, מעל שעתיים ב-<strong>200%</strong>!</li>
            </ul>
          </div>

          <div style={{ background: '#fffbeb', padding: '1rem', borderRadius: '16px', border: '1px solid #fef3c7' }}>
            <div style={{ fontWeight: 800, color: '#b45309', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <DollarSign size={16} /> החזרי נסיעות וארוחות
            </div>
            <ul style={{ margin: 0, paddingRight: '1.2rem', lineHeight: 1.5, color: '#78350f' }}>
              <li>החזר נסיעות מקסימלי בחוק: <strong>22.60 ₪ ליום עבודה</strong> (או לפי קילומטראז' בהסכם).</li>
              <li>ניכוי אוכל מהשכר מותר רק במידה וניתנה ארוחה בפועל או בהסכמה מפורשת.</li>
            </ul>
          </div>

          <div style={{ background: '#ecfdf5', padding: '1rem', borderRadius: '16px', border: '1px solid #a7f3d0' }}>
            <div style={{ fontWeight: 800, color: '#047857', marginBottom: '0.35rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <HeartHandshake size={16} /> פנסיה, קרן השתלמות ונקודות זיכוי
            </div>
            <ul style={{ margin: 0, paddingRight: '1.2rem', lineHeight: 1.5, color: '#064e3b' }}>
              <li><strong>פנסיה חובה:</strong> 6% עובד + 6.5% מעסיק + 6% פיצויים.</li>
              <li><strong>נקודת זיכוי בשנת 2026:</strong> שווה 242 ₪ לחודש.</li>
              <li><strong>תושב יישוב מוטב:</strong> זכאי להנחה/פטור ממס הכנסה בהתאם למקום המגורים.</li>
            </ul>
          </div>

        </div>

        <button onClick={onClose} style={{ width: '100%', marginTop: '1.25rem', padding: '0.85rem', background: '#059669', color: 'white', border: 'none', borderRadius: '14px', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer' }}>
          הבנתי, תודה!
        </button>

      </div>
    </div>
  );
}
