import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto'
import pool,{sql} from '../config/db.js'
import {cookie,verify,digest,wrap} from './auth.js'
import {apiError} from '../controllers/entities.js'

const sign=value=>createHmac('sha256',process.env.JWT_SECRET).update('csrf:'+value).digest('hex')
export function csrfToken(req,res){
  const nonce=req.cookies.csrfSeed || randomBytes(32).toString('hex')
  res.cookie('csrfSeed',nonce,cookie)
  res.json({token:sign(nonce)})
}
export function csrf(req,res,next){
  if(['GET','HEAD','OPTIONS'].includes(req.method)) return next()
  const value=req.get('X-CSRF-Token')||''
  if(!req.cookies.csrfSeed || !/^[a-f0-9]{64}$/.test(value) ||
      !timingSafeEqual(Buffer.from(value),Buffer.from(sign(req.cookies.csrfSeed))))
    return res.status(403).json({error:'Refresh the page and try again.',code:'CSRF'})
  next()
}
export const adminSession=wrap(async(req,res,next)=>{
  if(req.user.role!=='Admin') return next()
  await req.db.request().input('sid',sql.BigInt,req.sessionId)
    .query('UPDATE dbo.refresh_tokens SET last_activity_at=SYSUTCDATETIME() WHERE token_id=@sid')
  csrf(req,res,next)
})
export const reason=wrap(async(req,res,next)=>{
  if(['GET','HEAD'].includes(req.method)) return next()
  const note=typeof req.body?.reason==='string'?req.body.reason.trim():''
  if(!note || note.length>255) throw apiError('Give a reason for this change (1 to 255 characters).')
  await req.db.request().input('note',sql.NVarChar(255),note)
    .query("EXEC sys.sp_set_session_context @key=N'change_reason',@value=@note")
  next()
})

// Verify server-side before serving the SPA. Refresh credentials allow a page
// reload after access expiry; the API still requires a fresh access JWT.
export const adminPage=wrap(async(req,res,next)=>{
  res.set('Cache-Control','no-store')
  if(/^\/login\/?$/i.test(req.path)) return next()
  const access=verify(req.cookies.access,'access')
  const refresh=verify(req.cookies.refresh,'refresh')
  let user
  if(access) user=(await pool.request().input('id',sql.Int,+access.sub).input('sid',sql.BigInt,access.sid)
    .execute('dbo.usp_auth_verify')).recordset[0]
  else if(refresh) user=(await pool.request().input('id',sql.Int,+refresh.sub).input('hash',sql.Binary(32),digest(req.cookies.refresh))
    .query(`SELECT r.role_name role,u.must_change_password FROM dbo.users u JOIN dbo.roles r ON u.role_id=r.role_id
    JOIN dbo.refresh_tokens t ON u.user_id=t.user_id WHERE u.user_id=@id AND t.token_hash=@hash AND u.account_status='Active'
    AND t.revoked_at IS NULL AND t.expires_at>SYSUTCDATETIME() AND t.last_activity_at>DATEADD(minute,-30,SYSUTCDATETIME())`)).recordset[0]
  if(!user) return res.redirect('/admin/login')
  if(user.role!=='Admin') return res.status(403).type('html').send('<title>Access denied</title><main style="font:18px system-ui;max-width:32rem;margin:15vh auto;color:#0f1b2d"><h1>Access denied</h1><p>This workspace requires an Admin account.</p><a href="/">Return to CAPSTONE</a></main>')
  if(user.must_change_password) return res.redirect('/admin/login')
  next()
})
