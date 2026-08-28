import React, { useState, useEffect, useRef } from 'react';
import { Bot, X, Send, Loader2, Sparkles } from 'lucide-react';
import { askNemotron } from '../services/aiAssistant';
import { calculateMonthly } from '../utils/salaryCalculator';
import { forecastMonthlyPayroll } from '../utils/businessIntelligence';

export default function ManagerChatbot() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'assistant', content: 'היי מנהל! אני עוזר ה-AI שלך (מופעל ע"י Nemotron). אני חשוף לנתוני השכר והמשמרות שלך. איך אפשר לעזור?' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef(null);

  // Auto scroll to bottom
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
      // Gather context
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
      setMessages(prev => [...prev, { role: 'assistant', content: 'מצטער, הייתה שגיאה בתקשורת מול Nemotron. ודא שהמפתח ב-.env מעודכן.' }]);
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
          style={{ position: 'fixed', bottom: '30px', left: '30px', zIndex: 99999, width: '64px', height: '64px', borderRadius: '50%', backgroundColor: '#7c3aed', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 10px 25px -5px rgba(124, 58, 237, 0.5)', cursor: 'pointer', border: 'none', transition: 'transform 0.2s' }}
          onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.1)'}
          onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
        >
          <Bot size={32} />
        </button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div style={{ position: 'fixed', bottom: '30px', left: '30px', zIndex: 99999, width: '380px', height: '550px', backgroundColor: '#ffffff', borderRadius: '24px', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)', display: 'flex', flexDirection: 'column', overflow: 'hidden', border: '1px solid #ede9fe' }}>
          
          {/* Header */}
          <div className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white p-4 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <Sparkles size={20} />
              <div className="font-bold">AI Business Advisor</div>
            </div>
            <button onClick={() => setIsOpen(false)} className="hover:bg-white/20 p-1 rounded-full transition-colors">
              <X size={20} />
            </button>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 bg-slate-50 flex flex-col gap-3">
            {messages.map((msg, idx) => (
              <div key={idx} className={`max-w-[85%] p-3 rounded-2xl ${msg.role === 'user' ? 'bg-purple-600 text-white self-end rounded-br-sm' : 'bg-white border border-gray-100 text-gray-800 self-start rounded-bl-sm shadow-sm'}`}>
                <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ direction: 'rtl' }}>
                  {msg.content}
                </p>
              </div>
            ))}
            {isLoading && (
              <div className="bg-white border border-gray-100 text-gray-800 self-start rounded-2xl rounded-bl-sm p-3 shadow-sm flex items-center gap-2">
                <Loader2 size={16} className="animate-spin text-purple-600" />
                <span className="text-sm text-gray-500">Nemotron חושב...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Input Area */}
          <form onSubmit={handleSend} style={{ padding: '16px', backgroundColor: '#ffffff', borderTop: '1px solid #f3f4f6', display: 'flex', gap: '8px', alignItems: 'center' }}>
            <input 
              type="text" 
              value={input}
              onChange={e => setInput(e.target.value)}
              placeholder="שאל אותי על הוצאות השכר שלך..."
              style={{ flex: 1, backgroundColor: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: '9999px', padding: '12px 16px', fontSize: '0.875rem', outline: 'none' }}
              dir="rtl"
            />
            <button 
              type="submit" 
              disabled={isLoading || !input.trim()}
              style={{ backgroundColor: '#7c3aed', color: 'white', padding: '12px', borderRadius: '50%', border: 'none', cursor: isLoading || !input.trim() ? 'not-allowed' : 'pointer', opacity: isLoading || !input.trim() ? 0.5 : 1 }}
            >
              <Send size={18} style={{ transform: 'rotate(180deg)' }} />
            </button>
          </form>

        </div>
      )}
    </>
  );
}
