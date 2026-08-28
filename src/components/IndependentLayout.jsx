import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Calendar, FileText, Settings } from 'lucide-react';

function IndependentMobileNav() {
  const location = useLocation();
  const currentPath = location.pathname;

  return (
    <nav className="bottom-nav">
      <Link to="/" className={`nav-item ${currentPath === '/' ? 'active' : ''}`}>
        <Home size={24} />
        <span>בית</span>
      </Link>
      <Link to="/shifts" className={`nav-item ${currentPath === '/shifts' ? 'active' : ''}`}>
        <Calendar size={24} />
        <span>משמרות</span>
      </Link>
      <Link to="/settings" className={`nav-item ${currentPath === '/settings' ? 'active' : ''}`}>
        <Settings size={24} />
        <span>הגדרות שכר</span>
      </Link>
    </nav>
  );
}

export default function IndependentLayout({ children }) {
  return (
    <div style={{ paddingBottom: '80px', minHeight: '100vh', background: 'var(--bg-primary)' }}>
      {children}
      <IndependentMobileNav />
    </div>
  );
}
