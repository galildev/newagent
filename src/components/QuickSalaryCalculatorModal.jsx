// מייבאים את ריאקט ואת ההוק useState לניהול שדות הטופס והעריכה הידנית במחשבון
import React, { useState } from 'react';
// מייבאים את פונקציית חישוב הנטו, בדיקת הנחת העיר ורשימות הערים בישראל
import {
  calculateNetSalary,
  getCityTaxDiscount,
  PERIPHERY_CITIES_DISCOUNTS,
  NON_DISCOUNTED_CITIES
} from '../utils/taxCalculator2026';
// מייבאים אייקונים של מחשבון, סגירה, עריכה, איפוס וסטטוס הנחת עיר
import { Calculator, X, Edit3, RotateCcw, CheckCircle2, Info } from 'lucide-react';

// בונים רשימה מאוחדת של כל הערים המוצעות להשלמה אוטומטית (גם עם הנחה וגם בלי)
const DISCOUNTED_CITY_NAMES = Object.keys(PERIPHERY_CITIES_DISCOUNTS);

// קומפוננטת מודאל של מחשבון שכר מהיר להמרה מיידית מברוטו לנטו עם זיהוי ערים ועריכת ניכויים
export default function QuickSalaryCalculatorModal({ isOpen, onClose }) {
  // שומרים את סכום הברוטו החודשי שהמשתמש מקליד (ברירת מחדל 10,000 ש"ח)
  const [grossInput, setGrossInput] = useState(10000);
  // שומרים את המגדר שנבחר כי הוא משפיע על נקודות הזיכוי הבסיסיות
  const [gender, setGender] = useState('male');
  // שומרים את שם יישוב המגורים שהמשתמש בחר או הקליד
  const [city, setCity] = useState('');
  // שומרים האם המשתמש סימן שהוא חייל או חיילת משוחררים
  const [isSoldier, setIsSoldier] = useState(false);
  // שומרים האם המשתמש זכאי לפטור ממס הכנסה (למשל נכה 100%)
  const [isExempt, setIsExempt] = useState(false);
  // שומרים תוספת של נקודות זיכוי אישיות (ילדים, תואר וכו')
  const [extraTaxPoints, setExtraTaxPoints] = useState(0);

  // מצב שקובע האם המשתמש פתח את מצב העריכה הידנית של הניכויים
  const [isEditingDeductions, setIsEditingDeductions] = useState(false);
  // ערכים ידניים אופציונליים לכל אחד מארבעת הניכויים (null אומר להשתמש בחישוב האוטומטי)
  const [customTax, setCustomTax] = useState(null);
  // ערך ידני אופציונלי לביטוח לאומי
  const [customBtl, setCustomBtl] = useState(null);
  // ערך ידני אופציונלי לביטוח בריאות
  const [customHealth, setCustomHealth] = useState(null);
  // ערך ידני אופציונלי לפנסיה
  const [customPension, setCustomPension] = useState(null);

  // אם המודאל סגור, מחזירים null ולא מציגים אותו בכלל
  if (!isOpen) {
    return null;
  }

  // ממירים את תוספת נקודות הזיכוי למספר תקין (ואם השדה ריק משתמשים ב-0)
  const parsedExtraPoints = parseFloat(extraTaxPoints) || 0;
  // ממירים את שכר הברוטו שהוזן למספר תקין (ואם השדה ריק משתמשים ב-0)
  const parsedGross = parseFloat(grossInput) || 0;

  // בודקים האם לעיר שהוזנה יש הנחת מס יישוב או שאין לה הנחה
  const cityInfo = getCityTaxDiscount(city);

  // מרכיבים אובייקט עם כל הנתונים האישיים של העובד כדי לשלוח למנוע המס
  const employeeContext = {
    gender: gender,
    city: city,
    isSoldier: isSoldier,
    isExempt: isExempt,
    extraTaxPoints: parsedExtraPoints
  };

  // מפעילים את חישוב השכר האוטומטי לפי חוקי 2026 כולל העיר שנבחרה
  const autoResult = calculateNetSalary(parsedGross, employeeContext);

  // מחשבים גם כמה מס היה יורד ללא הנחת עיר, כדי להראות למשתמש כמה כסף בדיוק העיר חוסכת לו
  let cityMonthlySavings = 0;
  if (cityInfo.hasDiscount) {
    const contextWithoutCity = {
      gender: gender,
      city: '',
      isSoldier: isSoldier,
      isExempt: isExempt,
      extraTaxPoints: parsedExtraPoints
    };
    const resultWithoutCity = calculateNetSalary(parsedGross, contextWithoutCity);
    const taxWithoutCity = parseFloat(resultWithoutCity.deductions.tax) || 0;
    const taxWithCity = parseFloat(autoResult.deductions.tax) || 0;
    cityMonthlySavings = Math.max(0, taxWithoutCity - taxWithCity);
  }

  // ממירים את הניכויים האוטומטיים למספרים כדי שנוכל להחליף אותם בערכים ידניים אם המשתמש ערך אותם
  const autoTax = parseFloat(autoResult.deductions.tax) || 0;
  // דמי ביטוח לאומי אוטומטיים
  const autoBtl = parseFloat(autoResult.deductions.btl) || 0;
  // דמי ביטוח בריאות אוטומטיים
  const autoHealth = parseFloat(autoResult.deductions.health) || 0;
  // הפרשת פנסיה אוטומטית
  const autoPension = parseFloat(autoResult.deductions.pension) || 0;

  // קובעים לכל ניכוי את הערך הסופי: אם המשתמש הזין ערך ידני לוקחים אותו, אחרת לוקחים את האוטומטי
  let finalTax = autoTax;
  if (customTax !== null) {
    finalTax = Math.max(0, parseFloat(customTax) || 0);
  }

  // קובעים את הערך הסופי של ביטוח לאומי
  let finalBtl = autoBtl;
  if (customBtl !== null) {
    finalBtl = Math.max(0, parseFloat(customBtl) || 0);
  }

  // קובעים את הערך הסופי של ביטוח בריאות
  let finalHealth = autoHealth;
  if (customHealth !== null) {
    finalHealth = Math.max(0, parseFloat(customHealth) || 0);
  }

  // קובעים את הערך הסופי של הפנסיה
  let finalPension = autoPension;
  if (customPension !== null) {
    finalPension = Math.max(0, parseFloat(customPension) || 0);
  }

  // בודקים האם המשתמש שינה לפחות אחד מהניכויים בצורה ידנית
  const hasManualOverrides =
    customTax !== null ||
    customBtl !== null ||
    customHealth !== null ||
    customPension !== null;

  // מחשבים את סה"כ הניכויים ואת שכר הנטו הסופי על בסיס הערכים העדכניים
  const totalDeductions = finalTax + finalBtl + finalHealth + finalPension;
  // שכר הנטו הוא הברוטו פחות כל הניכויים (ולא יורד מתחת לאפס)
  const finalNet = Math.max(0, parsedGross - totalDeductions);

  // פונקציה שמאפסת את כל העריכות הידניות ומחזירה את המחשבון לחישוב האוטומטי
  const handleResetManualDeductions = () => {
    setCustomTax(null);
    setCustomBtl(null);
    setCustomHealth(null);
    setCustomPension(null);
  };

  // פונקציה שמטפלת בעדכון ידני של שדה ניכוי (אם השדה נמחק לגמרי חוזרים ל-0)
  const handleCustomInputChange = (setter, value) => {
    // שומרים את הטקסט שהוקלד כדי לאפשר עריכה נוחה גם כשמוחקים ספרות
    setter(value);
  };

  // מונעים מלחיצה בתוך החלון לסגור את המודאל
  const handleContentClick = (event) => {
    event.stopPropagation();
  };

  // מחזירים את הממשק של המחשבון המהיר
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={onClose}>
      {/* קופסת המודאל הפנימית */}
      <div style={{ background: 'white', borderRadius: '24px', padding: '1.75rem', width: '100%', maxWidth: '440px', boxShadow: '0 20px 60px rgba(0,0,0,0.2)', maxHeight: '90vh', overflowY: 'auto' }} onClick={handleContentClick}>

        {/* כותרת עליונה של המחשבון עם כפתור סגירה */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem' }}>
          {/* שם המודאל ואייקון מחשבון */}
          <div style={{ fontWeight: 800, fontSize: '1.15rem', color: '#0f172a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Calculator size={22} color="#2563eb" /> מחשבון שכר מהיר
          </div>
          {/* כפתור איקס לסגירת המחשבון */}
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}>
            <X size={20} />
          </button>
        </div>

        {/* אזור שדות הקלט שמשפיעים על חישוב השכר */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.9rem', marginBottom: '1.25rem' }}>

          {/* שדה הזנת שכר ברוטו חודשי */}
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.35rem' }}>שכר ברוטו חודשי (₪)</label>
            <input
              type="number"
              step="100"
              value={grossInput}
              onChange={(e) => setGrossInput(e.target.value)}
              style={{ width: '100%', padding: '0.8rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '1.1rem', fontWeight: 800, color: '#2563eb', outline: 'none' }}
            />
          </div>

          {/* שורה עם שני שדות זה לצד זה: מגדר ותוספת נקודות זיכוי */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
            {/* בחירת מגדר */}
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.35rem' }}>מגדר</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', background: 'white', outline: 'none' }}
              >
                <option value="male">זכר</option>
                <option value="female">נקבה</option>
              </select>
            </div>

            {/* הזנת נקודות זיכוי נוספות */}
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.35rem' }}>תוספת נק' זיכוי</label>
              <input
                type="number"
                step="0.25"
                value={extraTaxPoints}
                onChange={(e) => setExtraTaxPoints(e.target.value)}
                style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', outline: 'none' }}
              />
            </div>
          </div>

          {/* שדה בחירה או הקלדה של יישוב מגורים עם רשימת ערים מוכרת ובדיקת הנחה חיה */}
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#475569', marginBottom: '0.35rem' }}>יישוב מגורים (בדיקת הנחת מס אוטומטית)</label>
            {/* שדה קלט עם רשימת השלמה אוטומטית של ערים עם הנחה וערים בלי הנחה */}
            <input
              type="text"
              list="israel-cities-tax-list"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="הקלד או בחר עיר (לדוגמה: קרית שמונה, תל אביב...)"
              style={{ width: '100%', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.95rem', outline: 'none' }}
            />

            {/* רשימת הערים להשלמה אוטומטית — מציגה גם יישובים מוטבים וגם ערים ללא הנחה */}
            <datalist id="israel-cities-tax-list">
              {DISCOUNTED_CITY_NAMES.map((cityKey) => (
                <option
                  key={cityKey}
                  value={cityKey}
                  label={`${cityKey} — הנחת מס ${Math.round(PERIPHERY_CITIES_DISCOUNTS[cityKey].rate * 100)}%`}
                />
              ))}
              {NON_DISCOUNTED_CITIES.map((cityKey) => (
                <option
                  key={cityKey}
                  value={cityKey}
                  label={`${cityKey} — ללא הנחת מס יישוב`}
                />
              ))}
            </datalist>

            {/* הודעת סטטוס חיה מתחת לשדה העיר שמראה מיד האם יש הנחה או אין */}
            {cityInfo.hasCity && cityInfo.hasDiscount && (
              <div style={{ marginTop: '0.45rem', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', borderRadius: '10px', padding: '0.5rem 0.7rem', fontSize: '0.76rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <CheckCircle2 size={15} color="#059669" style={{ flexShrink: 0 }} />
                <span>
                  לעיר <strong>{cityInfo.cityName}</strong> יש הנחת מס של <strong>{cityInfo.percent}%</strong>
                  {cityMonthlySavings > 0 ? ` (חיסכון של ₪${cityMonthlySavings.toFixed(0)} במס החודש!)` : ' (המס כבר התאפס)'}
                </span>
              </div>
            )}

            {/* הודעה ברורה כאשר לעיר שהוזנה אין הנחת מס יישוב */}
            {cityInfo.hasCity && !cityInfo.hasDiscount && (
              <div style={{ marginTop: '0.45rem', background: '#f8fafc', border: '1px solid #e2e8f0', color: '#475569', borderRadius: '10px', padding: '0.5rem 0.7rem', fontSize: '0.76rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Info size={15} color="#64748b" style={{ flexShrink: 0 }} />
                <span>לעיר <strong>{cityInfo.cityName}</strong> אין הנחת מס יישוב (0% הטבת פריפריה)</span>
              </div>
            )}
          </div>

          {/* תיבת סימון לחייל או חיילת משוחררים */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', background: '#f5f3ff', padding: '0.7rem', borderRadius: '12px', border: '1px solid #ddd6fe' }}>
            <input
              type="checkbox"
              id="calcSoldier"
              checked={isSoldier}
              onChange={(e) => setIsSoldier(e.target.checked)}
              style={{ width: '1.1rem', height: '1.1rem', accentColor: '#7c3aed' }}
            />
            <label htmlFor="calcSoldier" style={{ fontSize: '0.85rem', fontWeight: 800, color: '#5b21b6', cursor: 'pointer' }}>
              חייל/ת משוחרר/ת
            </label>
          </div>

          {/* תיבת סימון לפטור ממס הכנסה */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', background: '#fef2f2', padding: '0.7rem', borderRadius: '12px', border: '1px solid #fecaca' }}>
            <input
              type="checkbox"
              id="calcExempt"
              checked={isExempt}
              onChange={(e) => setIsExempt(e.target.checked)}
              style={{ width: '1.1rem', height: '1.1rem', accentColor: '#dc2626' }}
            />
            <label htmlFor="calcExempt" style={{ fontSize: '0.85rem', fontWeight: 800, color: '#991b1b', cursor: 'pointer' }}>
              פטור ממס (נכה 100%)
            </label>
          </div>

        </div>

        {/* כרטיסיית התוצאה החיה שמציגה את שכר הנטו ואפשרות עריכה ידנית של כל ניכוי */}
        <div style={{ background: 'linear-gradient(135deg, #0f172a, #1e1b4b)', borderRadius: '20px', padding: '1.25rem', color: 'white', textAlign: 'center' }}>
          {/* תווית מעל סכום הנטו */}
          <div style={{ fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 700, textAlign: 'center', marginBottom: '0.2rem' }}>
            שכר נטו מחושב לחודש {hasManualOverrides ? '(כולל עריכה ידנית)' : ''}
          </div>
          {/* סכום הנטו המודגש בירוק */}
          <div style={{ fontSize: '2.2rem', fontWeight: 800, textAlign: 'center', color: '#34d399', fontFamily: "'Heebo', sans-serif", lineHeight: 1, marginBottom: '0.85rem' }}>
            ₪{finalNet.toFixed(2)}
          </div>

          {/* שורת כפתורים לפתיחת עריכה ידנית של הניכויים או איפוס לחישוב האוטומטי */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginBottom: '0.85rem', flexWrap: 'wrap' }}>
            {/* כפתור שמדליק או מכבה את שדות העריכה הידנית של הניכויים */}
            <button
              type="button"
              onClick={() => setIsEditingDeductions(!isEditingDeductions)}
              style={{
                background: isEditingDeductions ? '#3b82f6' : 'rgba(255,255,255,0.12)',
                color: 'white',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '10px',
                padding: '0.4rem 0.75rem',
                fontSize: '0.75rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem'
              }}
            >
              <Edit3 size={13} />
              {isEditingDeductions ? 'סיום עריכת ניכויים' : 'ערוך ניכויים ידנית'}
            </button>

            {/* כפתור איפוס שמופיע רק אם המשתמש שינה ידנית לפחות ניכוי אחד */}
            {hasManualOverrides && (
              <button
                type="button"
                onClick={handleResetManualDeductions}
                style={{
                  background: 'rgba(239, 68, 68, 0.2)',
                  color: '#fca5a5',
                  border: '1px solid rgba(239, 68, 68, 0.35)',
                  borderRadius: '10px',
                  padding: '0.4rem 0.75rem',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem'
                }}
              >
                <RotateCcw size={13} />
                אפס לאוטומטי
              </button>
            )}
          </div>

          {/* טבלת פירוט השכר וכל ארבעת הניכויים בנפרד (מס הכנסה, ביטוח לאומי, בריאות ופנסיה) */}
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.45rem', fontSize: '0.8rem' }}>
            {/* שורת שכר ברוטו */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#e2e8f0' }}>
              <span>שכר ברוטו:</span>
              <span style={{ fontWeight: 800 }}>₪{parsedGross.toFixed(2)}</span>
            </div>

            {/* שורת ניכוי מס הכנסה — במצב עריכה הופכת לשדה קלט מספרי */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#fca5a5' }}>
              <span>
                מס הכנסה {customTax !== null ? '(ידני)' : ''}:
              </span>
              {isEditingDeductions ? (
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={customTax !== null ? customTax : autoTax.toFixed(2)}
                  onChange={(e) => handleCustomInputChange(setCustomTax, e.target.value)}
                  style={{ width: '95px', padding: '0.25rem 0.45rem', borderRadius: '8px', border: '1px solid #60a5fa', background: 'rgba(255,255,255,0.95)', color: '#0f172a', fontWeight: 800, fontSize: '0.8rem', textAlign: 'left' }}
                />
              ) : (
                <span style={{ fontWeight: 800 }}>-₪{finalTax.toFixed(2)}</span>
              )}
            </div>

            {/* שורת ניכוי ביטוח לאומי — נפרדת וניתנת לעריכה ידנית */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#fca5a5' }}>
              <span>
                ביטוח לאומי {customBtl !== null ? '(ידני)' : ''}:
              </span>
              {isEditingDeductions ? (
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={customBtl !== null ? customBtl : autoBtl.toFixed(2)}
                  onChange={(e) => handleCustomInputChange(setCustomBtl, e.target.value)}
                  style={{ width: '95px', padding: '0.25rem 0.45rem', borderRadius: '8px', border: '1px solid #60a5fa', background: 'rgba(255,255,255,0.95)', color: '#0f172a', fontWeight: 800, fontSize: '0.8rem', textAlign: 'left' }}
                />
              ) : (
                <span style={{ fontWeight: 800 }}>-₪{finalBtl.toFixed(2)}</span>
              )}
            </div>

            {/* שורת ניכוי ביטוח בריאות — נפרדת וניתנת לעריכה ידנית */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#fca5a5' }}>
              <span>
                ביטוח בריאות {customHealth !== null ? '(ידני)' : ''}:
              </span>
              {isEditingDeductions ? (
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={customHealth !== null ? customHealth : autoHealth.toFixed(2)}
                  onChange={(e) => handleCustomInputChange(setCustomHealth, e.target.value)}
                  style={{ width: '95px', padding: '0.25rem 0.45rem', borderRadius: '8px', border: '1px solid #60a5fa', background: 'rgba(255,255,255,0.95)', color: '#0f172a', fontWeight: 800, fontSize: '0.8rem', textAlign: 'left' }}
                />
              ) : (
                <span style={{ fontWeight: 800 }}>-₪{finalHealth.toFixed(2)}</span>
              )}
            </div>

            {/* שורת הפרשת עובד לפנסיה — ניתנת לעריכה ידנית (כולל איפוס ל-0 אם אין פנסיה) */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#fca5a5' }}>
              <span>
                פנסיה {customPension !== null ? '(ידני)' : '(6%)'}:
              </span>
              {isEditingDeductions ? (
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={customPension !== null ? customPension : autoPension.toFixed(2)}
                  onChange={(e) => handleCustomInputChange(setCustomPension, e.target.value)}
                  style={{ width: '95px', padding: '0.25rem 0.45rem', borderRadius: '8px', border: '1px solid #60a5fa', background: 'rgba(255,255,255,0.95)', color: '#0f172a', fontWeight: 800, fontSize: '0.8rem', textAlign: 'left' }}
                />
              ) : (
                <span style={{ fontWeight: 800 }}>-₪{finalPension.toFixed(2)}</span>
              )}
            </div>

            {/* שורת סה"כ ניכויים שירדו מהברוטו */}
            <div style={{ borderTop: '1px solid rgba(255,255,255,0.12)', paddingTop: '0.35rem', display: 'flex', justifyContent: 'space-between', color: '#fda4af', fontWeight: 700 }}>
              <span>סה"כ ניכויים:</span>
              <span>-₪{totalDeductions.toFixed(2)}</span>
            </div>

            {/* שורת עלות מעסיק משוערת */}
            <div style={{ borderTop: '1px dashed rgba(255,255,255,0.2)', paddingTop: '0.4rem', marginTop: '0.15rem', display: 'flex', justifyContent: 'space-between', color: '#93c5fd' }}>
              <span>עלות מעביד כוללת:</span>
              <span style={{ fontWeight: 800 }}>₪{autoResult.employerCost.totalCost}</span>
            </div>
          </div>
        </div>

        {/* כפתור תחתון לסגירת המחשבון */}
        <button onClick={onClose} style={{ width: '100%', marginTop: '1rem', padding: '0.85rem', background: '#f1f5f9', color: '#475569', border: 'none', borderRadius: '14px', fontWeight: 800, fontSize: '0.9rem', cursor: 'pointer' }}>
          סגור מחשבון
        </button>

      </div>
    </div>
  );
}
