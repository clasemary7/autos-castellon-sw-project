import React, { useEffect, useState } from 'react';
import axios from 'axios';

function useAuthHeader() {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const DashboardPage = ({ onBack, onLogout }) => {
  const headers = useAuthHeader();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [kpis, setKpis] = useState(null);
  const [insights, setInsights] = useState(null);
  const [error, setError] = useState('');

  async function load() {
    setError('');
    try {
      const params = {};
      if (from) params.from = from;
      if (to) params.to = to;
      const res = await axios.get('/dashboard/kpis', { headers, params });
      setKpis(res.data);
      const ins = await axios.get('/dashboard/insights', { headers, params });
      setInsights(ins.data);
    } catch (e) {
      setError('No se pudieron cargar KPIs');
    }
  }

  useEffect(() => { load(); }, []);

  return (
    <div className="page-wrapper">
      <div className="page-header">
        {/*<button className="link-button" onClick={onBack}>← Menú</button>*/}
        <h2 style={{ margin: 0 }}>Dashboard</h2>
        {/*<button className="link-button" onClick={onLogout}>Cerrar sesión</button>*/}
      </div>

      <div style={{ display:'flex', gap:8, marginBottom:12 }}>
        <input type="date" className="input" value={from} onChange={e=>setFrom(e.target.value)} />
        <input type="date" className="input" value={to} onChange={e=>setTo(e.target.value)} />
        <button className="btn" onClick={load}>Actualizar</button>
      </div>

      {error && <div style={{ color:'red' }}>{error}</div>}
      {kpis && (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:12, textAlign:'left' }}>
          <div className="menu-item"><strong>Ingresos (ventas)</strong><div>C$ {Number(kpis.revenue||0).toLocaleString()}</div></div>
          <div className="menu-item"><strong>COGS</strong><div>C$ {Number(kpis.cogs||0).toLocaleString()}</div></div>
          <div className="menu-item"><strong>Utilidad Bruta</strong><div>C$ {Number(kpis.grossProfit||0).toLocaleString()}</div></div>
          <div className="menu-item"><strong>Gastos</strong><div>C$ {Number(kpis.expenses||0).toLocaleString()}</div></div>
          <div className="menu-item"><strong>Utilidad Neta</strong><div>C$ {Number(kpis.netIncome||0).toLocaleString()}</div></div>
          <div className="menu-item"><strong>Vehículos Vendidos</strong><div>{kpis.vehiclesSold}</div></div>
          <div className="menu-item"><strong>Prom. Días en Inventario</strong><div>{kpis.avgDaysInInventory ? kpis.avgDaysInInventory.toFixed(1): '-'}</div></div>
          <div className="menu-item"><strong>Flujo de Caja</strong><div>C$ {Number(kpis.cashFlow||0).toLocaleString()}</div></div>
        </div>
      )}
      {kpis && (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:12, marginTop:12 }}>
          {(() => {
            const gm = (kpis.grossProfit||0) / (kpis.revenue||1);
            const color = gm >= 0.25 ? '#2e7d32' : (gm >= 0.15 ? '#f9a825' : '#c62828');
            return <div className="menu-item" style={{ borderLeft:`6px solid ${color}`}}>
              <strong>Margen Bruto %</strong>
              <div>{(gm*100).toFixed(1)}%</div>
            </div>;
          })()}
          {(() => {
            const expRatio = (kpis.expenses||0) / (kpis.revenue||1);
            const color = expRatio <= 0.2 ? '#2e7d32' : (expRatio <= 0.3 ? '#f9a825' : '#c62828');
            return <div className="menu-item" style={{ borderLeft:`6px solid ${color}`}}>
              <strong>Gastos/Ingresos %</strong>
              <div>{(expRatio*100).toFixed(1)}%</div>
            </div>;
          })()}
          {(() => {
            const days = Number(kpis.avgDaysInInventory||0);
            const color = days <= 60 ? '#2e7d32' : (days <= 90 ? '#f9a825' : '#c62828');
            return <div className="menu-item" style={{ borderLeft:`6px solid ${color}`}}>
              <strong>Días en Inventario</strong>
              <div>{days ? days.toFixed(0) : '-'}</div>
            </div>;
          })()}
        </div>
      )}

      <div style={{ marginTop: 12 }}>
        <button className="btn" onClick={async ()=>{
          try{
            const params={}; if(from) params.from=from; if(to) params.to=to;
            const res=await axios.get('/dashboard/kpis/xlsx',{headers,params,responseType:'blob'});
            const blob=new Blob([res.data],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
            const url=window.URL.createObjectURL(blob); const a=document.createElement('a');
            a.href=url; a.download='dashboard-kpis.xlsx'; document.body.appendChild(a); a.click(); a.remove(); window.URL.revokeObjectURL(url);
          }catch(e){ setError('No se pudo exportar Excel de KPIs'); }
        }}>Exportar KPIs (Excel)</button>
      </div>
      {insights && insights.recommendations && (
        <div style={{ textAlign:'left', marginTop: 16 }}>
          <h3>Recomendaciones</h3>
          <ul>
            {insights.recommendations.map((r, idx) => (
              <li key={idx}>{r}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default DashboardPage;
