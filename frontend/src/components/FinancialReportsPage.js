import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
} from 'recharts';

function useAuthHeader() {
  const t = localStorage.getItem('token');
  return useMemo(() => (t ? { Authorization: `Bearer ${t}` } : {}), [t]);
}

const FinancialReportsPage = ({ onBack, onLogout }) => {
  const headers = useAuthHeader();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [at, setAt] = useState(new Date().toISOString().slice(0,10));
  const [isr, setIsr] = useState(null);
  const [bs, setBs] = useState(null);
  const [tbAt, setTbAt] = useState(new Date().toISOString().slice(0,10));
  const [tb, setTb] = useState(null);
  const [clientId, setClientId] = useState('');
  const [sellerId, setSellerId] = useState('');
  const [filters, setFilters] = useState({ clients: [], sellers: [] });
  const [error, setError] = useState('');
  const [tbDetail, setTbDetail] = useState({ code: '', rows: [] });
  const formatCurrency = (value) => `C$ ${Number(value || 0).toLocaleString()}`;
  const formatPercent = (value) => (value == null ? '-' : `${(value * 100).toFixed(1)}%`);
  const sectionConfigs = [
    { key: 'revenue', title: 'Ingresos', buckets: ['core', 'financial', 'other'] },
    { key: 'cogs', title: 'Costo de Ventas', buckets: ['cogs'] },
    { key: 'expenses', title: 'Gastos Operativos', buckets: ['operational', 'administrative', 'sales', 'other'] },
    { key: 'expenses', title: 'Impuestos', buckets: ['taxes'] },
  ];

  useEffect(() => {
    async function loadFilters() {
      try {
        const res = await axios.get('/reports/filters', { headers });
        setFilters({
          clients: res.data?.clients || [],
          sellers: res.data?.sellers || [],
        });
      } catch (e) {
        // silencioso
      }
    }
    loadFilters();
  }, [headers]);

  const incomeChartData = useMemo(() => {
    if (!isr) return [];
    return [
      { name: 'Ingresos', value: Number(isr.totals?.revenue || 0), color: '#1976d2' },
      { name: 'Costo de Ventas', value: Number(isr.totals?.cogs || 0), color: '#ef6c00' },
      { name: 'Gastos', value: Number(isr.totals?.expenses || 0), color: '#c62828' },
      { name: 'Utilidad Neta', value: Number(isr.totals?.netIncome || 0), color: '#2e7d32' },
    ];
  }, [isr]);

  const auditNotes = isr?.auditNotes || [];
  const comparatives = isr?.comparatives || null;
  const buildIncomeParams = () => {
    const params = {};
    if (from) params.from = from;
    if (to) params.to = to;
    if (clientId) params.clientId = clientId;
    if (sellerId) params.sellerId = sellerId;
    return params;
  };

  async function loadIS() {
    try {
      const params = buildIncomeParams();
      const r = await axios.get('/reports/income-statement', { headers, params });
      setIsr(r.data);
    } catch(e){ setError('No se pudo cargar Estado de Resultados'); }
  }
  async function loadBS() {
    try { const params={ at }; const r=await axios.get('/reports/balance-sheet',{headers,params}); setBs(r.data); }
    catch(e){ setError('No se pudo cargar Balance General'); }
  }

  async function exportISPdf(){
    try{
      const params = buildIncomeParams();
      const r=await axios.get('/reports/income-statement/pdf',{headers,params,responseType:'blob'});
      const blob=new Blob([r.data],{type:'application/pdf'});
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');
      a.href=url;
      a.download='estado-resultados.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }catch(e){setError('No se pudo exportar ER PDF');}}
  async function exportISXlsx(){
    try{
      const params = buildIncomeParams();
      const r=await axios.get('/reports/income-statement/xlsx',{headers,params,responseType:'blob'});
      const blob=new Blob([r.data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
      const url=URL.createObjectURL(blob);
      const a=document.createElement('a');
      a.href=url;
      a.download='estado-resultados.xlsx';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }catch(e){setError('No se pudo exportar ER XLSX');}}
  async function exportBSPdf(){ try{ const r=await axios.get('/reports/balance-sheet/pdf',{headers,params:{at},responseType:'blob'}); const blob=new Blob([r.data],{type:'application/pdf'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='balance-general.pdf'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);}catch(e){setError('No se pudo exportar BG PDF');}}
  async function exportBSXlsx(){ try{ const r=await axios.get('/reports/balance-sheet/xlsx',{headers,params:{at},responseType:'blob'}); const blob=new Blob([r.data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='balance-general.xlsx'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);}catch(e){setError('No se pudo exportar BG XLSX');}}
  async function loadTB(){ try{ const r=await axios.get('/reports/trial-balance',{headers,params:{at:tbAt}}); setTb(r.data); }catch(e){ setError('No se pudo cargar balanza'); } }
  async function exportTBPdf(){ try{ const r=await axios.get('/reports/trial-balance/pdf',{headers,params:{at:tbAt},responseType:'blob'}); const blob=new Blob([r.data],{type:'application/pdf'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='balanza-comprobacion.pdf'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);}catch(e){ setError('No se pudo exportar balanza PDF'); } }
  async function exportTBXlsx(){ try{ const r=await axios.get('/reports/trial-balance/xlsx',{headers,params:{at:tbAt},responseType:'blob'}); const blob=new Blob([r.data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='balanza-comprobacion.xlsx'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);}catch(e){ setError('No se pudo exportar balanza XLSX'); } }
  async function loadTBDetail(code){
    try{
      const r = await axios.get(`/reports/trial-balance/${encodeURIComponent(code)}/entries`, { headers, params:{ to: tbAt } });
      setTbDetail({ code, rows: r.data || [] });
    }catch(e){ setError('No se pudo cargar detalle de la cuenta'); }
  }

  return (
    <div className="page-wrapper">
      <div className="page-header">
        {/*<button className="link-button" onClick={onBack}>← Menú</button>*/}
        <h2 style={{margin:0}}>Reportes Financieros</h2>
        {/*<button className="link-button" onClick={onLogout}>Cerrar sesión</button>*/}
      </div>
      {error && <div style={{color:'red'}}>{error}</div>}

      <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:20 }}>
        <div>
          <h3>Estado de Resultados</h3>
          <div style={{ display:'flex', gap:8, marginBottom:8, flexWrap:'wrap' }}>
            <input type="date" className="input" value={from} onChange={e=>setFrom(e.target.value)} />
            <input type="date" className="input" value={to} onChange={e=>setTo(e.target.value)} />
            <button className="btn" onClick={loadIS}>Calcular</button>
            <button className="btn" onClick={exportISPdf}>PDF</button>
            <button className="btn" onClick={exportISXlsx}>Excel</button>
          </div>
          <div style={{ display:'flex', gap:8, marginBottom:8, flexWrap:'wrap' }}>
            <select className="input" value={clientId} onChange={e=>setClientId(e.target.value)}>
              <option value="">Todos los clientes</option>
              {filters.clients.map((c) => (
                <option key={c.ClientId} value={c.ClientId}>{c.Name}</option>
              ))}
            </select>
            <select className="input" value={sellerId} onChange={e=>setSellerId(e.target.value)}>
              <option value="">Todos los vendedores</option>
              {filters.sellers.map((s) => (
                <option key={s.UserId} value={s.UserId}>{s.Name}</option>
              ))}
            </select>
            {(clientId || sellerId) && (
              <button className="btn btn-secondary" onClick={()=>{setClientId(''); setSellerId('');}}>
                Limpiar filtros
              </button>
            )}
          </div>
          {isr && (
            <>
              <div className="table-wrap">
                <table className="table">
                  <tbody>
                    <tr><td>Ingresos</td><td className="text-right">{formatCurrency(isr.totals?.revenue)}</td></tr>
                    <tr><td>Costo de Ventas</td><td className="text-right">{formatCurrency(isr.totals?.cogs)}</td></tr>
                    <tr><td><strong>Utilidad Bruta</strong></td><td className="text-right"><strong>{formatCurrency(isr.totals?.grossProfit)}</strong></td></tr>
                    <tr><td>Gastos</td><td className="text-right">{formatCurrency(isr.totals?.expenses)}</td></tr>
                    <tr><td><strong>Utilidad Neta</strong></td><td className="text-right"><strong>{formatCurrency(isr.totals?.netIncome)}</strong></td></tr>
                  </tbody>
                </table>
              </div>
              {incomeChartData.length > 0 && (
                <div className="menu-item" style={{ marginTop:12 }}>
                  <strong style={{ display:'block', marginBottom:8 }}>Distribución general</strong>
                  <div style={{ width:'100%', height:220 }}>
                    <ResponsiveContainer>
                      <BarChart data={incomeChartData}>
                        <XAxis dataKey="name" />
                        <YAxis />
                        <Tooltip formatter={(value) => formatCurrency(value)} />
                        <Legend />
                        <Bar dataKey="value" name="Monto global">
                          {incomeChartData.map((entry, idx) => (
                            <Cell key={`cell-${entry.name}-${idx}`} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}
              {sectionConfigs.map((cfg) => {
                const section = isr.sections?.[cfg.key];
                if (!section) return null;
                const rows = (cfg.buckets || []).map((bucket) => section.breakdown?.[bucket]).filter(Boolean);
                if (!rows.length) return null;
                return (
                  <div key={cfg.title} style={{ marginTop: 12 }}>
                    <h4>{cfg.title}</h4>
                    <div className="table-wrap">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Concepto</th>
                            <th className="text-right">Monto</th>
                            <th className="text-right">% Ingresos</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((bucket) => (
                            <React.Fragment key={bucket.label}>
                              <tr>
                                <td>{bucket.label}</td>
                                <td className="text-right">{formatCurrency(bucket.total)}</td>
                                <td className="text-right">{formatPercent(bucket.ratio)}</td>
                              </tr>
                              {(bucket.accounts || []).map((acc) => (
                                <tr key={acc.code}>
                                  <td>&nbsp;&nbsp;{acc.code} - {acc.name}</td>
                                  <td className="text-right">{formatCurrency(acc.amount)}</td>
                                  <td></td>
                                </tr>
                              ))}
                            </React.Fragment>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
              {isr.metrics && (
                <div style={{ marginTop: 16 }}>
                  <h4>Indicadores</h4>
                  <div className="metrics-grid">
                    <div><strong>EBITDA</strong><span>{formatCurrency(isr.metrics.ebitda)}</span></div>
                    <div><strong>Utilidad Operación</strong><span>{formatCurrency(isr.metrics.operatingIncome)}</span></div>
                    <div><strong>Otros Ingresos</strong><span>{formatCurrency(isr.metrics.otherIncome)}</span></div>
                    <div><strong>Otros Gastos</strong><span>{formatCurrency(isr.metrics.otherExpenses)}</span></div>
                    <div><strong>Utilidad antes de Impuestos</strong><span>{formatCurrency(isr.metrics.pretaxIncome)}</span></div>
                    <div><strong>Impuestos</strong><span>{formatCurrency(isr.metrics.taxes)}</span></div>
                  </div>
                </div>
              )}
              {auditNotes.length > 0 && (
                <div style={{ marginTop:16 }}>
                  <h4>Notas de auditoría</h4>
                  <ul>
                    {auditNotes.map((note, idx) => (
                      <li key={`audit-${idx}`}>{note}</li>
                    ))}
                  </ul>
                </div>
              )}
              {comparatives && (
                <div style={{ marginTop: 16 }} className="comparison-card">
                  <h4>Comparativo periodo anterior ({comparatives.from} - {comparatives.to})</h4>
                  <table className="table" style={{ marginTop:8 }}>
                    <tbody>
                      <tr>
                        <td>Ingresos previos</td>
                        <td className="text-right">{formatCurrency(comparatives.totals?.revenue)}</td>
                      </tr>
                      <tr>
                        <td>VariaciA3n ingresos</td>
                        <td className="text-right">{formatCurrency(comparatives.deltas?.revenue)} ({formatPercent(comparatives.growth?.revenuePct)})</td>
                      </tr>
                      <tr>
                        <td>Utilidad neta previa</td>
                        <td className="text-right">{formatCurrency(comparatives.totals?.netIncome)}</td>
                      </tr>
                      <tr>
                        <td>VariaciA3n utilidad neta</td>
                        <td className="text-right">{formatCurrency(comparatives.deltas?.netIncome)} ({formatPercent(comparatives.growth?.netIncomePct)})</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </>
          )}
        </div>
        <div>
          <h3>Balance General</h3>
          <div style={{ display:'flex', gap:8, marginBottom:8 }}>
            <input type="date" className="input" value={at} onChange={e=>setAt(e.target.value)} />
            <button className="btn" onClick={loadBS}>Calcular</button>
            <button className="btn" onClick={exportBSPdf}>PDF</button>
            <button className="btn" onClick={exportBSXlsx}>Excel</button>
          </div>
          {bs && (
            <div className="table-wrap">
              <table className="table">
                <tbody>
                  {['assets','liabilities','equity'].map((key) => {
                    const label = key === 'assets' ? 'Activos' : key === 'liabilities' ? 'Pasivos' : 'Patrimonio';
                    const rows = bs.groups?.[key] || [];
                    return (
                      <React.Fragment key={key}>
                        <tr><th colSpan="2">{label}</th></tr>
                        {rows.length === 0 && (
                          <tr><td colSpan="2">Sin movimientos</td></tr>
                        )}
                        {rows.map((acc) => (
                          <tr key={`${key}-${acc.code}`}>
                            <td>{`${acc.code} - ${acc.name}`}</td>
                            <td className="text-right">C$ {Number(acc.amount||0).toLocaleString()}</td>
                          </tr>
                        ))}
                        <tr>
                          <td><strong>Total {label}</strong></td>
                          <td className="text-right"><strong>C$ {Number(bs.totals?.[key]||0).toLocaleString()}</strong></td>
                        </tr>
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div>
          <h3>Balanza de comprobacion</h3>
          <div style={{ display:'flex', gap:8, marginBottom:8, flexWrap:'wrap' }}>
            <input type="date" className="input" value={tbAt} onChange={e=>setTbAt(e.target.value)} />
            <button className="btn" onClick={loadTB}>Calcular</button>
            <button className="btn" onClick={exportTBPdf}>PDF</button>
            <button className="btn" onClick={exportTBXlsx}>Excel</button>
          </div>
          {tb && (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Codigo</th>
                    <th>Cuenta</th>
                    <th className="text-right">Debe</th>
                    <th className="text-right">Haber</th>
                    <th className="text-right">Balance</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {tb.rows?.map((r) => (
                    <tr key={r.Code}>
                      <td>{r.Code}</td>
                      <td>{r.Name}</td>
                      <td className="text-right">{formatCurrency(r.Debit)}</td>
                      <td className="text-right">{formatCurrency(r.Credit)}</td>
                      <td className="text-right">{formatCurrency(r.Balance)}</td>
                      <td>
                        <button className="btn" type="button" onClick={()=>loadTBDetail(r.Code)}>Ver detalle</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                {tb.totals && (
                  <tfoot>
                    <tr>
                      <td colSpan={2}><strong>Totales</strong></td>
                      <td className="text-right"><strong>{formatCurrency(tb.totals.debit)}</strong></td>
                      <td className="text-right"><strong>{formatCurrency(tb.totals.credit)}</strong></td>
                      <td className="text-right"><strong>{formatCurrency(tb.totals.balance)}</strong></td>
                      <td></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          )}
          {tbDetail.code && (
            <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.35)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000 }}>
              <div style={{ background:'#fff', padding:16, borderRadius:8, maxWidth:700, width:'90%', maxHeight:'80vh', overflowY:'auto', textAlign:'left' }}>
                <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
                  <h4 style={{ margin:0 }}>Detalle {tbDetail.code}</h4>
                  <button className="btn" onClick={()=>setTbDetail({ code:'', rows: [] })}>Cerrar</button>
                </div>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>JournalId</th>
                        <th>Concepto</th>
                        <th className="text-right">Debe</th>
                        <th className="text-right">Haber</th>
                        <th>Nota</th>
                        <th>Ref</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tbDetail.rows.map((d, idx) => (
                        <tr key={`${d.JournalId}-${idx}`}>
                          <td>{(d.Fecha || '').slice(0,10)}</td>
                          <td>{d.JournalId}</td>
                          <td>{d.Concepto || ''}</td>
                          <td className="text-right">{formatCurrency(d.Debit || 0)}</td>
                          <td className="text-right">{formatCurrency(d.Credit || 0)}</td>
                          <td>{d.Nota || ''}</td>
                          <td>{[d.RefType, d.RefId].filter(Boolean).join(' - ')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default FinancialReportsPage;
