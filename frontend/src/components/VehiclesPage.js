import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';

function useAuthHeader() {
  const token = localStorage.getItem('token');
  return useMemo(() => (token ? { Authorization: `Bearer ${token}` } : {}), [token]);
}

const emptyVehicle = {
  VIN: '',
  NumeroChasis: '',
  NumeroMotor: '',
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

const VehiclesPage = () => {
  const [items, setItems] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [form, setForm] = useState(emptyVehicle);
  const [editingId, setEditingId] = useState(null);
  const [errors, setErrors] = useState({});
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState({
    Marca: '',
    Modelo: '',
    Placa: '',
    VIN: '',
    NumeroChasis: '',
    NumeroMotor: '',
    Color: '',
    Anio: '',
    StatusId: '',
  });

  const headers = useAuthHeader();

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axios.get('/vehicles?take=200', { headers });
      setItems(res.data || []);
    } catch (e) {
      setError('No se pudo cargar inventario');
    } finally {
      setLoading(false);
    }
  }, [headers]);

  const loadStatuses = useCallback(async () => {
    try {
      const res = await axios.get('/catalogs/vehicle-status', { headers });
      const list = res.data || [];
      setStatuses(list);
      if (!editingId) {
        const disp = list.find((s) => s.Name === 'DISPONIBLE') || list[0];
        if (disp) setForm((f) => ({ ...f, StatusId: disp.StatusId }));
      }
    } catch (e) {
      // ignore
    }
  }, [headers, editingId]);

  useEffect(() => { load(); loadStatuses(); }, [load, loadStatuses]);

  useEffect(() => {
    if (editingId || !statuses.length) return;
    const disp = statuses.find((s) => s.Name === 'DISPONIBLE') || statuses[0];
    if (disp) setForm((f) => ({ ...f, StatusId: disp.StatusId }));
  }, [editingId, statuses]);

  function onChange(e) {
    const { name, value } = e.target;
    setForm((f) => {
      if (name === 'Anio') return { ...f, Anio: Number(value) };
      if (name === 'Costo' || name === 'PrecioVenta' || name === 'Impuestos') {
        return { ...f, [name]: value === '' ? '' : Number(value) };
      }
      return { ...f, [name]: value };
    });
  }

  function onMoneyFocus(e) {
    const { name } = e.target;
    setForm((f) => ({ ...f, [name]: f[name] === 0 ? '' : f[name] }));
  }

  function validate() {
    const e = {};
    if (!form.Marca || form.Marca.trim().length < 2) e.Marca = 'Marca requerida (min. 2 caracteres)';
    if (!form.Modelo || form.Modelo.trim().length < 1) e.Modelo = 'Modelo requerido';
    const year = Number(form.Anio);
    const maxYear = new Date().getFullYear() + 1;
    if (!year || year < 1970 || year > maxYear) e.Anio = `Año entre 1970 y ${maxYear}`;
    if (form.Costo < 0) e.Costo = 'Costo no puede ser negativo';
    if (form.PrecioVenta != null && form.PrecioVenta < 0) e.PrecioVenta = 'Precio no puede ser negativo';
    if (form.Impuestos < 0) e.Impuestos = 'Impuestos no pueden ser negativos';
    if (form.VIN && String(form.VIN).length > 50) e.VIN = 'VIN max. 50';
    if (form.NumeroChasis && String(form.NumeroChasis).length > 60) e.NumeroChasis = 'Chasis max. 60';
    if (form.NumeroMotor && String(form.NumeroMotor).length > 60) e.NumeroMotor = 'Motor max. 60';
    if (form.Placa && String(form.Placa).length > 20) e.Placa = 'Placa max. 20';
    if (!form.FechaIngreso) e.FechaIngreso = 'Fecha requerida';
    return e;
  }

  async function onSubmit(e) {
    e.preventDefault();
    const ve = validate();
    setErrors(ve);
    if (Object.keys(ve).length) return;
    if (!editingId) return;
    setError('');
    setSuccess('');
    try {
      const payload = {
        ...form,
        Costo: Number(form.Costo || 0),
        PrecioVenta: form.PrecioVenta === '' ? null : Number(form.PrecioVenta || 0),
        Impuestos: Number(form.Impuestos || 0),
      };
      await axios.put(`/vehicles/${editingId}`, payload, { headers });
      setForm(emptyVehicle);
      setEditingId(null);
      setSuccess('La edición del vehículo fue realizada exitosamente.');
      await load();
    } catch (e) {
      setError('No se pudo guardar el vehiculo');
    }
  }

  const statusMap = useMemo(() => {
    const m = {};
    (statuses || []).forEach((s) => { m[s.StatusId] = s.Name; });
    return m;
  }, [statuses]);

  const filteredItems = useMemo(() => {
    const q = String(query || '').toLowerCase();
    return items.filter((v) => {
      const haystack = [
        v.Marca,
        v.Modelo,
        v.Placa,
        v.VIN,
        v.NumeroChasis,
        v.NumeroMotor,
        v.Color,
      ].map((x) => String(x || '').toLowerCase());
      const matchesQuery = !q || haystack.some((h) => h.includes(q));
      const matchesFilters =
        (!filters.Marca || v.Marca === filters.Marca) &&
        (!filters.Modelo || v.Modelo === filters.Modelo) &&
        (!filters.Placa || v.Placa === filters.Placa) &&
        (!filters.VIN || v.VIN === filters.VIN) &&
        (!filters.NumeroChasis || v.NumeroChasis === filters.NumeroChasis) &&
        (!filters.NumeroMotor || v.NumeroMotor === filters.NumeroMotor) &&
        (!filters.Color || v.Color === filters.Color) &&
        (!filters.Anio || String(v.Anio) === String(filters.Anio)) &&
        (!filters.StatusId || String(v.StatusId) === String(filters.StatusId));
      return matchesQuery && matchesFilters;
    });
  }, [items, query, filters]);

  const uniqueValues = useMemo(() => {
    const uniq = (arr) => Array.from(new Set(arr.filter(Boolean)));
    return {
      Marca: uniq(items.map((v) => v.Marca)),
      Modelo: uniq(items.map((v) => v.Modelo)),
      Placa: uniq(items.map((v) => v.Placa)),
      VIN: uniq(items.map((v) => v.VIN)),
      NumeroChasis: uniq(items.map((v) => v.NumeroChasis)),
      NumeroMotor: uniq(items.map((v) => v.NumeroMotor)),
      Color: uniq(items.map((v) => v.Color)),
      Anio: uniq(items.map((v) => v.Anio)),
      StatusId: uniq(items.map((v) => v.StatusId)),
    };
  }, [items]);

  function formatStatus(id) {
    const name = statusMap[id];
    return name ? `${id} (como ${name.toLowerCase()})` : id;
  }

  function onEdit(v) {
    setSuccess('');
    setEditingId(v.VehicleId);
    setForm({
      VIN: v.VIN || '',
      NumeroChasis: v.NumeroChasis || '',
      NumeroMotor: v.NumeroMotor || '',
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
    setSuccess('');
    if (!window.confirm('¿Eliminar vehiculo?')) return;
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
        <h2 style={{ margin: 0 }}>Inventario de Vehiculos</h2>
      </div>
      {error && <div style={{ color: 'red' }}>{error}</div>}
      {success && <div style={{ color: 'green' }}>{success}</div>}
      {loading ? (
        <div>Cargando...</div>
      ) : (
        <div className="page-content">
          <div className="info-banner">
            Para aumentar el inventario registra las compras en el modulo de Compras. Aqui solo puedes consultar o editar vehiculos existentes.
          </div>
          <div className="table-section">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8, marginBottom: 12 }}>
              <input
                className="input"
                placeholder="Busqueda libre (marca, modelo, placa, chasis, motor)"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <select className="input" value={filters.Marca} onChange={(e)=>setFilters(f=>({...f, Marca: e.target.value }))}>
                <option value="">Todas las marcas</option>
                {uniqueValues.Marca.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
              <select className="input" value={filters.Modelo} onChange={(e)=>setFilters(f=>({...f, Modelo: e.target.value }))}>
                <option value="">Todos los modelos</option>
                {uniqueValues.Modelo.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
              <select className="input" value={filters.Placa} onChange={(e)=>setFilters(f=>({...f, Placa: e.target.value }))}>
                <option value="">Placa</option>
                {uniqueValues.Placa.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
              <select className="input" value={filters.VIN} onChange={(e)=>setFilters(f=>({...f, VIN: e.target.value }))}>
                <option value="">VIN</option>
                {uniqueValues.VIN.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
              <select className="input" value={filters.NumeroChasis} onChange={(e)=>setFilters(f=>({...f, NumeroChasis: e.target.value }))}>
                <option value="">Chasis</option>
                {uniqueValues.NumeroChasis.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
              <select className="input" value={filters.NumeroMotor} onChange={(e)=>setFilters(f=>({...f, NumeroMotor: e.target.value }))}>
                <option value="">Motor</option>
                {uniqueValues.NumeroMotor.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
              <select className="input" value={filters.Color} onChange={(e)=>setFilters(f=>({...f, Color: e.target.value }))}>
                <option value="">Color</option>
                {uniqueValues.Color.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
              <select className="input" value={filters.Anio} onChange={(e)=>setFilters(f=>({...f, Anio: e.target.value }))}>
                <option value="">Año</option>
                {uniqueValues.Anio.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
              <select className="input" value={filters.StatusId} onChange={(e)=>setFilters(f=>({...f, StatusId: e.target.value }))}>
                <option value="">Estado</option>
                {uniqueValues.StatusId.map((id) => (
                  <option key={id} value={id}>{statusMap[id] || id}</option>
                ))}
              </select>
              <button className="btn" type="button" onClick={()=>{ setFilters({ Marca:'', Modelo:'', Placa:'', VIN:'', NumeroChasis:'', NumeroMotor:'', Color:'', Anio:'', StatusId:'' }); setQuery(''); }}>
                Limpiar filtros
              </button>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>VIN</th>
                    <th>Chasis</th>
                    <th>Motor</th>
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
                {filteredItems.map((v) => (
                  <tr key={v.VehicleId}>
                    <td>{v.VIN || '-'}</td>
                    <td>{v.NumeroChasis || '-'}</td>
                    <td>{v.NumeroMotor || '-'}</td>
                      <td>{v.Placa || '-'}</td>
                      <td>{v.Marca}</td>
                      <td>{v.Modelo}</td>
                      <td>{v.Anio}</td>
                      <td>{v.Color || '-'}</td>
                      <td className="text-right">{v.Costo}</td>
                      <td className="text-right">{v.PrecioVenta ?? '-'}</td>
                      <td className="text-right">{v.Impuestos}</td>
                      <td>{formatStatus(v.StatusId)}</td>
                      <td>{(v.FechaIngreso || '').slice(0, 10)}</td>
                      <td>
                        <button className="btn" onClick={() => onEdit(v)}>Editar</button>
                        <button className="btn danger" onClick={() => onDelete(v.VehicleId)} style={{ marginLeft: 8 }}>Eliminar</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ marginTop: 8, color: '#333' }}>
              Para aumentar inventario registra compras.
            </div>
          </div>
          <div className="form-section">
            <h3>{editingId ? 'Editar Vehiculo' : 'Selecciona un vehiculo para editar'}</h3>
            <div style={{ marginBottom: 10 }}>
              <label>Buscar vehiculo</label>
              <select
                className="input"
                value={editingId || ''}
                onChange={(e) => {
                  const v = items.find((x) => x.VehicleId === e.target.value);
                  if (v) onEdit(v);
                  else { setEditingId(null); setForm(emptyVehicle); }
                }}
                >
                  <option value="">Seleccione</option>
                  {items.map((v) => {
                    const label = `${v.Marca} ${v.Modelo}${v.Placa ? ' - ' + v.Placa : ''}${v.NumeroChasis ? ' | Chasis: ' + v.NumeroChasis : ''}${v.NumeroMotor ? ' | Motor: ' + v.NumeroMotor : ''}`;
                    return (
                      <option key={v.VehicleId} value={v.VehicleId}>
                        {label}
                      </option>
                    );
                  })}
                </select>
            </div>
            <form onSubmit={onSubmit}>
              <div>
                <label>Marca</label>
                <input className="input" name="Marca" value={form.Marca} onChange={onChange} required readOnly={!editingId} />
                {errors.Marca && <div className="error-text">{errors.Marca}</div>}
              </div>
              <div>
                <label>Modelo</label>
                <input className="input" name="Modelo" value={form.Modelo} onChange={onChange} required readOnly={!editingId} />
                {errors.Modelo && <div className="error-text">{errors.Modelo}</div>}
              </div>
              <div>
                <label>Año</label>
                <input className="input" type="number" name="Anio" value={form.Anio} onChange={onChange} required readOnly={!editingId} />
                {errors.Anio && <div className="error-text">{errors.Anio}</div>}
              </div>
              <div>
                <label>VIN</label>
                <input className="input" name="VIN" value={form.VIN} onChange={onChange} readOnly={!editingId} />
                {errors.VIN && <div className="error-text">{errors.VIN}</div>}
              </div>
              <div>
                <label>Numero de chasis</label>
                <input className="input" name="NumeroChasis" value={form.NumeroChasis} onChange={onChange} readOnly={!editingId} />
                {errors.NumeroChasis && <div className="error-text">{errors.NumeroChasis}</div>}
              </div>
              <div>
                <label>Numero de motor</label>
                <input className="input" name="NumeroMotor" value={form.NumeroMotor} onChange={onChange} readOnly={!editingId} />
                {errors.NumeroMotor && <div className="error-text">{errors.NumeroMotor}</div>}
              </div>
              <div>
                <label>Placa</label>
                <input className="input" name="Placa" value={form.Placa} onChange={onChange} readOnly={!editingId} />
                {errors.Placa && <div className="error-text">{errors.Placa}</div>}
              </div>
              <div>
                <label>Color</label>
                <input className="input" name="Color" value={form.Color} onChange={onChange} readOnly={!editingId} />
              </div>
              <div>
                <label>Costo</label>
                <input className="input" type="number" name="Costo" step="0.01" value={form.Costo} onChange={onChange} onFocus={onMoneyFocus} readOnly={!editingId} />
                {errors.Costo && <div className="error-text">{errors.Costo}</div>}
              </div>
              <div>
                <label>Precio Venta</label>
                <input className="input" type="number" name="PrecioVenta" step="0.01" value={form.PrecioVenta} onChange={onChange} onFocus={onMoneyFocus} readOnly={!editingId} />
                {errors.PrecioVenta && <div className="error-text">{errors.PrecioVenta}</div>}
              </div>
              <div>
                <label>Impuestos</label>
                <input className="input" type="number" name="Impuestos" step="0.01" value={form.Impuestos} onChange={onChange} onFocus={onMoneyFocus} readOnly={!editingId} />
                {errors.Impuestos && <div className="error-text">{errors.Impuestos}</div>}
              </div>
              <div>
                <label>Fecha Ingreso</label>
                <input className="input" type="date" name="FechaIngreso" value={form.FechaIngreso} onChange={onChange} readOnly={!editingId} />
                {errors.FechaIngreso && <div className="error-text">{errors.FechaIngreso}</div>}
              </div>
              <div>
                <label>Estado</label>
                <select
                  className="input"
                  name="StatusId"
                  value={form.StatusId}
                  onChange={(e) => setForm((f) => ({ ...f, StatusId: Number(e.target.value) }))}
                  disabled={!editingId}
                >
                  {statuses.map((s) => (
                    <option key={s.StatusId} value={s.StatusId}>{s.Name}</option>
                  ))}
                </select>
              </div>
              <div style={{ marginTop: 10 }}>
                {editingId ? (
                  <>
                    <button className="btn primary" type="submit">Guardar</button>
                    <button className="btn" type="button" onClick={() => { setEditingId(null); setForm(emptyVehicle); setError(''); setSuccess(''); }} style={{ marginLeft: 8 }}>Cancelar</button>
                  </>
                ) : null}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default VehiclesPage;
