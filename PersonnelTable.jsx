import React, { useEffect, useState } from 'react'

function badgeColor(r){
  if (r<=2) return '#d9534f' // red
  if (r===3) return '#064e3b' // dark green
  if (r===4) return '#10b981' // mint/emerald
  return 'gold' // 5
}

export default function PersonnelTable(){
  const [rows,setRows]=useState([])
  async function load(){
    const r=await fetch('/admin/personnel',{headers:{'x-user-email':localStorage.getItem('user')||''}})
    if(r.ok){ const j=await r.json(); setRows(j.personnel||[]) }
  }
  useEffect(()=>{ load() },[])
  return (
    <div style={{border:'1px solid #ddd', borderRadius:8, padding:16, marginTop:16}}>
      <h3>Personnel (Agents)</h3>
      <table width="100%" cellPadding="6">
        <thead><tr><th>Agent Title</th><th>Tasks/Role</th><th>Model/Platform</th><th>Performance Rating</th></tr></thead>
        <tbody>{rows.map(r=>(
          <tr key={r.id}>
            <td>{r.agent_title}</td>
            <td>{r.role} – {r.department||'All'}</td>
            <td>{r.model||'—'} / {r.platform||'—'}</td>
            <td><span style={{background:badgeColor(Number(r.rating||0)), color: (Number(r.rating||0)===5?'#111':'#fff'), padding:'4px 8px', borderRadius:6}}>{r.rating||'—'}</span></td>
          </tr>
        ))}</tbody>
      </table>
      <p style={{opacity:.7, marginTop:8}}>Ratings update weekly during maintenance window via Performance Assessor AI.</p>
    </div>
  )
}
