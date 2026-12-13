import { Router } from 'express'
import { sql } from '../config/db.js'
import { all, director } from '../config/permissions.js'
import { hashPassword, wrap } from '../middleware/auth.js'
import { apiError } from '../controllers/entities.js'

const users = Router()
users.get('/',wrap(async (req,res)=>{
  const result = await req.db.request().query(`SELECT * FROM dbo.vw_admin_users ORDER BY CASE WHEN account_status='Pending' THEN 0 ELSE 1 END,user_id DESC`)
  res.json({data:result.recordset})
}))

function idOf(value) {
  const id = Number(value)
  if (!Number.isSafeInteger(id) || id<=0 || id>2147483647) throw apiError('Select a valid record.')
  return id
}

users.patch('/:id',wrap(async (req,res)=>{
  const id = idOf(req.params.id)
  const body = req.body || {}
  const current = (await req.db.request().input('id',sql.Int,id)
    .query(`SELECT * FROM dbo.vw_admin_users WITH(UPDLOCK,HOLDLOCK) WHERE user_id=@id`)).recordset[0]
  if (!current) throw apiError('Account not found.',404)
  const role = body.role ?? current.role
  const status = body.account_status ?? current.account_status
  if (!all.includes(role) || !['Pending','Rejected','Active','Disabled'].includes(status)) throw apiError('Invalid role or status.')
  if (current.account_status==='Pending' && status==='Active' && !body.role) throw apiError('Assign a role before approval.')
  if (current.role===director && current.account_status==='Active' && (role!==director || status!=='Active')) {
    const others = await req.db.request().input('id',sql.Int,id).query(`SELECT user_id FROM dbo.vw_admin_users WITH(UPDLOCK,HOLDLOCK) WHERE user_id<>@id AND role='Admin' AND account_status='Active'`)
    if (!others.recordset.length) throw apiError('Keep at least one active Admin.',409)
  }
  if (id===req.user.user_id && (role!==current.role || status!=='Active')) throw apiError('You cannot demote or disable yourself.',403)
  let manager = body.manager_id===undefined ? current.manager_id : body.manager_id
  if (role!=='Project Manager') manager=null
  if (body.new_manager && role==='Project Manager') {
    const {phone,certification_no,approval_authority_limit} = body.new_manager
    if (!phone?.trim() || !certification_no?.trim() || phone.length>20 || certification_no.length>50 ||
        !Number.isFinite(approval_authority_limit) || approval_authority_limit<0 || current.email.length>100)
      throw apiError('Check manager phone, certification, email and authority limit.')
    const added = await req.db.request().input('name',sql.NVarChar(100),current.full_name)
      .input('email',sql.NVarChar(100),current.email).input('phone',sql.NVarChar(20),phone)
      .input('cert',sql.NVarChar(50),certification_no).input('limit',sql.Decimal(14,2),approval_authority_limit)
      .query(`INSERT dbo.project_managers(full_name,email,phone,certification_no,approval_authority_limit)
        VALUES(@name,@email,@phone,@cert,@limit); SELECT CONVERT(INT,SCOPE_IDENTITY()) id`)
    manager = added.recordset[0].id
  }
  if (status==='Active' && role==='Project Manager' && !manager)
    throw apiError('Link or create a manager record for this role.')
  await req.db.request().input('id',sql.Int,id).input('role',sql.NVarChar(50),role)
    .input('status',sql.NVarChar(12),status).input('manager',sql.Int,manager==null?null:idOf(manager))
    
    .query(`UPDATE dbo.users SET role_id=(SELECT role_id FROM dbo.roles WHERE role_name=@role),
       manager_id=@manager,subcontractor_id=NULL,account_status=@status,updated_at=SYSUTCDATETIME()
       WHERE user_id=@id`)
  if (role!=='Site Engineer') await req.db.request().input('id',sql.Int,id).query('DELETE FROM dbo.project_assignments WHERE user_id=@id')
  if (id!==req.user.user_id) await revoke(req,id)
  res.json({ok:true})
}))

async function revoke(req,id) {
  await req.db.request().input('id',sql.Int,id)
    .query('UPDATE dbo.refresh_tokens SET revoked_at=SYSUTCDATETIME() WHERE user_id=@id AND revoked_at IS NULL')
}
users.post('/:id/reset-password',wrap(async (req,res)=>{
  const id = idOf(req.params.id)
  if (id===req.user.user_id) throw apiError('Use Change password for your account.',403)
  if (!(await req.db.request().input('id',sql.Int,id).query('SELECT user_id FROM dbo.vw_admin_users WHERE user_id=@id')).recordset.length)
    throw apiError('Account not found.',404)
  const hash = await hashPassword(req.body?.password)
  const result = await req.db.request().input('id',sql.Int,id).input('hash',sql.NVarChar(255),hash)
    .query(`UPDATE dbo.users SET password_hash=@hash,must_change_password=1,failed_login_attempts=0,
      locked_until=NULL,updated_at=SYSUTCDATETIME() WHERE user_id=@id; SELECT @@ROWCOUNT changed`)
  if (!result.recordset[0].changed) throw apiError('Account not found.',404)
  await revoke(req,id)
  res.json({ok:true})
}))
export default users
