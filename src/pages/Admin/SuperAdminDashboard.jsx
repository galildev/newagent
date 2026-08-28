import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Users, User, ChevronDown, ChevronRight, Briefcase, Activity, ShieldAlert, DollarSign, LogOut, UserPlus, Mail, Plus, AlertTriangle, Trash2 } from 'lucide-react';
import { getAllEmployees, getAllShifts, addEmployee, getAllBusinesses, addBusiness, resetDatabase, deleteBusinessAndEmployees } from '../../services/firebaseService';
import { useAppContext } from '../../context/AppContext';

const TreeNode = ({ label, icon, children, details }) => {
  const [isOpen, setIsOpen] = useState(false);
  
  return (
    <div style={{ marginBottom: '0.5rem' }}>
      <div 
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem', 
          borderRadius: 'var(--radius-md)', border: '1px solid', cursor: 'pointer', transition: 'all 0.2s',
          backgroundColor: isOpen ? '#eff6ff' : '#ffffff',
          borderColor: isOpen ? '#bfdbfe' : '#f1f5f9'
        }}
        onClick={() => setIsOpen(!isOpen)}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {isOpen ? <ChevronDown size={18} color="#94a3b8" /> : <ChevronRight size={18} color="#94a3b8" />}
          <div style={{ padding: '0.5rem', borderRadius: '8px', 
            backgroundColor: '#dbeafe', 
            color: '#2563eb' 
          }}>
            {icon}
          </div>
          <span style={{ fontWeight: 'bold', color: '#1e293b' }}>{label}</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontSize: '0.875rem' }}>
          {details}
        </div>
      </div>
      
      {isOpen && children && (
        <div style={{ paddingRight: '2.5rem', paddingLeft: '1rem', marginTop: '0.5rem', borderRight: '2px solid #dbeafe' }}>
          {children}
        </div>
      )}
    </div>
  );
};

