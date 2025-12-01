import React from 'react';
import '../App.css';
import { motion, AnimatePresence } from 'framer-motion';

const Menu = ({ 
  onOpenInventory, 
  onOpenExpenses, 
  onOpenSales, 
  onOpenDashboard, 
  onOpenFinancial, 
  onOpenJournal,
  onOpenPurchases,
  onOpenUsers,
  onOpenClients,
  onOpenAuditLog,
  onLogout, 
  role,
  isOpen, 
  isMobile, 
  toggleSidebar
}) => {
  const isDueño = role === 'Dueño';
  const isVendedor = role === 'Vendedor';
  const isContador = role === 'Contador';

  return (
    <>
      {isMobile && (
        <button 
          className="hamburger-button"
          onClick={toggleSidebar}
        >
          ☰
        </button>
      )}

      {isMobile && isOpen && (
        <div className="sidebar-overlay" onClick={toggleSidebar}></div>
      )}

      <AnimatePresence>
        {(isOpen || !isMobile) && (
          <motion.div
            initial={{ x: isMobile ? -300 : 0 }}
            animate={{ x: 0 }}
            exit={{ x: isMobile ? -300 : 0 }}
            transition={{ type: "spring", stiffness: 80 }}
            className={`sidebar ${isMobile ? (isOpen ? 'open' : 'closed') : ''}`}
          >
            <h1 className="sidebar-title">Autos<span>Castellon</span></h1>

            <nav className="sidebar-nav">
              {/* GESTIÓN */}
              <p className="sidebar-section">GESTIÓN</p>

              {/* Ventas: Dueño, Vendedor, Contador */}
              {(isDueño || isVendedor || isContador) && (
                <button className="sidebar-item" onClick={onOpenSales}>
                  <span className="sidebar-icon">🧾</span>
                  <span>Ventas</span>
                </button>
              )}

              {/* Inventario: Dueño, Vendedor */}
              {(isDueño || isVendedor) && (
                <button className="sidebar-item" onClick={onOpenInventory}>
                  <span className="sidebar-icon">📦</span>
                  <span>Inventario</span>
                </button>
              )}

              {/* Clientes: Dueño, Vendedor */}
              {(isDueño || isVendedor) && (
                <button className="sidebar-item" onClick={onOpenClients}>
                  <span className="sidebar-icon">👥</span>
                  <span>Clientes</span>
                </button>
              )}

              {/* Gastos: Dueño, Contador */}
              {(isDueño || isContador) && (
                <button className="sidebar-item" onClick={onOpenExpenses}>
                  <span className="sidebar-icon">💸</span>
                  <span>Gastos</span>
                </button>
              )}

              {/* Compras: Dueño, Contador */}
              {(isDueño || isContador) && (
                <button className="sidebar-item" onClick={onOpenPurchases}>
                  <span className="sidebar-icon">🛒</span>
                  <span>Compras</span>
                </button>
              )}

              {/* Bitácora: Dueño, Contador */}
              {(isDueño || isContador) && (
                <button className="sidebar-item" onClick={onOpenJournal}>
                  <span className="sidebar-icon">📘</span>
                  <span>Bitácora</span>
                </button>
              )}

              {(isDueño || isContador) && (
                <button className="sidebar-item" onClick={onOpenAuditLog}>
                  <span className="sidebar-icon">dY!</span>
                  <span>Audit Log</span>
                </button>
              )}

              {/* Usuarios: Solo Dueño */}
              {isDueño && (
                <button className="sidebar-item" onClick={onOpenUsers}>
                  <span className="sidebar-icon">👤</span>
                  <span>Usuarios</span>
                </button>
              )}

              {/* ANÁLISIS */}
              <p className="sidebar-section">ANÁLISIS</p>

              {/* Dashboard: Dueño, Contador */}
              {(isDueño || isContador) && (
                <button className="sidebar-item" onClick={onOpenDashboard}>
                  <span className="sidebar-icon">📊</span>
                  <span>Dashboard</span>
                </button>
              )}

              {/* Reportes: Dueño, Contador */}
              {(isDueño || isContador) && (
                <button className="sidebar-item" onClick={onOpenFinancial}>
                  <span className="sidebar-icon">📑</span>
                  <span>Reportes</span>
                </button>
              )}
            </nav>

            <div className="sidebar-footer">
              <p className="sidebar-role">{role ? `Rol: ${role}` : ''}</p>
              <button className="sidebar-logout" onClick={onLogout}>Cerrar sesión</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Menu;
