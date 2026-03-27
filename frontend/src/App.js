import React, { useCallback, useEffect, useState } from 'react';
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

import './App.css';
import { useSidebar } from './components/hooks/useSidebar';

function normalizeBaseUrl(value) {
  const url = String(value || '').trim();
  if (!url) return '';
  return url.endsWith('/') ? url.slice(0, -1) : url;
}

// In development CRA proxy handles '', in production use REACT_APP_API_URL.
axios.defaults.baseURL = normalizeBaseUrl(process.env.REACT_APP_API_URL);

function App() {
  const [view, setView] = useState('login');
  const [role, setRole] = useState(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [sessionMessage, setSessionMessage] = useState('');

  // Keys to force re-render on refresh/open
  const [expensesKey, setExpensesKey] = useState(0);
  const [salesKey, setSalesKey] = useState(0);
  const [dashKey, setDashKey] = useState(0);
  const [financialKey, setFinancialKey] = useState(0);
  const [journalKey, setJournalKey] = useState(0);
  const [purchaseKey, setPurchaseKey] = useState(0);
  const [usersKey, setUsersKey] = useState(0);
  const [clientsKey, setClientsKey] = useState(0);

  const { isOpen, isMobile, toggleSidebar } = useSidebar();

  const clearSession = useCallback((message = '') => {
    localStorage.removeItem('token');
    localStorage.removeItem('role');
    localStorage.removeItem('username');
    delete axios.defaults.headers.common['Authorization'];
    setRole(null);
    setView('login');
    setSessionMessage(message);
  }, []);

  const verifySession = useCallback(async (showMessageOnError = true) => {
    setIsCheckingSession(true);
    try {
      let lastError = null;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        try {
          const { data } = await axios.get('/me');
          setRole(data.role);
          if (data.username) localStorage.setItem('username', data.username);
          setView('inventory');
          setSessionMessage('');
          setIsCheckingSession(false);
          return;
        } catch (err) {
          lastError = err;
          const status = err?.response?.status;
          if (status === 401 || status === 403) {
            throw err;
          }
          // If backend is still booting, wait and retry.
          await new Promise((r) => setTimeout(r, 800));
        }
      }
      throw lastError || new Error('Session check failed');
    } catch (err) {
      console.error('Session check failed', err?.response?.status || err?.message);
      const backendMessage = err?.response?.data?.message;
      const nextMessage = backendMessage === 'Usuario deshabilitado'
        ? backendMessage
        : 'Tu sesión expiró, inicia nuevamente.';
      clearSession(showMessageOnError ? nextMessage : '');
    } finally {
      setIsCheckingSession(false);
    }
  }, [clearSession]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setIsCheckingSession(false);
      setView('login');
      return;
    }
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    verifySession(false);
  }, [verifySession]);

  function handleLoginSuccess({ token, username }) {
    if (token) {
      localStorage.setItem('token', token);
      if (username) localStorage.setItem('username', username);
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      verifySession(false);
    } else {
      clearSession();
    }
  }

  function handleLogout() {
    clearSession('Sesión cerrada exitosamente');
  }

  if (isCheckingSession) {
    return <div className="loading-screen">Verificando sesión...</div>;
  }

  if (view === 'login') {
    return <Login onSuccess={handleLoginSuccess} sessionError={sessionMessage} />;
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
      </div>
    </div>
  );
}

export default App;

