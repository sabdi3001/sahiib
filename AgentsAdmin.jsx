import React, { useEffect, useState } from 'react'
export default function AgentsAdmin(){ const [agents,setAgents]=useState([]); const [editing,setEditing]=useState(null);
  async function load(){ const r=await fetch('/admin/agents',{headers:{'x-user-email':localStorage.getItem('user')||''}}); const j=await r.json(); setAgents(j.agents||[]) }
  useEffect(()=>{ load() },[])
  async function save(a){ const r=await fetch('/admin/agents/update',{method:'POST',headers:{'content-type':'application/json','x-user-email':localStorage.getItem('user')||''},body:JSON.stringify(a)}); if(r.ok){ setEditing(null); load() } else alert('Error') }
  return (<div><h3>Agents</h3>
    <table width="100%" cellPadding="6"><thead><tr><th>Name</th><th>Dept</th><th>Model</th><th>Platform</th><th>Memory</th><th>Active</th><th></th></tr></thead>
      <tbody>{agents.map(a=>(<tr key={a.id}><td>{a.name}</td><td>{a.department||'—'}</td>
        <td>{editing===a.id?<input defaultValue={a.model} onChange={e=>a.model=e.target.value}/>:(a.model||'—')}</td>
        <td>{editing===a.id?<input defaultValue={a.platform} onChange={e=>a.platform=e.target.value}/>:(a.platform||'—')}</td>
        <td>{editing===a.id? <select defaultValue={a.memory_mode} onChange={e=>a.memory_mode=e.target.value}><option value="short">short</option><option value="long">long</option></select> : a.memory_mode}</td>
        <td>{editing===a.id? <select defaultValue={a.active?'true':'false'} onChange={e=>a.active=(e.target.value==='true')}><option value="true">true</option><option value="false">false</option></select> : String(a.active)}</td>
        <td>{editing===a.id? (<><button onClick={()=>save({id:a.id,model:a.model,platform:a.platform,memory_mode:a.memory_mode,active:a.active})}>Save</button>{' '}<button onClick={()=>setEditing(null)}>Cancel</button></>) : (<button onClick={()=>setEditing(a.id)}>Edit</button>)}</td>
      </tr>))}</tbody></table></div>)
}
