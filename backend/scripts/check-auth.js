// Local integration checks. Never install fixtures in the application database.
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import jwt from 'jsonwebtoken'
import pool,{sql} from '../config/db.js'
import { app } from '../server.js'
import { migrate } from './migrate-auth.js'
import { seed,demos } from './seed-users.js'

if (process.env.NODE_ENV==='production') throw new Error('Local testing only')
const database = 'capstone_test_'+randomBytes(10).toString('hex')
const control = new sql.ConnectionPool({...pool.config,database:'master'})
const fresh = ()=>randomBytes(20).toString('hex')+'!Aa3'
let server,created=false
try {
  await control.connect()
  await control.request().batch('CREATE DATABASE ['+database+']')
  created=true
  pool.config.database=database
  await pool.connect()
  const query = async text=>(await pool.request().query(text)).recordset
  assert.equal((await query('SELECT DB_NAME() db'))[0].db,database)
  for (const name of ['01_schema','02_triggers','03_procedures_views','04_seed','05_test_queries']) {
    const source=readFileSync(new URL('../../database/'+name+'.sql',import.meta.url),'utf8')
    const script=source.split('USE [buildsync];')[1]
    assert.ok(script && !/^\s*USE\s+/im.test(script))
    for (const batch of script.split(/^GO\s*$/mi)) if (batch.trim()) await pool.request().batch(batch)
  }
  await migrate(pool)
  await migrate(pool)
  for (let i=0;i<2;i++) await migrate(pool,'07_roles_views.sql')
  await pool.close()
  await pool.connect()
  async function checkViews(){
    for (const batch of readFileSync(new URL('../../database/08_role_view_tests.sql',import.meta.url),'utf8').split(/^GO\s*$/mi)) {
      if(batch.trim()) await pool.request().batch(batch)
    }
  }
  await checkViews()
  for (const [key] of demos) process.env['DEMO_'+key.toUpperCase()+'_PASSWORD']=fresh()
  await seed(pool)
  await checkViews()
  console.log('PASS: SQL scripts')
  if(process.argv.includes('--sql-only')) process.exitCode=0
  else {
  server=app.listen(0,'127.0.0.1')
  await once(server,'listening')
  async function call(path,status,body,cookies={},method=body?'POST':'GET') {
    const response=await fetch('http://127.0.0.1:'+server.address().port+'/api'+path,{
      method,headers:{'Content-Type':'application/json','X-User-Role':'Admin',
        Cookie:Object.entries(cookies).map(([k,v])=>k+'='+v).join('; ')},
      body:body?JSON.stringify(body):undefined,
    })
    const result=await response.json()
    assert.equal(response.status,status,path+' '+(result.error||'')+' got '+response.status)
    for (const header of response.headers.getSetCookie()) {
      assert.match(header,/HttpOnly/i)
      assert.match(header,/SameSite=Strict/i)
      const [name,value]=header.split(';')[0].split('=')
      cookies[name]=value
    }
    return result.data || result
  }
  const login=(key,jar)=>call('/auth/login',200,{email:key+'@capstone.com',
    password:process.env['DEMO_'+key.toUpperCase()+'_PASSWORD'],role:'Admin'},jar)
  const admin={},worker={}
  await call('/users',401)
  await call('/auth/me',401)
  await call('/health',401)
  await call('/bootstrap',401)
  const boss=await login('admin',admin)
  const engineer=await login('engineer',worker)
  assert.equal(engineer.role,'Site Engineer')
  await call('/users',403,null,worker)
  await call('/audit-logs',403,null,worker)
  await call('/reports/changes',403,null,worker)
  const {policy} = await import('../config/permissions.js')
  const pm={},other={},second={},proc={},fin={}
  const firstManager=await login('manager',pm)
  await login('manager2',other)
  await login('engineer2',second)
  await login('procurement',proc)
  await login('finance',fin)
  for (const [role,jar] of Object.entries({'Admin':admin,'Project Manager':pm,'Site Engineer':worker,'Procurement Officer':proc,'Finance Officer':fin})) {
    const data=await call('/bootstrap',200,null,jar)
    assert.deepEqual(Object.keys(data).sort(),Object.keys(policy[role].views).sort())
    for(const path of new Set(Object.values(policy).flatMap(p=>Object.keys(p.views)))) {
      await call('/'+path,policy[role].views[path]?200:403,null,jar)
    }
    for(const route of new Set(Object.values(policy).flatMap(p=>Object.keys(p.writes)))) {
      if(policy[role].writes[route]) continue
      const [method,path]=route.split(' ')
      await call('/'+path.replace(':id','1'),403,{},jar,method)
    }
    if(jar===worker) assert.doesNotMatch(JSON.stringify(data),/"(contract_value|retention_pct|gross_amount|unit_price|total_po_value|estimated_cost|allocated_amount|total_budget|milestone_value|net_payment_due)"/)
    if(jar===proc) assert.doesNotMatch(JSON.stringify(data),/"(contracts|payment-certificates|contract_value|total_budget|allocated_amount|site-inspections|subcontractors)"/)
    if(jar===fin) assert.doesNotMatch(JSON.stringify(data),/"(inspector_name|violations_found|inspection_type|scope_of_work)"/)
  }
  for(const [jar,expected] of [[pm,[1,3]],[other,[2,4]],[worker,[1]],[second,[2]]]) {
    const projects=await call('/projects',200,null,jar)
    assert.deepEqual(projects.map(p=>p.project_id).sort(),expected)
    await call('/projects/'+(expected[0]===1?2:1),404,null,jar)
  }
  await call('/purchase-requests',403,{project_id:2,estimated_cost:1},worker)
  await call('/purchase-requests',403,{project_id:1,raised_by_user_id:1,role:'Admin'},worker)
  const extra=await call('/project-assignments',201,{project_id:3,user_id:engineer.user_id},admin)
  await call('/projects/3',200,null,worker)
  await call('/project-assignments/'+extra.assignment_id,200,{},admin,'DELETE')
  await call('/projects/3',404,null,worker)
  const inspection=await call('/site-inspections',201,{project_id:1,contract_id:null,inspection_date:'2026-01-02',inspection_type:'Safety',violations_found:0,overall_rating:'Pass',reinspection_required:false},worker)
  await call('/site-inspections/'+inspection.inspection_id,200,{violations_found:1,overall_rating:'Fail',reinspection_required:true},worker,'PUT')
  const high=await call('/purchase-requests',201,{project_id:1,estimated_cost:500000001,urgency_level:'High',material_description:'Limit check'},pm)
  await call('/purchase-requests/'+high.request_id+'/approve',403,{},pm)
  await call('/purchase-requests/'+high.request_id+'/reject',403,{},pm)
  const allocation=(await call('/budget-allocations/1',200,null,fin))
  await call('/budget-allocations/1',200,{allocated_amount:allocation.allocated_amount+10},fin,'PUT')
  await call('/payment-certificates/1/approve',403,{},admin)
  await call('/purchase-orders/issue',403,{},fin)
  await call('/purchase-requests/1/approve',403,{},fin)
  await call('/projects/2?role=Admin&user_id=1',404,null,worker)
  assert.equal(firstManager.manager_id,1)
  const demand=await call('/purchase-requests',201,{project_id:1,estimated_cost:1000,urgency_level:'Normal',material_description:'Test concrete'},worker)
  assert.equal(demand.estimated_cost,undefined)
  const reqPath='/purchase-requests/'+demand.request_id
  const full=await call(reqPath,200,null,pm)
  assert.equal(full.requested_by,1)
  assert.equal(full.raised_by_user_id,engineer.user_id)
  await call(reqPath+'/approve',404,{},other)
  await call(reqPath+'/approve',200,{},pm)
  await call('/purchase-orders/issue',201,{request_id:demand.request_id,supplier_id:1,allocation_id:1,quantity:1,unit_price:5,delivery_date:'2035-01-01'},proc)
  const deliveries=await call('/purchase-orders',200,null,worker)
  const delivery=deliveries.find(r=>r.request_id===demand.request_id)
  assert.ok(delivery && !('unit_price' in delivery) && !('total_po_value' in delivery))
  const order='/purchase-orders/'+delivery.po_id
  await call(order+'/deliver',200,{delivery_challan_no:'TEST-123',actual_delivery_date:'2035-01-01'},proc)
  await call(order+'/receive',200,{},worker)
  await call(order+'/pay',200,{},fin)
  const milestone=await call('/milestones',201,{project_id:1,milestone_name:'Test work',planned_start:'2025-01-01',planned_end:'2025-02-01',milestone_value:500,completion_pct:0},pm)
  await call('/milestones/'+milestone.milestone_id,403,{status:'Certified'},worker,'PUT')
  await call('/milestones/'+milestone.milestone_id,200,{completion_pct:100},worker,'PUT')
  await call('/milestones/'+milestone.milestone_id+'/certify',200,{},pm)
  await call('/payment-certificates/generate',201,{milestone_id:milestone.milestone_id,contract_id:1},pm)
  const certificate=(await call('/payment-certificates',200,null,pm)).find(r=>r.milestone_id===milestone.milestone_id)
  await call('/payment-certificates/'+certificate.certificate_id+'/approve',200,{},pm)
  await call('/payment-certificates/'+certificate.certificate_id+'/pay',200,{},fin)
  const signup={email:'Fixture@EXAMPLE.com',full_name:'Test Account',password:fresh(),role:'admin',account_status:'Active',manager_id:3}
  await call('/auth/signup',201,signup)
  await call('/auth/signup',409,{...signup,email:signup.email.toLowerCase()})
  const account=(await call('/users',200,null,admin)).find(u=>u.email==='fixture@example.com')
  assert.equal(account.role,'Site Engineer')
  assert.equal(account.account_status,'Pending')
  assert.equal(account.manager_id,null)
  const change=(id,body,status=200)=>call('/users/'+id,status,body,admin,'PATCH')
  await call('/auth/login',401,signup)
  await change(account.user_id,{role:'Procurement Officer',account_status:'Active'})
  await change(account.user_id,{account_status:'Disabled'})
  await call('/auth/login',401,signup)
  await change(account.user_id,{account_status:'Active'})
  for(let i=0;i<5;i++) await call('/auth/login',401,{email:signup.email,password:fresh()})
  const locked=await query("SELECT DATEDIFF(SECOND,SYSUTCDATETIME(),locked_until) seconds FROM dbo.users WHERE email='fixture@example.com'")
  assert.ok(locked[0].seconds>=895 && locked[0].seconds<=900)
  await call('/auth/login',401,signup)
  await query("UPDATE dbo.users SET locked_until=DATEADD(SECOND,-1,SYSUTCDATETIME()) WHERE email='fixture@example.com'")
  const jar={}
  await call('/auth/login',200,signup,jar)
  await call('/auth/login',401,{email:"test' OR '1'='1@example.com",password:fresh()})
  await call('/auth/me',401,null,{access:jar.access+'x'})
  const expired=jwt.sign({sid:'1'},process.env.JWT_SECRET,{issuer:'capstone',audience:'access',subject:String(account.user_id),expiresIn:-5})
  await call('/auth/me',401,null,{access:expired})
  const previous={...jar}
  await call('/auth/refresh',200,{},jar)
  await call('/auth/refresh',401,{},previous)
  const before={...jar}
  await call('/auth/logout',200,{},jar)
  await call('/auth/refresh',401,{},before)
  await call('/auth/me',401,null,before)
  const temp=fresh()
  await call('/users/'+account.user_id+'/reset-password',200,{password:temp},admin)
  await call('/auth/login',200,{email:signup.email,password:temp},jar)
  await call('/bootstrap',403,null,jar)
  await call('/auth/change-password',200,{current_password:temp,password:fresh()},jar)
  await call('/bootstrap',200,null,jar)
  await change(boss.user_id,{role:'Site Engineer'},409)
  await change(boss.user_id,{account_status:'Disabled'},409)
  await assert.rejects(query("UPDATE dbo.users SET account_status='Disabled' WHERE email='admin@capstone.com'"),/active Admin/)
  await assert.rejects(query("UPDATE dbo.users SET role_id=(SELECT role_id FROM dbo.roles WHERE role_name='Site Engineer') WHERE email='admin@capstone.com'"),/active Admin/)
  const report=await call('/reports/changes?start_date=2000-01-01&end_date=2099-01-01',200,null,admin)
  assert.ok(report.changes.some(a=>a.user_id===boss.user_id))
  await change(account.user_id,{role:'Project Manager',new_manager:{phone:'03000000000',certification_no:'TEST-100',approval_authority_limit:500}})
  await call('/auth/me',401,null,jar)
  const audit=await query("SELECT * FROM dbo.audit_logs WHERE user_id IS NOT NULL")
  assert.ok(audit.some(a=>a.user_id===boss.user_id && JSON.parse(a.new_value)?.event==='Login'))
  assert.ok(audit.some(a=>a.user_id===boss.user_id && a.record_id_affected===account.user_id && JSON.parse(a.new_value)?.role_name==='Procurement Officer'))
  assert.ok(audit.some(a=>a.user_id===engineer.user_id && a.table_affected==='purchase_requests' && a.user_role===engineer.role))
  console.log('PASS: auth integration checks')
  }
} finally {
  server?.close()
  await pool.close()
  if (created) await control.request().batch('DROP DATABASE ['+database+']')
  await control.close()
}
