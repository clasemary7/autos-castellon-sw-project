import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';

function useAuthHeader() {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const emptyHeader = {
  Fecha: new Date().toISOString().slice(0, 10),
  Concepto: '',
};

const JournalPage = ({ onBack, onLogout }) => {
  const headers = useAuthHeader();
  const [accounts, setAccounts] = useState([]);
  const [list, setList] = useState([]);
  const [detail, setDetail] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [hdr, setHdr] = useState(emptyHeader);
  const [lines, setLines] = useState([{ AccountId: '', Debit: 0, Credit: 0, Nota: '' }]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadAll() {
    setLoading(true); setError('');
    try {
      const [acc, rows] = await Promise.all([
        axios.get('/journal/accounts', { headers }),
        axios.get('/journal', { headers }),
      ]);
      setAccounts(acc.data || []);
      setList(rows.data || []);
    } catch (e) { setError('No se pudieron cargar asientos'); }
    setLoading(false);
  }

  useEffect(() => { loadAll(); }, []);

  async function loadDetail(id) {
    setSelectedId(id);
    try {
      const res = await axios.get(`/journal/${id}`, { headers });
      setDetail(res.data || []);
    } catch (e) { setError('No se pudo cargar detalle'); }
  }

  function onHdrChange(e) {
    const { name, value } = e.target;
    setHdr((h) => ({ ...h, [name]: value }));
  }

  function toNumberLocaleAware(v){
    if (typeof v === 'number') return v;
    const s = String(v ?? '').trim();
    if (s === '') return 0;
    const normalized = s.replace(/\s/g,'').replace(/\./g,'').replace(/,/g,'.');
    const n = Number(normalized);
    return Number.isFinite(n) ? n : 0;
  }

  function updateLine(idx, field, value) {
    setLines((arr) => arr.map((l, i) => {
      if (i !== idx) return l;
      if (field === 'Debit' || field === 'Credit') return { ...l, [field]: toNumberLocaleAware(value) };
      return { ...l, [field]: value };
    }));
  }

  function addLine() { setLines((arr) => [...arr, { AccountId: '', Debit: 0, Credit: 0, Nota: '' }]); }
  function removeLine(i) { setLines((arr) => arr.filter((_, idx) => idx !== i)); }

  const totals = useMemo(() => {
    const d = lines.reduce((s, x) => s + Number(x.Debit || 0), 0);
    const c = lines.reduce((s, x) => s + Number(x.Credit || 0), 0);
    return { d: Number(d.toFixed(2)), c: Number(c.toFixed(2)), diff: Number((d - c).toFixed(2)) };
  }, [lines]);

  const whyDisabled = useMemo(() => {
    if (!hdr.Fecha || !hdr.Concepto) return 'Complete Fecha y Concepto';
    if (lines.length < 2) return 'Agregue al menos dos líneas';
    if (!lines.every(l => l.AccountId)) return 'Seleccione las cuentas';
    if (!lines.every(l => Number(l.Debit||0) > 0 || Number(l.Credit||0) > 0)) return 'Indique débito/crédito en cada línea';
    if (totals.diff !== 0) return 'El asiento no está balanceado';
    return '';
  }, [hdr, lines, totals]);
  const canSave = whyDisabled === '';

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      const body = {
        Fecha: hdr.Fecha,
        Concepto: hdr.Concepto,
        lines: lines.map(l => ({
          AccountId: Number(l.AccountId),
          Debit: Number(l.Debit || 0),
          Credit: Number(l.Credit || 0),
          Nota: l.Nota || null,
        })),
      };
      await axios.post('/journal', body, { headers });
      setHdr(emptyHeader);
      setLines([{ AccountId: '', Debit: 0, Credit: 0, Nota: '' }]);
      await loadAll();
    } catch (e) { setError(e.response?.data?.message || 'No se pudo crear el asiento'); }
  }

  const acctName = (id) => {
    const a = accounts.find(x => Number(x.AccountId) === Number(id));
    return a ? `${a.Code} - ${a.Name}` : '';
  };

  return (
    <div className="page-container">
      <div className="page-header">
        {/*<button className="link-button" onClick={onBack}>← Menú</button>*/}
        <h2 style={{ margin: '0 12px' }}>Asientos</h2>
        {/*<button className="link-button" onClick={onLogout}>Cerrar sesión</button>*/}
        <button className="btn danger" onClick={onLogout}>Cerrar sesión</button>
      </div>
      {error && <div className="error">{error}</div>}
      {loading ? (
        <div>Cargando…</div>
      ) : (
        <div className="page-body" style={{ display: 'flex', gap: 16 }}>
          <div style={{ flex: 1 }}>
            <h3>Nuevo Asiento</h3>
            <form onSubmit={onSubmit}>
              <div>
                <label>Fecha</label>
                <input type="date" name="Fecha" className="input" value={hdr.Fecha} onChange={onHdrChange} />
              </div>
              <div>
                <label>Concepto</label>
                <input name="Concepto" className="input" value={hdr.Concepto} onChange={onHdrChange} />
              </div>
              <div style={{ marginTop: 10 }}>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Cuenta</th>
                        <th className="text-right">Débito</th>
                        <th className="text-right">Crédito</th>
                        <th>Nota</th>
                        <th></th>
                      </tr>
                    </thead>
                    <tbody>
                      {lines.map((l, i) => (
                        <tr key={i}>
                          <td style={{ minWidth: 260 }}>
                            <select className="input" value={l.AccountId} onChange={(e) => updateLine(i, 'AccountId', e.target.value)}>
                              <option value="">Seleccione</option>
                              {accounts.map(a => (
                                <option key={a.AccountId} value={a.AccountId}>{a.Code} - {a.Name}</option>
                              ))}
                            </select>
                          </td>
                          <td className="text-right" style={{ width: 110 }}>
                            <input type="number" className="input" step="0.01" value={l.Debit} onChange={(e) => updateLine(i, 'Debit', e.target.value)} />
                          </td>
                          <td className="text-right" style={{ width: 110 }}>
                            <input type="number" className="input" step="0.01" value={l.Credit} onChange={(e) => updateLine(i, 'Credit', e.target.value)} />
                          </td>
                          <td>
                            <input className="input" value={l.Nota || ''} onChange={(e) => updateLine(i, 'Nota', e.target.value)} />
                          </td>
                          <td>
                            <button className="btn danger" type="button" onClick={() => removeLine(i)}>Eliminar</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td>
                          <button className="btn" type="button" onClick={addLine}>Agregar línea</button>
                        </td>
                        <td className="text-right"><strong>{totals.d.toFixed(2)}</strong></td>
                        <td className="text-right"><strong>{totals.c.toFixed(2)}</strong></td>
                        <td colSpan="2" className={totals.diff === 0 ? 'text-right' : 'text-right error'}>
                          Diferencia: {totals.diff.toFixed(2)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
              <div style={{ marginTop: 10 }}>
                <button className="btn primary" type="submit" disabled={!canSave}>Crear asiento</button>
                {!canSave && (
                  <div className="error" style={{ marginTop: 6 }}>{whyDisabled}</div>
                )}
              </div>
            </form>
          </div>
          <div style={{ flex: 1 }}>
            <h3>Asientos recientes</h3>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Concepto</th>
                    <th className="text-right">Débito</th>
                    <th className="text-right">Crédito</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map(r => (
                    <tr key={r.JournalId}>
                      <td>{(r.Fecha || '').slice(0,10)}</td>
                      <td>{r.Concepto}</td>
                      <td className="text-right">{Number(r.TotalDebit||0).toFixed(2)}</td>
                      <td className="text-right">{Number(r.TotalCredit||0).toFixed(2)}</td>
                      <td><button className="btn" onClick={() => loadDetail(r.JournalId)}>Ver</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {selectedId && (
              <div style={{ marginTop: 16 }}>
                <h4>Detalle asiento #{selectedId}</h4>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Cuenta</th>
                        <th className="text-right">Débito</th>
                        <th className="text-right">Crédito</th>
                        <th>Nota</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.map(l => (
                        <tr key={l.LineId}>
                          <td>{l.Code ? `${l.Code} - ${l.Name}` : acctName(l.AccountId)}</td>
                          <td className="text-right">{Number(l.Debit||0).toFixed(2)}</td>
                          <td className="text-right">{Number(l.Credit||0).toFixed(2)}</td>
                          <td>{l.Nota || ''}</td>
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

export default JournalPage;
