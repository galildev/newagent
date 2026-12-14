// ייבוא ריאקט והוק useState לשמירת נתוני הטופס
import React, { useState } from 'react';
// ייבוא הקונטקסט הכללי כדי לקרוא ולעדכן את הגדרות המשתמש
import { useAppContext } from '../../context/AppContext';
// ייבוא אייקונים עבור הטופס וכפתור השמירה
import { Save, User, Award } from 'lucide-react';
// ייבוא הפונקציה שמעדכנת פרטי עובד בפיירבייס
import { updateEmployee } from '../../services/firebaseService';

// קומפוננטת עמוד הגדרות הפרופיל והמיסוי של העובד
export default function EmployeeSettings() {
  // שולפים מהקונטקסט את ההגדרות הנוכחיות, את פונקציית העדכון ואת המשתמש המחובר
  const { settings, updateSettings, currentUser } = useAppContext();
  // שומרים עותק מקומי של ההגדרות כדי שאפשר יהיה לערוך אותן בטופס לפני השמירה
  const [formData, setFormData] = useState({ ...settings });
  // סטייט שמציין האם ההגדרות נשמרו כרגע כדי להציג הודעת הצלחה
  const [saved, setSaved] = useState(false);

  // פונקציה כללית שמעדכנת כל שדה בטופס כשהעובד מקליד או מסמן תיבה
  const handleChange = (e) => {
    // שולפים את שם השדה, הערך שלו, סוג השדה והאם הוא מסומן
    const { name, value, type, checked } = e.target;

    // אם זה שדה צ'קבוקס לוקחים true/false, אחרת לוקחים את הערך הטקסטואלי
    let fieldValue = value;
    if (type === 'checkbox') {
      fieldValue = checked;
    }

    // מעדכנים רק את השדה שהשתנה בתוך אובייקט הטופס
    setFormData((prev) => ({
      ...prev,
      [name]: fieldValue
    }));
  };

  // פונקציה ששומרת את ההגדרות בקונטקסט ובמידת הצורך גם במסד הנתונים
  const handleSave = async () => {
    // ממירים את שכר הבסיס למספר עשרוני, ואם הוא ריק או לא תקין שמים 0
    const parsedRate = parseFloat(formData.baseRate);
    const baseRate = isNaN(parsedRate) ? 0 : parsedRate;

    // מעדכנים את ההגדרות הכלליות באפליקציה
    updateSettings({
      ...formData,
      baseRate
    });

    // אם המשתמש הוא עובד עצמאי, שומרים את התעריף והנסיעות גם במסד הנתונים
    if (currentUser?.email && currentUser?.role === 'independent') {
      try {
        // שולחים עדכון לפיירבייס עם השכר השעתי וזכאות הנסיעות
        await updateEmployee(currentUser.email, {
          baseRate,
          receivesTravel: formData.receivesTravel
        });
      } catch (err) {
        // במקרה של שגיאה מדפיסים לקונסול כדי שנוכל לדבג
        console.error('Failed to update employee in DB', err);
      }
    }

    // מציגים הודעת הצלחה ומסתירים אותה אוטומטית אחרי 3 שניות
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
    }, 3000);
  };

  // מחזירים את ממשק עמוד ההגדרות
  return (
    <div className="animate-slide-up" style={{ padding: '1.5rem', paddingBottom: '6rem' }}>
      {/* כותרת העמוד ותיאור קצר */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-1">הגדרות פרופיל</h1>
        <p className="text-secondary text-sm">הגדר את שכר הבסיס שלך והמערכת תחשב אוטומטית שעות נוספות ושבתות.</p>
      </div>

      {/* כרטיס הטופס הראשי עם כל שדות ההגדרות */}
      <div className="glass-panel" style={{ padding: '2rem' }}>
        {/* שדה הזנת שם מלא */}
        <div className="mb-4 flex-col gap-2">
          <label className="font-bold text-sm">שם מלא</label>
          <div className="flex items-center gap-2" style={{ background: 'white', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)' }}>
            <User size={18} className="text-secondary" />
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontFamily: 'inherit' }}
            />
          </div>
        </div>

        {/* שדה הזנת שכר בסיס שעתי בשקלים */}
        <div className="mb-4 flex-col gap-2">
          <label className="font-bold text-sm">שכר בסיס (לשעה) ₪</label>
          <div style={{ background: 'white', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)' }}>
            <input
              type="number"
              name="baseRate"
              value={formData.baseRate}
              onChange={handleChange}
              style={{ border: 'none', background: 'transparent', outline: 'none', width: '100%', fontFamily: 'inherit', fontWeight: 'bold' }}
            />
          </div>
        </div>

        {/* תיבת סימון לזכאות להחזר נסיעות יומי */}
        <div className="mb-6 flex items-center gap-3" style={{ background: 'white', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-glass)' }}>
          <input
            type="checkbox"
            name="receivesTravel"
            checked={formData.receivesTravel}
            onChange={handleChange}
            style={{ width: '1.25rem', height: '1.25rem', accentColor: 'var(--accent-primary)' }}
          />
          <div>
            <div className="font-bold text-sm">זכאי להחזרי נסיעות?</div>
            <div className="text-xs text-secondary">מוסיף אוטומטית כ-22.60₪ לכל יום עבודה (לפי חוק).</div>
          </div>
        </div>

        {/* אזור הגדרות מס הכנסה ונקודות זיכוי לשנת 2026 */}
        <div style={{ background: 'white', borderRadius: '20px', padding: '1.25rem', border: '1px solid #e2e8f0', boxShadow: '0 4px 15px rgba(0,0,0,0.02)', marginBottom: '1.5rem' }}>
          {/* כותרת אזור המיסוי */}
          <h2 style={{ fontSize: '1rem', fontWeight: 800, color: '#1e293b', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Award size={18} color="#8b5cf6" /> נקודות זיכוי ומס הכנסה (2026)
          </h2>

          {/* בחירת מגדר לצורך קביעת נקודות זיכוי בסיסיות */}
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>מגדר</label>
            <select
              name="gender"
              value={formData.gender || 'male'}
              onChange={handleChange}
              style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', background: 'white', outline: 'none' }}
            >
              <option value="male">זכר (2.25 נקודות בסיס)</option>
              <option value="female">נקבה (2.75 נקודות בסיס)</option>
            </select>
          </div>

          {/* שדה הזנת יישוב מגורים לחישוב אוטומטי של הנחת מס ליישוב מזכה */}
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>יישוב מגורים (להנחת פריפריה)</label>
            <input
              type="text"
              name="city"
              value={formData.city || ''}
              onChange={handleChange}
              placeholder="למשל: תל אביב, עכו, שדרות..."
              style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', outline: 'none' }}
            />
            <span style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.2rem', display: 'block' }}>
              הקלד את עיר המגורים. אם היא זכאית להטבת מס, המערכת תחשב אותה אוטומטית.
            </span>
          </div>

          {/* תיבת סימון עבור חייל/ת משוחרר/ת להטבת נקודות זיכוי */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem', padding: '0.85rem', background: '#f5f3ff', borderRadius: '12px', border: '1px solid #ddd6fe' }}>
            <input
              type="checkbox"
              name="isSoldier"
              id="isSoldier_emp"
              checked={formData.isSoldier || false}
              onChange={handleChange}
              style={{ width: '1.2rem', height: '1.2rem', accentColor: '#7c3aed' }}
            />
            <label htmlFor="isSoldier_emp" style={{ fontSize: '0.88rem', fontWeight: 800, color: '#5b21b6', cursor: 'pointer' }}>
              חייל/ת משוחרר/ת (ב-3 השנים האחרונות)
            </label>
          </div>

          {/* תיבת סימון לפטור ממס הכנסה */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem', padding: '0.85rem', background: '#fef2f2', borderRadius: '12px', border: '1px solid #fecaca' }}>
            <input
              type="checkbox"
              name="isExempt"
              id="isExempt_emp"
              checked={formData.isExempt || false}
              onChange={handleChange}
              style={{ width: '1.2rem', height: '1.2rem', accentColor: '#dc2626' }}
            />
            <label htmlFor="isExempt_emp" style={{ fontSize: '0.88rem', fontWeight: 800, color: '#991b1b', cursor: 'pointer' }}>
              פטור ממס (נכה 100% / עיוור)
            </label>
          </div>

          {/* שדה להוספת נקודות זיכוי נוספות מעבר לבסיס */}
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>
              נקודות זכות נוספות (עבור ילדים, חד הוריות, תואר אקדמי וכו')
            </label>
            <input
              type="number"
              step="0.25"
              name="extraTaxPoints"
              value={formData.extraTaxPoints || 0}
              onChange={handleChange}
              style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', outline: 'none' }}
            />
          </div>
        </div>

        {/* כפתור שמירת כל ההגדרות */}
        <button className="btn-primary w-full" onClick={handleSave}>
          <Save size={18} /> שמור הגדרות
        </button>

        {/* הודעת אישור ירוקה שמופיעה ל-3 שניות אחרי שמירה מוצלחת */}
        {saved && (
          <div style={{ marginTop: '1rem', color: 'var(--accent-secondary)', textAlign: 'center', fontWeight: 'bold', fontSize: '0.9rem' }}>
            ההגדרות נשמרו בהצלחה!
          </div>
        )}
      </div>
    </div>
  );
}
