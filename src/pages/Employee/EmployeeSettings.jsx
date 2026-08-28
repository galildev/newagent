import React, { useState } from 'react';
import { useAppContext } from '../../context/AppContext';
import { Save, User } from 'lucide-react';
import { updateEmployee } from '../../services/firebaseService';

export default function EmployeeSettings() {
  const { settings, updateSettings, currentUser } = useAppContext();
  const [formData, setFormData] = useState({ ...settings });
  const [saved, setSaved] = useState(false);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSave = async () => {
    const baseRate = parseFloat(formData.baseRate) || 0;
    updateSettings({
      ...formData,
      baseRate
    });
    
    if (currentUser?.email && currentUser?.role === 'independent') {
      try {
        await updateEmployee(currentUser.email, { baseRate, receivesTravel: formData.receivesTravel });
      } catch (err) {
        console.error("Failed to update employee in DB", err);
      }
    }
    
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  return (
    <div className="animate-slide-up" style={{ padding: '1.5rem', paddingBottom: '6rem' }}>
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-1">הגדרות פרופיל</h1>
        <p className="text-secondary text-sm">הגדר את שכר הבסיס שלך והמערכת תחשב אוטומטית שעות נוספות ושבתות.</p>
      </div>

      <div className="glass-panel" style={{ padding: '2rem' }}>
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

        <button className="btn-primary w-full" onClick={handleSave}>
          <Save size={18} /> שמור הגדרות
        </button>

        {saved && (
          <div style={{ marginTop: '1rem', color: 'var(--accent-secondary)', textAlign: 'center', fontWeight: 'bold', fontSize: '0.9rem' }}>
            ההגדרות נשמרו בהצלחה!
          </div>
        )}
      </div>
    </div>
  );
}
