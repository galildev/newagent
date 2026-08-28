import React, { useState, useEffect } from 'react';
import { useAppContext } from '../../context/AppContext';
import { format, addMonths, subMonths, startOfMonth, endOfMonth, isSameMonth } from 'date-fns';
import { ChevronRight, ChevronLeft, Calendar, Clock, Edit3, Trash2, Plus, Sparkles, X, MessageSquare } from 'lucide-react';
import { calculateMonthly } from '../../utils/salaryCalculator';
import IndependentLayout from '../../components/IndependentLayout';
import { parseTextSchedule } from '../../utils/textScheduleParser';

export default function IndependentShifts() {
  const { shifts, addShift, editShift, deleteShift, settings, currentUser } = useAppContext();
  
  // Month navigation state
  const [currentMonth, setCurrentMonth] = useState(new Date());
  
  const [salaryData, setSalaryData] = useState(null);
  const baseRate = parseFloat(currentUser?.baseRate || settings?.baseRate || 40);

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newStart, setNewStart] = useState('');
  const [newEnd, setNewEnd] = useState('');

  const [showEditModal, setShowEditModal] = useState(false);
  const [editingShiftId, setEditingShiftId] = useState(null);
  const [editStart, setEditStart] = useState('');
  const [editEnd, setEditEnd] = useState('');

  // WhatsApp Importer Modal
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const [parsedPreview, setParsedPreview] = useState([]);

  // Calculate monthly stats based on selected month
  useEffect(() => {
    // Filter completed shifts for the selected month
    const completedShifts = (shifts || []).filter(s => {
      if (!s.end || s.isActive) return false;
      return isSameMonth(new Date(s.start), currentMonth);
    });

    if (completedShifts.length === 0) {
      setSalaryData({ totalGrossPay: "0.00", totalNetPay: "0.00", totalHours: "0.00", processedShifts: [] });
      return;
    }

    try {
      const data = calculateMonthly(
        completedShifts, 
        baseRate, 
        currentUser?.receivesTravel !== false, 
        currentUser?.taxCreditPoints || 2.25, 
        currentUser?.employmentType || 'hourly', 
        currentUser || {}
      );
      data.processedShifts.sort((a, b) => new Date(b.start) - new Date(a.start));
      setSalaryData(data);
    } catch (err) {
      console.error('Salary calc error:', err);
      setSalaryData({ totalGrossPay: "0.00", totalNetPay: "0.00", totalHours: "0.00", processedShifts: [] });
    }
  }, [shifts, currentMonth, baseRate, currentUser]);

  const handleManualAddSubmit = (e) => {
    e.preventDefault();
    if (!newStart || !newEnd) return alert('נא לבחור שעת התחלה ושעת סיום');
    addShift(new Date(newStart).toISOString(), new Date(newEnd).toISOString());
    setShowAddModal(false);
  };

  const handleTextChange = (text) => {
    setImportText(text);
    const result = parseTextSchedule(text);
    setParsedPreview(result);
  };

  const handleBatchImportSubmit = async (e) => {
    e.preventDefault();
    if (parsedPreview.length === 0) return;
    
    // Process sequentially to avoid hammering Firebase
    for (const item of parsedPreview) {
      await addShift(item.startISO, item.endISO);
    }
    
    setImportText('');
    setParsedPreview([]);
    setShowImportModal(false);
    alert(`נוספו ${parsedPreview.length} משמרות בהצלחה!`);
  };

  const openEditModal = (shift) => {
    setEditingShiftId(shift.id);
    const sDate = new Date(shift.start);
    const eDate = shift.end ? new Date(shift.end) : new Date();
    
    // Format to YYYY-MM-DDTHH:mm
    const sStr = format(sDate, "yyyy-MM-dd'T'HH:mm");
    const eStr = format(eDate, "yyyy-MM-dd'T'HH:mm");
    
    setEditStart(sStr);
    setEditEnd(eStr);
    setShowEditModal(true);
  };

  const handleEditSubmit = (e) => {
    e.preventDefault();
    editShift(editingShiftId, { 
      start: new Date(editStart).toISOString(), 
      end: new Date(editEnd).toISOString() 
    });
    setShowEditModal(false);
  };

  const nextMonth = () => setCurrentMonth(prev => addMonths(prev, 1));
  const prevMonth = () => setCurrentMonth(prev => subMonths(prev, 1));

  const completedCount = salaryData?.processedShifts?.length || 0;

  return (
    <IndependentLayout>
      <div style={{ padding: '1.5rem', fontFamily: "'Rubik', sans-serif", maxWidth: '600px', margin: '0 auto' }}>
        
        {/* Month Navigation */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'white', padding: '1rem', borderRadius: '16px', boxShadow: '0 4px 12px rgba(0,0,0,0.03)', marginBottom: '1.25rem' }}>
          <button onClick={prevMonth} style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#475569' }}>
            <ChevronRight size={20} />
          </button>
          
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>{format(currentMonth, 'MMMM yyyy')}</div>
            <div style={{ fontSize: '0.8rem', color: '#64748b' }}>{completedCount} משמרות</div>
          </div>
          
          <button onClick={nextMonth} style={{ background: '#f1f5f9', border: 'none', borderRadius: '50%', width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#475569' }}>
            <ChevronLeft size={20} />
          </button>
        </div>

        {/* Month Summary Card */}
        <div style={{ background: 'linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%)', border: '1px solid #d1fae5', borderRadius: '16px', padding: '1.25rem', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: '#059669', fontWeight: 700 }}>סה״כ שעות</div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#064e3b' }}>{salaryData?.totalHours || "0.00"} ש׳</div>
          </div>
          <div style={{ width: '1px', background: '#a7f3d0', alignSelf: 'stretch' }}></div>
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontSize: '0.8rem', color: '#059669', fontWeight: 700 }}>צפי שכר ברוטו</div>
            <div style={{ fontSize: '1.3rem', fontWeight: 900, color: '#059669', fontFamily: "'Heebo', sans-serif" }}>₪{salaryData?.totalGrossPay || "0.00"}</div>
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#1e293b', margin: 0, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Calendar size={18} color="#3b82f6" /> פירוט משמרות
          </h2>
          
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button 
              onClick={() => setShowImportModal(true)}
              style={{ background: '#ecfdf5', color: '#059669', border: '1px solid #a7f3d0', borderRadius: '10px', padding: '0.5rem 0.6rem', fontSize: '0.8rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
            >
              <MessageSquare size={16} /> מטקסט
            </button>
            <button 
              onClick={() => {
                const now = new Date();
                const dateStr = format(now, 'yyyy-MM-dd');
                setNewStart(`${dateStr}T08:00`);
                setNewEnd(`${dateStr}T16:00`);
                setShowAddModal(true);
              }}
              style={{ background: '#3b82f6', color: 'white', border: 'none', borderRadius: '10px', padding: '0.5rem 0.85rem', fontSize: '0.8rem', fontWeight: 800, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.3rem', boxShadow: '0 2px 8px rgba(59, 130, 246, 0.3)' }}
            >
              <Plus size={16} /> ידנית
            </button>
          </div>
        </div>

        {/* Shifts List */}
        {completedCount === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 1rem', background: 'white', borderRadius: '20px', border: '1px dashed #cbd5e1', color: '#94a3b8' }}>
            <Calendar size={40} style={{ color: '#e2e8f0', marginBottom: '0.75rem' }} />
            <div style={{ fontWeight: 700, color: '#64748b' }}>אין משמרות בחודש זה</div>
            <div style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>הוסף משמרת ידנית כדי להתחיל לעקוב</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {salaryData?.processedShifts?.map(shift => (
              <div key={shift.id} style={{ background: 'white', borderRadius: '16px', padding: '1.1rem', border: '1px solid #f1f5f9', boxShadow: '0 2px 8px rgba(0,0,0,0.02)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ width: 44, height: 44, borderRadius: '12px', background: shift.isShabbat ? '#ede9fe' : '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: shift.isShabbat ? '#7c3aed' : '#3b82f6' }}>
                      <Calendar size={20} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '0.95rem', color: '#1e293b' }}>
                        {['יום ראשון', 'יום שני', 'יום שלישי', 'יום רביעי', 'יום חמישי', 'יום שישי', 'שבת'][new Date(shift.start).getDay()]}, {format(new Date(shift.start), 'dd/MM/yyyy')}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.3rem', marginTop: '0.1rem' }}>
                        <Clock size={12} />
                        {format(new Date(shift.start), 'HH:mm')} – {shift.end ? format(new Date(shift.end), 'HH:mm') : '...'}
                      </div>
                    </div>
                  </div>

                  <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                    <div style={{ fontWeight: 900, fontSize: '1.1rem', fontFamily: "'Heebo', sans-serif", color: '#059669' }}>
                      ₪{shift.finalShiftPay || shift.totalPay?.toFixed?.(2) || '0'}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 600, marginBottom: '0.4rem' }}>
                      {parseFloat(shift.totalHours || 0).toFixed(1)} שעות
                    </div>

                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      <button onClick={() => openEditModal(shift)} style={{ background: '#eff6ff', color: '#2563eb', border: 'none', borderRadius: '6px', padding: '0.3rem 0.6rem', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer' }}>ערוך</button>
                      <button onClick={() => { if (window.confirm('למחוק משמרת?')) deleteShift(shift.id); }} style={{ background: '#fef2f2', color: '#ef4444', border: 'none', borderRadius: '6px', padding: '0.3rem 0.6rem', fontSize: '0.75rem', fontWeight: 800, cursor: 'pointer' }}><Trash2 size={14} /></button>
                    </div>
                  </div>
                </div>
                
                {/* Badges */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginTop: '0.75rem' }}>
                  {parseFloat(shift.overtime125) > 0 && (
                    <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '6px', background: '#fef3c7', color: '#b45309' }}>⚡ 125% ({parseFloat(shift.overtime125).toFixed(1)} ש')</span>
                  )}
                  {parseFloat(shift.overtime150) > 0 && (
                    <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '6px', background: '#fee2e2', color: '#dc2626' }}>🔥 150% ({parseFloat(shift.overtime150).toFixed(1)} ש')</span>
                  )}
                  {shift.isNightShift && (
                    <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '6px', background: '#e0e7ff', color: '#4338ca' }}>🌙 לילה</span>
                  )}
                  {shift.shabbatPayTotal > 0 && (
                    <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '6px', background: '#ede9fe', color: '#6d28d9' }}>✡️ שבת (₪{parseFloat(shift.shabbatPayTotal).toFixed(0)})</span>
                  )}
                  {shift.shabbatPayTotal > 0 && shift.regularPayTotal > 0 && (
                    <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '0.15rem 0.5rem', borderRadius: '6px', background: '#f1f5f9', color: '#475569' }}>רגיל (₪{parseFloat(shift.regularPayTotal).toFixed(0)})</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

      </div>

      {/* Add Modal */}
      {showAddModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={() => setShowAddModal(false)}>
          <div style={{ background: 'white', borderRadius: '24px', padding: '1.75rem', width: '100%', maxWidth: '380px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#0f172a' }}>הוספת משמרת ידנית</div>
              <button onClick={() => setShowAddModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={20}/></button>
            </div>
            <form onSubmit={handleManualAddSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div><label style={{ fontSize: '0.8rem', fontWeight: 700 }}>שעת התחלה</label><input type="datetime-local" required value={newStart} onChange={e => setNewStart(e.target.value)} style={{ width: '100%', padding: '0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1' }}/></div>
              <div><label style={{ fontSize: '0.8rem', fontWeight: 700 }}>שעת סיום</label><input type="datetime-local" required value={newEnd} onChange={e => setNewEnd(e.target.value)} style={{ width: '100%', padding: '0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1' }}/></div>
              <button type="submit" style={{ padding: '0.8rem', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 800, marginTop: '0.5rem' }}>שמור משמרת</button>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={() => setShowEditModal(false)}>
          <div style={{ background: 'white', borderRadius: '24px', padding: '1.75rem', width: '100%', maxWidth: '380px' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#0f172a' }}>עריכת משמרת</div>
              <button onClick={() => setShowEditModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer' }}><X size={20}/></button>
            </div>
            <form onSubmit={handleEditSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div><label style={{ fontSize: '0.8rem', fontWeight: 700 }}>שעת התחלה</label><input type="datetime-local" required value={editStart} onChange={e => setEditStart(e.target.value)} style={{ width: '100%', padding: '0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1' }}/></div>
              <div><label style={{ fontSize: '0.8rem', fontWeight: 700 }}>שעת סיום</label><input type="datetime-local" required value={editEnd} onChange={e => setEditEnd(e.target.value)} style={{ width: '100%', padding: '0.75rem', borderRadius: '10px', border: '1px solid #cbd5e1' }}/></div>
              <button type="submit" style={{ padding: '0.8rem', background: '#3b82f6', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 800, marginTop: '0.5rem' }}>שמור שינויים</button>
            </form>
          </div>
        </div>
      )}

      {/* WhatsApp / Text Importer Modal */}
      {showImportModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }} onClick={() => setShowImportModal(false)}>
          <div style={{ background: 'white', borderRadius: '24px', padding: '1.75rem', width: '100%', maxWidth: '420px', boxShadow: '0 20px 60px rgba(0,0,0,0.2)' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#059669', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <MessageSquare size={20} color="#059669" /> יבוא משמרות מוואטסאפ / טקסט
              </div>
              <button onClick={() => setShowImportModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}><X size={20}/></button>
            </div>

            <p style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: '0.85rem', lineHeight: 1.4 }}>
              הדבק כאן סידור עבודה שקיבלת בוואטסאפ (או כל טקסט אחר), והמערכת תזהה את המשמרות ותוסיף אותן אוטומטית ליומן!
            </p>

            <form onSubmit={handleBatchImportSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div>
                <textarea
                  rows={4}
                  value={importText}
                  onChange={e => handleTextChange(e.target.value)}
                  placeholder="הדבק הודעה כאן...&#10;לדוגמה:&#10;20/08 08:00-16:00&#10;21/08 16:00-00:00&#10;יום ראשון 8-16"
                  style={{ width: '100%', padding: '0.85rem', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.88rem', fontFamily: 'inherit', resize: 'none' }}
                />
              </div>

              <button 
                type="button"
                onClick={() => {
                  const sample = `20/08 08:00-16:00\n21/08 16:00-00:00\n22/08 09:00-17:00`;
                  handleTextChange(sample);
                }}
                style={{ background: '#f0fdf4', color: '#047857', border: '1px dashed #6ee7b7', borderRadius: '8px', padding: '0.4rem', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', alignSelf: 'flex-start' }}
              >
                + הכנס דוגמה להודעה
              </button>

              {parsedPreview.length > 0 && (
                <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: '12px', border: '1px solid #e2e8f0', maxHeight: '160px', overflowY: 'auto' }}>
                  <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#334155', marginBottom: '0.4rem' }}>
                    זיהינו {parsedPreview.length} משמרות:
                  </div>
                  {parsedPreview.map((item, i) => (
                    <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: '#475569', background: 'white', padding: '0.4rem 0.6rem', borderRadius: '6px', marginBottom: '0.3rem', border: '1px solid #f1f5f9' }}>
                      <span style={{ fontWeight: 700 }}>{item.dateFormatted}</span>
                      <span>{item.startFormatted} - {item.endFormatted}</span>
                      <span style={{ fontWeight: 800, color: '#059669' }}>{item.totalHours} ש'</span>
                    </div>
                  ))}
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.5rem' }}>
                <button 
                  type="submit" 
                  disabled={parsedPreview.length === 0}
                  style={{ flex: 1, padding: '0.8rem', background: 'linear-gradient(135deg, #10b981, #059669)', color: 'white', border: 'none', borderRadius: '12px', fontWeight: 800, fontSize: '0.9rem', cursor: parsedPreview.length === 0 ? 'not-allowed' : 'pointer', opacity: parsedPreview.length === 0 ? 0.6 : 1 }}
                >
                  אשר והוסף {parsedPreview.length} משמרות
                </button>
                <button type="button" onClick={() => setShowImportModal(false)} style={{ flex: 1, padding: '0.8rem', background: '#f1f5f9', color: '#64748b', border: 'none', borderRadius: '12px', fontWeight: 700, fontSize: '0.9rem', cursor: 'pointer' }}>
                  ביטול
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </IndependentLayout>
  );
}
