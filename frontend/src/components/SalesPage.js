import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';

function useAuthHeader() {
  const token = localStorage.getItem('token');
  return useMemo(() => (token ? { Authorization: `Bearer ${token}` } : {}), [token]);
}

const emptySale = {
  VehicleId: '',
  Fecha: new Date().toISOString().slice(0, 10),
  Precio: 0,
  TypeId: '',
  ClientId: '',
  Observaciones: '',
};

const emptyPayment = {
  Fecha: new Date().toISOString(),
  Monto: 0,
  MethodId: '',
  Nota: '',
  NumeroRecibo: '',
};

const SalesPage = ({ onBack, onLogout }) => {
  const headers = useAuthHeader();
  const [vehicles, setVehicles] = useState([]);
  const [saleTypes, setSaleTypes] = useState([]);
  const [paymentMethods, setPaymentMethods] = useState([]);
  const [sales, setSales] = useState([]);
  const [clients, setClients] = useState([]);
  const [filters, setFilters] = useState({ from: '', to: '', vehicleId: '', clientId: '', typeId: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(emptySale);
  const [payFor, setPayFor] = useState(null); // saleId
  const [payment, setPayment] = useState(emptyPayment);
  const [payModal, setPayModal] = useState(null); // { sale, clientName }
  const [balance, setBalance] = useState(null);
  const [clientDetail, setClientDetail] = useState(null);
  const [query, setQuery] = useState('');
  const [detailSale, setDetailSale] = useState(null); // { sale, vehicle }
  // Vehiculos disponibles: excluye los ya vendidos para no listarlos en el dropdown
  const soldVehicleIds = useMemo(() => new Set(sales.map(s => s.VehicleId)), [sales]);
  const availableVehicles = useMemo(
    () => vehicles.filter(v => !soldVehicleIds.has(v.VehicleId)),
    [vehicles, soldVehicleIds]
  );

  const vehicleMap = useMemo(() => {
    const m = {};
    availableVehicles.forEach(v => {
      const label = `${v.Marca} ${v.Modelo}${v.Placa ? ' - ' + v.Placa : ''}${v.NumeroChasis ? ' | Chasis: ' + v.NumeroChasis : ''}${v.NumeroMotor ? ' | Motor: ' + v.NumeroMotor : ''}`;
      m[v.VehicleId] = label;
    });
    return m;
  }, [availableVehicles]);

  const clientMap = useMemo(() => {
    const m = {};
    clients.forEach(c => { m[c.ClientId] = c.Name; });
    return m;
  }, [clients]);

  const loadSales = useCallback(async () => {
    try {
      const res = await axios.get('/sales', { headers });
      setSales(res.data || []);
    } catch (e) {
      setError('No se pudo cargar ventas');
    }
  }, [headers]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [veh, st, pm, cl] = await Promise.all([
        axios.get('/vehicles?take=500', { headers }),
        axios.get('/catalogs/sale-types', { headers }),
        axios.get('/catalogs/payment-methods', { headers }),
        axios.get('/clients', { headers }),
      ]);
      setVehicles(veh.data || []);
      setSaleTypes(st.data || []);
      setPaymentMethods(pm.data || []);
      setClients(cl.data || []);
      await loadSales();
    } catch (e) {
      setError('No se pudieron cargar catálogos/ventas');
    } finally {
      setLoading(false);
    }
  }, [headers, loadSales]);

  useEffect(() => { loadAll(); }, [loadAll]);

  function onChange(e) {
    const { name, value } = e.target;
    setForm(f => ({ ...f, [name]: name === 'Precio' ? (value === '' ? '' : Number(value)) : value }));
  }

  function onMoneyFocus(e) {
    const { name } = e.target;
    setForm(f => ({ ...f, [name]: f[name] === 0 ? '' : f[name] }));
  }

  async function onCreateSale(e) {
    e.preventDefault();
    setError('');
    try {
      const payload = { ...form, Fecha: `${form.Fecha}T00:00:00Z`, Precio: Number(form.Precio || 0), ClientId: form.ClientId || null };
      await axios.post('/sales', payload, { headers });
      setForm(emptySale);
      await loadSales();
    } catch (err) {
      setError(err.response?.data?.message || 'No se pudo crear la venta');
    }
  }

  async function showBalance(id) {
    try {
      const [res, payRes] = await Promise.all([
        axios.get(`/sales/${id}/balance`, { headers }),
        axios.get(`/sales/${id}/payments`, { headers }),
      ]);
      setBalance({ ...(res.data || {}), payments: payRes.data || [] });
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
    const sale = sales.find(s => s.SaleId === id);
    setPayModal({ sale, clientName: sale?.ClientName || clientMap[sale?.ClientId] || '-' });
    setPayment({ ...emptyPayment, Fecha: new Date().toISOString() });
  }

  function onPayChange(e) {
    const { name, value } = e.target;
    setPayment(p => ({ ...p, [name]: name === 'Monto' ? (value === '' ? '' : Number(value)) : value }));
  }

  const filteredSales = useMemo(() => {
    const q = String(query || '').toLowerCase();
    return sales.filter((s) => {
      const matchesDateFrom = !filters.from || (s.Fecha && s.Fecha.slice(0, 10) >= filters.from);
      const matchesDateTo = !filters.to || (s.Fecha && s.Fecha.slice(0, 10) <= filters.to);
      const matchesVeh = !filters.vehicleId || s.VehicleId === filters.vehicleId;
      const matchesClient = !filters.clientId || s.ClientId === filters.clientId;
      const matchesType = !filters.typeId || String(s.TypeId) === String(filters.typeId);
      const haystack = [
        vehicleMap[s.VehicleId],
        clientMap[s.ClientId],
        (saleTypes.find((t) => t.TypeId === s.TypeId) || {}).Name,
      ].map((x) => String(x || '').toLowerCase());
      const matchesQuery = !q || haystack.some((h) => h.includes(q));
      return matchesDateFrom && matchesDateTo && matchesVeh && matchesClient && matchesType && matchesQuery;
    });
  }, [sales, filters, query, vehicleMap, clientMap, saleTypes]);

  async function submitPayment(e) {
    e.preventDefault();
    if (!payFor) return;
    setError('');
    try {
      const payload = { ...payment, Monto: Number(payment.Monto || 0) };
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
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))', gap:8, marginBottom:10 }}>
              <input type="date" className="input" value={filters.from} onChange={e=>setFilters(f=>({...f, from:e.target.value}))} />
              <input type="date" className="input" value={filters.to} onChange={e=>setFilters(f=>({...f, to:e.target.value}))} />
              {/* Filtro por vehiculo disponible */}
              <select className="input" value={filters.vehicleId} onChange={e=>setFilters(f=>({...f, vehicleId:e.target.value}))}>
                <option value="">Vehiculo</option>
                {availableVehicles.map(v=>(
                  <option key={v.VehicleId} value={v.VehicleId}>{vehicleMap[v.VehicleId]}</option>
                ))}
              </select>
              <select className="input" value={filters.clientId} onChange={e=>setFilters(f=>({...f, clientId:e.target.value}))}>
                <option value="">Cliente</option>
                {clients.map(c=>(
                  <option key={c.ClientId} value={c.ClientId}>{c.Name}</option>
                ))}
              </select>
              <select className="input" value={filters.typeId} onChange={e=>setFilters(f=>({...f, typeId:e.target.value}))}>
                <option value="">Tipo</option>
                {saleTypes.map(t=>(
                  <option key={t.TypeId} value={t.TypeId}>{t.Name}</option>
                ))}
              </select>
              <input className="input" placeholder="Busqueda libre" value={query} onChange={e=>setQuery(e.target.value)} />
              <button className="btn" onClick={()=>{ setFilters({ from:'', to:'', vehicleId:'', clientId:'', typeId:'' }); setQuery(''); }}>Limpiar</button>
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
                    <th>Cliente</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSales.map(s => (
                    <tr key={s.SaleId}>
                    <td>
                      <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
                        <span>{vehicleMap[s.VehicleId] || s.VehicleId}</span>
                        <button className="btn" type="button" onClick={() => {
                          const veh = vehicles.find(v => v.VehicleId === s.VehicleId) || {};
                          setDetailSale({ sale: s, vehicle: veh });
                        }}>Ver detalle</button>
                      </div>
                    </td>
                    <td>{(s.Fecha || "").slice(0,10)}</td>
                    <td className="text-right">{s.Precio}</td>
                    <td>{(saleTypes.find(t => t.TypeId === s.TypeId) || {}).Name}</td>
                    <td>
                      <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
                        <span>{s.ClientName || clientMap[s.ClientId] || s.ClientId || '-'}</span>
                        {s.ClientId && (
                          <button className="btn" type="button" onClick={() => {
                            const c = clients.find(cc => cc.ClientId === s.ClientId);
                            if (c) setClientDetail(c);
                          }}>Ver detalle</button>
                        )}
                      </div>
                    </td>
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
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.35)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000 }}>
          <div style={{ background:'#fff', padding:16, borderRadius:8, maxWidth:720, width:'90%', maxHeight:'80vh', overflowY:'auto', textAlign:'left' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
              <strong>Balance</strong>
              <button className="btn" onClick={()=>setBalance(null)}>Cerrar</button>
            </div>
            <div>Precio: {balance.precio}</div>
            <div>Total Pagos: {balance.totalPagos}</div>
            <div>Saldo: {balance.saldo}</div>
            {balance.payments && balance.payments.length > 0 && (
              <div style={{ marginTop: 8 }}>
                <strong>Pagos</strong>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Metodo</th>
                        <th className="text-right">Monto</th>
                        <th>Recibo</th>
                        <th>Nota</th>
                      </tr>
                    </thead>
                    <tbody>
                      {balance.payments.map((p) => (
                        <tr key={p.PaymentId}>
                          <td>{(p.Fecha || '').slice(0,16).replace('T',' ')}</td>
                          <td>{p.methodName || p.MethodId}</td>
                          <td className="text-right">{Number(p.Monto || 0).toLocaleString()}</td>
                          <td>{p.NumeroRecibo || '-'}</td>
                          <td>{p.Nota || ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

            {detailSale && (
              <div style={{
                position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000
              }}>
                <div style={{ background: '#fff', padding: 16, borderRadius: 8, maxWidth: 520, width: '90%', textAlign:'left', maxHeight:'80vh', overflowY:'auto' }}>
                  <h4 style={{ marginTop:0 }}>Detalle de vehiculo</h4>
                  <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
                    <div><strong>Factura/N° venta</strong><div>{detailSale.sale?.SaleId}</div></div>
                    <div><strong>Fecha venta</strong><div>{(detailSale.sale?.Fecha || '').slice(0,10)}</div></div>
                    <div><strong>Precio</strong><div>{detailSale.sale?.Precio}</div></div>
                    <div><strong>Tipo</strong><div>{(saleTypes.find(t=>t.TypeId===detailSale.sale?.TypeId)||{}).Name || ''}</div></div>
                    <div><strong>Cliente</strong><div>{detailSale.sale?.ClientName || clientMap[detailSale.sale?.ClientId] || '-'}</div></div>
                    <div><strong>Marca</strong><div>{detailSale.vehicle?.Marca || ''}</div></div>
                    <div><strong>Modelo</strong><div>{detailSale.vehicle?.Modelo || ''}</div></div>
                    <div><strong>Año</strong><div>{detailSale.vehicle?.Anio || ''}</div></div>
                    <div><strong>Color</strong><div>{detailSale.vehicle?.Color || ''}</div></div>
                    <div><strong>Placa</strong><div>{detailSale.vehicle?.Placa || ''}</div></div>
                    <div><strong>VIN</strong><div>{detailSale.vehicle?.VIN || ''}</div></div>
                    <div><strong>Chasis</strong><div>{detailSale.vehicle?.NumeroChasis || ''}</div></div>
                    <div><strong>Motor</strong><div>{detailSale.vehicle?.NumeroMotor || ''}</div></div>
                    <div><strong>Precio venta (catalogo)</strong><div>{detailSale.vehicle?.PrecioVenta || ''}</div></div>
                  </div>
                  <div style={{ marginTop:12, textAlign:'right' }}>
                    <button className="btn" onClick={()=>setDetailSale(null)}>Cerrar</button>
                  </div>
                </div>
              </div>
            )}
            {payModal && (
              <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.35)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000 }}>
                <div style={{ background:'#fff', padding:16, borderRadius:8, maxWidth:520, width:'90%', maxHeight:'80vh', overflowY:'auto', textAlign:'left' }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
                    <h4 style={{ margin:0 }}>Registrar pago - {payModal.clientName}</h4>
                    <button className="btn" onClick={()=>{ setPayModal(null); setPayFor(null); }}>Cerrar</button>
                  </div>
                  <div>
                    <label>Fecha</label>
                    <input type="datetime-local" className="input" value={payment.Fecha.slice(0,16)} onChange={e=>setPayment(p=>({...p, Fecha:e.target.value}))} />
                  </div>
                  <div>
                    <label>Monto</label>
                    <input type="number" step="0.01" className="input" value={payment.Monto} onChange={e=>setPayment(p=>({...p, Monto: e.target.value === '' ? '' : Number(e.target.value)}))} onFocus={()=>setPayment(p=>({...p, Monto: p.Monto === 0 ? '' : p.Monto}))} />
                  </div>
                  <div>
                    <label>Metodo</label>
                    <select className="input" value={payment.MethodId} onChange={e=>setPayment(p=>({...p, MethodId:e.target.value}))}>
                      <option value="">Seleccione</option>
                      {paymentMethods.map(m => (
                        <option key={m.MethodId} value={m.MethodId}>{m.Name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label>Recibo</label>
                    <input className="input" value={payment.NumeroRecibo} onChange={e=>setPayment(p=>({...p, NumeroRecibo:e.target.value}))} />
                  </div>
                  <div>
                    <label>Nota</label>
                    <input className="input" value={payment.Nota} onChange={e=>setPayment(p=>({...p, Nota:e.target.value}))} />
                  </div>
                  <div style={{ marginTop:10 }}>
                    <button className="btn primary" onClick={async ()=>{
                      try{
                        if (!payFor) { setError('Seleccione una venta'); return; }
                        const body = { ...payment, Monto: Number(payment.Monto || 0) };
                        await axios.post(`/sales/${payFor}/payments`, body, { headers });
                        setPayModal(null); setPayFor(null); setPayment(emptyPayment);
                        await showBalance(payFor);
                      }catch(e){ setError(e.response?.data?.message || 'No se pudo registrar el pago'); }
                    }}>Guardar pago</button>
                  </div>
                </div>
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
                {availableVehicles.map(v => (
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
              <input type="number" step="0.01" name="Precio" className="input" value={form.Precio} onChange={onChange} onFocus={onMoneyFocus} required />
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
                <label>Cliente</label>
                <select name="ClientId" className="input" value={form.ClientId} onChange={onChange}>
                  <option value="">Seleccione</option>
                  {clients.map(c => (<option key={c.ClientId} value={c.ClientId}>{c.Name}</option>))}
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
                    <input
                      type="number"
                      step="0.01"
                      name="Monto"
                      className="input"
                      value={payment.Monto}
                      onChange={onPayChange}
                      onFocus={() => setPayment(p => ({ ...p, Monto: p.Monto === 0 ? '' : p.Monto }))}
                    />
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
              <div>
                <label>Numero de recibo / ref</label>
                <input name="NumeroRecibo" className="input" value={payment.NumeroRecibo} onChange={onPayChange} />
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
      {clientDetail && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.35)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000 }}>
          <div style={{ background:'#fff', padding:16, borderRadius:8, maxWidth:700, width:'90%', maxHeight:'80vh', overflowY:'auto', textAlign:'left' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
              <h4 style={{ margin:0 }}>Detalle del cliente</h4>
              <button className="btn" onClick={()=>setClientDetail(null)}>Cerrar</button>
            </div>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))', gap:8 }}>
              <div><strong>Nombre</strong><div>{clientDetail.Name || ''}</div></div>
              <div><strong>Documento</strong><div>{clientDetail.Document || ''}</div></div>
              <div><strong>Telefono</strong><div>{clientDetail.Phone || ''}</div></div>
              <div><strong>Email</strong><div>{clientDetail.Email || ''}</div></div>
              <div><strong>Direccion</strong><div>{clientDetail.Address || ''}</div></div>
              <div><strong>Ciudad</strong><div>{clientDetail.City || ''}</div></div>
              <div><strong>Creado</strong><div>{clientDetail.CreatedAt || ''}</div></div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SalesPage;
