import React, { useEffect, useState } from 'react';
import axios from 'axios';

const initialFilters = { action: '', entity: '', limit: 50, offset: 0 };

function AuditLogPage({ onLogout }) {
  const [logs, setLogs] = useState([]);
  const [filters, setFilters] = useState(initialFilters);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);

  async function loadLogs(customFilters) {
    setError('');
    setLoading(true);
    try {
      const f = customFilters || filters;
      const params = {
        limit: Number(f.limit) || 50,
        offset: Number(f.offset) || 0,
      };
      if (f.action) params.action = f.action;
      if (f.entity) params.entity = f.entity;
      const res = await axios.get('/audit-log', { params });
      setLogs(res.data || []);
    } catch (err) {
      if (err.response?.status === 401) {
        onLogout?.();
      } else if (err.response?.status === 403) {
        setError('No tienes permiso para consultar la bitácora.');
      } else {
        setError('No se pudieron cargar los eventos de auditoría.');
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadLogs();
  }, []);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setSelected(null);
    loadLogs();
  };

  return (
    <div className="page-wrapper">
      <div className="page-header">
        <h2 style={{ margin: 0 }}>Audit Log</h2>
      </div>

      <form className="card" onSubmit={handleSubmit} style={{ marginBottom: 16 }}>
        <div className="form-grid">
          <label>
            Acción
            <input
              name="action"
              className="input"
              value={filters.action}
              onChange={handleInputChange}
              placeholder="CREATE, UPDATE..."
            />
          </label>
          <label>
            Entidad
            <input
              name="entity"
              className="input"
              value={filters.entity}
              onChange={handleInputChange}
              placeholder="Client, Sale..."
            />
          </label>
          <label>
            Límite
            <input
              name="limit"
              type="number"
              min="1"
              max="500"
              className="input"
              value={filters.limit}
              onChange={handleInputChange}
            />
          </label>
          <label>
            Offset
            <input
              name="offset"
              type="number"
              min="0"
              className="input"
              value={filters.offset}
              onChange={handleInputChange}
            />
          </label>
        </div>
        <div style={{ marginTop: 8 }}>
          <button className="btn" type="submit" disabled={loading}>
            {loading ? 'Cargando...' : 'Filtrar'}
          </button>
          <button
            className="btn btn-secondary"
            type="button"
            style={{ marginLeft: 8 }}
            onClick={() => {
              setFilters(initialFilters);
              setSelected(null);
              loadLogs(initialFilters);
            }}
          >
            Limpiar
          </button>
        </div>
      </form>

      {error && <div style={{ color: 'red', marginBottom: 12 }}>{error}</div>}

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
                <td colSpan="7">{loading ? 'Cargando...' : 'Sin registros'}</td>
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
            <h3 style={{ margin: 0 }}>Detalle evento #{selected.AuditLogId}</h3>
            <button className="btn btn-secondary" onClick={() => setSelected(null)}>
              Cerrar
            </button>
          </div>
          <p>
            <strong>Acción:</strong> {selected.Action} | <strong>Entidad:</strong> {selected.Entity}
          </p>
          <p>
            <strong>Fecha:</strong> {new Date(selected.CreatedAt).toLocaleString()} | <strong>Usuario:</strong>{' '}
            {selected.UserId || 'N/A'}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
            <div>
              <h4>Antes</h4>
              <pre>{selected.DataBefore ? JSON.stringify(selected.DataBefore, null, 2) : 'N/A'}</pre>
            </div>
            <div>
              <h4>Después</h4>
              <pre>{selected.DataAfter ? JSON.stringify(selected.DataAfter, null, 2) : 'N/A'}</pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AuditLogPage;

