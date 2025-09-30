import cron from 'node-cron'; import pool from '../db.js'; import { notifySlackLevel } from '../services/notifications.js';
async function escalateUnansweredCriticals(){ const masters=await pool.query("select email from users where is_master=true and role='super_admin'"); const masterEmails=masters.rows.map(r=>r.email.toLowerCase()); if(!masterEmails.length) return; const res=await pool.query(`
  select id, artifact, reason, severity, created_at from approvals where status='pending' and severity in ('critical','severe')
  and created_at <= now() - interval '30 minutes' and (assigned_to is null or lower(assigned_to) = any($1))`, [masterEmails]);
  if(!res.rows.length) return; const supers=await pool.query("select email from users where role='super_admin' and (is_master=false or is_master is null)");
  for(const ap of res.rows){ const prefix=ap.severity==='critical'?'CRITICAL':'SEVERE'; const msg=`${prefix}: Master Super Admin did not respond within 30 minutes for approval ${ap.id}. Immediate action required.`; await notifySlackLevel(ap.severity, msg); if(supers.rows.length) await pool.query("update approvals set assigned_to=$1 where id=$2",[supers.rows[0].email,ap.id]); } }
export function startSchedulers(){ cron.schedule('*/5 * * * *', escalateUnansweredCriticals, { timezone:'America/New_York' }); }


import cron from 'node-cron';
import { evaluateWeeklyKPIs } from '../services/kpiEvaluator.js';
import pool from '../db.js';
import { notifySlackLevel } from '../services/notifications.js';

async function runWeeklyKPI(){
  const now = new Date();
  // Previous week Sunday 00:00 to Sunday 00:00 (ET handled at app level; cron tz used)
  const end = new Date(now); end.setUTCHours(4,0,0,0); // approx align EST 00:00; production: use TZ library
  const start = new Date(end); start.setDate(end.getDate() - 7);
  try{
    await evaluateWeeklyKPIs(start.toISOString().slice(0,10), end.toISOString().slice(0,10));
    await notifySlackLevel('info', 'Weekly KPI evaluation complete. Personnel ratings updated.');
  }catch(e){
    await notifySlackLevel('severe', 'Weekly KPI evaluation failed: '+(e?.message||e));
  }
}

export function startSchedulersV66(){
  // Existing schedules (if any) keep running
  cron.schedule('*/5 * * * *', async ()=>{}, { timezone:'America/New_York' });
  // Sunday 01:30 ET as a safe window
  cron.schedule('30 1 * * 0', runWeeklyKPI, { timezone:'America/New_York' });
}
