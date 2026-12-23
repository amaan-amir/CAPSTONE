import { readFileSync } from 'node:fs'
import pool, {sql} from '../config/db.js'

export async function migrate(db, file="06_auth.sql") {
  const script = readFileSync(new URL('../../database/'+file,import.meta.url),'utf8')
  const tx = new sql.Transaction(db)
  await tx.begin()
  try {
    for (const batch of script.split(/^GO\s*$/mi)) {
      if (batch.trim()) await tx.request().batch(batch)
    }
    await tx.commit()
  } catch (error) {
    await tx.rollback().catch(()=>{})
    throw error
  }
}
if (process.argv[1]?.endsWith('migrate-auth.js')) {
  try { await pool.connect(); if (process.argv.includes('--admin')) await migrate(pool,'09_admin_portal.sql')
    else if (process.argv.includes('--roles')) await migrate(pool,'07_roles_views.sql')
    else if ((await pool.request().query("SELECT OBJECT_ID('dbo.vw_actor') id")).recordset[0].id) throw new Error('Role views already installed. Do not downgrade authentication.')
    else await migrate(pool)
    console.log('Migration complete.') }
  finally { await pool.close() }
}
