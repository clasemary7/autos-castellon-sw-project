import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  CartesianGrid,
} from 'recharts';

function useAuthHeader() {
  const token = localStorage.getItem('token');
  return useMemo(() => (token ? { Authorization: `Bearer ${token}` } : {}), [token]);
}

const DashboardPage = ({ onBack, onLogout }) => {
  const headers = useAuthHeader();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [kpis, setKpis] = useState(null);
  const [insights, setInsights] = useState(null);
  const [trend, setTrend] = useState([]);
  const [segments, setSegments] = useState(null);
  const [salesByUser, setSalesByUser] = useState([]);
  const [salesUserFilter, setSalesUserFilter] = useState('');
  const [salesUserError, setSalesUserError] = useState('');
  const [profitability, setProfitability] = useState(null);
  const [inventoryStatus, setInventoryStatus] = useState([]);
  const [error, setError] = useState('');
  const [profitabilityBrand, setProfitabilityBrand] = useState('');
  const [profitabilityModel, setProfitabilityModel] = useState('');
  const [iaPred, setIaPred] = useState([]);
  const [iaRec, setIaRec] = useState('');
  const [iaLoading, setIaLoading] = useState(false);
  const [iaModalOpen, setIaModalOpen] = useState(false);
  const [iaRaw, setIaRaw] = useState(null);
  const [iaMetrics, setIaMetrics] = useState(null);

  const iaDrivers = useMemo(() => {
    if (!kpis) return [];
    const revenue = Number(kpis.revenue || 0);
    const gross = Number(kpis.grossProfit || 0);
    const expenses = Number(kpis.expenses || 0);
    const cash = Number(kpis.cashFlow || 0);
    const daysInv = Number(kpis.avgDaysInInventory || 0);
    const grossPct = revenue > 0 ? (gross / revenue) * 100 : 0;
    const expPct = revenue > 0 ? (expenses / revenue) * 100 : 0;
    return [
      `Flujo de caja: C$ ${cash.toLocaleString()}`,
      `Margen bruto: ${grossPct.toFixed(1)}%`,
      `Gastos/Ingresos: ${expPct.toFixed(1)}%`,
      `Dias en inventario: ${daysInv ? daysInv.toFixed(0) : '-'}`,
    ];
  }, [kpis]);

  const renderIaMetrics = () => {
    if (!iaMetrics) return null;
    const rows = [];
    ['contado', 'credito'].forEach(tipo => {
      const ing = iaMetrics?.[tipo]?.ingresos;
      const ven = iaMetrics?.[tipo]?.ventas;
      if (ing || ven) {
        rows.push(
          <tr key={`${tipo}-ing`}>
            <td style={{ padding:'4px' }}>{`Ingresos ${tipo}`}</td>
            <td style={{ padding:'4px', textAlign:'right' }}>{ing ? ing.MAE?.toFixed(1) : '-'}</td>
            <td style={{ padding:'4px', textAlign:'right' }}>{ing && Number.isFinite(ing.R2) ? ing.R2.toFixed(2) : 'NaN'}</td>
          </tr>
        );
        rows.push(
          <tr key={`${tipo}-ven`}>
            <td style={{ padding:'4px' }}>{`Ventas ${tipo}`}</td>
            <td style={{ padding:'4px', textAlign:'right' }}>{ven ? ven.MAE?.toFixed(1) : '-'}</td>
            <td style={{ padding:'4px', textAlign:'right' }}>{ven && Number.isFinite(ven.R2) ? ven.R2.toFixed(2) : 'NaN'}</td>
          </tr>
        );
      }
    });
    if (!rows.length) return null;
    return (
      <div style={{ marginTop:12 }}>
        <strong>Desempeño del modelo (MAE / R2)</strong>
        <table style={{ width:'100%', marginTop:6, borderCollapse:'collapse' }}>
          <thead>
            <tr>
              <th style={{ textAlign:'left', padding:'4px' }}>Serie</th>
              <th style={{ textAlign:'right', padding:'4px' }}>MAE</th>
              <th style={{ textAlign:'right', padding:'4px' }}>R2</th>
            </tr>
          </thead>
          <tbody>{rows}</tbody>
        </table>
      </div>
    );
  };

  const trendFormatter = useMemo(() => new Intl.DateTimeFormat('es', { month: 'short', year: 'numeric' }), []);
  const currencyFormatter = (value) => `C$ ${Number(value || 0).toLocaleString()}`;
  const percentFormatter = (value) => (value == null ? '-' : `${(value * 100).toFixed(1)}%`);
  const inventoryColors = {
    DISPONIBLE: '#1976d2',
    VENDIDO: '#2e7d32',
    RESERVADO: '#f9a825',
  };
  const getInventoryColor = (status) => inventoryColors[String(status || '').toUpperCase()] || '#607d8b';

  const barData = useMemo(() => {
    if (!kpis) return [];
    return [
      { name: 'Ingresos', value: Number(kpis.revenue || 0), fill: '#1976d2' },
      { name: 'COGS', value: Number(kpis.cogs || 0), fill: '#f57c00' },
      { name: 'Gastos', value: Number(kpis.expenses || 0), fill: '#c2185b' },
      { name: 'Utilidad Neta', value: Number(kpis.netIncome || 0), fill: '#2e7d32' },
    ];
  }, [kpis]);

  const pieData = useMemo(() => {
    if (!kpis) return [];
    const revenue = Number(kpis.revenue || 0);
    const expenses = Number(kpis.expenses || 0);
    const cogs = Number(kpis.cogs || 0);
    const grossProfit = Number(kpis.grossProfit || 0);
    const net = Number(kpis.netIncome || 0);
    const other = Math.max(grossProfit - net, 0);
    return [
      { name: 'COGS', value: cogs > 0 ? cogs : 0, color: '#ff9800' },
      { name: 'Gastos', value: expenses > 0 ? expenses : 0, color: '#c62828' },
      { name: 'Utilidad Neta', value: net > 0 ? net : 0, color: '#2e7d32' },
      { name: 'Otros', value: other > 0 ? other : 0, color: '#6d4c41' },
      { name: 'Ingresos restantes', value: Math.max(revenue - cogs - expenses - other, 0), color: '#1565c0' },
    ].filter(item => item.value > 0);
  }, [kpis]);

  const trendChartData = useMemo(() => {
    if (!trend?.length) return [];
    return trend.map(row => {
      const d = new Date(row.month);
      const label = Number.isNaN(d.getTime()) ? row.label : trendFormatter.format(d);
      return {
        ...row,
        displayLabel: label,
      };
    });
  }, [trend, trendFormatter]);

  const inventoryBarData = useMemo(() => {
    if (!inventoryStatus || !inventoryStatus.length) return [];
    const acc = { name: 'Inventario' };
    inventoryStatus.forEach(item => {
      acc[item.name] = Number(item.count || 0);
    });
    return [acc];
  }, [inventoryStatus]);

  const inventoryKeys = useMemo(() => {
    if (!inventoryStatus) return [];
    const seen = new Set();
    const list = [];
    inventoryStatus.forEach(item => {
      if (!seen.has(item.name)) {
        seen.add(item.name);
        list.push(item.name);
      }
    });
    return list;
  }, [inventoryStatus]);

  const topSellers = useMemo(() => (segments?.sellers || []).slice(0, 5), [segments]);
  const saleTypeCards = segments?.saleTypes || [];
  const comparatives = insights?.comparatives || [];
  const recommendations = insights?.recommendations || [];
  const filteredSalesByUser = useMemo(() => {
    const term = salesUserFilter.trim().toLowerCase();
    if (!term) return salesByUser;
    return salesByUser.filter((row) => String(row.name || '').toLowerCase().includes(term));
  }, [salesByUser, salesUserFilter]);

  const profitabilityRows = useMemo(() => profitability?.rows || [], [profitability]);

  const profitabilityBrandOptions = useMemo(() => profitability?.brands || [], [profitability]);

  const profitabilityModelOptions = useMemo(() => {
    const uniqueModels = new Set();
    profitabilityRows.forEach((row) => {
      if (profitabilityBrand && row.brand !== profitabilityBrand) return;
      if (row.model) uniqueModels.add(row.model);
    });
    return Array.from(uniqueModels).sort((a, b) => a.localeCompare(b));
  }, [profitabilityRows, profitabilityBrand]);

  const filteredProfitabilityRows = useMemo(() => {
    return profitabilityRows.filter((row) => {
      if (profitabilityBrand && row.brand !== profitabilityBrand) return false;
      if (profitabilityModel && row.model !== profitabilityModel) return false;
      return true;
    });
  }, [profitabilityRows, profitabilityBrand, profitabilityModel]);

  const profitabilitySummary = useMemo(() => {
    const totals = filteredProfitabilityRows.reduce((acc, row) => {
      acc.sales += Number(row.salePrice || 0);
      acc.cost += Number(row.baseCost || 0);
      acc.expenses += Number(row.expenses || 0);
      acc.profit += Number(row.profit || 0);
      return acc;
    }, { sales: 0, cost: 0, expenses: 0, profit: 0 });
    totals.count = filteredProfitabilityRows.length;
    totals.marginPct = totals.sales > 0 ? totals.profit / totals.sales : null;
    return totals;
  }, [filteredProfitabilityRows]);

  const profitabilityInsufficientData = useMemo(() => {
    if (!profitabilityBrand && !profitabilityModel) return '';
    if (filteredProfitabilityRows.length >= 2) return '';
    return 'Hay datos insuficientes para calcular un margen.';
  }, [filteredProfitabilityRows.length, profitabilityBrand, profitabilityModel]);

  const topBrandsBySales = useMemo(() => {
    const map = new Map();
    filteredProfitabilityRows.forEach((row) => {
      const key = row.brand || 'Sin marca';
      const current = map.get(key) || { name: key, count: 0, total: 0 };
      current.count += 1;
      current.total += Number(row.salePrice || 0);
      map.set(key, current);
    });
    return Array.from(map.values())
      .sort((a, b) => (b.count - a.count) || (b.total - a.total) || a.name.localeCompare(b.name))
      .slice(0, 5);
  }, [filteredProfitabilityRows]);

  const topModelsBySales = useMemo(() => {
    const map = new Map();
    filteredProfitabilityRows.forEach((row) => {
      const key = row.model || 'Sin modelo';
      const current = map.get(key) || { name: key, count: 0, total: 0 };
      current.count += 1;
      current.total += Number(row.salePrice || 0);
      map.set(key, current);
    });
    return Array.from(map.values())
      .sort((a, b) => (b.count - a.count) || (b.total - a.total) || a.name.localeCompare(b.name))
      .slice(0, 5);
  }, [filteredProfitabilityRows]);

  const load = useCallback(async () => {
    setError('');
    try {
      const params = {};
      if (from) params.from = from;
      if (to) params.to = to;
      const [kpiRes, insightRes, trendRes, segmentRes, salesByUserRes, profitabilityRes, inventoryRes] = await Promise.all([
        axios.get('/dashboard/kpis', { headers, params }),
        axios.get('/dashboard/insights', { headers, params }),
        axios.get('/dashboard/trends', { headers, params }),
        axios.get('/dashboard/segments', { headers, params }),
        axios.get('/dashboard/sales-by-user', { headers, params }),
        axios.get('/dashboard/profitability', { headers, params }),
        axios.get('/dashboard/inventory-status', { headers, params }),
      ]);
      setKpis(kpiRes.data);
      setInsights(insightRes.data);
      setTrend(trendRes.data?.rows || []);
      setSegments(segmentRes.data || null);
      setSalesByUser(salesByUserRes.data?.rows || []);
      setProfitability(profitabilityRes.data || null);
      setInventoryStatus(inventoryRes.data?.items || []);
    } catch (e) {
      setError('No se pudieron cargar los datos del dashboard');
    }
  }, [from, to, headers]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    const term = salesUserFilter.trim();
    if (!term) {
      setSalesUserError('');
      return;
    }
    if (!filteredSalesByUser.length) {
      setSalesUserError('El usuario ingresado no existe.');
      return;
    }
    setSalesUserError('');
  }, [salesUserFilter, filteredSalesByUser.length]);

  useEffect(() => {
    if (profitabilityBrand && !profitabilityBrandOptions.includes(profitabilityBrand)) {
      setProfitabilityBrand('');
    }
  }, [profitabilityBrand, profitabilityBrandOptions]);

  useEffect(() => {
    if (profitabilityModel && !profitabilityModelOptions.includes(profitabilityModel)) {
      setProfitabilityModel('');
    }
  }, [profitabilityModel, profitabilityModelOptions]);

  useEffect(() => {
    // Log para verificar que el estado se actualiza
    console.log('Estado iaPred actualizado:', iaPred);
  }, [iaPred]);

  async function runIA() {
    if (!kpis) { setError('Primero carga los KPIs para enviar a IA'); return; }
    setIaLoading(true); setError('');
    try {
      const iaBase = process.env.REACT_APP_IA_BASE || process.env.REACT_APP_API_URL || '';
      const predRes = await axios.post(`${iaBase}/regression/train_and_predict`, { n_months: 6 });
      let predictions = Array.isArray(predRes.data?.predictions) ? predRes.data.predictions : [];
      if (!predictions.length && typeof predRes.data === 'string') {
        try {
          const cleaned = predRes.data.replace(/\bNaN\b/g, 'null');
          const parsed = JSON.parse(cleaned);
          if (Array.isArray(parsed?.predictions)) {
            predictions = parsed.predictions;
          }
        } catch (err) {
          console.warn('No se pudo parsear respuesta IA como JSON', err);
        }
      }
      setIaPred(predictions.slice());
      setIaRaw(predRes.data);
      setIaMetrics(predRes.data?.training_results || null);
      const recRes = await axios.post(`${iaBase}/recommendations`, { metrics: kpis });
      setIaRec(recRes.data?.recommendation || '');
      setIaModalOpen(true);
    } catch (e) {
      console.error('Error IA', e);
      setError('No se pudo obtener predicciones/recomendacion IA (verifique servicio IA)');
    } finally {
      setIaLoading(false);
    }
  }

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
        <button className="btn" onClick={runIA} disabled={iaLoading}>
          {iaLoading ? 'Calculando IA...' : 'Calcular IA'}
        </button>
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
      {kpis && (
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(280px, 1fr))', gap:16, marginTop:16 }}>
          <div className="menu-item" style={{ minHeight:300 }}>
            <strong style={{ display:'block', marginBottom:8 }}>Barras comparativas</strong>
            <div style={{ width:'100%', height:240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top:10, right:10, bottom:5, left:0 }}>
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip formatter={(value) => `C$ ${Number(value).toLocaleString()}`} />
                  <Legend />
                  <Bar dataKey="value" name="Monto">
                    {barData.map((entry, index) => (
                      <Cell key={`bar-${entry.name}-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="menu-item" style={{ minHeight:300 }}>
            <strong style={{ display:'block', marginBottom:8 }}>Distribuci&oacute;n resultados</strong>
            <div style={{ width:'100%', height:240 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData.length ? pieData : [{ name: 'Sin datos', value: 1, color: '#b0bec5' }]}
                    dataKey="value"
                    nameKey="name"
                    outerRadius={80}
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {(pieData.length ? pieData : [{ color: '#b0bec5' }]).map((entry, idx) => (
                      <Cell key={`pie-${entry.name || 'void'}-${idx}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value, name) => [`C$ ${Number(value).toLocaleString()}`, name]} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {trendChartData.length > 0 && (
        <div className="menu-item" style={{ marginTop:16 }}>
          <strong style={{ display:'block', marginBottom:8 }}>Tendencia mensual (Ingresos vs Gastos vs Utilidad)</strong>
          <div style={{ width:'100%', height:280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trendChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="displayLabel" />
                <YAxis />
                <Tooltip formatter={(value, name) => [currencyFormatter(value), name]} />
                <Legend />
                <Line type="monotone" dataKey="revenue" name="Ingresos" stroke="#1976d2" strokeWidth={2} />
                <Line type="monotone" dataKey="expenses" name="Gastos" stroke="#c62828" strokeWidth={2} />
                <Line type="monotone" dataKey="netIncome" name="Utilidad neta" stroke="#2e7d32" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {inventoryBarData.length > 0 && (
        <div className="menu-item" style={{ marginTop:16 }}>
          <strong style={{ display:'block', marginBottom:8 }}>Estado del inventario</strong>
          <div style={{ width:'100%', height:260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={inventoryBarData}>
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <Tooltip formatter={(value) => Number(value).toLocaleString()} />
                <Legend />
                {inventoryKeys.map((key) => (
                  <Bar key={key} dataKey={key} stackId="inv" fill={getInventoryColor(key)} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {iaModalOpen && (
        <div style={{ position:'fixed', top:0, left:0, right:0, bottom:0, background:'rgba(0,0,0,0.4)', display:'flex', justifyContent:'center', alignItems:'center', zIndex:1000 }}>
          <div style={{ background:'#fff', padding:16, borderRadius:8, maxWidth:'700px', width:'90%', maxHeight:'80%', overflowY:'auto', textAlign:'left' }}>
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
              <strong>Resultados IA</strong>
              <button className="btn" onClick={()=>setIaModalOpen(false)}>Cerrar</button>
            </div>
            <div style={{ marginBottom:12 }}>
              <strong>Proyecciones</strong>
              {iaPred && iaPred.length > 0 ? (
                <table style={{ width:'100%', marginTop:8, borderCollapse:'collapse' }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign:'left', padding:'4px' }}>Mes</th>
                      <th style={{ textAlign:'right', padding:'4px' }}>Ingresos</th>
                      <th style={{ textAlign:'right', padding:'4px' }}>Ventas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {iaPred.map((p)=>(
                      <tr key={p.month}>
                        <td style={{ padding:'4px' }}>{p.month}</td>
                        <td style={{ padding:'4px', textAlign:'right' }}>{currencyFormatter(p.pred_ingresos)}</td>
                        <td style={{ padding:'4px', textAlign:'right' }}>{Number(p.pred_ventas||0).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div style={{ marginTop:8 }}>
                  Sin predicciones IA.
                  {iaRaw ? (
                    <pre style={{ whiteSpace:'pre-wrap', background:'#f5f5f5', padding:8, marginTop:8, maxHeight:200, overflow:'auto' }}>
                      {typeof iaRaw === 'string' ? iaRaw : JSON.stringify(iaRaw, null, 2)}
                    </pre>
                  ) : null}
                </div>
              )}
              <div style={{ marginTop:10, fontSize:13, color:'#444' }}>
                <strong>Como se proyecta:</strong>
                <ul style={{ margin:'6px 0 0 16px', padding:0, listStyle:'disc' }}>
                  <li>Se entrena por tipo de venta (contado y credito) usando meses historicos de ventas.</li>
                  <li>Se consideran estacionalidad (mes del año), tendencia (promedios moviles 3/6 meses), precio promedio y volumen de ventas.</li>
                  <li>Si los datos estan casi planos, solo se muestra el primer mes para evitar cifras repetidas.</li>
                  <li>Se muestran maximo 6 meses; solo se listan meses donde cambian ingresos o ventas.</li>
                </ul>
              </div>
            </div>
            <div>
              <strong>Recomendacion</strong>
              <div style={{ marginTop:8 }}>{iaRec || 'Sin recomendacion IA.'}</div>
              {iaDrivers.length > 0 && (
                <div style={{ marginTop:8 }}>
                  <em>Factores evaluados:</em>
                  <ul style={{ paddingLeft:16, marginTop:4 }}>
                    {iaDrivers.map((d,i)=>(<li key={i}>{d}</li>))}
                  </ul>
                </div>
              )}
            </div>
            {renderIaMetrics()}
          </div>
        </div>
      )}

      {saleTypeCards.length > 0 && (
        <div style={{ marginTop:16 }}>
          <h3 style={{ marginTop:0, textAlign:'left' }}>Segmentaci&oacute;n por tipo de venta</h3>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(180px, 1fr))', gap:12 }}>
            {saleTypeCards.map((type) => (
              <div key={type.id || type.name} className="menu-item" style={{ textAlign:'left' }}>
                <strong>{type.name}</strong>
                <div>Ventas: {Number(type.count || 0).toLocaleString()}</div>
                <div>Ingresos: {currencyFormatter(type.total)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {topSellers.length > 0 && (
        <div style={{ marginTop:16 }}>
          <h3 style={{ marginTop:0, textAlign:'left' }}>Top vendedores</h3>
          <div className="menu-item">
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead>
                <tr>
                  <th style={{ textAlign:'left', padding:'4px 8px' }}>Vendedor</th>
                  <th style={{ textAlign:'right', padding:'4px 8px' }}>Ventas</th>
                  <th style={{ textAlign:'right', padding:'4px 8px' }}>Ingresos</th>
                </tr>
              </thead>
              <tbody>
                {topSellers.map((seller) => (
                  <tr key={seller.id || seller.name}>
                    <td style={{ padding:'4px 8px' }}>{seller.name}</td>
                    <td style={{ padding:'4px 8px', textAlign:'right' }}>{Number(seller.count || 0).toLocaleString()}</td>
                    <td style={{ padding:'4px 8px', textAlign:'right' }}>{currencyFormatter(seller.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div style={{ marginTop:16, textAlign:'left' }}>
        <h3 style={{ marginTop:0 }}>Vehículos vendidos por usuario</h3>
        {salesUserError && <div style={{ color:'red', marginBottom:8 }}>{salesUserError}</div>}
        <div style={{ display:'flex', gap:8, marginBottom:12, flexWrap:'wrap' }}>
          <input
            type="text"
            className="input"
            value={salesUserFilter}
            onChange={(e) => setSalesUserFilter(e.target.value)}
            placeholder="Buscar usuario"
            list="dashboard-sales-users"
          />
          <datalist id="dashboard-sales-users">
            {salesByUser.map((row) => (
              <option key={row.id || row.name} value={row.name} />
            ))}
          </datalist>
          {salesUserFilter && (
            <button className="btn btn-secondary" onClick={() => setSalesUserFilter('')}>
              Limpiar
            </button>
          )}
        </div>
        <div className="menu-item">
          <table style={{ width:'100%', borderCollapse:'collapse' }}>
            <thead>
              <tr>
                <th style={{ textAlign:'left', padding:'4px 8px' }}>Usuario</th>
                <th style={{ textAlign:'left', padding:'4px 8px' }}>Rol</th>
                <th style={{ textAlign:'right', padding:'4px 8px' }}>Vehículos vendidos</th>
                <th style={{ textAlign:'right', padding:'4px 8px' }}>Ingresos</th>
              </tr>
            </thead>
            <tbody>
              {filteredSalesByUser.length ? filteredSalesByUser.map((row) => (
                <tr key={row.id || row.name}>
                  <td style={{ padding:'4px 8px' }}>{row.name || 'Sin usuario'}</td>
                  <td style={{ padding:'4px 8px' }}>{row.role || '-'}</td>
                  <td style={{ padding:'4px 8px', textAlign:'right' }}>{Number(row.count || 0).toLocaleString()}</td>
                  <td style={{ padding:'4px 8px', textAlign:'right' }}>{currencyFormatter(row.total)}</td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={4} style={{ padding:'8px' }}>
                    {salesUserFilter.trim() ? 'Sin coincidencias.' : 'No hay datos de ventas por usuario.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {(profitabilityRows.length > 0 || profitabilityBrandOptions.length > 0) && (
        <div style={{ marginTop:16, textAlign:'left' }}>
          <h3 style={{ marginTop:0 }}>Margen por vehículo vendido</h3>
          {profitabilityInsufficientData && (
            <div style={{ color:'red', marginBottom:8 }}>{profitabilityInsufficientData}</div>
          )}
          <div style={{ display:'flex', gap:8, marginBottom:12, flexWrap:'wrap' }}>
            <select className="input" value={profitabilityBrand} onChange={e=>setProfitabilityBrand(e.target.value)}>
              <option value="">Todas las marcas</option>
              {profitabilityBrandOptions.map((brand) => (
                <option key={brand} value={brand}>{brand}</option>
              ))}
            </select>
            <select className="input" value={profitabilityModel} onChange={e=>setProfitabilityModel(e.target.value)}>
              <option value="">Todos los modelos</option>
              {profitabilityModelOptions.map((model) => (
                <option key={model} value={model}>{model}</option>
              ))}
            </select>
            {(profitabilityBrand || profitabilityModel) && (
              <button className="btn btn-secondary" onClick={() => { setProfitabilityBrand(''); setProfitabilityModel(''); }}>
                Limpiar filtros
              </button>
            )}
          </div>

          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(180px, 1fr))', gap:12 }}>
            <div className="menu-item"><strong>Vehículos vendidos</strong><div>{profitabilitySummary.count}</div></div>
            <div className="menu-item"><strong>Ventas totales</strong><div>{currencyFormatter(profitabilitySummary.sales)}</div></div>
            <div className="menu-item"><strong>Costo base</strong><div>{currencyFormatter(profitabilitySummary.cost)}</div></div>
            <div className="menu-item"><strong>Gastos asociados</strong><div>{currencyFormatter(profitabilitySummary.expenses)}</div></div>
            <div className="menu-item"><strong>Ganancia general</strong><div>{currencyFormatter(profitabilitySummary.profit)}</div></div>
            <div className="menu-item"><strong>Margen general</strong><div>{profitabilityInsufficientData ? '-' : percentFormatter(profitabilitySummary.marginPct)}</div></div>
          </div>

          <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(260px, 1fr))', gap:16, marginTop:16 }}>
            <div className="menu-item">
              <strong style={{ display:'block', marginBottom:8 }}>Marcas más vendidas</strong>
              {topBrandsBySales.length ? (
                <table style={{ width:'100%', borderCollapse:'collapse' }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign:'left', padding:'4px 8px' }}>Marca</th>
                      <th style={{ textAlign:'right', padding:'4px 8px' }}>Ventas</th>
                      <th style={{ textAlign:'right', padding:'4px 8px' }}>Ingresos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topBrandsBySales.map((item) => (
                      <tr key={item.name}>
                        <td style={{ padding:'4px 8px' }}>{item.name}</td>
                        <td style={{ padding:'4px 8px', textAlign:'right' }}>{item.count}</td>
                        <td style={{ padding:'4px 8px', textAlign:'right' }}>{currencyFormatter(item.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <div>No hay ventas para el filtro actual.</div>}
            </div>
            <div className="menu-item">
              <strong style={{ display:'block', marginBottom:8 }}>Modelos más vendidos</strong>
              {topModelsBySales.length ? (
                <table style={{ width:'100%', borderCollapse:'collapse' }}>
                  <thead>
                    <tr>
                      <th style={{ textAlign:'left', padding:'4px 8px' }}>Modelo</th>
                      <th style={{ textAlign:'right', padding:'4px 8px' }}>Ventas</th>
                      <th style={{ textAlign:'right', padding:'4px 8px' }}>Ingresos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topModelsBySales.map((item) => (
                      <tr key={item.name}>
                        <td style={{ padding:'4px 8px' }}>{item.name}</td>
                        <td style={{ padding:'4px 8px', textAlign:'right' }}>{item.count}</td>
                        <td style={{ padding:'4px 8px', textAlign:'right' }}>{currencyFormatter(item.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <div>No hay ventas para el filtro actual.</div>}
            </div>
          </div>

          <div className="menu-item" style={{ marginTop:16 }}>
            <strong style={{ display:'block', marginBottom:8 }}>Detalle de rentabilidad por vehículo</strong>
            {filteredProfitabilityRows.length ? (
              <table style={{ width:'100%', borderCollapse:'collapse' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign:'left', padding:'4px 8px' }}>Fecha</th>
                    <th style={{ textAlign:'left', padding:'4px 8px' }}>Vehículo</th>
                    <th style={{ textAlign:'right', padding:'4px 8px' }}>Venta</th>
                    <th style={{ textAlign:'right', padding:'4px 8px' }}>Costo</th>
                    <th style={{ textAlign:'right', padding:'4px 8px' }}>Gastos</th>
                    <th style={{ textAlign:'right', padding:'4px 8px' }}>Ganancia</th>
                    <th style={{ textAlign:'right', padding:'4px 8px' }}>Margen</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProfitabilityRows.map((row) => (
                    <tr key={row.saleId}>
                      <td style={{ padding:'4px 8px' }}>{String(row.saleDate || '').slice(0, 10)}</td>
                      <td style={{ padding:'4px 8px' }}>
                        <div>{[row.brand, row.model].filter(Boolean).join(' ') || 'Vehículo sin nombre'}</div>
                        <div style={{ fontSize:12, color:'#666' }}>
                          {[row.plate, row.numeroChasis || row.vin, row.numeroMotor].filter(Boolean).join(' | ')}
                        </div>
                      </td>
                      <td style={{ padding:'4px 8px', textAlign:'right' }}>{currencyFormatter(row.salePrice)}</td>
                      <td style={{ padding:'4px 8px', textAlign:'right' }}>{currencyFormatter(row.baseCost)}</td>
                      <td style={{ padding:'4px 8px', textAlign:'right' }}>{currencyFormatter(row.expenses)}</td>
                      <td style={{ padding:'4px 8px', textAlign:'right' }}>{currencyFormatter(row.profit)}</td>
                      <td style={{ padding:'4px 8px', textAlign:'right' }}>{percentFormatter(row.marginPct)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <div>No hay vehículos vendidos para el filtro actual.</div>}
          </div>
        </div>
      )}

      {comparatives.length > 0 && (
        <div className="menu-item" style={{ marginTop:16 }}>
          <strong>Comparativo vs. periodo anterior</strong>
          <table style={{ width:'100%', borderCollapse:'collapse', marginTop:8 }}>
            <thead>
              <tr>
                <th style={{ textAlign:'left', padding:'4px 8px' }}>KPI</th>
                <th style={{ textAlign:'right', padding:'4px 8px' }}>Actual</th>
                <th style={{ textAlign:'right', padding:'4px 8px' }}>Anterior</th>
                <th style={{ textAlign:'right', padding:'4px 8px' }}>% cambio</th>
              </tr>
            </thead>
            <tbody>
              {comparatives.map((item) => (
                <tr key={item.key}>
                  <td style={{ padding:'4px 8px' }}>{item.label}</td>
                  <td style={{ padding:'4px 8px', textAlign:'right' }}>{currencyFormatter(item.current)}</td>
                  <td style={{ padding:'4px 8px', textAlign:'right' }}>{item.previous == null ? '-' : currencyFormatter(item.previous)}</td>
                  <td style={{ padding:'4px 8px', textAlign:'right' }}>{percentFormatter(item.changePct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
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
      {recommendations.length > 0 && (
        <div style={{ textAlign:'left', marginTop: 16 }}>
          <h3>Recomendaciones</h3>
          <ul>
            {recommendations.map((r, idx) => (
              <li key={idx}>{r}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default DashboardPage;
