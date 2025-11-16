import React, { useEffect, useState } from 'react';
import axios from 'axios';

function useAuthHeader(){ const t=localStorage.getItem('token'); return t?{Authorization:`Bearer ${t}`}:{ }; }

const empty = { Name:'', DocId:'', Phone:'', Email:'' };

const ClientsPage = ({ onBack, onLogout }) => {
  const headers = useAuthHeader();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(empty);
  const [editingId, setEditingId] = useState(null);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');

  async function load(){
    setError('');
    try{ const params = {}; if(q) params.q=q; const r = await axios.get('/clients',{ headers, params }); setItems(r.data||[]);} catch(e){ setError('No se pudieron cargar clientes'); }
  }
  useEffect(()=>{ load(); },[]);

  function onChange(e){ const {name,value} = e.target; setForm(f=>({...f,[name]:value})); }

  function onEdit(c){ setEditingId(c.ClientId); setForm({ Name:c.Name||'', DocId:c.DocId||'', Phone:c.Phone||'', Email:c.Email||'' }); }

  async function onSubmit(e){ e.preventDefault(); setError('');
    try{
      if(editingId){ await axios.put(`/clients/${editingId}`, form, { headers }); }
      else { await axios.post('/clients', form, { headers }); }
      setForm(empty); setEditingId(null); await load();
    }catch(err){ setError(err.response?.data?.message || 'No se pudo guardar el cliente'); }
  }

  async function onDelete(id){ if(!window.confirm('¿Eliminar cliente?')) return; try{ await axios.delete(`/clients/${id}`, { headers }); await load(); }catch(e){ setError('No se pudo eliminar'); } }

  return (
    <div className="page-wrapper">
      <div className="page-header">
        {/*<button className="link-button" onClick={onBack}>← Menú</button>*/}
        <h2 style={{margin:0}}>Clientes</h2>
        {/*<button className="link-button" onClick={onLogout}>Cerrar sesión</button>*/}
      </div>
      {error && <div style={{color:'red'}}>{error}</div>}
      <div style={{ display:'flex', gap:16 }}>
        <div style={{ flex:2 }}>
          <div style={{ display:'flex', gap:8, marginBottom:8 }}>
            <input className="input" placeholder="Buscar" value={q} onChange={e=>setQ(e.target.value)} />
            <button className="btn" onClick={load}>Buscar</button>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Nombre</th><th>Documento</th><th>Teléfono</th><th>Email</th><th></th></tr></thead>
              <tbody>
                {items.map(c => (
                  <tr key={c.ClientId}>
                    <td>{c.Name}</td>
                    <td>{c.DocId || '-'}</td>
                    <td>{c.Phone || '-'}</td>
                    <td>{c.Email || '-'}</td>
                    <td>
                      <button className="btn" onClick={()=>onEdit(c)}>Editar</button>
                      <button className="btn danger" style={{marginLeft:8}} onClick={()=>onDelete(c.ClientId)}>Eliminar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div style={{ flex:1 }}>
          <h3>{editingId ? 'Editar' : 'Nuevo'} cliente</h3>
          <form onSubmit={onSubmit}>
            <div><label>Nombre</label><input className="input" name="Name" value={form.Name} onChange={onChange} required /></div>
            <div><label>Documento</label><input className="input" name="DocId" value={form.DocId} onChange={onChange} /></div>
            <div><label>Teléfono</label><input className="input" name="Phone" value={form.Phone} onChange={onChange} /></div>
            <div><label>Email</label><input className="input" name="Email" value={form.Email} onChange={onChange} /></div>
            <div style={{marginTop:10}}>
              <button className="btn primary" type="submit">{editingId ? 'Guardar' : 'Crear'}</button>
              {editingId && <button className="btn" type="button" style={{marginLeft:8}} onClick={()=>{ setEditingId(null); setForm(empty); }}>Cancelar</button>}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default ClientsPage;