export default function SuperAdminDashboard() {
  const { currentUser, impersonateBranch } = useAppContext();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    companyName: 'מערכת ניהול - אדמין ראשי',
    currentCost: 0,
    branches: []
  });

  const [showAddManagerModal, setShowAddManagerModal] = useState(false);
  
  const [newManagerData, setNewManagerData] = useState({ name: '', email: '', companyName: '' });

  const loadRealData = async () => {
    if (!currentUser) return;
    try {
      const businesses = await getAllBusinesses();
      const allEmployees = await getAllEmployees();
      const allShifts = await getAllShifts();
      
      const { calculateMonthly } = await import('../../utils/salaryCalculator');
      const currentMonth = new Date().getMonth();
      const currentYear = new Date().getFullYear();
      
      let totalCost = 0;
      
      const branches = businesses.map(business => {
        const branchEmployees = allEmployees.filter(emp => emp.businessId === business.id);
        
        let branchCost = 0;
        const processedEmployees = branchEmployees.map(emp => {
          const empShifts = allShifts.filter(s => 
            (s.employeeEmail === emp.email || s.employeeId === emp.id) &&
            new Date(s.start).getMonth() === currentMonth &&
            new Date(s.start).getFullYear() === currentYear &&
            s.end && !s.isActive && s.status !== 'pending_approval'
          );
          
          const calcResult = calculateMonthly(empShifts, emp.baseRate || 40, true, 2.25, emp.employmentType || 'hourly', emp);
          const empCost = parseFloat(calcResult.totalEmployerCost) || 0;
          branchCost += empCost;
          
          return {
            id: emp.id || emp.email,
            name: emp.name,
            role: emp.role || 'כללי',
            grossPay: parseFloat(calcResult.totalGrossPay) || 0,
            employerCost: empCost
          };
        });
        
        totalCost += branchCost;
        
        const manager = branchEmployees.find(e => e.role === 'manager');
        
        return {
          id: business.id,
          name: business.name,
          manager: manager ? manager.name : 'אין מנהל פעיל',
          cost: branchCost,
          employees: processedEmployees
        };
      });
      
      // Track assigned employees
      const assignedIds = new Set();
      branches.forEach(b => b.employees.forEach(e => assignedIds.add(e.id)));
      
      // Find all employees that were not assigned to any business branch (excluding the CEO)
      const unassignedEmployees = allEmployees.filter(emp => !assignedIds.has(emp.id || emp.email) && emp.role !== 'ceo' && emp.email !== currentUser?.email);
      
      if (unassignedEmployees.length > 0) {
        let indBranchCost = 0;
        const processedIndEmployees = unassignedEmployees.map(emp => {
          const empShifts = allShifts.filter(s => 
            (s.employeeEmail === emp.email || s.employeeId === emp.id) &&
            new Date(s.start).getMonth() === currentMonth &&
            new Date(s.start).getFullYear() === currentYear &&
            s.end && !s.isActive && s.status !== 'pending_approval'
          );
          
          const calcResult = calculateMonthly(empShifts, emp.baseRate || 40, true, 2.25, emp.employmentType || 'hourly', emp);
          const empCost = parseFloat(calcResult.totalEmployerCost) || 0;
          indBranchCost += empCost;
          
          return {
            id: emp.id || emp.email,
            name: emp.name || 'ללא שם',
            role: emp.role || 'עצמאי/לא משויך',
            grossPay: parseFloat(calcResult.totalGrossPay) || 0,
            employerCost: empCost
          };
        });
        
        totalCost += indBranchCost;
        
        branches.push({
          id: 'independent',
          name: 'עובדים עצמאיים ומשתמשים ללא עסק',
          manager: 'ניהול עצמי',
          cost: indBranchCost,
          employees: processedIndEmployees
        });
      }
      
      setData({
        companyName: 'מערכת ניהול - אדמין ראשי',
        currentCost: totalCost,
        branches: branches
      });
      
      setLoading(false);
    } catch(err) {
      console.error(err);
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentUser) {
      loadRealData();
    }
  }, [currentUser]);

  const handleAddManager = async (e) => {
    e.preventDefault();
    if (!newManagerData.companyName) {
      alert('נא להזין שם חנות/רשת');
      return;
    }
    try {
      // Create new business for this manager
      const newBusiness = await addBusiness({
        name: newManagerData.companyName,
        ceoEmail: currentUser.email
      });

      const newEmp = {
        email: newManagerData.email.toLowerCase(),
        name: newManagerData.name,
        role: 'manager',
        baseRate: 50,
        active: true,
        employmentType: 'global_full',
        businessId: newBusiness.id
      };
      await addEmployee(newEmp);
      setShowAddManagerModal(false);
      setNewManagerData({ name: '', email: '', companyName: '' });
      loadRealData();
      alert('מנהל ורשת חדשה נוספו בהצלחה!');
    } catch (err) {
      console.error(err);
      alert('שגיאה בהוספת מנהל');
    }
  };

  if (loading) {
    return <div style={{ padding: '3rem', textAlign: 'center', color: '#64748b' }}>טוען נתוני מנכ"ל...</div>;
  }
  
  return (
    <div style={{ padding: '2rem', paddingBottom: '6rem', maxWidth: '1200px', margin: '0 auto' }}>
      
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 style={{ fontSize: '1.875rem', fontWeight: 'bold', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <ShieldAlert color="#ef4444" /> לוח בקרה למנהל-על (Super Admin)
          </h1>
          <p style={{ color: 'var(--text-secondary)' }}>שירות לקוחות וניהול מערכת | צפייה בנתונים בזמן אמת של כל החנויות</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button 
            className="btn-primary"
            style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#1f2937', borderColor: '#1f2937' }}
            onClick={async () => {
              if (window.confirm("האם אתה בטוח שברצונך למחוק את כל המשתמשים (מלבד המנכ״ל)? פעולה זו לא ניתנת לביטול!")) {
                await resetDatabase();
                alert("כל המשתמשים נמחקו בהצלחה. כעת רק המנכ״ל קיים במערכת.");
                loadRealData();
              }
            }}
          >
            <AlertTriangle size={18} color="#ef4444" /> מחיקת כל המשתמשים (איפוס)
          </button>
          <button className="btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#ef4444', borderColor: '#ef4444' }} onClick={() => setShowAddManagerModal(true)}>
            <UserPlus size={18} /> פתיחת חנות חדשה (מנהל)
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.5rem', marginBottom: '2rem' }}>
        <div className="glass-panel" style={{ padding: '1.5rem', borderTop: '4px solid #3b82f6' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
            <p style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>סה״כ עלויות שכר במערכת (החודש הנוכחי)</p>
            <div style={{ background: '#dbeafe', color: '#2563eb', padding: '0.5rem', borderRadius: '50%' }}><DollarSign size={20}/></div>
          </div>
          <h2 style={{ fontSize: '1.875rem', fontWeight: 'bold' }}>₪{data.currentCost.toLocaleString()}</h2>
          <p style={{ fontSize: '0.875rem', marginTop: '0.5rem', color: '#64748b' }}>סה"כ עלויות השכר בכל החנויות הרשומות במערכת</p>
        </div>
        
        <div className="glass-panel" style={{ padding: '1.5rem', borderTop: '4px solid #10b981' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
            <p style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>לקוחות / חנויות מנויות</p>
            <div style={{ background: '#d1fae5', color: '#059669', padding: '0.5rem', borderRadius: '50%' }}><Building2 size={20}/></div>
          </div>
          <h2 style={{ fontSize: '1.875rem', fontWeight: 'bold', color: '#16a34a' }}>
            {data.branches.length}
          </h2>
          <p style={{ fontSize: '0.875rem', marginTop: '0.5rem', color: '#64748b' }}>
            סניפים רשומים במערכת
          </p>
        </div>
      </div>

      {/* Hierarchical Tree */}
      <div className="glass-panel" style={{ padding: '1.5rem' }}>
        <h2 style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Building2 color="#3b82f6" /> ניהול לקוחות במערכת ({data.branches.length})
        </h2>
        
        {data.branches.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
            אין סניפים פעילים. הוסף מנהל רשת כדי להתחיל.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {data.branches.map(branch => (
              <TreeNode 
                key={branch.id}
                label={branch.name}
                icon={<Briefcase size={20} />}
                details={
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <span style={{ color: '#64748b' }}>מנהל: {branch.manager}</span>
                    <span style={{ 
                      fontWeight: 'bold', padding: '0.25rem 0.75rem', borderRadius: '9999px', fontSize: '0.75rem',
                      background: '#dbeafe', color: '#1e40af'
                    }}>
                      עלות שכר נוכחית: ₪{branch.cost.toLocaleString()}
                    </span>
                    {branch.id !== 'independent' && (
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          impersonateBranch(branch.id);
                          navigate('/manager');
                        }}
                        style={{ 
                          fontSize: '0.75rem', background: '#dbeafe', color: '#1d4ed8', fontWeight: 'bold', 
                          padding: '0.25rem 0.75rem', borderRadius: '9999px', border: 'none', cursor: 'pointer',
                          display: 'flex', alignItems: 'center', gap: '0.25rem'
                        }}
                      >
                        היכנס כמנהל <ChevronRight size={14} />
                      </button>
                    )}
                    <button 
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (branch.id === 'independent') {
                           alert('לא ניתן למחוק את הקבוצה הווירטואלית של העובדים העצמאיים מכאן.');
                           return;
                        }
                        if (window.confirm(`האם אתה בטוח שברצונך למחוק את הסניף "${branch.name}" לצמיתות? פעולה זו תמחק גם את כל העובדים המשויכים אליו!`)) {
                          try {
                            await deleteBusinessAndEmployees(branch.id);
                            alert('הסניף והעובדים נמחקו בהצלחה');
                            loadRealData();
                          } catch (err) {
                            console.error(err);
                            alert('שגיאה במחיקת הסניף');
                          }
                        }
                      }}
                      style={{ 
                        fontSize: '0.75rem', background: '#fee2e2', color: '#b91c1c', fontWeight: 'bold', 
                        padding: '0.25rem 0.75rem', borderRadius: '9999px', border: 'none', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: '0.25rem'
                      }}
                    >
                      מחיקה <Trash2 size={14} />
                    </button>
                  </div>
                }
              >
                {branch.employees.length === 0 ? (
                  <div style={{ padding: '0.75rem', fontSize: '0.875rem', color: '#64748b' }}>אין עובדים או מנהלים בסניף זה</div>
                ) : branch.employees.map(emp => (
                  <div key={emp.id} style={{ 
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.75rem', 
                    background: '#f8fafc', border: '1px solid #f1f5f9', borderRadius: 'var(--radius-md)', 
                    marginBottom: '0.5rem', marginRight: '1.5rem'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{ padding: '0.5rem', background: '#e2e8f0', color: '#475569', borderRadius: '50%' }}>
                        <User size={16} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 'bold' }}>{emp.name}</div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>{emp.role} | ת.ז: {emp.id}</div>
                      </div>
                    </div>
                    
                    <div style={{ display: 'flex', gap: '1.5rem', textAlign: 'right' }}>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>שכר ברוטו</div>
                        <div style={{ fontWeight: 'bold', color: '#334155' }}>₪{emp.grossPay.toLocaleString()}</div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: '#3b82f6', fontWeight: 'bold' }}>עלות מעביד סופית</div>
                        <div style={{ fontWeight: 'bold', color: '#1d4ed8' }}>₪{emp.employerCost.toLocaleString()}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </TreeNode>
            ))}
          </div>
        )}
      </div>

      {showAddManagerModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="glass-panel animate-slide-up" style={{ padding: '2rem', width: '100%', maxWidth: '400px', background: 'white' }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 'bold', marginBottom: '1rem' }}>יצירת משתמש למנהל סניף</h2>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>המנהל יוכל להתחבר מיד באמצעות כתובת האימייל שתגדיר כאן ולקבוע לעצמו סיסמה (ברישום ראשון).</p>
            
            <form onSubmit={handleAddManager} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 'bold', marginBottom: '0.25rem' }}>שם העסק / רשת</label>
                <input required type="text" value={newManagerData.companyName} onChange={e => setNewManagerData({...newManagerData, companyName: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0', outline: 'none' }} placeholder="לדוגמה: קפה נגה" />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 'bold', marginBottom: '0.25rem' }}>שם המנהל</label>
                <input required type="text" value={newManagerData.name} onChange={e => setNewManagerData({...newManagerData, name: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0', outline: 'none' }} />
              </div>
              <div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.875rem', fontWeight: 'bold', marginBottom: '0.25rem' }}><Mail size={14}/> אימייל מנהל</label>
                <input required type="email" value={newManagerData.email} onChange={e => setNewManagerData({...newManagerData, email: e.target.value})} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0', fontFamily: 'monospace', outline: 'none' }} />
              </div>
              
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                <button type="submit" className="btn-primary" style={{ flex: 1, background: '#ef4444', borderColor: '#ef4444' }}>הוסף מנהל</button>
                <button type="button" className="btn-secondary" style={{ flex: 1 }} onClick={() => setShowAddManagerModal(false)}>ביטול</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
