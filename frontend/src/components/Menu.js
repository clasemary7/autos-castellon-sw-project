import React from 'react';

// Menú principal con accesos a módulos
const Menu = ({ onOpenInventory, onOpenExpenses, onOpenSales, onOpenDashboard, onOpenFinancial, onOpenJournal, onOpenPurchases, onOpenUsers, onOpenClients, onLogout, role }) => {
  return (
    <div className="menu-container">
      <div className="menu-card">
        <h1 className="menu-title">Autos Castellon</h1>
        <p className="menu-subtitle">Bienvenido{role ? ` (${role})` : ''}</p>
        <div className="menu-grid">
          <button className="menu-item" onClick={onOpenInventory}>
            <div className="menu-icon">📦</div>
            <div className="menu-label">Inventario</div>
          </button>
          <button className="menu-item" onClick={onOpenExpenses}>
            <div className="menu-icon">💸</div>
            <div className="menu-label">Gastos</div>
          </button>
          <button className="menu-item" onClick={onOpenSales}>
            <div className="menu-icon">🧾</div>
            <div className="menu-label">Ventas</div>
          </button>
          <button className="menu-item" onClick={onOpenDashboard}>
            <div className="menu-icon">📊</div>
            <div className="menu-label">Dashboard</div>
          </button>
          <button className="menu-item" onClick={onOpenFinancial}>
            <div className="menu-icon">📑</div>
            <div className="menu-label">Reportes</div>
          </button>
          <button className="menu-item" onClick={onOpenJournal}>
            <div className="menu-icon">🧮</div>
            <div className="menu-label">Asientos</div>
          </button>
          <button className="menu-item" onClick={onOpenPurchases}>
            <div className="menu-icon">🛒</div>
            <div className="menu-label">Compras</div>
          </button>
          <button className="menu-item" onClick={onOpenClients}>
            <div className="menu-icon">👥</div>
            <div className="menu-label">Clientes</div>
          </button>
          {role === 'Dueño' && (
            <button className="menu-item" onClick={onOpenUsers}>
              <div className="menu-icon">👤</div>
              <div className="menu-label">Usuarios</div>
            </button>
          )}
        </div>
        <button className="logout-button" onClick={onLogout}>Cerrar sesión</button>
      </div>
    </div>
  );
};

export default Menu;
