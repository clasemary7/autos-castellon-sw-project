import React, { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';

function useAuthHeader() {
  const token = localStorage.getItem('token');
  return useMemo(() => (token ? { Authorization: `Bearer ${token}` } : {}), [token]);
}

const JournalPage = () => {
  const headers = useAuthHeader();
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [items, setItems] = useState([]);
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [periodStatus, setPeriodStatus] = useState(null);
  const [periodYear, setPeriodYear] = useState(new Date().getFullYear());
  const [periodMonth, setPeriodMonth] = useState(new Date().getMonth() + 1);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (from) params.from = from;
      if (to) params.to = to;
      const res = await axios.get('/journal', { headers, params });
      setItems(res.data || []);
    } catch (e) {
      setError('No se pudieron cargar los asientos contables');
    } finally {
      setLoading(false);
    }
  }, [from, headers, to]);

  useEffect(() => { load(); }, [load]);

  const loadPeriodStatus = useCallback(async () => {
    try {
      const res = await axios.get('/fiscal-periods', { headers, params: { year: periodYear } });
      const row = (res.data || []).find((p) => Number(p.Month) === Number(periodMonth));
      setPeriodStatus(row || null);
    } catch (e) {
      setPeriodStatus(null);
    }
  }, [headers, periodMonth, periodYear]);

  useEffect(() => { loadPeriodStatus(); }, [loadPeriodStatus]);

  const openPeriod = async () => {
    try {
      await axios.post('/fiscal-periods/open', { year: periodYear, month: periodMonth }, { headers });
      await loadPeriodStatus();
    } catch (e) {
      setError('No se pudo abrir el periodo fiscal');
    }
  };

  const closePeriod = async () => {
    try {
      await axios.post('/fiscal-periods/close', { year: periodYear, month: periodMonth }, { headers });
      await loadPeriodStatus();
    } catch (e) {
      setError('No se pudo cerrar el periodo fiscal');
    }
  };

  const openDetail = async (id) => {
    try {
      const res = await axios.get(`/journal/${id}`, { headers });
      setDetail(res.data || null);
    } catch (e) {
      setError('No se pudo cargar el detalle del asiento');
    }
  };

  return (
    <div className="page-wrapper">
      <div className="page-header">
        <h2 style={{ margin: 0 }}>Contabilidad (Libro diario)</h2>
      </div>

      {error && <div style={{ color: 'red' }}>{error}</div>}

      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <input type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} />
        <button className="btn" onClick={load}>Actualizar</button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 12, alignItems: 'center' }}>
        <label>Periodo fiscal</label>
        <input
          type="number"
          className="input"
          style={{ width: 90 }}
          value={periodYear}
          onChange={(e) => setPeriodYear(Number(e.target.value))}
        />
        <select
          className="input"
          value={periodMonth}
          onChange={(e) => setPeriodMonth(Number(e.target.value))}
        >
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
            <option key={m} value={m}>{String(m).padStart(2, '0')}</option>
          ))}
        </select>
        <button className="btn" onClick={openPeriod}>Abrir periodo</button>
        <button className="btn" onClick={closePeriod}>Cerrar periodo</button>
        <span style={{ color: periodStatus?.Closed ? '#c62828' : '#2e7d32' }}>
          {periodStatus ? (periodStatus.Closed ? 'Cerrado' : 'Abierto') : 'No configurado'}
        </span>
      </div>

      {loading ? (
        <div>Cargando...</div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Concepto</th>
                <th className="text-right">Debe</th>
                <th className="text-right">Haber</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.map((row) => (
                <tr key={row.JournalId}>
                  <td>{(row.Fecha || '').slice(0, 10)}</td>
                  <td>{row.Concepto}</td>
                  <td className="text-right">{Number(row.TotalDebit || 0).toLocaleString()}</td>
                  <td className="text-right">{Number(row.TotalCredit || 0).toLocaleString()}</td>
                  <td>
                    <button className="btn" onClick={() => openDetail(row.JournalId)}>Ver detalle</button>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan="5">Sin asientos</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {detail && (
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
          onClick={() => setDetail(null)}
        >
          <div
            style={{ background: '#fff', borderRadius: 8, maxWidth: '900px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: 16 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <h3 style={{ margin: 0 }}>Asiento #{detail.header?.JournalId}</h3>
              <button className="btn" onClick={() => setDetail(null)}>Cerrar</button>
            </div>
            <div style={{ marginBottom: 8, color: '#555' }}>
              <div><strong>Fecha:</strong> {(detail.header?.Fecha || '').slice(0, 10)}</div>
              <div><strong>Concepto:</strong> {detail.header?.Concepto || '-'}</div>
              <div><strong>Documento:</strong> {detail.header?.SupportDocNumber || '-'}</div>
              <div><strong>Detalle:</strong> {detail.header?.SupportDocDescription || '-'}</div>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Cuenta</th>
                    <th>Nombre</th>
                    <th className="text-right">Debe</th>
                    <th className="text-right">Haber</th>
                    <th>Nota</th>
                  </tr>
                </thead>
                <tbody>
                  {(detail.lines || []).map((line) => (
                    <tr key={line.LineId}>
                      <td>{line.Code || line.AccountId}</td>
                      <td>{line.Name || '-'}</td>
                      <td className="text-right">{Number(line.Debit || 0).toLocaleString()}</td>
                      <td className="text-right">{Number(line.Credit || 0).toLocaleString()}</td>
                      <td>{line.Nota || ''}</td>
                    </tr>
                  ))}
                  {(!detail.lines || detail.lines.length === 0) && (
                    <tr>
                      <td colSpan="5">Sin lineas</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default JournalPage;
