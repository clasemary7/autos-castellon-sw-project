import React, { useEffect, useState } from 'react';
import Login from './components/Login';
import VehiclesPage from './components/VehiclesPage';
import Menu from './components/Menu';
import './App.css';

function App() {
  const [view, setView] = useState('login'); // login | menu | inventory
  const [role, setRole] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const r = localStorage.getItem('role');
    if (token) {
      setView('menu');
      setRole(r);
    }
  }, []);

  function handleLoginSuccess({ role: r }) {
    setRole(r);
    setView('menu');
  }

  function handleLogout() {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    setRole(null);
    setView('login');
  }

  return (
    <div className="App">
      {view === 'login' && <Login onSuccess={handleLoginSuccess} />}
      {view === 'menu' && (
        <Menu
          role={role}
          onOpenInventory={() => setView('inventory')}
          onLogout={handleLogout}
        />
      )}
      {view === 'inventory' && <VehiclesPage onBack={() => setView('menu')} onLogout={handleLogout} />}
    </div>
  );
}

export default App;
