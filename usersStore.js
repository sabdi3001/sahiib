import pool from '../db.js';
import bcrypt from 'bcrypt';
export async function addUser({email, name, role='viewer', department='All', is_master=false, password}){
  const hash = password ? await bcrypt.hash(password, 12) : null;
  await pool.query("insert into users(email,name,role,department,is_master,notifications_enabled,password_hash) values($1,$2,$3,$4,$5,false,$6) on conflict(email) do update set role=$3, department=$4, is_master=$5", [email, name||email, role, department, !!is_master, hash]);
}
export async function listUsers(){ const r = await pool.query("select id,email,name,role,department,is_master,notifications_enabled,created_at from users order by is_master desc, role desc, email asc"); return r.rows; }
export async function setNotifications(email, enabled){ await pool.query("update users set notifications_enabled=$2 where lower(email)=lower($1)", [email, !!enabled]); }
export async function removeUser(email){ await pool.query("delete from users where lower(email)=lower($1)", [email]); }
export async function getUserByEmail(email){ const r = await pool.query("select * from users where lower(email)=lower($1) limit 1", [email]); return r.rows[0]||null; }
