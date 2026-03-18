import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';

function useAuthHeader() {
  const token = localStorage.getItem('token');
  return useMemo(() => (token ? { Authorization: `Bearer ${token}` } : {}), [token]);
}

const emptyExpense = {
  VehicleId: '',
  Fecha: new Date().toISOString().slice(0, 10),
  Monto: 0,
  CategoryId: '',
  Nota: '',
};

const ExpensesPage = () => {
  const headers = useAuthHeader();
  const [items, setItems] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(emptyExpense);
  const [filters, setFilters] = useState({ vehicleId: '', categoryId: '', from: '', to: '' });
  const [query, setQuery] = useState('');
  const [summary, setSummary] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [vehicleDetail, setVehicleDetail] = useState(null);

  const load = useCallback(async () => {
    const params = {};
    if (filters.vehicleId) params.vehicleId = filters.vehicleId;
    if (filters.categoryId) params.categoryId = filters.categoryId;
    if (filters.from) params.from = filters.from;
    if (filters.to) params.to = filters.to;
    try {
      const [rows, sum] = await Promise.all([
        axios.get('/expenses', { headers, params }),
        axios.get('/expenses/summary/by-vehicle', { headers, params }),
      ]);
      setItems(rows.data || []);
      setSummary(sum.data || []);
    } catch (e) {
      setError('No se pudo cargar gastos');
    }
  }, [filters, headers]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [veh, cat] = await Promise.all([
        axios.get('/vehicles?take=500', { headers }),
        axios.get('/catalogs/expense-categories', { headers }),
      ]);
      setVehicles(veh.data || []);
      setCategories(cat.data || []);
    } catch (e) {
      setError('No se pudieron cargar catalogos');
    }
    await load();
    setLoading(false);
  }, [headers, load]);

  useEffect(() => { loadAll(); }, [loadAll]);

  function onChange(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: name === 'Monto' ? (value === '' ? '' : Number(value)) : value }));
  }

  function onMoneyFocus(e) {
    const { name } = e.target;
    setForm((f) => ({ ...f, [name]: f[name] === 0 ? '' : f[name] }));
  }

  function onFilterChange(e) {
    const { name, value } = e.target;
    setFilters((f) => ({ ...f, [name]: value }));
  }

  async function applyFilters() { await load(); }

  async function exportPdf() {
    try {
      const params = {};
      if (filters.from) params.from = filters.from;
      if (filters.to) params.to = filters.to;
      const res = await axios.get('/reports/expenses/pdf', { headers, params, responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'reporte-gastos.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      setError('No se pudo exportar PDF');
    }
  }

  async function exportXlsx() {
    try {
      const params = {};
      if (filters.from) params.from = filters.from;
      if (filters.to) params.to = filters.to;
      const res = await axios.get('/reports/expenses/xlsx', { headers, params, responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'reporte-gastos.xlsx';
      document.body.appendChild(a); a.click(); a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) { setError('No se pudo exportar Excel'); }
  }

  async function onSubmit(e) {
    e.preventDefault();
    try {
      const payload = { ...form, Monto: Number(form.Monto || 0) };
      if (editingId) {
        await axios.put(`/expenses/${editingId}`, payload, { headers });
      } else {
        await axios.post('/expenses', payload, { headers });
      }
      setForm(emptyExpense);
      setEditingId(null);
      await load();
    } catch (e) {
      setError('No se pudo guardar el gasto');
    }
  }

  function onEdit(x) {
    setEditingId(x.ExpenseId);
    setForm({
      VehicleId: x.VehicleId || '',
      Fecha: x.Fecha?.slice(0,10) || new Date().toISOString().slice(0,10),
      Monto: Number(x.Monto || 0),
      CategoryId: x.CategoryId || '',
      Nota: x.Nota || '',
    });
  }

  async function onDelete(id) {
    if (!window.confirm('Eliminar gasto?')) return;
    try {
      await axios.delete(`/expenses/${id}`, { headers });
      await load();
    } catch (e) {
      setError('No se pudo eliminar');
    }
  }

  const vehicleMap = useMemo(() => {
    const m = {};
    vehicles.forEach(v => {
      const label = `${v.Marca} ${v.Modelo}${v.Placa ? ' - ' + v.Placa : ''}${v.NumeroChasis ? ' | Chasis: ' + v.NumeroChasis : ''}${v.NumeroMotor ? ' | Motor: ' + v.NumeroMotor : ''}`;
      m[v.VehicleId] = label;
    });
    return m;
  }, [vehicles]);

  const filteredItems = useMemo(() => {
    const q = String(query || '').toLowerCase();
    return items.filter((x) => {
      const matchVeh = !filters.vehicleId || x.VehicleId === filters.vehicleId;
      const matchCat = !filters.categoryId || x.CategoryId === Number(filters.categoryId);
      const matchFrom = !filters.from || (x.Fecha && x.Fecha.slice(0,10) >= filters.from);
      const matchTo = !filters.to || (x.Fecha && x.Fecha.slice(0,10) <= filters.to);
      const haystack = [
        vehicleMap[x.VehicleId],
        categories.find(c => c.CategoryId === x.CategoryId)?.Name,
        x.Nota
      ].map((v)=> String(v||'').toLowerCase());
      const matchQ = !q || haystack.some(h => h.includes(q));
      return matchVeh && matchCat && matchFrom && matchTo && matchQ;
    });
  }, [items, filters, query, vehicleMap, categories]);

  return (
    <div className="page-wrapper">
      <div className="page-header">
        <h2 style={{ margin: 0 }}>Gastos</h2>
      </div>

      {error && <div style={{ color: 'red' }}>{error}</div>}
      {loading ? (
        <div>Cargando...</div>
      ) : (
        <div style={{ display: 'flex', gap: 20 }}>
          <div style={{ flex: 2 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))', gap: 8, marginBottom: 10 }}>
              <select name="vehicleId" className="input" value={filters.vehicleId} onChange={onFilterChange}>
                <option value="">Todos los vehiculos</option>
                {vehicles.map(v => (
                  <option key={v.VehicleId} value={v.VehicleId}>{vehicleMap[v.VehicleId]}</option>
                ))}
              </select>
              <select name="categoryId" className="input" value={filters.categoryId} onChange={onFilterChange}>
                <option value="">Todas las categorias</option>
                {categories.map(c => (
                  <option key={c.CategoryId} value={c.CategoryId}>{c.Name}</option>
                ))}
              </select>
              <input type="date" name="from" className="input" value={filters.from} onChange={onFilterChange} />
              <input type="date" name="to" className="input" value={filters.to} onChange={onFilterChange} />
              <input className="input" placeholder="Busqueda libre (vehiculo, nota, categoria)" value={query} onChange={e => setQuery(e.target.value)} />
              <button className="btn" onClick={applyFilters}>Filtrar</button>
              <button className="btn" onClick={() => { setFilters({ vehicleId: '', categoryId: '', from: '', to: '' }); setQuery(''); load(); }}>Limpiar</button>
              <button className="btn" onClick={exportPdf}>Exportar PDF</button>
              <button className="btn" onClick={exportXlsx}>Exportar Excel</button>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Vehiculo</th>
                    <th>Fecha</th>
                    <th className="text-right">Monto</th>
                    <th>Categoria</th>
                    <th>Nota</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map(x => (
                    <tr key={x.ExpenseId}>
                      <td>
                        <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
                          <span>{x.VehicleId ? vehicleMap[x.VehicleId] : 'General'}</span>
                          {x.VehicleId && (
                            <button className="btn" type="button" onClick={() => {
                              const v = vehicles.find(vv => vv.VehicleId === x.VehicleId);
                              if (v) setVehicleDetail(v);
                            }}>Ver detalle</button>
                          )}
                        </div>
                      </td>
                      <td>{(x.Fecha || '').slice(0,10)}</td>
                      <td className="text-right">{x.Monto}</td>
                      <td>{(categories.find(c => c.CategoryId === x.CategoryId) || {}).Name}</td>
                      <td>{x.Nota || ''}</td>
                      <td>
                        <button className="btn" onClick={() => onEdit(x)}>Editar</button>
                        <button className="btn danger" onClick={() => onDelete(x.ExpenseId)} style={{ marginLeft: 8 }}>Eliminar</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
            <div style={{ flex: 1 }}>
              <h3>{editingId ? 'Editar Gasto' : 'Nuevo Gasto'}</h3>
            <form onSubmit={onSubmit}>
              <div>
                <label>Vehiculo (opcional)</label>
                <select name="VehicleId" className="input" value={form.VehicleId} onChange={onChange}>
                  <option value="">General</option>
                  {vehicles.map(v => (
                    <option key={v.VehicleId} value={v.VehicleId}>{vehicleMap[v.VehicleId]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label>Fecha</label>
                <input type="date" name="Fecha" className="input" value={form.Fecha} onChange={onChange} />
              </div>
              <div>
                <label>Monto</label>
                <input type="number" step="0.01" name="Monto" className="input" value={form.Monto} onChange={onChange} onFocus={onMoneyFocus} />
              </div>
              <div>
                <label>Categoria</label>
                <select name="CategoryId" className="input" value={form.CategoryId} onChange={onChange}>
                  <option value="">Seleccione</option>
                  {categories.map(c => (
                    <option key={c.CategoryId} value={c.CategoryId}>{c.Name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label>Nota</label>
                <input name="Nota" className="input" value={form.Nota} onChange={onChange} />
              </div>
              <div style={{ marginTop: 10 }}>
                <button className="btn primary" type="submit">{editingId ? 'Guardar' : 'Crear'}</button>
                {editingId && (
                  <button className="btn" type="button" onClick={() => { setEditingId(null); setForm(emptyExpense); }} style={{ marginLeft: 8 }}>Cancelar</button>
                )}
              </div>
            </form>

            <h3 style={{ marginTop: 20 }}>Totales por Vehiculo</h3>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Vehiculo</th>
                    <th className="text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.map((r, index) => (
                      <tr key={r.vehicleid || `general-${index}`}>
                      <td>{r.vehicleid ? `${r.marca || ''} ${r.modelo || ''}`.trim() : 'General'}</td>
                      <td className="text-right">{r.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
      {vehicleDetail && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.35)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000 }}>
          <div style={{ background:'#fff', padding:16, borderRadius:8, maxWidth:700, width:'90%', maxHeight:'80vh', overflowY:'auto', textAlign:'left' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
              <h4 style={{ margin:0 }}>Detalle del vehiculo</h4>
              <button className="btn" onClick={()=>setVehicleDetail(null)}>Cerrar</button>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))', gap:8 }}>
              <div><strong>Marca</strong><div>{vehicleDetail.Marca || ''}</div></div>
              <div><strong>Modelo</strong><div>{vehicleDetail.Modelo || ''}</div></div>
              <div><strong>Año</strong><div>{vehicleDetail.Anio || ''}</div></div>
              <div><strong>Color</strong><div>{vehicleDetail.Color || ''}</div></div>
              <div><strong>Placa</strong><div>{vehicleDetail.Placa || ''}</div></div>
              <div><strong>VIN</strong><div>{vehicleDetail.VIN || ''}</div></div>
              <div><strong>Chasis</strong><div>{vehicleDetail.NumeroChasis || ''}</div></div>
              <div><strong>Motor</strong><div>{vehicleDetail.NumeroMotor || ''}</div></div>
              <div><strong>Fecha ingreso</strong><div>{vehicleDetail.FechaIngreso || ''}</div></div>
              <div><strong>Costo</strong><div>{vehicleDetail.Costo || ''}</div></div>
              <div><strong>Precio Venta</strong><div>{vehicleDetail.PrecioVenta || ''}</div></div>
              <div><strong>Estado</strong><div>{vehicleDetail.Status || vehicleDetail.StatusId || ''}</div></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExpensesPage;
