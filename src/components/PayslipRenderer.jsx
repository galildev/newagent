import React, { forwardRef } from 'react';
import { format } from 'date-fns';
import { calculateMonthly } from '../utils/salaryCalculator';

/**
 * Official Israeli Payslip Template (תלוש שכר תקני)
 */
const PayslipRenderer = forwardRef(({ employee, shifts, businessName }, ref) => {
  if (!employee) return null;

  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();
  const reportDate = format(new Date(), 'dd/MM/yyyy');
  
  // Calculate salary
  const data = calculateMonthly(shifts, employee.baseRate, true, 2.25, employee.employmentType, employee);
  
  const net = data.netSalaryBreakdown?.net || 0;
  const deductions = data.netSalaryBreakdown?.deductions || {};
  const isGlobal = employee.employmentType?.startsWith('global');

  return (
    <div ref={ref} style={{ padding: '40px', fontFamily: 'Arial, sans-serif', direction: 'rtl', background: 'white', color: 'black', width: '210mm', minHeight: '297mm', margin: '0 auto', boxSizing: 'border-box' }}>
      
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid black', paddingBottom: '10px', marginBottom: '20px' }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '24px' }}>תלוש שכר לחודש {currentMonth + 1}/{currentYear}</h1>
          <div style={{ fontSize: '14px', marginTop: '5px' }}>תאריך הדפסה: {reportDate}</div>
        </div>
        <div style={{ textAlign: 'left' }}>
          <h2 style={{ margin: 0, fontSize: '20px' }}>{businessName || 'בית העסק'}</h2>
          <div style={{ fontSize: '12px' }}>ע.מ. / ח.פ. 000000000</div>
        </div>
      </div>

      {/* Employee Details */}
      <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '20px', fontSize: '12px' }}>
        <tbody>
          <tr>
            <td style={{ border: '1px solid black', padding: '5px', fontWeight: 'bold', width: '15%' }}>שם העובד:</td>
            <td style={{ border: '1px solid black', padding: '5px', width: '35%' }}>{employee.name}</td>
            <td style={{ border: '1px solid black', padding: '5px', fontWeight: 'bold', width: '15%' }}>ת.ז:</td>
            <td style={{ border: '1px solid black', padding: '5px', width: '35%' }}>000000000</td>
          </tr>
          <tr>
            <td style={{ border: '1px solid black', padding: '5px', fontWeight: 'bold' }}>תפקיד:</td>
            <td style={{ border: '1px solid black', padding: '5px' }}>{employee.role || 'כללי'}</td>
            <td style={{ border: '1px solid black', padding: '5px', fontWeight: 'bold' }}>תאריך תחילה:</td>
            <td style={{ border: '1px solid black', padding: '5px' }}>{employee.startDate ? format(new Date(employee.startDate), 'dd/MM/yyyy') : '-'}</td>
          </tr>
          <tr>
            <td style={{ border: '1px solid black', padding: '5px', fontWeight: 'bold' }}>סוג שכר:</td>
            <td style={{ border: '1px solid black', padding: '5px' }}>{isGlobal ? 'גלובלי' : 'שעתי'}</td>
            <td style={{ border: '1px solid black', padding: '5px', fontWeight: 'bold' }}>שכר בסיס:</td>
            <td style={{ border: '1px solid black', padding: '5px' }}>{employee.baseRate} ₪</td>
          </tr>
          <tr>
            <td style={{ border: '1px solid black', padding: '5px', fontWeight: 'bold' }}>נקודות זיכוי:</td>
            <td style={{ border: '1px solid black', padding: '5px' }}>2.25</td>
            <td style={{ border: '1px solid black', padding: '5px', fontWeight: 'bold' }}>בנק:</td>
            <td style={{ border: '1px solid black', padding: '5px' }}>-</td>
          </tr>
        </tbody>
      </table>

      {/* Salary Breakdown */}
      <div style={{ display: 'flex', gap: '20px', marginBottom: '20px' }}>
        
        {/* Payments */}
        <div style={{ flex: 1, border: '1px solid black' }}>
          <div style={{ background: '#eee', padding: '5px', fontWeight: 'bold', borderBottom: '1px solid black', textAlign: 'center' }}>תשלומים (ברוטו)</div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #ccc' }}>
                <th style={{ padding: '5px', textAlign: 'right' }}>תיאור</th>
                <th style={{ padding: '5px', textAlign: 'center' }}>תעריף</th>
                <th style={{ padding: '5px', textAlign: 'center' }}>כמות (שעות)</th>
                <th style={{ padding: '5px', textAlign: 'left' }}>סך הכל (₪)</th>
              </tr>
            </thead>
            <tbody>
              {isGlobal ? (
                <tr>
                  <td style={{ padding: '5px', borderBottom: '1px dotted #ccc' }}>שכר יסוד (גלובלי)</td>
                  <td style={{ padding: '5px', textAlign: 'center', borderBottom: '1px dotted #ccc' }}>-</td>
                  <td style={{ padding: '5px', textAlign: 'center', borderBottom: '1px dotted #ccc' }}>{data.totalHours}</td>
                  <td style={{ padding: '5px', textAlign: 'left', borderBottom: '1px dotted #ccc' }}>{employee.baseRate}</td>
                </tr>
              ) : (
                <>
                  <tr>
                    <td style={{ padding: '5px', borderBottom: '1px dotted #ccc' }}>שכר יסוד (שעתי)</td>
                    <td style={{ padding: '5px', textAlign: 'center', borderBottom: '1px dotted #ccc' }}>{employee.baseRate}</td>
                    <td style={{ padding: '5px', textAlign: 'center', borderBottom: '1px dotted #ccc' }}>{data.totalHours}</td>
                    <td style={{ padding: '5px', textAlign: 'left', borderBottom: '1px dotted #ccc' }}>{data.totalGrossPay}</td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
          <div style={{ padding: '10px', fontWeight: 'bold', textAlign: 'left', borderTop: '1px solid black', background: '#f9f9f9' }}>
            סה"כ תשלומים: ₪{data.totalGrossPay}
          </div>
        </div>

        {/* Deductions */}
        <div style={{ flex: 1, border: '1px solid black' }}>
          <div style={{ background: '#eee', padding: '5px', fontWeight: 'bold', borderBottom: '1px solid black', textAlign: 'center' }}>ניכויים</div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #ccc' }}>
                <th style={{ padding: '5px', textAlign: 'right' }}>תיאור</th>
                <th style={{ padding: '5px', textAlign: 'left' }}>סך הכל (₪)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ padding: '5px', borderBottom: '1px dotted #ccc' }}>מס הכנסה</td>
                <td style={{ padding: '5px', textAlign: 'left', borderBottom: '1px dotted #ccc', color: 'red' }}>-{deductions.tax || '0'}</td>
              </tr>
              <tr>
                <td style={{ padding: '5px', borderBottom: '1px dotted #ccc' }}>ביטוח לאומי</td>
                <td style={{ padding: '5px', textAlign: 'left', borderBottom: '1px dotted #ccc', color: 'red' }}>-{deductions.btl || '0'}</td>
              </tr>
              <tr>
                <td style={{ padding: '5px', borderBottom: '1px dotted #ccc' }}>ביטוח בריאות</td>
                <td style={{ padding: '5px', textAlign: 'left', borderBottom: '1px dotted #ccc', color: 'red' }}>-{deductions.health || '0'}</td>
              </tr>
              <tr>
                <td style={{ padding: '5px', borderBottom: '1px dotted #ccc' }}>פנסיה חובה (עובד)</td>
                <td style={{ padding: '5px', textAlign: 'left', borderBottom: '1px dotted #ccc', color: 'red' }}>-{deductions.pension || '0'}</td>
              </tr>
              <tr>
                <td style={{ padding: '5px', borderBottom: '1px dotted #ccc' }}>קרן השתלמות (עובד)</td>
                <td style={{ padding: '5px', textAlign: 'left', borderBottom: '1px dotted #ccc', color: 'red' }}>-{deductions.hishtalmut || '0'}</td>
              </tr>
            </tbody>
          </table>
          <div style={{ padding: '10px', fontWeight: 'bold', textAlign: 'left', borderTop: '1px solid black', background: '#f9f9f9', color: 'red' }}>
            סה"כ ניכויים: -₪{deductions.total || '0'}
          </div>
        </div>
      </div>

      {/* Net Salary Summary */}
      <div style={{ border: '2px solid black', padding: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f0fdf4' }}>
        <div style={{ fontSize: '18px', fontWeight: 'bold' }}>סה"כ לתשלום (נטו בבנק):</div>
        <div style={{ fontSize: '28px', fontWeight: 'bold', color: '#16a34a' }}>₪{net}</div>
      </div>

      {/* Footer Info */}
      <div style={{ marginTop: '20px', fontSize: '10px', color: '#666', borderTop: '1px solid #ccc', paddingTop: '10px' }}>
        * תלוש שכר זה הופק באמצעות מערכת <strong>Antigravity AutoScheduler</strong>.<br/>
        * המידע מבוסס על שעות הנוכחות שדווחו ואושרו, וכפוף לדיני העבודה לשנת 2026.
      </div>
    </div>
  );
});

export default PayslipRenderer;
