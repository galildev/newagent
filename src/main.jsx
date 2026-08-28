import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import { updateEmployee } from './services/firebaseService';

// Temporary fix: downgrade uri8304@gmail.com from ceo to manager
updateEmployee('uri8304@gmail.com', { role: 'manager' }).catch(e => console.log('fix already applied or user not found'));

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
