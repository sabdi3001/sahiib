import pool from '../db.js';
import { ROLE_KPIS, scoreMetric, toFivePoint } from './kpis.js';

/**
 * Evaluate KPIs for all agents and store weekly rating.
 * Expects supporting tables:
 *  - agents(id, name, department, role, model, platform, memory_mode, active)
 *  - agent_metrics(agent_id, key, value, period_start, period_end)
 *  - agent_ratings(id, agent_id, rating, details_json, period_start, period_end, created_at)
 */
export async function evaluateWeeklyKPIs(periodStart, periodEnd){
  const agents = (await pool.query("select id,name,role,department,model,platform from agents where active=true")).rows;
  for (const a of agents){
    const roleKey = normalizeRole(a.role, a.name);
    const kpis = ROLE_KPIS[roleKey];
    if (!kpis) continue;
    // pull metrics for the period
    const met = await pool.query("select key,value from agent_metrics where agent_id=$1 and period_start=$2 and period_end=$3", [a.id, periodStart, periodEnd]);
    const dict = {}; met.rows.forEach(r=>dict[r.key]=Number(r.value));
    let total = 0, weightSum = 0, breakdown = [];
    for (const k of kpis){
      const val = dict[k.key];
      const s = scoreMetric(val, k.target, k.direction);
      total += s * k.weight;
      weightSum += k.weight;
      breakdown.push({ key:k.key, name:k.name, target:k.target, direction:k.direction, weight:k.weight, value:val, score:s });
    }
    const final01 = weightSum>0 ? total/weightSum : 0.5;
    const rating = toFivePoint(final01);
    await pool.query("insert into agent_ratings(agent_id,rating,details_json,period_start,period_end) values($1,$2,$3,$4,$5)", [a.id, rating, JSON.stringify(breakdown), periodStart, periodEnd]);
  }
}

function normalizeRole(role, name){
  const r = (role||'').toLowerCase();
  if (r.includes('supervisor') || name?.toLowerCase().includes('nexus')) return 'senior_dev';
  if (r.includes('tester')) return 'tester';
  if (r.includes('orchestrator') || r.includes('head')) return 'company_head';
  if (r.includes('performance')) return 'performance_tester';
  if (r.includes('security')) return 'security_tester';
  if (r.includes('api')) return 'api_agent';
  if (r.includes('web')) return 'web_agent';
  if (r.includes('remote')) return 'remote_ops';
  if (r.includes('customer')) return 'customer_service';
  return r;
}
