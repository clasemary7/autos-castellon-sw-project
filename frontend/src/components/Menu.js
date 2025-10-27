import React from 'react';

const Menu = ({ onOpenInventory, onOpenExpenses, onOpenSales, onOpenDashboard, onOpenFinancial, onLogout, role }) => {
  return (
    <div className="menu-container">
      <div className="menu-card">
        <h1 className="menu-title">Autos Castellon</h1>
        <p className="menu-subtitle">Bienvenido{role ? ` — ${role}` : ''}</p>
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
        </div>
        <button className="logout-button" onClick={onLogout}>Cerrar sesión</button>
      </div>
    </div>
  );
};

export default Menu;

