import React, { useState, useEffect, useRef } from 'react';
import { Zap, X, Send, Loader2 } from 'lucide-react';
import { askNemotron } from '../services/aiAssistant';
import { forecastMonthlyPayroll } from '../utils/businessIntelligence';

export default function ManagerChatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'היי! 👋 אני העוזר החכם שלך לניהול שכר ומשמרות. שאל אותי כל שאלה על הצוות, התקציב, או שעות העבודה.' }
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

      const aiResponse = await askNemotron(userMessage, contextData);
      setMessages(prev => [...prev, { role: 'assistant', content: aiResponse }]);
    } catch (error) {
      console.error(error);
      setMessages(prev => [...prev, { role: 'assistant', content: 'מצטער, הייתה שגיאה בתקשורת. אנא נסה שוב.' }]);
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
          title="עוזר AI חכם"
          style={{ 
            position: 'fixed', bottom: '90px', left: '20px', zIndex: 99999, 
            width: '56px', height: '56px', borderRadius: '18px', 
            background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
            color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', 
            boxShadow: '0 8px 24px rgba(99, 102, 241, 0.45)', cursor: 'pointer', border: 'none',
            transition: 'transform 0.2s, box-shadow 0.2s'
          }}
          onMouseOver={e => { e.currentTarget.style.transform = 'scale(1.08)'; e.currentTarget.style.boxShadow = '0 12px 30px rgba(99, 102, 241, 0.55)'; }}
          onMouseOut={e => { e.currentTarget.style.transform = 'scale(1)'; e.currentTarget.style.boxShadow = '0 8px 24px rgba(99, 102, 241, 0.45)'; }}
        >
          <Zap size={26} fill="white" />
        </button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div style={{ 
          position: 'fixed', bottom: '90px', left: '20px', zIndex: 99999, 
          width: '360px', height: '520px', 
          background: '#0f0f14',
          borderRadius: '24px', 
          boxShadow: '0 30px 60px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(139, 92, 246, 0.3)', 
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
          fontFamily: "'Rubik', sans-serif"
        }}>
          
          {/* Header */}
          <div style={{ 
            padding: '1rem 1.25rem', 
            background: 'linear-gradient(135deg, #1a1a2e, #16213e)',
            borderBottom: '1px solid rgba(139, 92, 246, 0.2)',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <div style={{ 
                width: 38, height: 38, borderRadius: '12px', 
                background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', 
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(99, 102, 241, 0.4)'
              }}>
                <Zap size={20} fill="white" color="white" />
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.92rem', color: 'white' }}>עוזר חכם לשכר ומשמרות</div>
                <div style={{ fontSize: '0.7rem', color: '#a78bfa', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#34d399', display: 'inline-block' }} />
                  פעיל ומחובר
                </div>
              </div>
            </div>
            <button 
              onClick={() => setIsOpen(false)} 
              style={{ background: 'rgba(255,255,255,0.08)', border: 'none', color: '#94a3b8', width: 32, height: 32, borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
            >
              <X size={16} />
            </button>
          </div>

          {/* Messages Area */}
          <div style={{ 
            flex: 1, overflowY: 'auto', padding: '1rem', 
            background: '#0f0f14',
            display: 'flex', flexDirection: 'column', gap: '0.75rem'
          }}>
            {messages.map((msg, idx) => (
              <div key={idx} style={{ 
                maxWidth: '85%', 
                padding: '0.75rem 1rem', 
                borderRadius: msg.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                background: msg.role === 'user' 
                  ? 'linear-gradient(135deg, #6366f1, #8b5cf6)'
                  : 'rgba(255, 255, 255, 0.06)',
                border: msg.role === 'user' ? 'none' : '1px solid rgba(255,255,255,0.08)',
                color: msg.role === 'user' ? 'white' : '#e2e8f0',
                alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                boxShadow: msg.role === 'user' ? '0 4px 12px rgba(99, 102, 241, 0.3)' : 'none'
              }}>
                <p style={{ fontSize: '0.82rem', lineHeight: 1.55, margin: 0, whiteSpace: 'pre-wrap', direction: 'rtl' }}>
                  {msg.content}
                </p>
              </div>
            ))}
            {isLoading && (
              <div style={{ 
                alignSelf: 'flex-start', padding: '0.75rem 1rem', 
                background: 'rgba(255,255,255,0.06)', borderRadius: '18px 18px 18px 4px',
                border: '1px solid rgba(255,255,255,0.08)',
                display: 'flex', alignItems: 'center', gap: '0.5rem'
              }}>
                <Loader2 size={14} style={{ color: '#8b5cf6', animation: 'spin 1s linear infinite' }} />
                <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>חושב...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <form 
            onSubmit={handleSend} 
            style={{ 
              padding: '0.85rem', 
              background: '#16161e',
              borderTop: '1px solid rgba(255,255,255,0.06)',
              display: 'flex', gap: '0.6rem', alignItems: 'center'
            }}
          >
            <input 
              type="text" 
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="שאל כל שאלה על שכר ומשמרות..."
              style={{ 
                flex: 1, 
                background: 'rgba(255,255,255,0.06)', 
                border: '1px solid rgba(255,255,255,0.1)', 
                borderRadius: '14px', 
                padding: '0.7rem 1rem', 
                fontSize: '0.82rem', 
                outline: 'none', 
                color: 'white',
                fontFamily: 'inherit'
              }}
              dir="rtl"
            />
            <button 
              type="submit" 
              disabled={isLoading || !input.trim()}
              style={{ 
                background: 'linear-gradient(135deg, #6366f1, #8b5cf6)', 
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
