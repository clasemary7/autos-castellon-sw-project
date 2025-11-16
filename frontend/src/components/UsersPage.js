import React, { useEffect, useState } from 'react';
import axios from 'axios';

function useAuthHeader(){ const t=localStorage.getItem('token'); return t?{Authorization:`Bearer ${t}`}:{ }; }

const UsersPage = ({ onBack, onLogout }) => {
  const headers = useAuthHeader();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ username:'', password:'', roleName:'Vendedor' });
  const [error, setError] = useState('');

  async function load(){
    setError('');
    try{ const r = await axios.get('/users', { headers }); setItems(r.data || []);} catch(e){ setError('No se pudieron cargar usuarios (requiere Dueño)'); }
  }

  useEffect(()=>{ load(); },[]);

  function onChange(e){ const {name,value} = e.target; setForm(f=>({...f,[name]: value})); }

  async function onSubmit(e){ e.preventDefault(); setError('');
    try{ await axios.post('/users', form, { headers }); setForm({ username:'', password:'', roleName:'Vendedor' }); await load(); }
    catch(err){ setError(err.response?.data?.message || 'No se pudo crear el usuario'); }
  }

  return (
    <div className="page-wrapper">
      <div className="page-header">
        {/*<button className="link-button" onClick={onBack}>← Menú</button>*/}
        <h2 style={{margin:0}}>Usuarios</h2>
        {/*<button className="link-button" onClick={onLogout}>Cerrar sesión</button>*/}
      </div>
      {error && <div style={{color:'red'}}>{error}</div>}
      <div style={{ display:'flex', gap:16 }}>
        <div style={{ flex:1 }}>
          <h3>Listado</h3>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Usuario</th><th>Rol</th></tr></thead>
              <tbody>
                {items.map(u => (
                  <tr key={u.id}><td>{u.username}</td><td>{u.role}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <div style={{ flex:1 }}>
          <h3>Nuevo usuario</h3>
          <form onSubmit={onSubmit}>
            <div>
              <label>Usuario</label>
              <input className="input" name="username" value={form.username} onChange={onChange} required />
            </div>
            <div>
              <label>Contraseña</label>
              <input className="input" type="password" name="password" value={form.password} onChange={onChange} required />
            </div>
            <div>
              <label>Rol</label>
              <select className="input" name="roleName" value={form.roleName} onChange={onChange}>
                <option>Dueño</option>
                <option>Contador</option>
                <option>Vendedor</option>
              </select>
            </div>
            <div style={{marginTop:10}}>
              <button className="btn primary" type="submit">Crear</button>
            </div>
          </form>
          <p style={{marginTop:8,color:'#555'}}>Solo usuarios con rol “Dueño” pueden listar/crear usuarios.</p>
        </div>
      </div>
    </div>
  );
};

export default UsersPage;

