import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';

function useAuthHeader() {
  const t = localStorage.getItem('token');
  return useMemo(() => (t ? { Authorization: `Bearer ${t}` } : {}), [t]);
}

const empty = { Name: '', DocId: '', Phone: '', Email: '', Address: '', City: '' };

const ClientsPage = ({ onBack, onLogout }) => {
  const headers = useAuthHeader();
  const [items, setItems] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [saleTypes, setSaleTypes] = useState([]);
  const [salesByClient, setSalesByClient] = useState({});
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState(null);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [isLoadingSales, setIsLoadingSales] = useState(false);
  const [paymentsModal, setPaymentsModal] = useState(null); // { client, sales }

  const loadClientSales = useCallback(async (clients = []) => {
    setIsLoadingSales(true);
    try {
      const clientIds = new Set((clients || []).map((c) => c.ClientId));
      if (clientIds.size === 0) { setSalesByClient({}); return; }
      const salesRes = await axios.get('/sales', { headers });
      const allSales = salesRes.data || [];
      const relevant = allSales.filter((s) => s.ClientId && clientIds.has(s.ClientId));
      const withBalance = await Promise.all(relevant.map(async (s) => {
        try {
          const bal = await axios.get(`/sales/${s.SaleId}/balance`, { headers });
          const pays = await axios.get(`/sales/${s.SaleId}/payments`, { headers });
          return { ...s, balance: bal.data, payments: pays.data || [] };
        } catch (_) {
          return { ...s, balance: null, payments: [] };
        }
      }));
      const grouped = {};
      withBalance.forEach((s) => {
        if (!grouped[s.ClientId]) grouped[s.ClientId] = [];
        grouped[s.ClientId].push(s);
      });
      setSalesByClient(grouped);
    } catch (_err) {
      setError('No se pudieron cargar pagos de clientes');
    } finally {
      setIsLoadingSales(false);
    }
  }, [headers]);

  const load = useCallback(async () => {
    setError('');
    try {
      const params = {};
      if (q) params.q = q;
      const [clientsRes, vehiclesRes, saleTypesRes] = await Promise.all([
        axios.get('/clients', { headers, params }),
        axios.get('/vehicles?take=500', { headers }),
        axios.get('/catalogs/sale-types', { headers }),
      ]);
      setItems(clientsRes.data || []);
      setVehicles(vehiclesRes.data || []);
      setSaleTypes(saleTypesRes.data || []);
      await loadClientSales(clientsRes.data || []);
    } catch (e) {
      setError('No se pudieron cargar clientes');
    }
  }, [headers, loadClientSales, q]);

  useEffect(() => { load(); }, [load]);

  function onChange(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  }

  function onEdit(c) {
    setEditingId(c.ClientId);
    setForm({ Name: c.Name || '', DocId: c.DocId || '', Phone: c.Phone || '', Email: c.Email || '', Address: c.Address || '', City: c.City || '' });
  }

  async function onSubmit(e) {
    e.preventDefault(); setError('');
    try {
      if (editingId) { await axios.put(`/clients/${editingId}`, form, { headers }); }
      else { await axios.post('/clients', form, { headers }); }
      setForm(empty); setEditingId(null); await load();
    } catch (err) { setError(err.response?.data?.message || 'No se pudo guardar el cliente'); }
  }

  async function onDelete(id) {
    if (!window.confirm('Eliminar cliente?')) return;
    try { await axios.delete(`/clients/${id}`, { headers }); await load(); } catch (e) { setError('No se pudo eliminar'); }
  }

  async function downloadInvoice(saleId) {
    try {
      const res = await axios.get(`/sales/${saleId}/invoice.pdf`, { headers, responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `factura-${saleId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      setError('No se pudo descargar el recibo PDF');
    }
  }

  const vehicleLabel = useMemo(() => {
    const map = {};
    vehicles.forEach((v) => { map[v.VehicleId] = `${v.Marca} ${v.Modelo}`; });
    return map;
  }, [vehicles]);

  const saleTypeLabel = useMemo(() => {
    const map = {};
    saleTypes.forEach((t) => { map[t.TypeId] = t.Name; });
    return map;
  }, [saleTypes]);

  function openPaymentsModal(client) {
    const sales = salesByClient[client.ClientId] || [];
    setPaymentsModal({ client, sales });
  }

  function renderClientSales(clientId) {
    const sales = salesByClient[clientId] || [];
    if (!sales.length) return <div style={{ padding: '8px 0', color: '#666' }}>Sin ventas asociadas a este cliente.</div>;
    return (
      <div style={{ padding: '8px 0' }}>
        <table className="table" style={{ marginBottom: 6 }}>
          <thead>
            <tr>
              <th>Vehiculo</th>
              <th>Tipo de pago</th>
              <th className="text-right">Precio</th>
              <th className="text-right">Pagado</th>
              <th className="text-right">Saldo</th>
            </tr>
          </thead>
          <tbody>
            {sales.map((s) => {
              const typeName = saleTypeLabel[s.TypeId] || '';
              const pagoTipo = (typeName || '').toUpperCase().includes('CR') ? 'Plazos (Credito)' : (typeName || 'Contado');
              const balance = s.balance || {};
              return (
                <React.Fragment key={s.SaleId}>
                  <tr>
                    <td>{vehicleLabel[s.VehicleId] || s.VehicleId}</td>
                    <td>{pagoTipo}</td>
                    <td className="text-right">{Number(balance.precio || s.Precio || 0).toLocaleString()}</td>
                    <td className="text-right">{Number(balance.totalPagos || 0).toLocaleString()}</td>
                    <td className="text-right">{Number(balance.saldo ?? (s.Precio || 0)).toLocaleString()}</td>
                    <td>
                      <button className="btn" onClick={() => downloadInvoice(s.SaleId)}>Recibo PDF</button>
                    </td>
                  </tr>
                  {s.payments && s.payments.length > 0 && (
                    <tr>
                      <td colSpan="6">
                        <div style={{ marginLeft: 12 }}>
                          <strong>Pagos</strong>
                          <table className="table" style={{ marginTop: 6 }}>
                            <thead>
                              <tr>
                                <th>Fecha</th>
                                <th>Método</th>
                                <th className="text-right">Monto</th>
                                <th>Nota</th>
                              </tr>
                            </thead>
                            <tbody>
                              {s.payments.map((p) => (
                                <tr key={p.PaymentId}>
                                  <td>{(p.Fecha || '').slice(0, 16).replace('T', ' ')}</td>
                                  <td>{p.methodName || p.MethodId}</td>
                                  <td className="text-right">{Number(p.Monto || 0).toLocaleString()}</td>
                                  <td>{p.Nota || ''}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
        {isLoadingSales && <div style={{ color: '#666' }}>Actualizando saldos...</div>}
      </div>
    );
  }

  return (
    <div className="page-wrapper">
      <div className="page-header">
        {/*<button className="link-button" onClick={onBack}>-> Menu</button>*/}
        <h2 style={{ margin: 0 }}>Clientes</h2>
        {/*<button className="link-button" onClick={onLogout}>Cerrar sesion</button>*/}
      </div>
      {error && <div style={{ color: 'red' }}>{error}</div>}
      <div style={{ display: 'flex', gap: 16 }}>
        <div style={{ flex: 2 }}>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <input className="input" placeholder="Buscar" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className="btn" onClick={load}>Buscar</button>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Nombre</th><th>Documento</th><th>Telefono</th><th>Email</th><th>Direccion</th><th>Ciudad</th><th></th></tr></thead>
              <tbody>
                {items.map((c) => (
                  <React.Fragment key={c.ClientId}>
                    <tr>
                      <td>{c.Name}</td>
                      <td>{c.DocId || '-'}</td>
                      <td>{c.Phone || '-'}</td>
                      <td>{c.Email || '-'}</td>
                      <td>{c.Address || '-'}</td>
                      <td>{c.City || '-'}</td>
                      <td>
                        <button className="btn" onClick={() => onEdit(c)}>Editar</button>
                        <button className="btn danger" style={{ marginLeft: 8 }} onClick={() => onDelete(c.ClientId)}>Eliminar</button>
                        <button className="btn" style={{ marginLeft: 8 }} onClick={() => openPaymentsModal(c)}>Ver pagos</button>
                      </td>
                    </tr>
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div style={{ flex: 1 }}>
          <h3>{editingId ? 'Editar' : 'Nuevo'} cliente</h3>
            <form onSubmit={onSubmit}>
              <div style={{ display: 'grid', gap: 8 }}>
                <div><label>Nombre</label><input className="input" style={{ minWidth: 240 }} name="Name" value={form.Name} onChange={onChange} required /></div>
                <div><label>Documento</label><input className="input" style={{ minWidth: 240 }} name="DocId" value={form.DocId} onChange={onChange} /></div>
                <div><label>Telefono</label><input className="input" style={{ minWidth: 240 }} name="Phone" value={form.Phone} onChange={onChange} /></div>
                <div><label>Email</label><input className="input" style={{ minWidth: 240 }} name="Email" value={form.Email} onChange={onChange} /></div>
                <div><label>Direccion</label><input className="input" style={{ minWidth: 240 }} name="Address" value={form.Address} onChange={onChange} /></div>
                <div><label>Ciudad</label><input className="input" style={{ minWidth: 240 }} name="City" value={form.City} onChange={onChange} /></div>
              </div>
              <div style={{ marginTop: 10 }}>
                <button className="btn primary" type="submit">{editingId ? 'Guardar' : 'Crear'}</button>
                {editingId && <button className="btn" type="button" style={{ marginLeft: 8 }} onClick={() => { setEditingId(null); setForm(empty); }}>Cancelar</button>}
              </div>
            </form>
        </div>
      </div>

      {paymentsModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.35)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 999,
          }}
          onClick={() => setPaymentsModal(null)}
        >
          <div
            style={{ background: '#fff', borderRadius: 8, maxWidth: '900px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: 16 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <h3 style={{ margin: 0 }}>Pagos de {paymentsModal.client?.Name || ''}</h3>
              <button className="btn" onClick={() => setPaymentsModal(null)}>Cerrar</button>
            </div>
            <div style={{ marginBottom: 8, color: '#555' }}>
              Vehiculos y pagos asociados al cliente.
            </div>
            {renderClientSales(paymentsModal.client?.ClientId)}
          </div>
        </div>
      )}
    </div>
  );
};

export default ClientsPage;
