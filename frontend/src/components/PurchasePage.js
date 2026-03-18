import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';

function useAuthHeader() {
  const t = localStorage.getItem('token');
  return useMemo(() => (t ? { Authorization: `Bearer ${t}` } : {}), [t]);
}

const empty = {
  Fecha: new Date().toISOString().slice(0,10),
  Proveedor: '',
  CostoTotal: 0,
  Notas: '',
  IsCredit: false,
  Marca: '',
  Modelo: '',
  Anio: new Date().getFullYear(),
  Color: '',
  Placa: '',
  VIN: '',
  PrecioVenta: '',
  NumeroChasis: '',
  NumeroMotor: '',
  NumeroRecibo: '',
};

const PurchasePage = ({ onBack, onLogout }) => {
  const headers = useAuthHeader();
  const [form, setForm] = useState(empty);
  const [purchases, setPurchases] = useState([]);
  const [pay, setPay] = useState({ PurchaseId:'', Fecha: new Date().toISOString().slice(0,16), Monto: 0, Method: 'CASH', Nota:'', NumeroRecibo:'' });
  const [balance, setBalance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [okMsg, setOkMsg] = useState('');
  const [pFrom, setPFrom] = useState('');
  const [pTo, setPTo] = useState('');
  const [filters, setFilters] = useState({ marca: '', modelo: '', proveedor: '' });
  const [query, setQuery] = useState('');
  const paySectionRef = useRef(null);

  const payablePurchases = useMemo(() => {
    return purchases.filter((pu) => {
      const saldo = pu.Saldo ?? pu.balance ?? pu.Balance ?? (pu.CostoTotal != null && pu.TotalPagado != null ? pu.CostoTotal - pu.TotalPagado : undefined);
      if (saldo === undefined || saldo === null) return true;
      return Number(saldo) > 0;
    });
  }, [purchases]);

  const loadPurchases = useCallback(async () => {
    try{
      const params = {}; if(pFrom) params.from = pFrom; if(pTo) params.to = pTo;
      const r = await axios.get('/reports/purchases', { headers, params });
      setPurchases(r.data||[]);
    }catch(e){ setError('No se pudo cargar compras'); }
  }, [headers, pFrom, pTo]);

  useEffect(() => { (async ()=>{
    setLoading(true); setError('');
    try{ await loadPurchases(); }
    catch(e){ setError('No se pudieron cargar compras'); }
    setLoading(false);
  })(); }, [loadPurchases]);

  async function exportPurchasesPdf(){
    try{ const params={}; if(pFrom) params.from=pFrom; if(pTo) params.to=pTo; const r=await axios.get('/reports/purchases/pdf',{headers,params,responseType:'blob'}); const blob=new Blob([r.data],{type:'application/pdf'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='reporte-compras.pdf'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);}catch(e){ setError('No se pudo exportar PDF de compras'); }
  }

  async function exportPurchasesXlsx(){
    try{ const params={}; if(pFrom) params.from=pFrom; if(pTo) params.to=pTo; const r=await axios.get('/reports/purchases/xlsx',{headers,params,responseType:'blob'}); const blob=new Blob([r.data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='reporte-compras.xlsx'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);}catch(e){ setError('No se pudo exportar Excel de compras'); }
  }

  function onChange(e){
    const {name,value,type,checked} = e.target;
    setForm(f=>({...f,[name]:
      type==='checkbox'
        ? checked
        : (['CostoTotal','Anio','PrecioVenta'].includes(name) ? (value === '' ? '' : Number(value)) : value)
    }));
  }

  function onFilterChange(e){
    const { name, value } = e.target;
    setFilters(f => ({ ...f, [name]: value }));
  }

  function onMoneyFocus(e){
    const { name } = e.target;
    setForm(f => ({ ...f, [name]: f[name] === 0 ? '' : f[name] }));
  }

  function clearFilters(){
    setFilters({ marca:'', modelo:'', proveedor:'' });
    setQuery('');
    setPFrom('');
    setPTo('');
    loadPurchases();
  }

  const filteredPurchases = useMemo(() => {
    const q = String(query || '').toLowerCase();
    return purchases.filter((pu) => {
      const matchFrom = !pFrom || (pu.Fecha && pu.Fecha.slice(0,10) >= pFrom);
      const matchTo = !pTo || (pu.Fecha && pu.Fecha.slice(0,10) <= pTo);
      const matchMarca = !filters.marca || pu.Marca === filters.marca;
      const matchModelo = !filters.modelo || pu.Modelo === filters.modelo;
      const matchProveedor = !filters.proveedor || pu.Proveedor === filters.proveedor;
      const haystack = [
        pu.Marca,
        pu.Modelo,
        pu.Placa,
        pu.VIN,
        pu.NumeroChasis,
        pu.NumeroMotor,
        pu.Proveedor,
      ].map((v) => String(v || '').toLowerCase());
      const matchQ = !q || haystack.some((h) => h.includes(q));
      return matchFrom && matchTo && matchMarca && matchModelo && matchProveedor && matchQ;
    });
  }, [purchases, pFrom, pTo, filters, query]);

  const uniqueValues = useMemo(() => {
    const uniq = (arr) => Array.from(new Set(arr.filter(Boolean)));
    return {
      marca: uniq(purchases.map((p) => p.Marca)),
      modelo: uniq(purchases.map((p) => p.Modelo)),
      proveedor: uniq(purchases.map((p) => p.Proveedor)),
    };
  }, [purchases]);

  async function onSubmit(e){ e.preventDefault(); setError(''); setOkMsg('');
    try{
      const vehicle = {
        Marca: form.Marca,
        Modelo: form.Modelo,
        Anio: form.Anio,
        Color: form.Color,
        Placa: form.Placa,
        VIN: form.VIN,
        PrecioVenta: form.PrecioVenta,
        NumeroChasis: form.NumeroChasis,
        NumeroMotor: form.NumeroMotor,
      };
      const payload = { Fecha: form.Fecha, Proveedor: form.Proveedor, CostoTotal: Number(form.CostoTotal || 0), Notas: form.Notas, IsCredit: form.IsCredit, NumeroRecibo: form.NumeroRecibo, vehicle };
      await axios.post('/purchases', payload, { headers });
      setOkMsg('Compra registrada y vehiculo creado.');
      setForm(empty);
      await loadPurchases();
    }catch(err){ setError(err.response?.data?.message || 'No se pudo registrar la compra'); }
  }

  return (
    <div className="page-wrapper">
      <div className="page-header">
        {/*<button className="link-button" onClick={onBack}>-> Menu</button>*/}
        <h2 style={{margin:0}}>Compras</h2>
        {/*<button className="link-button" onClick={onLogout}>Cerrar sesion</button>*/}
      </div>
      {error && <div style={{color:'red'}}>{error}</div>}
      {okMsg && <div style={{color:'#2e7d32'}}>{okMsg}</div>}
      {loading ? <div>Cargando...</div> : (
        <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:20}}>
          <div style={{maxWidth:620, textAlign:'left'}}>
          <h3>Nueva compra (crea vehiculo)</h3>
          <form onSubmit={onSubmit}>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
              <div>
                <label>Marca</label>
                <input className="input" name="Marca" value={form.Marca} onChange={onChange} required />
              </div>
              <div>
                <label>Modelo</label>
                <input className="input" name="Modelo" value={form.Modelo} onChange={onChange} required />
              </div>
              <div>
                <label>Año</label>
                <input type="number" className="input" name="Anio" value={form.Anio} onChange={onChange} required />
              </div>
              <div>
                <label>Color</label>
                <input className="input" name="Color" value={form.Color} onChange={onChange} />
              </div>
              <div>
                <label>Placa</label>
                <input className="input" name="Placa" value={form.Placa} onChange={onChange} />
              </div>
              <div>
                <label>VIN</label>
                <input className="input" name="VIN" value={form.VIN} onChange={onChange} />
              </div>
              <div>
                <label>Numero de chasis</label>
                <input className="input" name="NumeroChasis" value={form.NumeroChasis} onChange={onChange} />
              </div>
              <div>
                <label>Numero de motor</label>
                <input className="input" name="NumeroMotor" value={form.NumeroMotor} onChange={onChange} />
              </div>
            <div>
              <label>Precio Venta (opcional)</label>
              <input type="number" step="0.01" className="input" name="PrecioVenta" value={form.PrecioVenta} onChange={onChange} onFocus={onMoneyFocus} />
            </div>
            <div>
              <label>Fecha</label>
              <input type="date" className="input" name="Fecha" value={form.Fecha} onChange={onChange} required />
            </div>
            <div>
              <label>Numero de recibo</label>
              <input className="input" name="NumeroRecibo" value={form.NumeroRecibo} onChange={onChange} required />
            </div>
            </div>
            <div>
              <label>Proveedor</label>
              <input className="input" name="Proveedor" value={form.Proveedor} onChange={onChange} />
            </div>
            <div>
              <label>Costo Total</label>
              <input type="number" step="0.01" className="input" name="CostoTotal" value={form.CostoTotal} onChange={onChange} onFocus={onMoneyFocus} required />
            </div>
            <div>
              <label>
                <input type="checkbox" name="IsCredit" checked={form.IsCredit} onChange={onChange} /> Compra al credito (cuentas por pagar)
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
              {/* Dropdown solo con compras pendientes de pago */}
              <select className="input" value={pay.PurchaseId} onChange={e=>setPay(p=>({...p, PurchaseId:e.target.value}))}>
                <option value="">Seleccione</option>
                {payablePurchases.map(pu => (
                  <option key={pu.PurchaseId} value={pu.PurchaseId}>
                    {`${pu.Marca||''} ${pu.Modelo||''}`.trim()} {pu.Placa ? `- ${pu.Placa}` : ''} {pu.NumeroChasis ? `| Chasis: ${pu.NumeroChasis}` : ''} {pu.NumeroMotor ? `| Motor: ${pu.NumeroMotor}` : ''} - {pu.Fecha} - C$ {pu.CostoTotal}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>Fecha</label>
              <input type="datetime-local" className="input" value={pay.Fecha} onChange={e=>setPay(p=>({...p, Fecha:e.target.value}))} />
            </div>
            <div>
              <label>Metodo</label>
              <select className="input" value={pay.Method} onChange={e=>setPay(p=>({...p, Method:e.target.value}))}>
                <option value="CASH">Efectivo</option>
                <option value="BANK">Banco</option>
              </select>
            </div>
            <div>
              <label>Numero de recibo</label>
              <input className="input" value={pay.NumeroRecibo} onChange={e=>setPay(p=>({...p, NumeroRecibo:e.target.value}))} required />
            </div>
            <div>
              <label>Monto</label>
              <input
                type="number"
                step="0.01"
                className="input"
                value={pay.Monto}
                onChange={e=>setPay(p=>({...p, Monto: e.target.value === '' ? '' : Number(e.target.value)}))}
                onFocus={()=>setPay(p=>({...p, Monto: p.Monto === 0 ? '' : p.Monto}))}
              />
            </div>
            <div>
              <label>Nota</label>
              <input className="input" value={pay.Nota} onChange={e=>setPay(p=>({...p, Nota:e.target.value}))} />
            </div>
            <div style={{marginTop:10}}>
              <button className="btn primary" type="button" onClick={async ()=>{
                try{
                  if(!pay.PurchaseId) { setError('Seleccione una compra'); return; }
                  const r = await axios.post(`/purchases/${pay.PurchaseId}/payments`, { Fecha:pay.Fecha, Monto:Number(pay.Monto || 0), Method:pay.Method, Nota:pay.Nota, NumeroRecibo: pay.NumeroRecibo }, { headers });
                  setBalance(r.data); setOkMsg('Pago registrado.');
                }catch(err){ setError(err.response?.data?.message || 'No se pudo registrar el pago'); }
              }}>Registrar pago</button>
              <button className="btn" type="button" style={{marginLeft:8}} onClick={async ()=>{
                try{ if(!pay.PurchaseId){ setError('Seleccione una compra'); return; } const r=await axios.get(`/purchases/${pay.PurchaseId}/balance`, { headers }); setBalance(r.data); }
                catch(e){ setError('No se pudo obtener el balance'); }
              }}>Mostrar balance</button>
            </div>
          </div>
          <div style={{gridColumn:'1 / span 2', textAlign:'left'}}>
            <h3>Listado de compras</h3>
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(160px,1fr))', gap:8, marginBottom:10 }}>
              <input type="date" className="input" value={pFrom} onChange={e=>setPFrom(e.target.value)} />
              <input type="date" className="input" value={pTo} onChange={e=>setPTo(e.target.value)} />
              <select name="marca" className="input" value={filters.marca} onChange={onFilterChange}>
                <option value="">Todas las marcas</option>
                {uniqueValues.marca.map(v => <option key={v} value={v}>{v}</option>)}
              </select>
              <select name="modelo" className="input" value={filters.modelo} onChange={onFilterChange}>
                <option value="">Todos los modelos</option>
                {uniqueValues.modelo.map(v => <option key={v} value={v}>{v}</option>)}
              </select>
              <select name="proveedor" className="input" value={filters.proveedor} onChange={onFilterChange}>
                <option value="">Todos los proveedores</option>
                {uniqueValues.proveedor.map(v => <option key={v} value={v}>{v}</option>)}
              </select>
              <input className="input" placeholder="Buscar por texto" value={query} onChange={e=>setQuery(e.target.value)} />
            </div>
            <div style={{ display:'flex', gap:8, marginBottom:12, flexWrap:'wrap' }}>
              <button className="btn" onClick={loadPurchases}>Aplicar filtros</button>
              <button className="btn" onClick={clearFilters}>Limpiar</button>
              <button className="btn" onClick={exportPurchasesPdf}>Exportar PDF</button>
              <button className="btn" onClick={exportPurchasesXlsx}>Exportar Excel</button>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Vehiculo</th>
                    <th>Placa</th>
                    <th>Chasis</th>
                    <th>Motor</th>
                    <th>Proveedor</th>
                    <th>Recibo</th>
                    <th className="text-right">Costo</th>
                    <th>CompraId</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPurchases.map(pu => (
                    <tr key={pu.PurchaseId}>
                      <td>{(pu.Fecha||'').slice(0,10)}</td>
                      <td>{`${pu.Marca||''} ${pu.Modelo||''}`.trim()}</td>
                      <td>{pu.Placa || ''}</td>
                      <td>{pu.NumeroChasis || ''}</td>
                      <td>{pu.NumeroMotor || ''}</td>
                      <td>{pu.Proveedor || ''}</td>
                      <td>{pu.NumeroRecibo || ''}</td>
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
      {balance && (
        <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.35)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000 }}>
          <div style={{ background:'#fff', padding:16, borderRadius:8, maxWidth:700, width:'90%', maxHeight:'80vh', overflowY:'auto', textAlign:'left' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
              <strong>Balance de compra</strong>
              <button className="btn" onClick={()=>setBalance(null)}>Cerrar</button>
            </div>
            <div>Total: {balance.total}</div>
            <div>Pagado: {balance.paid}</div>
            <div>Saldo: {balance.balance}</div>
            {balance.payments && balance.payments.length > 0 && (
              <div style={{ marginTop:8 }}>
                <strong>Pagos</strong>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Monto</th>
                        <th>Metodo</th>
                        <th>Recibo</th>
                        <th>Nota</th>
                      </tr>
                    </thead>
                    <tbody>
                      {balance.payments.map((p)=>(
                        <tr key={p.PaymentId || `${p.Fecha}-${p.Monto}`}>
                          <td>{(p.Fecha || '').slice(0,16).replace('T',' ')}</td>
                          <td>{Number(p.Monto || p.amount || 0)}</td>
                          <td>{p.Method || ''}</td>
                          <td>{p.NumeroRecibo || ''}</td>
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
    </div>
  );
};

export default PurchasePage;
