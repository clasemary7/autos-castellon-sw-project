import React, { useEffect, useState } from 'react';
import axios from 'axios';
import Login from './components/Login';
import VehiclesPage from './components/VehiclesPage';
import ExpensesPage from './components/ExpensesPage';
import SalesPage from './components/SalesPage';
import Menu from './components/Menu';
import FinancialReportsPage from './components/FinancialReportsPage';
import DashboardPage from './components/DashboardPage';
import JournalPage from './components/JournalPage';
import PurchasePage from './components/PurchasePage';
import UsersPage from './components/UsersPage';
import ClientsPage from './components/ClientsPage';
import AuditLogPage from './components/AuditLogPage';

import './App.css';
import { useSidebar } from './components/hooks/useSidebar';

function App() {
  const [view, setView] = useState('login'); 
  const [role, setRole] = useState(null);

  // Keys to force re-render on refresh/open
  const [expensesKey, setExpensesKey] = useState(0);
  const [salesKey, setSalesKey] = useState(0);
  const [dashKey, setDashKey] = useState(0);
  const [financialKey, setFinancialKey] = useState(0);
  const [journalKey, setJournalKey] = useState(0);
  const [purchaseKey, setPurchaseKey] = useState(0);
  const [usersKey, setUsersKey] = useState(0);
  const [clientsKey, setClientsKey] = useState(0);
  const [auditKey, setAuditKey] = useState(0);

  const { isOpen, isMobile, toggleSidebar } = useSidebar();

  useEffect(() => {
    const token = localStorage.getItem('token');
    const r = localStorage.getItem('role');
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      setView('inventory'); 
      setRole(r);
    }
  }, []);

  function handleLoginSuccess({ role: r }) {
    setRole(r);
    setView('inventory');
  }

  function handleLogout() {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    setRole(null);
    setView('login');
  }

  // Show login screen by itself
  if (view === 'login') {
    return <Login onSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="app-layout">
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
        onOpenAuditLog={() => { setAuditKey(Date.now()); setView('audit'); }}
        onLogout={handleLogout}

        isOpen={isOpen}
        isMobile={isMobile}
        toggleSidebar={toggleSidebar}
      />

      <div className="main-content">
        {view === 'inventory' && <VehiclesPage onLogout={handleLogout} />}

        {view === 'expenses' && (
          <ExpensesPage key={expensesKey} onLogout={handleLogout} />
        )}

        {view === 'sales' && (
          <SalesPage key={salesKey} onLogout={handleLogout} />
        )}

        {view === 'dashboard' && (
          <DashboardPage key={dashKey} onLogout={handleLogout} />
        )}

        {view === 'financial' && (
          <FinancialReportsPage key={financialKey} onLogout={handleLogout} />
        )}

        {view === 'journal' && (
          <JournalPage key={journalKey} onLogout={handleLogout} />
        )}

        {view === 'purchases' && (
          <PurchasePage key={purchaseKey} onLogout={handleLogout} />
        )}

        {view === 'users' && (
          <UsersPage key={usersKey} onLogout={handleLogout} />
        )}

        {view === 'clients' && (
          <ClientsPage key={clientsKey} onLogout={handleLogout} />
        )}

        {view === 'audit' && (
          <AuditLogPage key={auditKey} onLogout={handleLogout} />
        )}
      </div>
    </div>
  );
}

export default App;
