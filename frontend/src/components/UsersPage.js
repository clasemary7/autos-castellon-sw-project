import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';

function useAuthHeader() {
  const t = localStorage.getItem('token');
  return useMemo(() => (t ? { Authorization: `Bearer ${t}` } : {}), [t]);
}

const auditInitial = { action: '', entity: '', userId: '', limit: 50, offset: 0 };

const UsersPage = ({ onBack, onLogout }) => {
  const headers = useAuthHeader();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ username: '', password: '', roleName: 'Vendedor' });
  const [error, setError] = useState('');

  const [logs, setLogs] = useState([]);
  const [auditFilters, setAuditFilters] = useState(auditInitial);
  const [auditError, setAuditError] = useState('');
  const [auditLoading, setAuditLoading] = useState(false);
  const [selected, setSelected] = useState(null);

  const loadUsers = useCallback(async () => {
    setError('');
    try {
      const r = await axios.get('/users', { headers });
      setItems(r.data || []);
    } catch (e) {
      setError('No se pudieron cargar usuarios (requiere Due\u00f1o)');
    }
  }, [headers]);

  function onChange(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await axios.post('/users', form, { headers });
      setForm({ username: '', password: '', roleName: 'Vendedor' });
      await loadUsers();
    } catch (err) {
      setError(err.response?.data?.message || 'No se pudo crear el usuario');
    }
  }

  const loadAuditLogs = useCallback(async (custom) => {
    setAuditError('');
    setAuditLoading(true);
    try {
      const f = custom || auditFilters;
      const params = {
        limit: Number(f.limit) || 50,
        offset: Number(f.offset) || 0,
      };
      if (f.action) params.action = f.action;
      if (f.entity) params.entity = f.entity;
      if (f.userId) params.userId = f.userId;
      const res = await axios.get('/audit-log', { headers, params });
      setLogs(res.data || []);
    } catch (err) {
      if (err.response?.status === 401) {
        onLogout?.();
      } else if (err.response?.status === 403) {
        setAuditError('No tienes permiso para consultar la bit\u00e1cora.');
      } else {
        setAuditError('No se pudieron cargar los eventos de auditor\u00eda.');
      }
    } finally {
      setAuditLoading(false);
    }
  }, [auditFilters, headers, onLogout]);

  useEffect(() => {
    loadUsers();
    loadAuditLogs();
  }, [loadAuditLogs, loadUsers]);

  const onAuditInputChange = (e) => {
    const { name, value } = e.target;
    setAuditFilters((prev) => ({ ...prev, [name]: value }));
  };

  const onAuditSubmit = (e) => {
    e.preventDefault();
    setSelected(null);
    loadAuditLogs();
  };

  return (
    <div className="page-wrapper">
      <div className="page-header">
        {/*<button className="link-button" onClick={onBack}>← Menú</button>*/}
        <h2 style={{ margin: 0 }}>Usuarios</h2>
        {/*<button className="link-button" onClick={onLogout}>Cerrar sesión</button>*/}
      </div>
      {error && <div style={{ color: 'red' }}>{error}</div>}
      <div style={{ display: 'flex', gap: 16 }}>
        <div style={{ flex: 1 }}>
          <h3>Listado</h3>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Usuario</th><th>Rol</th></tr></thead>
              <tbody>
                {items.map((u) => (
                  <tr key={u.id}><td>{u.username}</td><td>{u.role}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div style={{ flex: 1 }}>
          <h3>Nuevo usuario</h3>
          <form onSubmit={onSubmit}>
            <div>
              <label>Usuario</label>
              <input className="input" name="username" value={form.username} onChange={onChange} required />
            </div>
            <div>
              <label>Contraseña</label>
              <input className="input" type="password" name="password" value={form.password} onChange={onChange} required />
            </div>
            <div>
              <label>Rol</label>
              <select className="input" name="roleName" value={form.roleName} onChange={onChange}>
                <option>Due\u00f1o</option>
                <option>Contador</option>
                <option>Vendedor</option>
              </select>
            </div>
            <div style={{ marginTop: 10 }}>
              <button className="btn primary" type="submit">Crear</button>
            </div>
          </form>
          <p style={{ marginTop: 8, color: '#555' }}>Solo usuarios con rol “Dueño” pueden listar/crear usuarios.</p>
        </div>
      </div>

      <div style={{ marginTop: 24 }}>
        <h3>Audit log</h3>
        <form className="card" onSubmit={onAuditSubmit} style={{ marginBottom: 16 }}>
          <div className="form-grid">
            <label>
              Usuario
              <select name="userId" className="input" value={auditFilters.userId} onChange={onAuditInputChange}>
                <option value="">Todos</option>
                {items.map((u) => (
                  <option key={u.id} value={u.id}>{u.username}</option>
                ))}
              </select>
            </label>
            <label>
              Acción
              <input name="action" className="input" value={auditFilters.action} onChange={onAuditInputChange} placeholder="CREATE, UPDATE..." />
            </label>
            <label>
              Entidad
              <input name="entity" className="input" value={auditFilters.entity} onChange={onAuditInputChange} placeholder="Client, Sale..." />
            </label>
            <label>
              Límite
              <input name="limit" type="number" min="1" max="500" className="input" value={auditFilters.limit} onChange={onAuditInputChange} />
            </label>
            <label>
              Offset
              <input name="offset" type="number" min="0" className="input" value={auditFilters.offset} onChange={onAuditInputChange} />
            </label>
          </div>
          <div style={{ marginTop: 8 }}>
            <button className="btn" type="submit" disabled={auditLoading}>{auditLoading ? 'Cargando...' : 'Filtrar'}</button>
            <button
              className="btn btn-secondary"
              type="button"
              style={{ marginLeft: 8 }}
              onClick={() => { setAuditFilters(auditInitial); setSelected(null); loadAuditLogs(auditInitial); }}
            >
              Limpiar
            </button>
          </div>
        </form>

        {auditError && <div style={{ color: 'red', marginBottom: 12 }}>{auditError}</div>}

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Acción</th>
                <th>Entidad</th>
                <th>Entidad Id</th>
                <th>Usuario</th>
                <th>IP</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 && (
                <tr>
                  <td colSpan="7">{auditLoading ? 'Cargando...' : 'Sin registros'}</td>
                </tr>
              )}
              {logs.map((log) => (
                <tr key={log.AuditLogId}>
                  <td>{new Date(log.CreatedAt).toLocaleString()}</td>
                  <td>{log.Action}</td>
                  <td>{log.Entity}</td>
                  <td>{log.EntityId || '-'}</td>
                  <td>{log.UserId || 'N/A'}</td>
                  <td>{log.Ip || '-'}</td>
                  <td>
                    <button className="btn btn-secondary" type="button" onClick={() => setSelected(log)}>
                      Ver detalle
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {selected && (
          <div className="card" style={{ marginTop: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 style={{ margin: 0 }}>Detalle evento #{selected.AuditLogId}</h4>
              <button className="btn btn-secondary" onClick={() => setSelected(null)}>Cerrar</button>
            </div>
            <p><strong>Acción:</strong> {selected.Action} | <strong>Entidad:</strong> {selected.Entity}</p>
            <p><strong>Fecha:</strong> {new Date(selected.CreatedAt).toLocaleString()} | <strong>Usuario:</strong> {selected.UserId || 'N/A'}</p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
              <div>
                <h5>Antes</h5>
                <pre>{selected.DataBefore ? JSON.stringify(selected.DataBefore, null, 2) : 'N/A'}</pre>
              </div>
              <div>
                <h5>Después</h5>
                <pre>{selected.DataAfter ? JSON.stringify(selected.DataAfter, null, 2) : 'N/A'}</pre>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default UsersPage;
