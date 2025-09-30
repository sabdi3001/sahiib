import React, { useEffect, useState } from 'react'
export default function UsersAdmin(){ const [users,setUsers]=useState([]); const [form,setForm]=useState({email:'',name:'',role:'viewer',department:'All',is_master:false,password:''});
  async function load(){ const r=await fetch('/admin/users',{headers:{'x-user-email':localStorage.getItem('user')||''}}); const j=await r.json(); setUsers(j.users||[]) }
  useEffect(()=>{ load() },[])
  async function save(e){ e.preventDefault(); const r=await fetch('/admin/users',{method:'POST',headers:{'content-type':'application/json','x-user-email':localStorage.getItem('user')||''},body:JSON.stringify(form)}); if(r.ok){ setForm({email:'',name:'',role:'viewer',department:'All',is_master:false,password:''}); load(); } else alert('Error') }
  async function revoke(email){ if(!confirm('Revoke access for '+email+'?')) return; const r=await fetch('/admin/users',{method:'DELETE',headers:{'content-type':'application/json','x-user-email':localStorage.getItem('user')||''},body:JSON.stringify({email})}); if(r.ok) load(); else alert('Error') }
  return (<div><h3>Access Control</h3>
    <form onSubmit={save} style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr 1fr 1fr',gap:8,marginTop:8}}>
      <input placeholder="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})} required />
      <input placeholder="name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})} />
      <select value={form.role} onChange={e=>setForm({...form,role:e.target.value})}><option value="viewer">viewer</option><option value="admin">admin</option><option value="super_admin">super_admin</option></select>
      <input placeholder="department" value={form.department} onChange={e=>setForm({...form,department:e.target.value})} />
      <label style={{display:'flex',alignItems:'center',gap:4}}><input type="checkbox" checked={form.is_master} onChange={e=>setForm({...form,is_master:e.target.checked})}/> Master</label>
      <input placeholder="temp password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})} />
      <button type="submit">Add / Update</button>
    </form>
    <table width="100%" cellPadding="6" style={{marginTop:12}}><thead><tr><th>Email</th><th>Name</th><th>Role</th><th>Dept</th><th>Master</th><th>Notify</th><th>Actions</th></tr></thead>
      <tbody>{users.map(u=>(<tr key={u.email}><td>{u.email}</td><td>{u.name||'—'}</td><td>{u.role}</td><td>{u.department}</td><td>{u.is_master?'Yes':'No'}</td><td>{u.notifications_enabled?'On':'Off'}</td><td><button onClick={()=>revoke(u.email)}>Revoke</button></td></tr>))}</tbody>
    </table></div>)
}
