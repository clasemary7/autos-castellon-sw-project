import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';

function useAuthHeader() {
  const t = localStorage.getItem('token');
  return useMemo(() => (t ? { Authorization: `Bearer ${t}` } : {}), [t]);
}

const auditInitial = { action: '', entity: '', userId: '', limit: 50, offset: 0 };
const emptyEditForm = { id: '', username: '', password: '', roleName: 'Vendedor' };
const userFilterInitial = { username: '', role: '' };

const UsersPage = ({ onBack, onLogout }) => {
  const headers = useAuthHeader();
  const currentUsername = (localStorage.getItem('username') || '').trim().toLowerCase();
  const isAdmin = currentUsername === 'admin';
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ username: '', password: '', roleName: 'Vendedor' });
  const [editForm, setEditForm] = useState(emptyEditForm);
  const [userFilters, setUserFilters] = useState(userFilterInitial);
  const [isEditing, setIsEditing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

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
    } catch (_e) {
      setError('No se pudieron cargar usuarios (requiere Dueño)');
    }
  }, [headers]);

  function onChange(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  }

  function onEditChange(e) {
    const { name, value } = e.target;
    setEditForm((f) => ({ ...f, [name]: value }));
  }

  function onUserFilterChange(e) {
    const { name, value } = e.target;
    setUserFilters((f) => ({ ...f, [name]: value }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    try {
      const createdUsername = (form.username || '').trim();
      await axios.post('/users', { ...form, username: createdUsername }, { headers });
      setForm({ username: '', password: '', roleName: 'Vendedor' });
      setSuccess(`El usuario ${createdUsername} fue creado exitosamente.`);
      await loadUsers();
    } catch (err) {
      if (err.response?.status === 409) {
        setError(err.response?.data?.message || 'El usuario ya existe');
        return;
      }
      setError(err.response?.data?.message || 'No se pudo crear el usuario');
    }
  }

  function startEdit(user) {
    setError('');
    setSuccess('');
    setIsEditing(true);
    setEditForm({
      id: user.id,
      username: user.username,
      password: '',
      roleName: user.role || 'Vendedor',
    });
  }

  function cancelEdit() {
    setIsEditing(false);
    setEditForm(emptyEditForm);
  }

  async function onEditSubmit(e) {
    e.preventDefault();
    if (!isAdmin || !editForm.id) return;
    const nextUsername = (editForm.username || '').trim();
    const confirmed = window.confirm(`¿Está seguro de editar al usuario ${nextUsername}?`);
    if (!confirmed) return;

    setError('');
    setSuccess('');
    try {
      await axios.put(
        `/users/${editForm.id}`,
        {
          username: nextUsername,
          password: editForm.password,
          roleName: editForm.roleName,
        },
        { headers }
      );
      setSuccess(`El usuario ${nextUsername} fue editado exitosamente.`);
      cancelEdit();
      await loadUsers();
    } catch (err) {
      if (err.response?.status === 409) {
        setError(err.response?.data?.message || 'El usuario ya existe');
        return;
      }
      setError(err.response?.data?.message || 'No se pudo editar el usuario');
    }
  }

  async function onToggleUser(user) {
    if (!isAdmin || !user?.id) return;
    setError('');
    setSuccess('');
    try {
      await axios.patch(`/users/${user.id}/status`, { isActive: !user.isActive }, { headers });
      await loadUsers();
    } catch (err) {
      setError(err.response?.data?.message || 'No se pudo actualizar el estado del usuario');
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
        setAuditError('No tienes permiso para consultar la bitácora.');
      } else {
        setAuditError('No se pudieron cargar los eventos de auditoría.');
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

  const filteredItems = useMemo(() => {
    const nameFilter = (userFilters.username || '').trim().toLowerCase();
    const roleFilter = (userFilters.role || '').trim().toLowerCase();
    return items.filter((u) => {
      const matchesName = !nameFilter || (u.username || '').toLowerCase().includes(nameFilter);
      const matchesRole = !roleFilter || (u.role || '').toLowerCase() === roleFilter;
      return matchesName && matchesRole;
    });
  }, [items, userFilters]);

  const userFilterMessage = useMemo(() => {
    if (filteredItems.length > 0) return '';
    const nameFilter = (userFilters.username || '').trim();
    const roleFilter = (userFilters.role || '').trim();
    if (nameFilter && roleFilter) return 'No existe tal usuario con ese rol.';
    if (nameFilter) return 'No existe tal usuario.';
    if (roleFilter) return 'No existen usuarios con ese rol.';
    return 'No hay usuarios registrados.';
  }, [filteredItems.length, userFilters]);

  return (
    <div className="page-wrapper">
      <div className="page-header">
        {/*<button className="link-button" onClick={onBack}>← Menú</button>*/}
        <h2 style={{ margin: 0 }}>Usuarios</h2>
        {/*<button className="link-button" onClick={onLogout}>Cerrar sesión</button>*/}
      </div>
      {error && <div style={{ color: 'red' }}>{error}</div>}
      {success && <div style={{ color: 'green' }}>{success}</div>}

      <div style={{ display: 'flex', gap: 16 }}>
        <div style={{ flex: 1 }}>
          <h3>Listado</h3>
          <div className="card" style={{ marginBottom: 12 }}>
            <div className="form-grid">
              <label>
                Filtrar por nombre
                <input
                  className="input"
                  name="username"
                  value={userFilters.username}
                  onChange={onUserFilterChange}
                  placeholder="Nombre de usuario"
                />
              </label>
              <label>
                Filtrar por rol
                <select className="input" name="role" value={userFilters.role} onChange={onUserFilterChange}>
                  <option value="">Todos</option>
                  <option value="Dueño">Dueño</option>
                  <option value="Contador">Contador</option>
                  <option value="Vendedor">Vendedor</option>
                </select>
              </label>
            </div>
            <div style={{ marginTop: 8 }}>
              <button
                className="btn btn-secondary"
                type="button"
                onClick={() => setUserFilters(userFilterInitial)}
              >
                Limpiar filtros
              </button>
            </div>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Rol</th>
                  <th>Estado</th>
                  {isAdmin && <th>Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {filteredItems.map((u) => (
                  <tr key={u.id}>
                    <td>{u.username}</td>
                    <td>{u.role}</td>
                    <td>{u.isActive ? 'Activo' : 'Deshabilitado'}</td>
                    {isAdmin && (
                      <td>
                        <button
                          className="btn btn-secondary"
                          type="button"
                          onClick={() => startEdit(u)}
                          disabled={u.username?.trim().toLowerCase() === 'admin'}
                        >
                          Editar
                        </button>
                        <button
                          className="btn btn-secondary"
                          type="button"
                          onClick={() => onToggleUser(u)}
                          disabled={u.username?.trim().toLowerCase() === 'admin'}
                          style={{ marginLeft: 8 }}
                        >
                          {u.isActive ? 'Desactivar' : 'Activar'}
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                {filteredItems.length === 0 && (
                  <tr>
                    <td colSpan={isAdmin ? 4 : 3}>{userFilterMessage}</td>
                  </tr>
                )}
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
                <option>Dueño</option>
                <option>Contador</option>
                <option>Vendedor</option>
              </select>
            </div>
            <div style={{ marginTop: 10 }}>
              <button className="btn primary" type="submit">Crear</button>
            </div>
          </form>

          {isAdmin && (
            <div style={{ marginTop: 24 }}>
              <h3>Editar usuario</h3>
              {!isEditing && <p style={{ color: '#555' }}>Selecciona un usuario del listado para editarlo.</p>}
              {isEditing && (
                <form onSubmit={onEditSubmit}>
                  <div>
                    <label>Usuario</label>
                    <input className="input" name="username" value={editForm.username} onChange={onEditChange} required />
                  </div>
                  <div>
                    <label>Nueva contraseña</label>
                    <input
                      className="input"
                      type="password"
                      name="password"
                      value={editForm.password}
                      onChange={onEditChange}
                      placeholder="Déjala vacía para no cambiarla"
                    />
                  </div>
                  <div>
                    <label>Rol</label>
                    <select className="input" name="roleName" value={editForm.roleName} onChange={onEditChange}>
                      <option>Dueño</option>
                      <option>Contador</option>
                      <option>Vendedor</option>
                    </select>
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <button className="btn primary" type="submit">Guardar cambios</button>
                    <button className="btn btn-secondary" type="button" style={{ marginLeft: 8 }} onClick={cancelEdit}>
                      Cancelar
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          <p style={{ marginTop: 8, color: '#555' }}>
            Solo el usuario <strong>admin</strong> puede activar, desactivar y editar cuentas. El usuario admin no puede deshabilitarse ni editarse desde esta pantalla.
          </p>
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
