import React, { useEffect, useState } from 'react'
import ApprovalsWidget from '../components/ApprovalsWidget.jsx'
import UsersAdmin from '../components/UsersAdmin.jsx'
import AgentsAdmin from '../components/AgentsAdmin.jsx'
import SettingsPanel from '../components/SettingsPanel.jsx'
import PersonnelTable from '../components/PersonnelTable.jsx'

function Tab({active, onClick, children}){
  return <button onClick={onClick} style={{marginRight:8, padding:'8px 12px', borderBottom: active?'3px solid #0a8':'3px solid transparent'}}>{children}</button>
}
export default function App(){
  const [me, setMe] = useState(null); const [approvals, setApprovals] = useState([]); const [tab, setTab] = useState('dashboard')
  async function loadMe(){ const email=localStorage.getItem('user')||''; if(!email) return setMe(null); const r=await fetch('/admin/users',{headers:{'x-user-email':email}}); if(!r.ok) return setMe(null); const j=await r.json(); const u=(j.users||[]).find(x=>String(x.email).toLowerCase()===email.toLowerCase()); setMe(u||null) }
  async function loadApprovals(){ const email=localStorage.getItem('user')||''; const r=await fetch('/admin/approvals',{headers:{'x-user-email':email}}); if(r.ok){ const j=await r.json(); setApprovals(j.approvals||[]) } }
  useEffect(()=>{ loadMe(); loadApprovals(); const t=setInterval(loadApprovals,30000); return ()=>clearInterval(t) },[])
  const tabs=[
    {id:'dashboard',label:'Dashboard',show:true},
    {id:'finance',label:'Finance',show: me?.department==='Finance' || me?.role==='super_admin' || me?.is_master },
    {id:'ops',label:'Operations',show: me?.department==='Operations' || me?.role==='super_admin' || me?.is_master },
    {id:'hr',label:'HR',show: me?.department==='HR' || me?.role==='super_admin' || me?.is_master },
    {id:'agents',label:'Agents',show: me?.role==='super_admin' || me?.is_master },
    {id:'personnel',label:'Personnel',show: me?.role==='super_admin' || me?.is_master },
    {id:'users',label:'Access Control',show: me?.is_master || me?.role==='super_admin' },
    {id:'settings',label:'Settings',show: me?.is_master || me?.role==='super_admin' },
  ]
  return (<div style={{maxWidth:1100, margin:'0 auto', padding:24}}>
    <header style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
      <h1>Super Admin Console</h1>
      <div><input placeholder="active email (dev)" onKeyDown={e=>{ if(e.key==='Enter'){ localStorage.setItem('user',e.target.value); location.reload(); } }} /></div>
    </header>
    <section style={{margin:'8px 0'}}>{tabs.filter(t=>t.show).map(t=><Tab key={t.id} active={tab===t.id} onClick={()=>setTab(t.id)}>{t.label}</Tab>)}</section>
    <section>
      {tab==='dashboard' && (<ApprovalsWidget approvals={approvals} onChanged={loadApprovals} />)}
      {tab==='users' && (<UsersAdmin me={me} />)}
      {tab==='agents' && (<AgentsAdmin />)}
      {tab==='personnel' && (<PersonnelTable />)}
      {tab==='settings' && (<SettingsPanel me={me} />)}
      {tab==='finance' && (<div>Finance dashboard (scoped)</div>)}
      {tab==='ops' && (<div>Operations dashboard (scoped)</div>)}
      {tab==='hr' && (<div>HR dashboard (scoped)</div>)}
    </section>
    <p style={{opacity:.6, marginTop:16}}>Phase 1 v6.1: Slack signing verify + interactive buttons; MFA; RBAC; Quiet Hours & Model/Memory toggles.</p>
  </div>)
}
