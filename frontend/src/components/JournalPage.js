import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';

function useAuthHeader() {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

const emptyHeader = {
  Fecha: new Date().toISOString().slice(0, 10),
  Concepto: '',
  SupportDocNumber: '',
  SupportDocDescription: '',
};

const JournalPage = ({ onBack, onLogout }) => {
  const headers = useAuthHeader();
  const [accounts, setAccounts] = useState([]);
  const [list, setList] = useState([]);
  const [detail, setDetail] = useState([]);
  const [detailHeader, setDetailHeader] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [hdr, setHdr] = useState(emptyHeader);
  const [lines, setLines] = useState([{ AccountId: '', Debit: 0, Credit: 0, Nota: '' }]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [newAccount, setNewAccount] = useState({ Code:'', Name:'', Type:'', Level:'DETALLE' });
  const [editingAccount, setEditingAccount] = useState(null); // AccountId being edited
  const [editingJournalId, setEditingJournalId] = useState(null);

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
      setDetail(res.data?.lines || []);
      setDetailHeader(res.data?.header || null);
    } catch (e) { setError('No se pudo cargar detalle'); }
  }

  async function onCreateAccount(e){
    e.preventDefault();
    setError('');
    try{
      if (editingAccount) {
        await axios.put(`/journal/accounts/${editingAccount}`, newAccount, { headers });
      } else {
        await axios.post('/journal/accounts', newAccount, { headers });
      }
      setNewAccount({ Code:'', Name:'', Type:'', Level:'DETALLE' });
      setEditingAccount(null);
      await loadAll();
    }catch(err){ setError(err.response?.data?.message || 'No se pudo crear la cuenta'); }
  }

  async function onDeleteAccount(id){
    if (!window.confirm('Desactivar esta cuenta?')) return;
    try{ await axios.delete(`/journal/accounts/${id}`, { headers }); await loadAll(); }
    catch(err){ setError(err.response?.data?.message || 'No se pudo eliminar la cuenta'); }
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
      if (field === 'Debit' || field === 'Credit') {
        if (value === '') return { ...l, [field]: '' };
        return { ...l, [field]: toNumberLocaleAware(value) };
      }
      return { ...l, [field]: value };
    }));
  }

  function clearLineAmount(idx, field) {
    setLines((arr) => arr.map((l, i) => {
      if (i !== idx) return l;
      return { ...l, [field]: l[field] === 0 ? '' : l[field] };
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
        SupportDocNumber: hdr.SupportDocNumber || null,
        SupportDocDescription: hdr.SupportDocDescription || null,
        lines: lines.map(l => ({
          AccountId: Number(l.AccountId),
          Debit: Number(l.Debit || 0),
          Credit: Number(l.Credit || 0),
          Nota: l.Nota || null,
        })),
      };
      if (editingJournalId) {
        await axios.put(`/journal/${editingJournalId}`, body, { headers });
      } else {
        await axios.post('/journal', body, { headers });
      }
      setHdr(emptyHeader);
      setLines([{ AccountId: '', Debit: 0, Credit: 0, Nota: '' }]);
      setEditingJournalId(null);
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
        {/*<button className="btn danger" onClick={onLogout}>Cerrar sesión</button>*/}
      </div>
      {error && <div className="error">{error}</div>}
      {loading ? (
        <div>Cargando…</div>
      ) : (
        <>
        <div className="page-body" style={{ display: 'flex', gap: 16 }}>
          <div style={{ flex: 1 }}>
            <h3>Nuevo Asiento</h3>
            <form onSubmit={onSubmit}>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(260px,1fr))', gap:12 }}>
                <div>
                  <label>Fecha</label>
                  <input type="date" name="Fecha" className="input" value={hdr.Fecha} onChange={onHdrChange} />
                </div>
                <div>
                  <label>Concepto</label>
                  <input name="Concepto" className="input" value={hdr.Concepto} onChange={onHdrChange} />
                </div>
                <div>
                  <label>N° doc. soporte</label>
                  <input name="SupportDocNumber" className="input" value={hdr.SupportDocNumber} onChange={onHdrChange} />
                </div>
                <div style={{ gridColumn: '1 / -1' }}>
                  <label>Descripcion doc. soporte</label>
                  <input name="SupportDocDescription" className="input" value={hdr.SupportDocDescription} onChange={onHdrChange} />
                </div>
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
                                <option key={a.AccountId} value={a.AccountId}>
                                  {a.Code} - {a.Name}{a.Level ? ` (${a.Level})` : ''}{a.Type ? ` [${a.Type}]` : ''}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="text-right" style={{ width: 140 }}>
                            <input
                              type="number"
                              className="input"
                              step="0.01"
                              value={l.Debit}
                              onChange={(e) => updateLine(i, 'Debit', e.target.value)}
                              onFocus={() => clearLineAmount(i, 'Debit')}
                            />
                          </td>
                          <td className="text-right" style={{ width: 140 }}>
                            <input
                              type="number"
                              className="input"
                              step="0.01"
                              value={l.Credit}
                              onChange={(e) => updateLine(i, 'Credit', e.target.value)}
                              onFocus={() => clearLineAmount(i, 'Credit')}
                            />
                          </td>
                          <td style={{ minWidth: 200 }}>
                            <input
                              className="input"
                              style={{ width: '100%' }}
                              value={l.Nota || ''}
                              onChange={(e) => updateLine(i, 'Nota', e.target.value)}
                            />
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
                    <th>N° doc. soporte</th>
                    <th>Descripcion doc. soporte</th>
                    <th className="text-right">Debe</th>
                    <th className="text-right">Haber</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map(r => (
                    <tr key={r.JournalId}>
                      <td>{(r.Fecha || '').slice(0,10)}</td>
                      <td>{r.Concepto}</td>
                      <td>{r.SupportDocNumber || ''}</td>
                      <td>{r.SupportDocDescription || ''}</td>
                      <td className="text-right">{Number(r.TotalDebit||0).toFixed(2)}</td>
                      <td className="text-right">{Number(r.TotalCredit||0).toFixed(2)}</td>
                      <td>
                        <button className="btn" onClick={() => loadDetail(r.JournalId)}>Ver</button>
                        <button className="btn" style={{ marginLeft:6 }} onClick={async ()=> {
                          try{
                            const res = await axios.get(`/journal/${r.JournalId}`, { headers });
                            const h = res.data?.header;
                            const ln = res.data?.lines || [];
                            if (h) {
                              setHdr({
                                Fecha: (h.Fecha||'').slice(0,10),
                                Concepto: h.Concepto || '',
                                SupportDocNumber: h.SupportDocNumber || '',
                                SupportDocDescription: h.SupportDocDescription || '',
                              });
                              setLines(ln.map(l => ({
                                AccountId: l.AccountId || '',
                                Debit: Number(l.Debit || 0),
                                Credit: Number(l.Credit || 0),
                                Nota: l.Nota || '',
                              })));
                              setEditingJournalId(r.JournalId);
                              window.scrollTo({ top: 0, behavior:'smooth' });
                            }
                          }catch(err){ setError('No se pudo cargar el asiento para edicion'); }
                        }}>Editar</button>
                        <button className="btn danger" style={{ marginLeft:6 }} onClick={async ()=>{
                          if (!window.confirm('Eliminar asiento?')) return;
                          try{ await axios.delete(`/journal/${r.JournalId}`, { headers }); await loadAll(); }
                          catch(err){ setError('No se pudo eliminar el asiento'); }
                        }}>Eliminar</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {selectedId && (
              <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,0.35)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:1000 }}>
                <div style={{ background:'#fff', padding:16, borderRadius:8, maxWidth:700, width:'90%', maxHeight:'80vh', overflowY:'auto', textAlign:'left' }}>
                  <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
                    <h4 style={{ margin:0 }}>Detalle asiento #{selectedId}</h4>
                    <button className="btn" onClick={()=>{ setSelectedId(null); setDetail([]); setDetailHeader(null); }}>Cerrar</button>
                  </div>
                  {detailHeader && (
                    <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))', gap:6, marginBottom:8, fontSize:13 }}>
                      <div><strong>Fecha</strong><div>{(detailHeader.Fecha||'').slice(0,10)}</div></div>
                      <div><strong>Concepto</strong><div>{detailHeader.Concepto || ''}</div></div>
                      <div><strong>N° doc soporte</strong><div>{detailHeader.SupportDocNumber || ''}</div></div>
                      <div><strong>Desc doc soporte</strong><div>{detailHeader.SupportDocDescription || ''}</div></div>
                    </div>
                  )}
                  <div className="table-wrap">
                    <table className="table">
                      <thead>
                        <tr>
                          <th>Cuenta</th>
                          <th className="text-right">Debe</th>
                          <th className="text-right">Haber</th>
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
              </div>
            )}
          </div>
        </div>
        <div style={{ marginTop: 24 }}>
          <h3>Catálogo de cuentas</h3>
          <div className="menu-item" style={{ marginBottom: 8, textAlign:'left' }}>
            <strong>Crear/editar cuenta contable</strong>
            <form onSubmit={onCreateAccount} style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))', gap:8, marginTop:6 }}>
              <input className="input" placeholder="Codigo" value={newAccount.Code} onChange={e=>setNewAccount(a=>({...a, Code:e.target.value}))} required />
              <input className="input" placeholder="Nombre" value={newAccount.Name} onChange={e=>setNewAccount(a=>({...a, Name:e.target.value}))} required />
              <select className="input" value={newAccount.Type} onChange={e=>setNewAccount(a=>({...a, Type:e.target.value}))} required>
                <option value="">Tipo</option>
                <option value="ASSET">Activo</option>
                <option value="LIABILITY">Pasivo</option>
                <option value="EQUITY">Patrimonio</option>
                <option value="REVENUE">Ingresos</option>
                <option value="COGS">COGS</option>
                <option value="EXPENSE">Gastos</option>
              </select>
              <select className="input" value={newAccount.Level} onChange={e=>setNewAccount(a=>({...a, Level:e.target.value}))} required>
                <option value="DETALLE">Cuenta de detalle</option>
                <option value="SUBCUENTA">Subcuenta</option>
                <option value="MAYOR">Cuenta mayor</option>
              </select>
              <button className="btn" type="submit">{editingAccount ? 'Guardar' : 'Agregar cuenta'}</button>
              {editingAccount && (
                <button className="btn" type="button" onClick={()=>{ setEditingAccount(null); setNewAccount({ Code:'', Name:'', Type:'', Level:'DETALLE' }); }}>Cancelar</button>
              )}
            </form>
          </div>
          <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Codigo</th>
                    <th>Nombre</th>
                    <th>Tipo</th>
                    <th>Nivel</th>
                    <th>Estado</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map(acc => (
                    <tr key={acc.AccountId}>
                      <td>{acc.Code}</td>
                      <td>{acc.Name}</td>
                      <td>{acc.Type === 'ASSET' ? 'Activo' : acc.Type === 'LIABILITY' ? 'Pasivo' : acc.Type === 'EQUITY' ? 'Patrimonio' : acc.Type === 'REVENUE' ? 'Ingresos' : acc.Type === 'COGS' ? 'COGS' : acc.Type === 'EXPENSE' ? 'Gastos' : acc.Type}</td>
                      <td>{acc.Level}</td>
                      <td>{acc.IsActive ? 'Activo' : 'Inactivo'}</td>
                      <td>
                        <button className="btn" onClick={()=>{ setEditingAccount(acc.AccountId); setNewAccount({ Code: acc.Code || '', Name: acc.Name || '', Type: acc.Type || '', Level: acc.Level || 'DETALLE', ParentId: acc.ParentId || '' }); }}>Editar</button>
                        <button className="btn danger" style={{ marginLeft:6 }} onClick={()=>onDeleteAccount(acc.AccountId)}>Eliminar</button>
                      </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}
    </div>
  );
};

export default JournalPage;







