import React, { useEffect, useMemo, useState, useRef } from 'react';
import axios from 'axios';

function useAuthHeader(){ const t=localStorage.getItem('token'); return t?{Authorization:`Bearer ${t}`}:{ }; }

const empty = {
  VehicleId: '',
  Fecha: new Date().toISOString().slice(0,10),
  Proveedor: '',
  CostoTotal: 0,
  Notas: '',
  IsCredit: false,
};

const PurchasePage = ({ onBack, onLogout }) => {
  const headers = useAuthHeader();
  const [vehicles, setVehicles] = useState([]);
  const [form, setForm] = useState(empty);
  const [purchases, setPurchases] = useState([]);
  const [pay, setPay] = useState({ PurchaseId:'', Fecha: new Date().toISOString().slice(0,16), Monto: 0, Method: 'CASH', Nota:'' });
  const [balance, setBalance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [okMsg, setOkMsg] = useState('');
  const [pFrom, setPFrom] = useState('');
  const [pTo, setPTo] = useState('');
  const paySectionRef = useRef(null);

  const vMap = useMemo(()=>{ const m={}; vehicles.forEach(v=>{ m[v.VehicleId] = `${v.Marca} ${v.Modelo}`; }); return m; },[vehicles]);

  useEffect(() => { (async ()=>{
    setLoading(true); setError('');
    try{ const veh = await axios.get('/vehicles?take=500',{headers}); setVehicles(veh.data||[]); await loadPurchases(); }
    catch(e){ setError('No se pudieron cargar vehículos/compras'); }
    setLoading(false);
  })(); }, []);

  async function loadPurchases(){
    try{
      const params = {}; if(pFrom) params.from = pFrom; if(pTo) params.to = pTo;
      const r = await axios.get('/reports/purchases', { headers, params });
      setPurchases(r.data||[]);
    }catch(e){ setError('No se pudo cargar compras'); }
  }

  async function exportPurchasesPdf(){
    try{ const params={}; if(pFrom) params.from=pFrom; if(pTo) params.to=pTo; const r=await axios.get('/reports/purchases/pdf',{headers,params,responseType:'blob'}); const blob=new Blob([r.data],{type:'application/pdf'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='reporte-compras.pdf'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);}catch(e){ setError('No se pudo exportar PDF de compras'); }
  }

  async function exportPurchasesXlsx(){
    try{ const params={}; if(pFrom) params.from=pFrom; if(pTo) params.to=pTo; const r=await axios.get('/reports/purchases/xlsx',{headers,params,responseType:'blob'}); const blob=new Blob([r.data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='reporte-compras.xlsx'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);}catch(e){ setError('No se pudo exportar Excel de compras'); }
  }

  function onChange(e){ const {name,value,type,checked} = e.target; setForm(f=>({...f,[name]: type==='checkbox'?checked : (name==='CostoTotal'?Number(value):value)})); }

  async function onSubmit(e){ e.preventDefault(); setError(''); setOkMsg('');
    try{
      const payload = { ...form, Fecha: form.Fecha };
      await axios.post('/purchases', payload, { headers });
      setOkMsg('Compra registrada y contabilizada.');
      setForm(empty);
    }catch(err){ setError(err.response?.data?.message || 'No se pudo registrar la compra'); }
  }

  return (
    <div className="page-wrapper">
      <div className="page-header">
        {/*<button className="link-button" onClick={onBack}>← Menú</button>*/}
        <h2 style={{margin:0}}>Compras</h2>
        {/*<button className="link-button" onClick={onLogout}>Cerrar sesión</button>*/}
      </div>
      {error && <div style={{color:'red'}}>{error}</div>}
      {okMsg && <div style={{color:'#2e7d32'}}>{okMsg}</div>}
      {loading ? <div>Cargando…</div> : (
        <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:20}}>
          <div style={{maxWidth:520, textAlign:'left'}}>
          <h3>Nueva compra</h3>
          <form onSubmit={onSubmit}>
            <div>
              <label>Vehículo</label>
              <select className="input" name="VehicleId" value={form.VehicleId} onChange={onChange} required>
                <option value="">Seleccione</option>
                {vehicles.map(v => (
                  <option key={v.VehicleId} value={v.VehicleId}>{vMap[v.VehicleId]}</option>
                ))}
              </select>
            </div>
            <div>
              <label>Fecha</label>
              <input type="date" className="input" name="Fecha" value={form.Fecha} onChange={onChange} required />
            </div>
            <div>
              <label>Proveedor</label>
              <input className="input" name="Proveedor" value={form.Proveedor} onChange={onChange} />
            </div>
            <div>
              <label>Costo Total</label>
              <input type="number" step="0.01" className="input" name="CostoTotal" value={form.CostoTotal} onChange={onChange} required />
            </div>
            <div>
              <label>
                <input type="checkbox" name="IsCredit" checked={form.IsCredit} onChange={onChange} /> Compra al crédito (cuentas por pagar)
              </label>
            </div>
            <div>
              <label>Notas</label>
              <input className="input" name="Notas" value={form.Notas} onChange={onChange} />
            </div>
            <div style={{marginTop:10}}>
              <button className="btn primary" type="submit">Registrar</button>
            </div>
          </form>
          </div>
          <div style={{textAlign:'left'}} ref={paySectionRef}>
            <h3>Pago de compra</h3>
            <div>
              <label>Compra</label>
              <select className="input" value={pay.PurchaseId} onChange={e=>setPay(p=>({...p, PurchaseId:e.target.value}))}>
                <option value="">Seleccione</option>
                {purchases.map(pu => (
                  <option key={pu.PurchaseId} value={pu.PurchaseId}>{(vMap[pu.VehicleId]||pu.VehicleId)} - {pu.Fecha} - C$ {pu.CostoTotal}</option>
                ))}
              </select>
            </div>
            <div>
              <label>Fecha</label>
              <input type="datetime-local" className="input" value={pay.Fecha} onChange={e=>setPay(p=>({...p, Fecha:e.target.value}))} />
            </div>
            <div>
              <label>Método</label>
              <select className="input" value={pay.Method} onChange={e=>setPay(p=>({...p, Method:e.target.value}))}>
                <option value="CASH">Efectivo</option>
                <option value="BANK">Banco</option>
              </select>
            </div>
            <div>
              <label>Monto</label>
              <input type="number" step="0.01" className="input" value={pay.Monto} onChange={e=>setPay(p=>({...p, Monto:Number(e.target.value)}))} />
            </div>
            <div>
              <label>Nota</label>
              <input className="input" value={pay.Nota} onChange={e=>setPay(p=>({...p, Nota:e.target.value}))} />
            </div>
            <div style={{marginTop:10}}>
              <button className="btn primary" type="button" onClick={async ()=>{
                try{
                  if(!pay.PurchaseId) { setError('Seleccione una compra'); return; }
                  const r = await axios.post(`/purchases/${pay.PurchaseId}/payments`, { Fecha:pay.Fecha, Monto:pay.Monto, Method:pay.Method, Nota:pay.Nota }, { headers });
                  setBalance(r.data); setOkMsg('Pago registrado.');
                }catch(err){ setError(err.response?.data?.message || 'No se pudo registrar el pago'); }
              }}>Registrar pago</button>
              <button className="btn" type="button" style={{marginLeft:8}} onClick={async ()=>{
                try{ if(!pay.PurchaseId){ setError('Seleccione una compra'); return; } const r=await axios.get(`/purchases/${pay.PurchaseId}/balance`, { headers }); setBalance(r.data); }
                catch(e){ setError('No se pudo obtener el balance'); }
              }}>Mostrar balance</button>
            </div>
            {balance && (
              <div style={{marginTop:10}}>
                <strong>Balance de compra</strong>
                <div>Total: {balance.total}</div>
                <div>Pagado: {balance.paid}</div>
                <div>Saldo: {balance.balance}</div>
              </div>
            )}
          </div>
          <div style={{gridColumn:'1 / span 2', textAlign:'left'}}>
            <h3>Listado de compras</h3>
            <div style={{ display:'flex', gap:8, marginBottom:8 }}>
              <input type="date" className="input" value={pFrom} onChange={e=>setPFrom(e.target.value)} />
              <input type="date" className="input" value={pTo} onChange={e=>setPTo(e.target.value)} />
              <button className="btn" onClick={loadPurchases}>Filtrar</button>
              <button className="btn" onClick={exportPurchasesPdf}>Exportar PDF</button>
              <button className="btn" onClick={exportPurchasesXlsx}>Exportar Excel</button>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Vehículo</th>
                    <th>Proveedor</th>
                    <th className="text-right">Costo</th>
                    <th>CompraId</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {purchases.map(pu => (
                    <tr key={pu.PurchaseId}>
                      <td>{(pu.Fecha||'').slice(0,10)}</td>
                      <td>{vMap[pu.VehicleId] || `${pu.Marca||''} ${pu.Modelo||''}`.trim()}</td>
                      <td>{pu.Proveedor || ''}</td>
                      <td className="text-right">{Number(pu.CostoTotal||0)}</td>
                      <td>{pu.PurchaseId}</td>
                      <td>
                        <button className="btn" onClick={()=>{
                          setPay(p=>({ ...p, PurchaseId: pu.PurchaseId }));
                          setOkMsg('Compra seleccionada para pago');
                          setTimeout(()=>{ if (paySectionRef.current) paySectionRef.current.scrollIntoView({ behavior:'smooth', block:'start' }); }, 0);
                        }}>Pagar</button>
                      </td>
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

export default PurchasePage;
