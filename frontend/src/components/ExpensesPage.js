import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';

function useAuthHeader() {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const emptyExpense = {
  VehicleId: '',
  Fecha: new Date().toISOString().slice(0, 10),
  Monto: 0,
  CategoryId: '',
  Nota: '',
};

const ExpensesPage = ({ onBack, onLogout }) => {
  const headers = useAuthHeader();
  const [items, setItems] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(emptyExpense);
  const [filters, setFilters] = useState({ vehicleId: '', categoryId: '', from: '', to: '' });
  const [summary, setSummary] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState(null);

  async function loadAll() {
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
      setError('No se pudieron cargar catálogos');
    }
    await load();
    setLoading(false);
  }

  async function load() {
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
  }

  useEffect(() => { loadAll(); }, []);

  function onChange(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: name === 'Monto' ? Number(value) : value }));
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
      if (editingId) {
        await axios.put(`/expenses/${editingId}`, form, { headers });
      } else {
        await axios.post('/expenses', form, { headers });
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
    if (!window.confirm('¿Eliminar gasto?')) return;
    try {
      await axios.delete(`/expenses/${id}`, { headers });
      await load();
    } catch (e) {
      setError('No se pudo eliminar');
    }
  }

  const vehicleMap = useMemo(() => {
    const m = {};
    vehicles.forEach(v => { m[v.VehicleId] = `${v.Marca} ${v.Modelo}`; });
    return m;
  }, [vehicles]);

  return (
    <div className="page-wrapper">
      <div className="page-header">
        {/*<button className="link-button" onClick={onBack}>← Menú</button>*/}
        <h2 style={{ margin: 0 }}>Gastos</h2>
        {/*<button className="link-button" onClick={onLogout}>Cerrar sesión</button>*/}
      </div>

      {error && <div style={{ color: 'red' }}>{error}</div>}
      {loading ? (
        <div>Cargando...</div>
      ) : (
        <div style={{ display: 'flex', gap: 20 }}>
          <div style={{ flex: 2 }}>
            <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
              <select name="vehicleId" className="input" value={filters.vehicleId} onChange={onFilterChange}>
                <option value="">Todos los vehículos</option>
                {vehicles.map(v => (
                  <option key={v.VehicleId} value={v.VehicleId}>{vehicleMap[v.VehicleId]}</option>
                ))}
              </select>
              <select name="categoryId" className="input" value={filters.categoryId} onChange={onFilterChange}>
                <option value="">Todas las categorías</option>
                {categories.map(c => (
                  <option key={c.CategoryId} value={c.CategoryId}>{c.Name}</option>
                ))}
              </select>
              <input type="date" name="from" className="input" value={filters.from} onChange={onFilterChange} />
              <input type="date" name="to" className="input" value={filters.to} onChange={onFilterChange} />
              <button className="btn" onClick={applyFilters}>Filtrar</button>
              <button className="btn" onClick={exportPdf}>Exportar PDF</button>
              <button className="btn" onClick={exportXlsx}>Exportar Excel</button>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Vehículo</th>
                    <th>Fecha</th>
                    <th className="text-right">Monto</th>
                    <th>Categoría</th>
                    <th>Nota</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map(x => (
                    <tr key={x.ExpenseId}>
                      <td>{x.VehicleId ? vehicleMap[x.VehicleId] : 'General'}</td>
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
                <label>Vehículo (opcional)</label>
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
                <input type="number" step="0.01" name="Monto" className="input" value={form.Monto} onChange={onChange} />
              </div>
              <div>
                <label>Categoría</label>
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

            <h3 style={{ marginTop: 20 }}>Totales por Vehículo</h3>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Vehículo</th>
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
    </div>
  );
};

export default ExpensesPage;
