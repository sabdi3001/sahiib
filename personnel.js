import express from 'express';
import pool from '../db.js';
import { requireSuper } from '../auth/auth.js';
const router = express.Router();

router.get('/personnel', requireSuper, async (req,res)=>{
  const q = `
    select a.id, a.name as agent_title, a.role, a.department, a.model, a.platform,
           coalesce(ar.rating, 0) as rating
    from agents a
    left join lateral (
      select rating from agent_ratings r where r.agent_id=a.id order by period_end desc, created_at desc limit 1
    ) ar on true
    order by a.department, a.name`;
  const rows = (await pool.query(q)).rows;
  res.json({ personnel: rows });
});

export default router;
