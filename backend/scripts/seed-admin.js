import bcrypt from 'bcrypt'
import pool,{sql} from '../config/db.js'

export async function seedAdmin(db) {
  if(process.env.NODE_ENV==='production') throw Error('Demo accounts are disabled in production.')
  const email=process.env.ADMIN_SEED_EMAIL?.trim().toLowerCase()
  const password=process.env.ADMIN_SEED_PASSWORD
  if(!email || email.length>254 || !password || Buffer.byteLength(password)>72) throw Error('Configure ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD.')
  const hash=await bcrypt.hash(password,12)
  await db.request().input('email',sql.NVarChar(254),email).input('hash',sql.NVarChar(255),hash).batch(`
    SET XACT_ABORT ON;
    BEGIN TRANSACTION;
    DECLARE @id INT=(SELECT user_id FROM dbo.users WITH(UPDLOCK,HOLDLOCK) WHERE email=@email),
      @role INT=(SELECT role_id FROM dbo.roles WHERE role_name='Admin');
    IF @id IS NULL
      INSERT dbo.users(full_name,email,password_hash,role_id,account_status)
      VALUES('Demo Admin',@email,@hash,@role,'Active');
    ELSE BEGIN
      DELETE FROM dbo.project_assignments WHERE user_id=@id;
      UPDATE dbo.users SET password_hash=@hash,role_id=@role,account_status='Active',manager_id=NULL,
        subcontractor_id=NULL,failed_login_attempts=0,locked_until=NULL,must_change_password=0,
        updated_at=SYSUTCDATETIME() WHERE user_id=@id;
      UPDATE dbo.refresh_tokens SET revoked_at=SYSUTCDATETIME() WHERE user_id=@id AND revoked_at IS NULL;
    END;
    COMMIT;`)
}
if(process.argv[1]?.endsWith('seed-admin.js')){
  try {await pool.connect();await seedAdmin(pool);console.log('Demo admin ready.')}
  catch(e){console.error('Admin seed failed. Check configuration and migration.',e.number||e.code);process.exitCode=1}
  finally{await pool.close()}
}
