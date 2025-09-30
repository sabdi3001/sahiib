import React, { useEffect, useState } from 'react'
export default function SettingsPanel(){
  const [cfg,setCfg]=useState({ quiet_hours:{enabled:false,start:'22:00',end:'07:00',tz:'America/New_York'} })
  async function load(){ const r=await fetch('/admin/config',{headers:{'x-user-email':localStorage.getItem('user')||''}}); if(r.ok){ const j=await r.json(); setCfg({...cfg, ...j}) } }
  useEffect(()=>{ load() },[])
  function setQuiet(field,val){ const q={...(cfg.quiet_hours||{})}; q[field]=val; setCfg({...cfg, quiet_hours:q}) }
  async function save(){ const r=await fetch('/admin/config',{method:'POST',headers:{'content-type':'application/json','x-user-email':localStorage.getItem('user')||''},body:JSON.stringify({quiet_hours:cfg.quiet_hours})}); if(r.ok) alert('Saved'); else alert('Error') }
  return (<div>
    <h3>Settings</h3>
    <div style={{border:'1px solid #eee',padding:12,borderRadius:8,marginTop:8}}>
      <h4>Quiet Hours</h4>
      <label><input type="checkbox" checked={cfg.quiet_hours?.enabled||false} onChange={e=>setQuiet('enabled',e.target.checked)}/> Enabled</label><br/>
      <label>Start: <input value={cfg.quiet_hours?.start||''} onChange={e=>setQuiet('start',e.target.value)} placeholder="HH:MM"/></label>{' '}
      <label>End: <input value={cfg.quiet_hours?.end||''} onChange={e=>setQuiet('end',e.target.value)} placeholder="HH:MM"/></label>{' '}
      <label>TZ: <input value={cfg.quiet_hours?.tz||''} onChange={e=>setQuiet('tz',e.target.value)} placeholder="IANA TZ"/></label><br/>
      <button onClick={save}>Save</button>
    </div>
    <div style={{border:'1px solid #eee',padding:12,borderRadius:8,marginTop:8}}>
      <h4>Cloudflare Tunnel / Nginx</h4>
      <p>Expose only <code>/slack/interactive</code> via your tunnel or reverse proxy.</p>
      <pre style={{background:'#f7f7f7',padding:8}}>Slack Request URL:
https://arp-slack.example.com/slack/interactive
</pre>
    </div>
  </div>)
}
