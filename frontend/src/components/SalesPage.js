import React, { useEffect, useState, useMemo } from 'react';
import axios from 'axios';

function useAuthHeader() {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const emptySale = {
  VehicleId: '',
  Fecha: new Date().toISOString().slice(0, 10),
  Precio: 0,
  TypeId: '',
  Observaciones: '',
};

const emptyPayment = {
  Fecha: new Date().toISOString(),
  Monto: 0,
  MethodId: '',
  Nota: '',
};

const SalesPage = ({ onBack, onLogout }) => {
  const headers = useAuthHeader();
  const [vehicles, setVehicles] = useState([]);
  const [saleTypes, setSaleTypes] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [sales, setSales] = useState([]);
  const [filters, setFilters] = useState({ from: '', to: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(emptySale);
  const [payFor, setPayFor] = useState(null); // saleId
  const [payment, setPayment] = useState(emptyPayment);
  const [balance, setBalance] = useState(null);

  const vehicleMap = useMemo(() => {
    const m = {};
    vehicles.forEach(v => { m[v.VehicleId] = `${v.Marca} ${v.Modelo}`; });
    return m;
  }, [vehicles]);

  useEffect(() => { loadAll(); }, []);

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [veh, st, pm] = await Promise.all([
        axios.get('/vehicles?take=500', { headers }),
        axios.get('/catalogs/sale-types', { headers }),
        axios.get('/catalogs/payment-methods', { headers }),
      ]);
      setVehicles(veh.data || []);
      setSaleTypes(st.data || []);
      setPaymentMethods(pm.data || []);
      await loadSales();
    } catch (e) {
      setError('No se pudieron cargar catálogos/ventas');
    } finally {
      setLoading(false);
    }
  }

  async function loadSales() {
    try {
      const res = await axios.get('/sales', { headers });
      setSales(res.data || []);
    } catch (e) {
      setError('No se pudo cargar ventas');
    }
  }

  function onChange(e) {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: name === 'Precio' ? Number(value) : value }));
  }

  async function onCreateSale(e) {
    e.preventDefault();
    setError('');
    try {
      const payload = { ...form, Fecha: `${form.Fecha}T00:00:00Z` };
      await axios.post('/sales', payload, { headers });
      setForm(emptySale);
      await loadSales();
    } catch (err) {
      setError(err.response?.data?.message || 'No se pudo crear la venta');
    }
  }

  async function showBalance(id) {
    try {
      const res = await axios.get(`/sales/${id}/balance`, { headers });
      setBalance(res.data);
    } catch (e) {
      setError('No se pudo obtener el balance');
    }
  }

  async function exportSalesPdf() {
    try {
      const params = {};
      if (filters.from) params.from = filters.from;
      if (filters.to) params.to = filters.to;
      const res = await axios.get('/reports/sales/pdf', { headers, params, responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'reporte-ventas.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      setError('No se pudo exportar PDF de ventas');
    }
  }

  async function exportSalesXlsx() {
    try {
      const params = {};
      if (filters.from) params.from = filters.from;
      if (filters.to) params.to = filters.to;
      const res = await axios.get('/reports/sales/xlsx', { headers, params, responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'reporte-ventas.xlsx';
      document.body.appendChild(a); a.click(); a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) { setError('No se pudo exportar Excel de ventas'); }
  }

  async function downloadInvoice(id) {
    try {
      const res = await axios.get(`/sales/${id}/invoice.pdf`, { headers, responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `factura-${id}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      setError('No se pudo descargar la factura');
    }
  }

  function openPayment(id) {
    setPayFor(id);
    setPayment({ ...emptyPayment, Fecha: new Date().toISOString() });
  }

  function onPayChange(e) {
    const { name, value } = e.target;
    setPayment(p => ({ ...p, [name]: name === 'Monto' ? Number(value) : value }));
  }

  async function submitPayment(e) {
    e.preventDefault();
    if (!payFor) return;
    setError('');
    try {
      const payload = { ...payment };
      await axios.post(`/sales/${payFor}/payments`, payload, { headers });
      await showBalance(payFor);
      await loadSales();
      setPayFor(null);
    } catch (err) {
      setError(err.response?.data?.message || 'No se pudo registrar el pago');
    }
  }

  return (
    <div className="page-wrapper">
      <div className="page-header">
        {/*<button className="link-button" onClick={onBack}>← Menú</button>*/}
        <h2 style={{ margin: 0 }}>Ventas</h2>
        {/*<button className="link-button" onClick={onLogout}>Cerrar sesión</button>*/}
      </div>
      {error && <div style={{ color: 'red' }}>{error}</div>}
      {loading ? (
        <div>Cargando...</div>
      ) : (
        <div style={{ display: 'flex', gap: 20 }}>
          <div style={{ flex: 2 }}>
            <div style={{ display:'flex', gap:8, marginBottom:10 }}>
              <input type="date" className="input" value={filters.from} onChange={e=>setFilters(f=>({...f, from:e.target.value}))} />
              <input type="date" className="input" value={filters.to} onChange={e=>setFilters(f=>({...f, to:e.target.value}))} />
              <button className="btn" onClick={loadSales}>Refrescar</button>
              <button className="btn" onClick={exportSalesPdf}>Exportar PDF</button>
              <button className="btn" onClick={exportSalesXlsx}>Exportar Excel</button>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Vehículo</th>
                    <th>Fecha</th>
                    <th className="text-right">Precio</th>
                    <th>Tipo</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {sales.map(s => (
                    <tr key={s.SaleId}>
                      <td>{vehicleMap[s.VehicleId] || s.VehicleId}</td>
                      <td>{(s.Fecha || '').slice(0,10)}</td>
                      <td className="text-right">{s.Precio}</td>
                      <td>{(saleTypes.find(t => t.TypeId === s.TypeId) || {}).Name}</td>
                      <td>
                        <button className="btn" onClick={() => showBalance(s.SaleId)}>Balance</button>
                        <button className="btn" style={{ marginLeft: 8 }} onClick={() => downloadInvoice(s.SaleId)}>Factura PDF</button>
                        <button className="btn" style={{ marginLeft: 8 }} onClick={() => openPayment(s.SaleId)}>Pago</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {balance && (
              <div style={{ marginTop: 10, textAlign: 'left' }}>
                <strong>Balance</strong>
                <div>Precio: {balance.precio}</div>
                <div>Total Pagos: {balance.totalPagos}</div>
                <div>Saldo: {balance.saldo}</div>
              </div>
            )}
          </div>
          <div style={{ flex: 1 }}>
            <h3>Nueva Venta</h3>
            <form onSubmit={onCreateSale}>
              <div>
                <label>Vehículo</label>
                <select name="VehicleId" className="input" value={form.VehicleId} onChange={onChange} required>
                  <option value="">Seleccione</option>
                  {vehicles.map(v => (
                    <option key={v.VehicleId} value={v.VehicleId}>{vehicleMap[v.VehicleId]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label>Fecha</label>
                <input type="date" name="Fecha" className="input" value={form.Fecha} onChange={onChange} required />
              </div>
              <div>
                <label>Precio</label>
                <input type="number" step="0.01" name="Precio" className="input" value={form.Precio} onChange={onChange} required />
              </div>
              <div>
                <label>Tipo</label>
                <select name="TypeId" className="input" value={form.TypeId} onChange={onChange} required>
                  <option value="">Seleccione</option>
                  {saleTypes.map(t => (
                    <option key={t.TypeId} value={t.TypeId}>{t.Name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label>Observaciones</label>
                <input name="Observaciones" className="input" value={form.Observaciones} onChange={onChange} />
              </div>
              <div style={{ marginTop: 10 }}>
                <button className="btn primary" type="submit">Crear</button>
              </div>
            </form>

            {payFor && (
              <div style={{ marginTop: 20 }}>
                <h3>Registrar Pago</h3>
                <form onSubmit={submitPayment}>
                  <div>
                    <label>Fecha</label>
                    <input type="datetime-local" name="Fecha" className="input" value={payment.Fecha.slice(0,16)} onChange={(e)=> setPayment(p => ({...p, Fecha: e.target.value}))} />
                  </div>
                  <div>
                    <label>Monto</label>
                    <input type="number" step="0.01" name="Monto" className="input" value={payment.Monto} onChange={onPayChange} />
                  </div>
                  <div>
                    <label>Método</label>
                    <select name="MethodId" className="input" value={payment.MethodId} onChange={onPayChange}>
                      <option value="">Seleccione</option>
                      {paymentMethods.map(m => (
                        <option key={m.MethodId} value={m.MethodId}>{m.Name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label>Nota</label>
                    <input name="Nota" className="input" value={payment.Nota} onChange={onPayChange} />
                  </div>
                  <div style={{ marginTop: 10 }}>
                    <button className="btn primary" type="submit">Registrar Pago</button>
                    <button className="btn" type="button" style={{ marginLeft: 8 }} onClick={() => setPayFor(null)}>Cancelar</button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SalesPage;