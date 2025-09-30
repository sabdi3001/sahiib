import React from 'react'
export default function ApprovalsWidget({ approvals, onChanged }){
  async function decide(id, decision){
    const reason = decision==='retry' ? prompt('Retry instructions (optional):','') : null
    const r = await fetch('/admin/approval/decision', { method:'POST', headers:{'content-type':'application/json','x-user-email': localStorage.getItem('user')||''}, body: JSON.stringify({ milestone_id:id, decision, reason }) })
    if (r.ok) onChanged && onChanged(); else alert('Error')
  }
  return (<div style={{border:'1px solid #ddd', borderRadius:8, padding:16, marginTop:16}}>
    <h3>Pending Approvals</h3>
    {!approvals.length ? <div>None</div> : (
      <table width="100%" cellPadding="6">
        <thead><tr><th>ID</th><th>Severity</th><th>Artifact</th><th>Reason</th><th>Actions</th></tr></thead>
        <tbody>{approvals.map(a=>(<tr key={a.id}><td>{a.id}</td><td>{a.severity}</td><td>{a.artifact||'—'}</td><td>{a.reason||'—'}</td>
          <td><button onClick={()=>decide(a.id,'approve')}>Approve</button>{' '}<button onClick={()=>decide(a.id,'deny')}>Deny</button>{' '}<button onClick={()=>decide(a.id,'retry')}>Retry</button></td></tr>))}</tbody>
      </table>)}
  </div>)
}
