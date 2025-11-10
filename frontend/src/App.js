import React, { useEffect, useState } from 'react';
import axios from 'axios';
import Login from './components/Login';
import VehiclesPage from './components/VehiclesPage';
import ExpensesPage from './components/ExpensesPage';
import SalesPage from './components/SalesPage';
import Menu from './components/Menu';
import JournalPage from './components/JournalPage';
import PurchasePage from './components/PurchasePage';
import UsersPage from './components/UsersPage';
import ClientsPage from './components/ClientsPage';
import FinancialReportsPage from './components/FinancialReportsPage';
import DashboardPage from './components/DashboardPage';
import './App.css';

function App() {
  const [view, setView] = useState('login'); // login | menu | inventory | expenses | sales | dashboard | financial
  const [role, setRole] = useState(null);
  const [expensesKey, setExpensesKey] = useState(0);
  const [salesKey, setSalesKey] = useState(0);
  const [dashKey, setDashKey] = useState(0);
  const [financialKey, setFinancialKey] = useState(0);
  const [journalKey, setJournalKey] = useState(0);
  const [purchaseKey, setPurchaseKey] = useState(0);
  const [usersKey, setUsersKey] = useState(0);
  const [clientsKey, setClientsKey] = useState(0);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const r = localStorage.getItem('role');
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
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
          onOpenExpenses={() => { setExpensesKey(Date.now()); setView('expenses'); }}
          onOpenSales={() => { setSalesKey(Date.now()); setView('sales'); }}
          onOpenDashboard={() => { setDashKey(Date.now()); setView('dashboard'); }}
          onOpenFinancial={() => { setFinancialKey(Date.now()); setView('financial'); }}
          onOpenJournal={() => { setJournalKey(Date.now()); setView('journal'); }}
          onOpenPurchases={() => { setPurchaseKey(Date.now()); setView('purchases'); }}
          onOpenUsers={() => { setUsersKey(Date.now()); setView('users'); }}
          onOpenClients={() => { setClientsKey(Date.now()); setView('clients'); }}
          onLogout={handleLogout}
        />
      )}
      {view === 'inventory' && <VehiclesPage onBack={() => setView('menu')} onLogout={handleLogout} />}
      {view === 'expenses' && <ExpensesPage key={expensesKey} onBack={() => setView('menu')} onLogout={handleLogout} />}
      {view === 'sales' && <SalesPage key={salesKey} onBack={() => setView('menu')} onLogout={handleLogout} />}
      {view === 'dashboard' && <DashboardPage key={dashKey} onBack={() => setView('menu')} onLogout={handleLogout} />}
      {view === 'financial' && <FinancialReportsPage key={financialKey} onBack={() => setView('menu')} onLogout={handleLogout} />}
      {view === 'journal' && <JournalPage key={journalKey} onBack={() => setView('menu')} onLogout={handleLogout} />}
      {view === 'purchases' && <PurchasePage key={purchaseKey} onBack={() => setView('menu')} onLogout={handleLogout} />}
      {view === 'users' && <UsersPage key={usersKey} onBack={() => setView('menu')} onLogout={handleLogout} />}
      {view === 'clients' && <ClientsPage key={clientsKey} onBack={() => setView('menu')} onLogout={handleLogout} />}
    </div>
  );
}

export default App;
