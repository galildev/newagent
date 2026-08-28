import React, { useState, useEffect, useRef } from 'react';
import { Activity, X, Send, Loader2 } from 'lucide-react';
import { processHeuristicAnalysis } from '../services/heuristicEngine';
import { forecastMonthlyPayroll } from '../utils/businessIntelligence';

export default function SmartAdvisor() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'system', content: 'מערכת ניתוח הנתונים העסקית מוכנה. הזן שאילתה לניתוח שכר, תקציב או התייעלות משאבים.' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!input.trim()) return;

    const userMessage = input.trim();
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setInput('');
    setIsLoading(true);

    try {
      const db = JSON.parse(localStorage.getItem('mock_employees_db') || '[]');
      const mockShifts = [
        { start: '2026-06-01T08:00', end: '2026-06-01T17:00' },
        { start: '2026-06-02T08:00', end: '2026-06-02T17:00' },
        { start: '2026-06-03T14:00', end: '2026-06-03T23:00' }
      ];
      
      const contextData = {
        totalEmployees: db.length,
        employees: db,
        forecastedBudget: forecastMonthlyPayroll(mockShifts, 40)
      };

      const analysisResponse = await processHeuristicAnalysis(userMessage, contextData);
      setMessages(prev => [...prev, { role: 'system', content: analysisResponse }]);
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { role: 'system', content: 'שגיאה: לא ניתן היה לבצע עיבוד נתונים בענן. נסה שוב.' }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Floating Button */}
      {!isOpen && (
        <button 
          onClick={() => setIsOpen(true)}
          title="מנוע ניתוח נתונים עסקי"
          style={{ 
            position: 'fixed', bottom: '90px', left: '20px', zIndex: 99999, 
            width: '56px', height: '56px', borderRadius: '18px', 
            background: 'linear-gradient(135deg, #0ea5e9, #2563eb)',
            color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', 
            boxShadow: '0 8px 24px rgba(14, 165, 233, 0.45)', cursor: 'pointer', border: 'none',
            transition: 'transform 0.2s, box-shadow 0.2s'
          }}
          onMouseOver={e => { e.currentTarget.style.transform = 'scale(1.08)'; e.currentTarget.style.boxShadow = '0 12px 30px rgba(14, 165, 233, 0.55)'; }}
          onMouseOut={e => { e.currentTarget.style.transform = 'scale(1)'; e.currentTarget.style.boxShadow = '0 8px 24px rgba(14, 165, 233, 0.45)'; }}
        >
          <Activity size={26} color="white" />
        </button>
      )}

      {/* Analytics Window */}
      {isOpen && (
        <div style={{ 
          position: 'fixed', bottom: '90px', left: '20px', zIndex: 99999, 
          width: 'calc(100vw - 40px)', maxWidth: '360px', height: '520px', maxHeight: 'calc(100vh - 120px)',
          background: '#ffffff',
          borderRadius: '24px', 
          boxShadow: '0 30px 60px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(0,0,0,0.05)', 
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
          fontFamily: "'Rubik', sans-serif",
          border: '1px solid #e2e8f0'
        }}>
          
          {/* Header */}
          <div style={{ 
            padding: '1rem 1.25rem', 
            background: '#f8fafc',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <div style={{ 
                width: 38, height: 38, borderRadius: '12px', 
                background: 'linear-gradient(135deg, #0ea5e9, #2563eb)', 
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(14, 165, 233, 0.3)'
              }}>
                <Activity size={20} color="white" />
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0f172a' }}>מנוע ניתוח נתונים (Data Engine)</div>
                <div style={{ fontSize: '0.7rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
                  מסד נתונים מחובר
                </div>
              </div>
            </div>
            <button 
              onClick={() => setIsOpen(false)} 
              style={{ background: 'transparent', border: 'none', color: '#94a3b8', width: 32, height: 32, borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
            >
              <X size={16} />
            </button>
          </div>

          {/* Output Area */}
          <div style={{ 
            flex: 1, overflowY: 'auto', padding: '1rem', 
            background: '#ffffff',
            display: 'flex', flexDirection: 'column', gap: '0.75rem'
          }}>
            {messages.map((msg, idx) => (
              <div key={idx} style={{ 
                maxWidth: '85%', 
                padding: '0.75rem 1rem', 
                borderRadius: msg.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                background: msg.role === 'user' 
                  ? '#f1f5f9'
                  : 'white',
                border: msg.role === 'user' ? 'none' : '1px solid #e2e8f0',
                color: '#0f172a',
                alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                boxShadow: msg.role === 'user' ? 'none' : '0 2px 8px rgba(0,0,0,0.02)'
              }}>
                {msg.role === 'system' && idx > 0 && <div style={{ fontSize: '0.65rem', color: '#64748b', marginBottom: '4px', fontWeight: 700 }}>פלט מערכת:</div>}
                <p style={{ fontSize: '0.82rem', lineHeight: 1.55, margin: 0, whiteSpace: 'pre-wrap', direction: 'rtl' }}>
                  {msg.content}
                </p>
              </div>
            ))}
            {isLoading && (
              <div style={{ 
                alignSelf: 'flex-start', padding: '0.75rem 1rem', 
                background: 'white', borderRadius: '18px 18px 18px 4px',
                border: '1px solid #e2e8f0',
                display: 'flex', alignItems: 'center', gap: '0.5rem'
              }}>
                <Loader2 size={14} style={{ color: '#0ea5e9', animation: 'spin 1s linear infinite' }} />
                <span style={{ fontSize: '0.78rem', color: '#64748b' }}>מעבד נתונים...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <form 
            onSubmit={handleSend} 
            style={{ 
              padding: '0.85rem', 
              background: '#f8fafc',
              borderTop: '1px solid #e2e8f0',
              display: 'flex', gap: '0.6rem', alignItems: 'center'
            }}
          >
            <input 
              type="text" 
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="הזן פרמטרים לחישוב שכר/משמרות..."
              style={{ 
                flex: 1, 
                background: 'white', 
                border: '1px solid #cbd5e1', 
                borderRadius: '14px', 
                padding: '0.7rem 1rem', 
                fontSize: '0.82rem', 
                outline: 'none', 
                color: '#0f172a',
                fontFamily: 'inherit'
              }}
              dir="rtl"
            />
            <button 
              type="submit" 
              disabled={isLoading || !input.trim()}
              style={{ 
                background: 'linear-gradient(135deg, #0ea5e9, #2563eb)', 
                color: 'white', padding: '0.7rem', 
                borderRadius: '12px', border: 'none', 
                cursor: isLoading || !input.trim() ? 'not-allowed' : 'pointer', 
                opacity: isLoading || !input.trim() ? 0.5 : 1,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Send size={16} style={{ transform: 'rotate(180deg)' }} />
            </button>
          </form>

        </div>
      )}
    </>
  );
}
