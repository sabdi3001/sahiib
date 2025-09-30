import express from 'express'; import bcrypt from 'bcrypt'; import cookieParser from 'cookie-parser';
import { addUser, getUserByEmail } from '../services/usersStore.js'; import { signToken } from './auth.js'; import { requireLogin } from './auth.js'; import { mfaSetup, mfaVerify } from './mfa.js';
const router=express.Router(); router.use(cookieParser());
router.post('/auth/register', async (req,res)=>{ const {email,name,password,role='viewer',department='All',is_master=false}=req.body||{}; if(!email||!password) return res.status(400).json({error:'email and password required'}); await addUser({email,name,role,department,is_master,password}); res.json({ok:true}); });
router.post('/auth/login', async (req,res)=>{ const {email,password}=req.body||{}; const u=await getUserByEmail(email||''); if(!u?.password_hash) return res.status(401).json({error:'invalid credentials'}); const ok=await bcrypt.compare(password||'',u.password_hash); if(!ok) return res.status(401).json({error:'invalid credentials'}); const jwt=signToken(u.email); res.cookie('token',jwt,{httpOnly:true,sameSite:'lax'}); res.json({ok:true, token:jwt, user:{email:u.email,role:u.role,department:u.department,is_master:u.is_master}}); });
router.post('/auth/mfa/setup', requireLogin, mfaSetup); router.post('/auth/mfa/verify', requireLogin, mfaVerify);
export default router;
