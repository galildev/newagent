// מייבאים את ריאקט ואת ההוקים לניהול שדות הטופס וסנכרון נתוני המשתמש
import React, { useState, useEffect } from 'react';
// מייבאים את הקונטקסט כדי לקרוא ולעדכן את הגדרות השכר של המשתמש
import { useAppContext } from '../../context/AppContext';
// מייבאים את הפונקציה ששומרת את השינויים של העובד במסד הנתונים בפיירבייס
import { updateEmployee } from '../../services/firebaseService';
// מייבאים אייקונים לכותרות הכרטיסיות, לכפתור השמירה ולהודעת ההצלחה
import { Save, User, DollarSign, Award, Truck, ShieldCheck, Clock, CheckCircle2 } from 'lucide-react';

// עמוד הגדרות השכר האישיות למשתמש העצמאי (תעריפים, מיסים, נסיעות, הפסקות, פנסיה וניכויים)
export default function IndependentSettings() {
  // שולפים מהקונטקסט את ההגדרות הקיימות, פונקציית העדכון ואת המשתמש המחובר
  const { settings, updateSettings, currentUser } = useAppContext();

  // קובעים ערך התחלתי ברור לאחוז הפנסיה (אם הוגדר במפורש שומרים אותו, אחרת 6.0%)
  const initialPensionRate = currentUser?.pensionRate !== undefined ? currentUser.pensionRate : 6.0;

  // סטייט מרכזי שמחזיק את כל שדות הטופס של הגדרות השכר
  const [formData, setFormData] = useState({
    name: currentUser?.name || settings?.name || 'משתמש עצמאי',
    baseRate: currentUser?.baseRate || settings?.baseRate || 40,
    employmentType: currentUser?.employmentType || 'hourly',
    taxCreditPoints: currentUser?.taxCreditPoints || 2.25,
    isPeripheralResident: currentUser?.isPeripheralResident || false,
    monthlyNormHours: currentUser?.monthlyNormHours || 182,
    defaultBreakMinutes: currentUser?.defaultBreakMinutes || 30,
    foodAllowanceMode: currentUser?.foodAllowanceMode || 'none',
    foodAllowanceAmount: currentUser?.foodAllowanceAmount || 0,
    receivesTravel: currentUser?.receivesTravel !== false,
    travelMode: currentUser?.travelMode || 'fixed',
    travelKmDistance: currentUser?.travelKmDistance || 30,
    travelKmRate: currentUser?.travelKmRate || 1.0,
    travelRate: currentUser?.travelRate || 22.60,
    hasPensionDeduction: currentUser?.hasPensionDeduction !== false,
    pensionRate: initialPensionRate,
    studyFundRate: currentUser?.studyFundRate || 0,
    standardHoursLimit: currentUser?.standardHoursLimit || 8,
    gender: currentUser?.gender || 'male',
    city: currentUser?.city || '',
    isSoldier: Boolean(currentUser?.isSoldier),
    isExempt: Boolean(currentUser?.isExempt),
    extraTaxPoints: currentUser?.extraTaxPoints || 0,
    fixedBonus: currentUser?.fixedBonus || 0,
    fixedDeduction: currentUser?.fixedDeduction || 0
  });

  // סטייט שמציג חיווי ירוק זמני לאחר שהשמירה הצליחה
  const [saved, setSaved] = useState(false);
  // סטייט שמסמן האם אנחנו כרגע באמצע שליחת הנתונים לשמירה
  const [loading, setLoading] = useState(false);

  // בכל פעם שנתוני המשתמש נטענים או מתעדכנים, ממלאים מחדש את שדות הטופס
  useEffect(() => {
    // מעדכנים את הטופס רק אם יש משתמש מחובר
    if (!currentUser) {
      return;
    }

    // בודקים האם למשתמש מופעלת הפרשת פנסיה (גם לפי הדגל וגם שאחוז הפנסיה לא אפס)
    const userHasPension = currentUser.hasPensionDeduction !== false && currentUser.pensionRate !== 0;
    // קובעים את אחוז הפנסיה של המשתמש (ברירת מחדל 6.0%)
    const userPensionRate = currentUser.pensionRate !== undefined ? currentUser.pensionRate : 6.0;

    // ממזגים את הנתונים מהמשתמש לתוך הסטייט של הטופס
    setFormData((prev) => ({
      ...prev,
      name: currentUser.name || prev.name,
      baseRate: currentUser.baseRate || prev.baseRate,
      employmentType: currentUser.employmentType || prev.employmentType,
      taxCreditPoints: currentUser.taxCreditPoints || prev.taxCreditPoints,
      isPeripheralResident: currentUser.isPeripheralResident || false,
      monthlyNormHours: currentUser.monthlyNormHours || 182,
      defaultBreakMinutes: currentUser.defaultBreakMinutes || 30,
      foodAllowanceMode: currentUser.foodAllowanceMode || 'none',
      foodAllowanceAmount: currentUser.foodAllowanceAmount || 0,
      receivesTravel: currentUser.receivesTravel !== false,
      travelMode: currentUser.travelMode || 'fixed',
      travelKmDistance: currentUser.travelKmDistance || 30,
      travelKmRate: currentUser.travelKmRate || 1.0,
      travelRate: currentUser.travelRate || prev.travelRate,
      hasPensionDeduction: userHasPension,
      pensionRate: userPensionRate,
      studyFundRate: currentUser.studyFundRate || prev.studyFundRate,
      standardHoursLimit: currentUser.standardHoursLimit || prev.standardHoursLimit,
      gender: currentUser.gender || prev.gender,
      city: currentUser.city || '',
      isSoldier: Boolean(currentUser.isSoldier),
      isExempt: Boolean(currentUser.isExempt),
      extraTaxPoints: currentUser.extraTaxPoints || 0,
      fixedBonus: currentUser.fixedBonus || prev.fixedBonus,
      fixedDeduction: currentUser.fixedDeduction || prev.fixedDeduction
    }));
  }, [currentUser]);

  // פונקציה כללית שמעדכנת כל שדה בטופס (גם שדות טקסט/מספר וגם תיבות סימון)
  const handleChange = (e) => {
    // שולפים את שם השדה, הערך, הסוג והאם התיבה מסומנת
    const { name, value, type, checked } = e.target;
    // אם זו תיבת סימון שומרים בוליאני, אחרת שומרים את ערך השדה
    const nextValue = type === 'checkbox' ? checked : value;
    // מעדכנים רק את השדה שהשתנה בתוך אובייקט הטופס
    setFormData((prev) => ({
      ...prev,
      [name]: nextValue
    }));
  };

  // פונקציה ששומרת את כל הגדרות השכר באפליקציה ובענן
  const handleSave = async (e) => {
    // מונעים ריענון עמוד בעת לחיצה על כפתור השמירה
    e.preventDefault();
    // מפעילים מצב טעינה כדי למנוע לחיצות כפולות
    setLoading(true);

    // מחשבים את אחוז הפנסיה הסופי לשמירה (אם הפנסיה כבויה שומרים 0)
    let finalPensionRate = 0;
    if (formData.hasPensionDeduction) {
      finalPensionRate = parseFloat(formData.pensionRate) || 6.0;
    }

    // ממירים את כל שדות הטופס לטיפוסים נקיים (מספרים ובוליאנים) לפני השמירה
    const updatedFields = {
      name: formData.name,
      baseRate: parseFloat(formData.baseRate) || 0,
      employmentType: formData.employmentType,
      city: formData.city || '',
      isSoldier: Boolean(formData.isSoldier),
      isExempt: Boolean(formData.isExempt),
      extraTaxPoints: parseFloat(formData.extraTaxPoints) || 0,
      monthlyNormHours: parseInt(formData.monthlyNormHours, 10) || 182,
      defaultBreakMinutes: parseInt(formData.defaultBreakMinutes, 10) || 0,
      foodAllowanceMode: formData.foodAllowanceMode,
      foodAllowanceAmount: parseFloat(formData.foodAllowanceAmount) || 0,
      receivesTravel: Boolean(formData.receivesTravel),
      travelMode: formData.travelMode,
      travelKmDistance: parseFloat(formData.travelKmDistance) || 0,
      travelKmRate: parseFloat(formData.travelKmRate) || 1.0,
      travelRate: parseFloat(formData.travelRate) || 22.60,
      hasPensionDeduction: Boolean(formData.hasPensionDeduction),
      pensionRate: finalPensionRate,
      studyFundRate: parseFloat(formData.studyFundRate) || 0,
      standardHoursLimit: parseInt(formData.standardHoursLimit, 10) || 8,
      gender: formData.gender,
      fixedBonus: parseFloat(formData.fixedBonus) || 0,
      fixedDeduction: parseFloat(formData.fixedDeduction) || 0
    };

    // מעדכנים מיד את ההגדרות בקונטקסט המקומי של האפליקציה
    updateSettings(updatedFields);

    // אם למשתמש יש אימייל, שומרים את העדכון גם במסד הנתונים בענן
    if (currentUser?.email) {
      try {
        await updateEmployee(currentUser.email, updatedFields);
      } catch (err) {
        console.error('Failed to save independent settings to DB:', err);
      }
    }

    // מכבים את מצב הטעינה ומציגים הודעת הצלחה ל-3 שניות
    setLoading(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  // קובעים את טקסט התווית לשכר הבסיס לפי סוג המשרה (שעתי או גלובלי)
  const baseRateLabel = formData.employmentType === 'hourly'
    ? 'שכר בסיס לשעה (₪)'
    : 'משכורת בסיס חודשית (₪)';

  // מחשבים תצוגה מקדימה של החזר הנסיעות היומי לפי קילומטראז'
  const kmDistance = parseFloat(formData.travelKmDistance || 0);
  const kmRate = parseFloat(formData.travelKmRate || 1);
  const dailyKmTravelTotal = (kmDistance * kmRate).toFixed(2);

  // קובעים את הטקסט על כפתור השמירה לפי מצב הטעינה
  const saveButtonText = loading ? 'שומר שינויים...' : 'שמור הגדרות שכר';

  // מחזירים את טופס הגדרות השכר המלא
  return (
    <div style={{ padding: '1.5rem 1rem 6rem 1rem', maxWidth: '600px', margin: '0 auto', fontFamily: "'Rubik', sans-serif" }}>

      {/* כותרת עליונה של עמוד ההגדרות */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>הגדרות שכר אישיות ⚙️</h1>
          <p style={{ fontSize: '0.85rem', color: '#64748b', marginTop: '0.25rem' }}>התאם את תנאי ההעסקה שלך למעקב מדויק ב-100%</p>
        </div>
      </div>

      {/* הטופס המרכזי שמאגד את כל כרטיסיות ההגדרות */}
      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>

        {/* כרטיסיית פרטים אישיים (שם מלא ומגדר) */}
        <div style={{ background: 'white', borderRadius: '20px', padding: '1.25rem', border: '1px solid #e2e8f0', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 800, color: '#1e293b', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <User size={18} color="#3b82f6" /> פרטים אישיים
          </h2>

          {/* שדה שם מלא */}
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>שם מלא</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', outline: 'none' }}
              required
            />
          </div>

          {/* שדה בחירת מגדר לצורך נקודות זיכוי בסיס */}
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>מגדר (משפיע על נקודות זיכוי בסיס)</label>
            <select
              name="gender"
              value={formData.gender}
              onChange={handleChange}
              style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', background: 'white' }}
            >
              <option value="male">זכר (2.25 נקודות בסיס)</option>
              <option value="female">נקבה (2.75 נקודות בסיס)</option>
            </select>
          </div>
        </div>

        {/* כרטיסיית תנאי השכר (סוג משרה, שכר בסיס ותקני שעות) */}
        <div style={{ background: 'white', borderRadius: '20px', padding: '1.25rem', border: '1px solid #e2e8f0', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 800, color: '#1e293b', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <DollarSign size={18} color="#10b981" /> תנאי השכר
          </h2>

          {/* בחירת סוג משרה (שעתי, גלובלי או משולב) */}
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>סוג משרה</label>
            <select
              name="employmentType"
              value={formData.employmentType}
              onChange={handleChange}
              style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', background: 'white' }}
            >
              <option value="hourly">עובד שעתי (לפי שעות בפועל)</option>
              <option value="global">עובד גלובלי (משכורת חודשית קבועה)</option>
              <option value="global_part">משרה חלקית / משולב</option>
            </select>
          </div>

          {/* שדה הזנת שכר בסיס שעתי או חודשי */}
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>
              {baseRateLabel}
            </label>
            <input
              type="number"
              step="0.1"
              name="baseRate"
              value={formData.baseRate}
              onChange={handleChange}
              style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '1.1rem', fontWeight: 800, color: '#059669', outline: 'none' }}
              required
            />
          </div>

          {/* בחירת תקן שעות חודשי למשרה מלאה */}
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>תקן שעות חודשי למשרה מלאה</label>
            <select
              name="monthlyNormHours"
              value={formData.monthlyNormHours}
              onChange={handleChange}
              style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', background: 'white' }}
            >
              <option value={182}>182 שעות (תקן משרה מלאה מעודכן בחוק)</option>
              <option value={186}>186 שעות (תקן היסטורי / מוסדי)</option>
              <option value={175}>175 שעות (משרה מלאה מופחתת)</option>
              <option value={160}>160 שעות (משרה חלקית מורחבת)</option>
            </select>
          </div>

          {/* בחירת תקן שעות יומי לפני שמתחילות שעות נוספות */}
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>תקן שעות יומי למשרה מלאה (לפני שעות נוספות)</label>
            <select
              name="standardHoursLimit"
              value={formData.standardHoursLimit}
              onChange={handleChange}
              style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', background: 'white' }}
            >
              <option value={8}>8 שעות (שבוע עבודה של 6 ימים)</option>
              <option value={9}>9 שעות (שבוע עבודה של 5 ימים)</option>
            </select>
          </div>
        </div>

        {/* כרטיסיית תוספות ובונוסים חודשיים קבועים */}
        <div style={{ background: 'white', borderRadius: '20px', padding: '1.25rem', border: '1px solid #e2e8f0', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 800, color: '#1e293b', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Award size={18} color="#10b981" /> תוספות ובונוסים
          </h2>

          {/* שדה בונוס קבוע לחודש */}
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>בונוס / תוספת קבועה לחודש (₪)</label>
            <input
              type="number"
              step="1"
              name="fixedBonus"
              value={formData.fixedBonus}
              onChange={handleChange}
              style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', outline: 'none' }}
              placeholder="למשל: תוספת טלפון, בונוס מנהל..."
            />
          </div>
        </div>

        {/* כרטיסיית נקודות זיכוי ומס הכנסה (יישוב, חייל משוחרר, פטור ונקודות נוספות) */}
        <div style={{ background: 'white', borderRadius: '20px', padding: '1.25rem', border: '1px solid #e2e8f0', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 800, color: '#1e293b', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Award size={18} color="#8b5cf6" /> נקודות זיכוי ומס הכנסה (2026)
          </h2>

          {/* שדה הזנת יישוב מגורים לצורך הטבת מס פריפריה */}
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

          {/* תיבת סימון לחייל או חיילת משוחררים */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem', padding: '0.85rem', background: '#f5f3ff', borderRadius: '12px', border: '1px solid #ddd6fe' }}>
            <input
              type="checkbox"
              name="isSoldier"
              id="isSoldier_ind"
              checked={formData.isSoldier || false}
              onChange={handleChange}
              style={{ width: '1.2rem', height: '1.2rem', accentColor: '#7c3aed' }}
            />
            <label htmlFor="isSoldier_ind" style={{ fontSize: '0.88rem', fontWeight: 800, color: '#5b21b6', cursor: 'pointer' }}>
              חייל/ת משוחרר/ת (ב-3 השנים האחרונות)
            </label>
          </div>

          {/* תיבת סימון לפטור ממס הכנסה */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem', padding: '0.85rem', background: '#fef2f2', borderRadius: '12px', border: '1px solid #fecaca' }}>
            <input
              type="checkbox"
              name="isExempt"
              id="isExempt_ind"
              checked={formData.isExempt || false}
              onChange={handleChange}
              style={{ width: '1.2rem', height: '1.2rem', accentColor: '#dc2626' }}
            />
            <label htmlFor="isExempt_ind" style={{ fontSize: '0.88rem', fontWeight: 800, color: '#991b1b', cursor: 'pointer' }}>
              פטור ממס (נכה 100% / עיוור)
            </label>
          </div>

          {/* שדה לנקודות זיכוי נוספות (ילדים, לימודים וכו') */}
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
            <span style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.2rem', display: 'block' }}>
              לדוגמה: אם יש לך 2 ילדים, הוסף את הנקודות המתאימות.
            </span>
          </div>
        </div>

        {/* כרטיסיית החזרי נסיעות (קבוע ליום או לפי קילומטראז') */}
        <div style={{ background: 'white', borderRadius: '20px', padding: '1.25rem', border: '1px solid #e2e8f0', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 800, color: '#1e293b', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Truck size={18} color="#f59e0b" /> החזרי נסיעות
          </h2>

          {/* תיבת סימון לזכאות להחזרי נסיעות */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
            <input
              type="checkbox"
              name="receivesTravel"
              id="receivesTravel"
              checked={formData.receivesTravel}
              onChange={handleChange}
              style={{ width: '1.2rem', height: '1.2rem', accentColor: '#f59e0b' }}
            />
            <label htmlFor="receivesTravel" style={{ fontSize: '0.9rem', fontWeight: 700, color: '#1e293b', cursor: 'pointer' }}>
              זכאי להחזרי נסיעות יומיים?
            </label>
          </div>

          {/* אם המשתמש זכאי לנסיעות, מציגים את בחירת שיטת החישוב והשדות המתאימים */}
          {formData.receivesTravel && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* בחירת שיטת חישוב הנסיעות */}
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>סוג חישוב החזר נסיעות</label>
                <select
                  name="travelMode"
                  value={formData.travelMode}
                  onChange={handleChange}
                  style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', background: 'white' }}
                >
                  <option value="fixed">סכום יומי קבוע (קבוצה/חוק)</option>
                  <option value="km">לפי קילומטראז' (₪/ק"מ - למשל ק"ש ⇆ שמיר)</option>
                </select>
              </div>

              {/* אם נבחר חישוב לפי קילומטראז' מציגים מרחק ותעריף לק"מ, אחרת מציגים סכום יומי קבוע */}
              {formData.travelMode === 'km' ? (
                <div style={{ background: '#fffbeb', padding: '1rem', borderRadius: '12px', border: '1px solid #fef3c7' }}>
                  {/* שדה מרחק יומי הלוך-חזור */}
                  <div style={{ marginBottom: '0.85rem' }}>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#b45309', marginBottom: '0.3rem' }}>מרחק יומי הלוך-חזור (ק"מ)</label>
                    <input
                      type="number"
                      step="0.5"
                      name="travelKmDistance"
                      value={formData.travelKmDistance}
                      onChange={handleChange}
                      style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '10px', border: '1px solid #fcd34d', fontSize: '0.95rem', outline: 'none', fontWeight: 700 }}
                      placeholder="לדוגמה: 30 ק״מ"
                    />
                  </div>
                  {/* שדה תעריף לכל קילומטר */}
                  <div>
                    <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#b45309', marginBottom: '0.3rem' }}>תעריף לק"מ (₪)</label>
                    <input
                      type="number"
                      step="0.05"
                      name="travelKmRate"
                      value={formData.travelKmRate}
                      onChange={handleChange}
                      style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '10px', border: '1px solid #fcd34d', fontSize: '0.95rem', outline: 'none', fontWeight: 700 }}
                      placeholder="לדוגמה: 1.00 ₪"
                    />
                  </div>
                  {/* סיכום מחושב בזמן אמת של סך ההחזר היומי */}
                  <div style={{ marginTop: '0.75rem', fontSize: '0.82rem', fontWeight: 800, color: '#d97706', textAlign: 'center' }}>
                    סה"כ החזר יומי: ₪{dailyKmTravelTotal} ליום עבודה
                  </div>
                </div>
              ) : (
                /* שדה לסכום החזר נסיעות יומי קבוע */
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>סכום החזר יומי קבוע (₪)</label>
                  <input
                    type="number"
                    step="0.1"
                    name="travelRate"
                    value={formData.travelRate}
                    onChange={handleChange}
                    style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', outline: 'none' }}
                  />
                  <span style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.2rem', display: 'block' }}>תעריף מקסימלי בחוק: 22.60 ₪ ליום עבודה.</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* כרטיסיית הפסקות וארוחות */}
        <div style={{ background: 'white', borderRadius: '20px', padding: '1.25rem', border: '1px solid #e2e8f0', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 800, color: '#1e293b', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Clock size={18} color="#ec4899" /> הפסקות וארוחות
          </h2>

          {/* בחירת זמן ההפסקה שמקוזז אוטומטית מכל משמרת */}
          <div style={{ marginBottom: '1rem' }}>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>קיזוז הפסקה אוטומטי לכל משמרת (בדקות)</label>
            <select
              name="defaultBreakMinutes"
              value={formData.defaultBreakMinutes}
              onChange={handleChange}
              style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', background: 'white' }}
            >
              <option value={30}>30 דקות הפסקה (ברירת מחדל חוקית)</option>
              <option value={45}>45 דקות הפסקה</option>
              <option value={60}>60 דקות (שעה הפסקה)</option>
              <option value={0}>ללא קיזוז הפסקה (0 דקות)</option>
            </select>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.2rem', display: 'block' }}>
              זמן זה יקוזז אוטומטית מסך שעות העבודה בכל משמרת שאינך מעריכים אותה ידנית.
            </span>
          </div>

          {/* בחירת הסדר הארוחות בעבודה (ללא, ניכוי או תוספת) */}
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>הסדר ארוחות בעבודה</label>
            <select
              name="foodAllowanceMode"
              value={formData.foodAllowanceMode}
              onChange={handleChange}
              style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', background: 'white', marginBottom: '0.5rem' }}
            >
              <option value="none">ללא ארוחות (איני אוכל בעבודה / ללא ניכוי)</option>
              <option value="deduction">ניכוי שווי ארוחה (₪ ליום)</option>
              <option value="allowance">תוספת החזר ארוחות (₪ ליום)</option>
            </select>

            {/* מציגים שדה לסכום הארוחה רק אם המשתמש בחר שיש הסדר ארוחות */}
            {formData.foodAllowanceMode !== 'none' && (
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.3rem' }}>סכום ארוחה יומי (₪)</label>
                <input
                  type="number"
                  step="1"
                  name="foodAllowanceAmount"
                  value={formData.foodAllowanceAmount}
                  onChange={handleChange}
                  style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '0.95rem', outline: 'none', fontWeight: 700 }}
                  placeholder="לדוגמה: 25 ₪"
                />
              </div>
            )}
          </div>
        </div>

        {/* כרטיסיית ניכויים סוציאליים: פנסיה וקרן השתלמות */}
        <div style={{ background: 'white', borderRadius: '20px', padding: '1.25rem', border: '1px solid #e2e8f0', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 800, color: '#1e293b', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ShieldCheck size={18} color="#ec4899" /> ניכויים סוציאליים (פנסיה וקרן השתלמות)
          </h2>

          {/* תיבת סימון לזכאות להפרשת פנסיה */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.85rem', background: '#fdf2f8', borderRadius: '12px', border: '1px solid #fbcfe8', marginBottom: '1rem' }}>
            <input
              type="checkbox"
              name="hasPensionDeduction"
              id="hasPensionDeduction"
              checked={formData.hasPensionDeduction}
              onChange={handleChange}
              style={{ width: '1.2rem', height: '1.2rem', accentColor: '#ec4899' }}
            />
            <label htmlFor="hasPensionDeduction" style={{ fontSize: '0.88rem', fontWeight: 800, color: '#be185d', cursor: 'pointer' }}>
              זכאי להפרשת פנסיה (השלים 6 חודשי ותק / פנסיה קיימת)
            </label>
          </div>

          {/* שדה אחוז הפרשת הפנסיה שמוצג רק אם הפנסיה מופעלת */}
          {formData.hasPensionDeduction && (
            <div style={{ marginBottom: '1rem' }}>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>אחוז הפרשת עובד לפנסיה (%)</label>
              <input
                type="number"
                step="0.1"
                name="pensionRate"
                value={formData.pensionRate}
                onChange={handleChange}
                style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', outline: 'none' }}
              />
              <span style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.2rem', display: 'block' }}>ברירת מחדל לפי חוק: 6.0%.</span>
            </div>
          )}

          {/* שדה אחוז הפרשה לקרן השתלמות */}
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>אחוז הפרשת עובד לקרן השתלמות (%)</label>
            <input
              type="number"
              step="0.1"
              name="studyFundRate"
              value={formData.studyFundRate}
              onChange={handleChange}
              style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', outline: 'none' }}
            />
            <span style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.2rem', display: 'block' }}>0% במידה ואין קרן השתלמות פעילה, או 2.5% למשרה עם קרן.</span>
          </div>
        </div>

        {/* כרטיסיית ניכויים אישיים קבועים מהנטו */}
        <div style={{ background: 'white', borderRadius: '20px', padding: '1.25rem', border: '1px solid #e2e8f0', boxShadow: '0 4px 15px rgba(0,0,0,0.02)' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 800, color: '#1e293b', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ShieldCheck size={18} color="#dc2626" /> ניכויים אישיים
          </h2>

          {/* שדה ניכוי חודשי קבוע (כמו ביטוח או מדים) */}
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.4rem' }}>סכום ניכוי קבוע מהנטו לחודש (₪)</label>
            <input
              type="number"
              step="1"
              name="fixedDeduction"
              value={formData.fixedDeduction}
              onChange={handleChange}
              style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', outline: 'none' }}
              placeholder="למשל: תשלום על ביטוח, מדים..."
            />
          </div>
        </div>

        {/* כפתור השמירה הראשי של הטופס */}
        <button
          type="submit"
          disabled={loading}
          style={{
            width: '100%', padding: '1rem', borderRadius: '16px', border: 'none',
            background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
            color: 'white', fontWeight: 800, fontSize: '1rem', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
            boxShadow: '0 6px 20px rgba(37, 99, 235, 0.3)',
            transition: 'transform 0.15s'
          }}
        >
          <Save size={20} />
          {saveButtonText}
        </button>

        {/* הודעת אישור ירוקה שמופיעה מיד אחרי שההגדרות נשמרו בהצלחה */}
        {saved && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', color: '#059669', background: '#ecfdf5', padding: '0.85rem', borderRadius: '12px', border: '1px solid #a7f3d0', fontWeight: 700, fontSize: '0.9rem' }}>
            <CheckCircle2 size={18} /> ההגדרות נשמרו בהצלחה בענן!
          </div>
        )}
      </form>
    </div>
  );
}
