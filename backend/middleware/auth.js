import crypto from 'node:crypto'
import bcrypt from 'bcrypt'
import jwt from 'jsonwebtoken'
import { sql } from '../config/db.js'
import { apiError } from '../controllers/entities.js'

const env = process.env
const accessKey = env.JWT_SECRET
const refreshKey = env.JWT_REFRESH_SECRET
if (![accessKey, refreshKey].every(key => key?.trim().length >= 32) || accessKey === refreshKey) {
  throw new Error('Configure distinct JWT_SECRET and JWT_REFRESH_SECRET (32+ characters).')
}
export const rounds = Number(env.BCRYPT_ROUNDS || 12)
const access = Number(env.ACCESS_MINUTES || 15) * 60
const refresh = Number(env.REFRESH_DAYS || 7) * 86400
if (![rounds,access,refresh].every(Number.isSafeInteger) || rounds < 12 || rounds > 16 ||
    access < 1 || access > 900 || refresh < access || refresh > 604800) throw new Error('Invalid auth settings')
export const cookie = {
  path: '/', httpOnly: true, sameSite: 'strict',
  secure: env.NODE_ENV === 'production' || env.COOKIE_SECURE === 'true',
}
export const wrap = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next)
export const authorize = (...allowed) => (req,res,next) => allowed.includes(req.user?.role)
  ? next() : res.status(403).json({error:'You do not have permission for this action.'})
export const digest = value => crypto.createHash('sha256').update(value).digest()
const jwtOptions = { issuer:'capstone', algorithm:'HS256' }
export function verify(value, type) {
  try {
    return jwt.verify(value, type === 'access' ? accessKey : refreshKey, {
      issuer:'capstone', audience:type, algorithms:['HS256'],
    })
  } catch { return null }
}

export const authenticate = wrap(async (req,res,next) => {
  const token = verify(req.cookies.access, 'access')
  if (!token) throw apiError('Please sign in.',401)
  const result = await req.db.request().input('id',sql.Int,Number(token.sub)).input('sid',sql.BigInt,token.sid)
    .execute('dbo.usp_auth_verify')
  req.user = result.recordset[0]
  if (!req.user) throw apiError('Session expired. Please sign in.',401)
  if (req.user.must_change_password && !['/auth/me','/auth/change-password','/auth/logout'].includes(req.path.replace(/^\/admin/,''))) {
    throw apiError('Change your temporary password first.',403)
  }
  req.userRole = req.user.role
  req.sessionId = token.sid
  await req.setActor(req.user)
  next()
})

export async function issue(req,res,id) {
  const token = jwt.sign({},refreshKey,{...jwtOptions,audience:'refresh',subject:String(id),
    jwtid:crypto.randomUUID(),expiresIn:refresh})
  const result = await req.db.request().input('id',sql.Int,id)
    .input('hash',sql.Binary(32),digest(token)).input('seconds',sql.Int,refresh)
    .input('ip',sql.NVarChar(64),req.ip).input('ua',sql.NVarChar(512),(req.get('user-agent') || '').slice(0,512))
    .execute('dbo.usp_auth_issue')
  const jwtAccess = jwt.sign({sid:String(result.recordset[0].token_id)},accessKey,
    {...jwtOptions,subject:String(id),audience:'access',expiresIn:access})
  req.afterCommit = () => {
    res.clearCookie('access',{...cookie,path:'/api'})
    res.clearCookie('refresh',{...cookie,path:'/api'})
    res.cookie('access',jwtAccess,{...cookie,maxAge:access*1000})
    res.cookie('refresh',token,{...cookie,maxAge:refresh*1000})
  }
}

export function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password)>72 ||
      !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password) || !/[^\w\s]|_/.test(password) ||
      /^(password|p@ssw[o0]rd|admin|qwerty|welcome|letmein|changeme|abc|iloveyou|test|passw0rd|capstone)[\d\W_]*$/i.test(password)) {
    throw apiError('Use a less common password with 8+ characters, uppercase, lowercase, number and symbol (max 72 bytes).')
  }
}
export async function hashPassword(password) {
  validatePassword(password)
  return bcrypt.hash(password,rounds)
}
