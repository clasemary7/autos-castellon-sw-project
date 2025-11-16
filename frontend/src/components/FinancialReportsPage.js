import React, { useState } from 'react';
import axios from 'axios';

function useAuthHeader() { const t=localStorage.getItem('token'); return t?{Authorization:`Bearer ${t}`}:{ }; }

const FinancialReportsPage = ({ onBack, onLogout }) => {
  const headers = useAuthHeader();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [at, setAt] = useState(new Date().toISOString().slice(0,10));
  const [isr, setIsr] = useState(null);
  const [bs, setBs] = useState(null);
  const [error, setError] = useState('');

  async function loadIS() {
    try { const params={}; if(from) params.from=from; if(to) params.to=to; const r=await axios.get('/reports/income-statement',{headers,params}); setIsr(r.data); }
    catch(e){ setError('No se pudo cargar Estado de Resultados'); }
  }
  async function loadBS() {
    try { const params={ at }; const r=await axios.get('/reports/balance-sheet',{headers,params}); setBs(r.data); }
    catch(e){ setError('No se pudo cargar Balance General'); }
  }

  async function exportISPdf(){ try{ const params={}; if(from) params.from=from; if(to) params.to=to; const r=await axios.get('/reports/income-statement/pdf',{headers,params,responseType:'blob'}); const blob=new Blob([r.data],{type:'application/pdf'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='estado-resultados.pdf'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);}catch(e){setError('No se pudo exportar ER PDF');}}
  async function exportISXlsx(){ try{ const params={}; if(from) params.from=from; if(to) params.to=to; const r=await axios.get('/reports/income-statement/xlsx',{headers,params,responseType:'blob'}); const blob=new Blob([r.data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='estado-resultados.xlsx'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);}catch(e){setError('No se pudo exportar ER XLSX');}}
  async function exportBSPdf(){ try{ const r=await axios.get('/reports/balance-sheet/pdf',{headers,params:{at},responseType:'blob'}); const blob=new Blob([r.data],{type:'application/pdf'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='balance-general.pdf'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);}catch(e){setError('No se pudo exportar BG PDF');}}
  async function exportBSXlsx(){ try{ const r=await axios.get('/reports/balance-sheet/xlsx',{headers,params:{at},responseType:'blob'}); const blob=new Blob([r.data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='balance-general.xlsx'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);}catch(e){setError('No se pudo exportar BG XLSX');}}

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
          <div style={{ display:'flex', gap:8, marginBottom:8 }}>
            <input type="date" className="input" value={from} onChange={e=>setFrom(e.target.value)} />
            <input type="date" className="input" value={to} onChange={e=>setTo(e.target.value)} />
            <button className="btn" onClick={loadIS}>Calcular</button>
            <button className="btn" onClick={exportISPdf}>PDF</button>
            <button className="btn" onClick={exportISXlsx}>Excel</button>
          </div>
          {isr && (
            <div className="table-wrap">
              <table className="table">
                <tbody>
                  <tr><td>Ingresos</td><td className="text-right">C$ {Number(isr.revenue||0).toLocaleString()}</td></tr>
                  <tr><td>Costo de Ventas</td><td className="text-right">C$ {Number(isr.cogs||0).toLocaleString()}</td></tr>
                  <tr><td><strong>Utilidad Bruta</strong></td><td className="text-right"><strong>C$ {Number(isr.grossProfit||0).toLocaleString()}</strong></td></tr>
                  <tr><td>Gastos</td><td className="text-right">C$ {Number(isr.expenses||0).toLocaleString()}</td></tr>
                  <tr><td><strong>Utilidad Neta</strong></td><td className="text-right"><strong>C$ {Number(isr.netIncome||0).toLocaleString()}</strong></td></tr>
                </tbody>
              </table>
            </div>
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
                  <tr><th colSpan="2">Activos</th></tr>
                  <tr><td>Efectivo</td><td className="text-right">C$ {Number(bs.assets?.cash||0).toLocaleString()}</td></tr>
                  <tr><td>Cuentas por Cobrar</td><td className="text-right">C$ {Number(bs.assets?.receivables||0).toLocaleString()}</td></tr>
                  <tr><td>Inventario</td><td className="text-right">C$ {Number(bs.assets?.inventory||0).toLocaleString()}</td></tr>
                  <tr><td><strong>Total Activos</strong></td><td className="text-right"><strong>C$ {Number(bs.totals?.assets||0).toLocaleString()}</strong></td></tr>
                  <tr><th colSpan="2">Pasivos</th></tr>
                  <tr><td>Total Pasivos</td><td className="text-right">C$ {Number(bs.liabilities||0).toLocaleString()}</td></tr>
                  <tr><th colSpan="2">Patrimonio</th></tr>
                  <tr><td>Patrimonio</td><td className="text-right">C$ {Number(bs.equity||0).toLocaleString()}</td></tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default FinancialReportsPage;

