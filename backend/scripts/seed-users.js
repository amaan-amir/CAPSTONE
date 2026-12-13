import { randomBytes } from 'node:crypto'
import pool, { sql } from '../config/db.js'
import { hashPassword } from '../middleware/auth.js'

export const demos = [
  ['admin','Admin','Imran Khalid',null],
  ['manager','Project Manager','Ayesha Rahman',1],
  ['procurement','Procurement Officer','Sara Ahmed',null],
  ['engineer','Site Engineer','Zain Ahmed',null],
  ['manager2','Project Manager','Fahad Siddiqui',2],
  ['engineer2','Site Engineer','Nida Khan',null],
  ['finance','Finance Officer','Amna Ali',null],
]

export async function seed(db) {
  if (process.env.NODE_ENV==='production') throw new Error('Demo seeding disabled in production.')
  for (const [key,role,name,manager] of demos) {
    const email = key+'@capstone.com'
    const configured = process.env['DEMO_'+key.toUpperCase()+'_PASSWORD']
    const password = configured || randomBytes(18).toString('base64url')+'A1!a'
    const result = await db.request().input('email',sql.NVarChar(254),email)
      .input('name',sql.NVarChar(100),name).input('role',sql.NVarChar(50),role)
      .input('manager',sql.Int,manager)
      .input('hash',sql.NVarChar(255),await hashPassword(password))
      .query(`IF NOT EXISTS(SELECT 1 FROM dbo.users WHERE email=@email)
        BEGIN
          INSERT dbo.users(full_name,email,password_hash,role_id,manager_id,account_status)
          SELECT @name,@email,@hash,role_id,@manager,'Active' FROM dbo.roles WHERE role_name=@role;
          SELECT 1 AS created;
        END`)
    if (key==='engineer' || key==='engineer2') {
      await db.request().input('email',sql.NVarChar(254),email).input('project',sql.Int,key==='engineer'?1:2)
        .query(`INSERT dbo.project_assignments(project_id,user_id)
          SELECT @project,u.user_id FROM dbo.users u JOIN dbo.roles r ON r.role_id=u.role_id
          WHERE u.email=@email AND r.role_name='Site Engineer' AND u.account_status='Active'
          AND NOT EXISTS(SELECT 1 FROM dbo.project_assignments a WHERE a.user_id=u.user_id AND a.project_id=@project)`)
    }
    if (!result.recordset?.length) console.log(email,'already exists, skipped')
    else console.log(email, configured ? 'created using environment password' : 'one-time display: '+password)
  }
}
if (process.argv[1]?.endsWith('seed-users.js')) {
  try { await pool.connect(); await seed(pool) } finally { await pool.close() }
}
