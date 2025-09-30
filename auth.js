import jwt from 'jsonwebtoken';
import { getUserByEmail } from '../services/usersStore.js';
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
export async function attachUser(req,_res,next){ try{ const t=req.cookies?.token||req.headers['authorization']?.replace('Bearer ',''); if(t){ const d=jwt.verify(t,JWT_SECRET); if(d?.email) req.user = await getUserByEmail(d.email);} }catch{} next(); }
export function requireLogin(req,res,next){ if(!req.user) return res.status(401).json({error:'login required'}); next(); }
export function isMaster(u){ return !!(u && u.is_master); }
export function isSuper(u){ return !!(u && (u.role||'').toLowerCase()==='super_admin'); }
export function requireSuper(req,res,next){ if(!isSuper(req.user)) return res.status(403).json({error:'forbidden'}); next(); }
export function requireMaster(req,res,next){ if(!isMaster(req.user)) return res.status(403).json({error:'forbidden'}); next(); }
export function signToken(email){ return jwt.sign({email}, JWT_SECRET, { expiresIn:'12h' }); }
