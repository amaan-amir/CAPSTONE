import { Router } from 'express'
import bcrypt from 'bcrypt'
import { randomBytes } from 'node:crypto'
import { sql } from '../config/db.js'
import { apiError } from '../controllers/entities.js'
import { cookie, digest, hashPassword, issue, rounds, verify, wrap } from '../middleware/auth.js'

export const publicAuth = Router()
export const privateAuth = Router()
const dummy = bcrypt.hashSync(randomBytes(32).toString('hex'),rounds)
const emailOf = body => typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
const valid = email => email.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
const pending = 'Your account is awaiting approval.'

publicAuth.post('/signup',wrap(async (req,res) => {
  const email = emailOf(req.body)
  const name = typeof req.body?.full_name === 'string' && req.body.full_name.trim()
  if (!name || name.length>100) throw apiError('Enter your full name (up to 100 characters).')
  if (!valid(email)) throw apiError('Enter a valid email address.')
  const hash = await hashPassword(req.body.password)
  try {
    await req.db.request().input('email',sql.NVarChar(254),email).input('name',sql.NVarChar(100),name)
      .input('hash',sql.NVarChar(255),hash).execute('dbo.usp_auth_signup')
  } catch (error) {
    if ([2601,2627].includes(error.number)) throw apiError('That email address is already registered.',409)
    throw error
  }
  res.status(201).json({message:pending})
}))

publicAuth.post('/login',wrap(async (req,res) => {
  const email = emailOf(req.body)
  const password = req.body?.password
  const usable = typeof password === 'string' && Buffer.byteLength(password)<=72
  const result = await req.db.request().input('email',sql.NVarChar(254),valid(email) ? email : '')
    .execute('dbo.usp_auth_credentials')
  const row = result.recordset[0]
  const matches = await bcrypt.compare(usable ? password : '',row?.password_hash || dummy)
  if (!row || !usable || !matches || row.locked || row.account_status!=='Active') {
    if (row && !row.locked && row.account_status==='Active' && (!usable || !matches)) {
      await req.db.request().input('id',sql.Int,row.user_id).execute('dbo.usp_auth_failure')
      req.commitFailure = true
    }
    return res.status(401).json({error:'Invalid email or password'})
  }
  if(req.adminLogin && row.role!=='Admin') throw apiError('Access denied. An Admin account is required.',403)
  const {password_hash,account_status,locked,...user} = row
  await req.setActor(user)
  await req.db.request().input('id',sql.Int,user.user_id).input('role',sql.NVarChar(50),user.role)
    .execute('dbo.usp_auth_success')
  await issue(req,res,user.user_id)
  res.json({data:user})
}))

publicAuth.post('/refresh',wrap(async (req,res) => {
  const raw = req.cookies.refresh
  const token = verify(raw,'refresh')
  if (!token) throw apiError('Session expired.',401)
  const id = Number(token.sub)
  const result = await req.db.request().input('hash',sql.Binary(32),digest(raw)).input('id',sql.Int,id)
    .execute('dbo.usp_auth_rotate')
  if (result.recordset.length!==1) throw apiError('Session expired.',401)
  await issue(req,res,id)
  res.json({ok:true})
}))

privateAuth.get('/me',(req,res)=>res.json({data:req.user}))
privateAuth.post('/logout',wrap(async (req,res)=>{
  if(req.user.role==='Admin') await req.db.request().input('actor',sql.Int,req.user.user_id)
    .query(`INSERT dbo.audit_logs(user_id,user_role,action_type,table_affected,record_id_affected,new_value)
      VALUES(@actor,'Admin','UPDATE','users',@actor,N'{"event":"Logout"}')`)
  await req.db.request().input('sid',sql.BigInt,req.sessionId)
    .execute('dbo.usp_auth_logout')
  req.afterCommit = () => {
    res.clearCookie('access',cookie)
    res.clearCookie('refresh',cookie)
  }
  res.json({ok:true})
}))
privateAuth.post('/change-password',wrap(async (req,res)=>{
  const {current_password,password} = req.body || {}
  const id = req.user.user_id
  const result = await req.db.request().input('id',sql.Int,id)
    .execute('dbo.usp_auth_current')
  if (typeof current_password!=='string' || Buffer.byteLength(current_password)>72 ||
      !await bcrypt.compare(current_password,result.recordset[0].password_hash)) throw apiError('Incorrect current password.')
  if (current_password===password) throw apiError('Choose a different password.')
  await req.db.request().input('id',sql.Int,id).input('hash',sql.NVarChar(255),await hashPassword(password))
    .execute('dbo.usp_auth_change')
  await issue(req,res,id)
  res.json({ok:true})
}))
