import React from 'react';

const Menu = ({ onOpenInventory, onLogout, role }) => {
  return (
    <div className="menu-container">
      <div className="menu-card">
        <h1 className="menu-title">Autos Castellón</h1>
        <p className="menu-subtitle">Bienvenido{role ? ` — ${role}` : ''}</p>
        <div className="menu-grid">
          <button className="menu-item" onClick={onOpenInventory}>
            <div className="menu-icon">🚗</div>
            <div className="menu-label">Inventario</div>
          </button>
          <button className="menu-item" disabled title="Próximamente">
            <div className="menu-icon">🧾</div>
            <div className="menu-label">Gastos</div>
          </button>
          <button className="menu-item" disabled title="Próximamente">
            <div className="menu-icon">📈</div>
            <div className="menu-label">Dashboard</div>
          </button>
        </div>
        <button className="logout-button" onClick={onLogout}>Cerrar sesión</button>
      </div>
    </div>
  );
};

export default Menu;

