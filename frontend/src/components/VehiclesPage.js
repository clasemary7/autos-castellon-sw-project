import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';

function useAuthHeader() {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const emptyVehicle = {
  VIN: '',
  Placa: '',
  Marca: '',
  Modelo: '',
  Anio: new Date().getFullYear(),
  Color: '',
  Costo: 0,
  PrecioVenta: 0,
  Impuestos: 0,
  StatusId: 1,
  FechaIngreso: new Date().toISOString().slice(0, 10),
};

const VehiclesPage = ({ onBack, onLogout }) => {
  const [items, setItems] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(emptyVehicle);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});

  const headers = useAuthHeader();

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await axios.get('/vehicles?take=50', { headers });
      setItems(res.data || []);
    } catch (e) {
      setError('No se pudo cargar inventario');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); loadStatuses(); }, []);

  async function loadStatuses() {
    try {
      const res = await axios.get('/catalogs/vehicle-status', { headers });
      const list = res.data || [];
      setStatuses(list);
      if (!editingId) {
        const disp = list.find(s => s.Name === 'DISPONIBLE') || list[0];
        if (disp) setForm(f => ({ ...f, StatusId: disp.StatusId }));
      }
    } catch (e) {
      // ignore
    }
  }

  // When editing, reflect current StatusId in form
  useEffect(() => {
    if (editingId) return;
    if (!statuses.length) return;
    const disp = statuses.find(s => s.Name === 'DISPONIBLE') || statuses[0];
    if (disp) setForm(f => ({ ...f, StatusId: disp.StatusId }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statuses]);

  function onChange(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: name === 'Anio' ? Number(value) : name === 'Costo' || name === 'PrecioVenta' || name === 'Impuestos' ? Number(value) : value }));
  }

  function validate() {
    const e = {};
    if (!form.Marca || form.Marca.trim().length < 2) e.Marca = 'Marca requerida (mín. 2 caracteres)';
    if (!form.Modelo || form.Modelo.trim().length < 1) e.Modelo = 'Modelo requerido';
    const year = Number(form.Anio);
    const maxYear = new Date().getFullYear() + 1;
    if (!year || year < 1970 || year > maxYear) e.Anio = `Año entre 1970 y ${maxYear}`;
    if (form.Costo < 0) e.Costo = 'Costo no puede ser negativo';
    if (form.PrecioVenta != null && form.PrecioVenta < 0) e.PrecioVenta = 'Precio no puede ser negativo';
    if (form.Impuestos < 0) e.Impuestos = 'Impuestos no pueden ser negativos';
    if (form.VIN && String(form.VIN).length > 50) e.VIN = 'VIN máx. 50';
    if (form.Placa && String(form.Placa).length > 20) e.Placa = 'Placa máx. 20';
    if (!form.FechaIngreso) e.FechaIngreso = 'Fecha requerida';
    return e;
  }

  async function onSubmit(e) {
    e.preventDefault();
    const ve = validate();
    setErrors(ve);
    if (Object.keys(ve).length) return;
    try {
      if (editingId) {
        await axios.put(`/vehicles/${editingId}`, form, { headers });
      } else {
        await axios.post('/vehicles', form, { headers });
      }
      setForm(emptyVehicle);
      setEditingId(null);
      await load();
    } catch (e) {
      setError('No se pudo guardar el vehículo');
    }
  }

  const statusMap = useMemo(() => {
    const m = {};
    (statuses || []).forEach((s) => { m[s.StatusId] = s.Name; });
    return m;
  }, [statuses]);

  function formatStatus(id) {
    const name = statusMap[id];
    return name ? `${id} (como ${name.toLowerCase()})` : id;
  }

  function onEdit(v) {
    setEditingId(v.VehicleId);
    setForm({
      VIN: v.VIN || '',
      Placa: v.Placa || '',
      Marca: v.Marca || '',
      Modelo: v.Modelo || '',
      Anio: v.Anio || new Date().getFullYear(),
      Color: v.Color || '',
      Costo: Number(v.Costo || 0),
      PrecioVenta: Number(v.PrecioVenta || 0),
      Impuestos: Number(v.Impuestos || 0),
      StatusId: v.StatusId || 1,
      FechaIngreso: (v.FechaIngreso || '').slice(0, 10) || new Date().toISOString().slice(0, 10),
    });
  }

  async function onDelete(id) {
    if (!window.confirm('¿Eliminar vehículo?')) return;
    try {
      await axios.delete(`/vehicles/${id}`, { headers });
      await load();
    } catch (e) {
      setError('No se pudo eliminar');
    }
  }

  return (
    <div className="page-wrapper">
      <div className="page-header">
        {/*<button className="link-button" onClick={onBack}>← Menú</button>*/}
        <h2 style={{ margin: 0 }}>Inventario de Vehículos</h2>
        {/*<button className="link-button" onClick={onLogout}>Cerrar sesión</button>*/}
      </div>
      {error && <div style={{ color: 'red' }}>{error}</div>}
      {loading ? (
        <div>Cargando...</div>
      ) : (
        <div className="page-content">
          <div className = "table-section">
            <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>VehicleId</th>
                  <th>VIN</th>
                  <th>Placa</th>
                  <th>Marca</th>
                  <th>Modelo</th>
                  <th>Año</th>
                  <th>Color</th>
                  <th className="text-right">Costo</th>
                  <th className="text-right">Precio</th>
                  <th className="text-right">Impuestos</th>
                  <th>StatusId</th>
                  <th>Fecha Ingreso</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {items.map((v) => (
                  <tr key={v.VehicleId}>
                    <td>{v.VehicleId}</td>
                    <td>{v.VIN || '-'}</td>
                    <td>{v.Placa || '-'}</td>
                    <td>{v.Marca}</td>
                    <td>{v.Modelo}</td>
                    <td>{v.Anio}</td>
                    <td>{v.Color || '-'}</td>
                    <td className="text-right">{v.Costo}</td>
                    <td className="text-right">{v.PrecioVenta ?? '-'}</td>
                    <td className="text-right">{v.Impuestos}</td>
                    <td>{formatStatus(v.StatusId)}</td>
                    <td>{(v.FechaIngreso || '').slice(0,10)}</td>
                    <td>
                      <button className="btn" onClick={() => onEdit(v)}>Editar</button>
                      <button className="btn danger" onClick={() => onDelete(v.VehicleId)} style={{ marginLeft: 8 }}>Eliminar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
          <div className="form-section">
            <h3>{editingId ? 'Editar Vehículo' : 'Nuevo Vehículo'}</h3>
            <form onSubmit={onSubmit}>
              <div>
                <label>Marca</label>
                <input className="input" name="Marca" value={form.Marca} onChange={onChange} required />
                {errors.Marca && <div className="error-text">{errors.Marca}</div>}
              </div>
              <div>
                <label>Modelo</label>
                <input className="input" name="Modelo" value={form.Modelo} onChange={onChange} required />
                {errors.Modelo && <div className="error-text">{errors.Modelo}</div>}
              </div>
              <div>
                <label>Año</label>
                <input className="input" type="number" name="Anio" value={form.Anio} onChange={onChange} required />
                {errors.Anio && <div className="error-text">{errors.Anio}</div>}
              </div>
              <div>
                <label>VIN</label>
                <input className="input" name="VIN" value={form.VIN} onChange={onChange} />
                {errors.VIN && <div className="error-text">{errors.VIN}</div>}
              </div>
              <div>
                <label>Placa</label>
                <input className="input" name="Placa" value={form.Placa} onChange={onChange} />
                {errors.Placa && <div className="error-text">{errors.Placa}</div>}
              </div>
              <div>
                <label>Color</label>
                <input className="input" name="Color" value={form.Color} onChange={onChange} />
              </div>
              <div>
                <label>Costo</label>
                <input className="input" type="number" name="Costo" step="0.01" value={form.Costo} onChange={onChange} />
                {errors.Costo && <div className="error-text">{errors.Costo}</div>}
              </div>
              <div>
                <label>Precio Venta</label>
                <input className="input" type="number" name="PrecioVenta" step="0.01" value={form.PrecioVenta} onChange={onChange} />
                {errors.PrecioVenta && <div className="error-text">{errors.PrecioVenta}</div>}
              </div>
              <div>
                <label>Impuestos</label>
                <input className="input" type="number" name="Impuestos" step="0.01" value={form.Impuestos} onChange={onChange} />
                {errors.Impuestos && <div className="error-text">{errors.Impuestos}</div>}
              </div>
              <div>
                <label>Fecha Ingreso</label>
                <input className="input" type="date" name="FechaIngreso" value={form.FechaIngreso} onChange={onChange} />
                {errors.FechaIngreso && <div className="error-text">{errors.FechaIngreso}</div>}
              </div>
              <div>
                <label>Estado</label>
                <select
                  className="input"
                  name="StatusId"
                  value={form.StatusId}
                  onChange={(e) => setForm(f => ({ ...f, StatusId: Number(e.target.value) }))}
                >
                  {statuses.map((s) => (
                    <option key={s.StatusId} value={s.StatusId}>{s.Name}</option>
                  ))}
                </select>
              </div>
              <div style={{ marginTop: 10 }}>
                <button className="btn primary" type="submit">{editingId ? 'Guardar' : 'Crear'}</button>
                {editingId && (
                  <button className="btn" type="button" onClick={() => { setEditingId(null); setForm(emptyVehicle); }} style={{ marginLeft: 8 }}>Cancelar</button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default VehiclesPage;
