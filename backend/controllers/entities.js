import {sql} from '../config/db.js'
import {policy} from '../config/permissions.js'

export function apiError(message,status=400) {
  return Object.assign(new Error(message),{status})
}

function positive(value) {
  const id = Number(value)
  if (!Number.isInteger(id) || id<1 || id>2147483647) throw apiError('Invalid record ID.')
  return id
}

// The trusted connection authenticates first. Impersonation lasts only inside
// this SQL batch, on the same transaction and connection as SESSION_CONTEXT.
async function run(req,request,statement) {
  const {key} = policy[req.user.role]
  return request.query(`
    EXECUTE AS USER=N'cap_${key}';
    BEGIN TRY
      ${statement}
      REVERT;
    END TRY
    BEGIN CATCH
      REVERT;
      THROW;
    END CATCH;`)
}

export function normalizeRows(rows) {
  return rows.map(row=>Object.fromEntries(Object.entries(row).map(([name,value])=>[
    name,value instanceof Date && !/(timestamp|_at|until)$/.test(name)?value.toISOString().slice(0,10):value,
  ])))
}

async function read(req,path,id) {
  const [view,key]=policy[req.user.role].views[path]
  const request=req.db.request()
  const where=id?' WHERE ['+key+']=@id':''
  if(id) request.input('id',sql.Int,positive(id))
  const result=await run(req,request,'SELECT * FROM dbo.'+view+where+' ORDER BY ['+key+'] DESC;')
  if(id && !result.recordset.length) throw apiError('Record not found.',404)
  return normalizeRows(result.recordset)
}

export async function bootstrap(req,res) {
  const entries=Object.entries(policy[req.user.role].views)
  const result=await run(req,req.db.request(),entries.map(([, [view,key]])=>
    'SELECT * FROM dbo.'+view+' ORDER BY ['+key+'] DESC;').join('\n'))
  const data={}
  entries.forEach(([path],i)=>{data[path]=normalizeRows(result.recordsets[i])})
  res.json(data)
}

export async function list(req,res,path) {
  let rows=await read(req,path,req.params.id)
  if(req.params.id || path==='dashboard/kpis') return res.json({data:rows[0]})
  const {q,sort,order}=req.query
  if (q) rows=rows.filter(r=>Object.values(r).some(x=>String(x??'').toLowerCase().includes(String(q).toLowerCase())))
  for(const [field,value] of Object.entries(req.query)){
    if(value!=='' && rows.length && Object.hasOwn(rows[0],field)) rows=rows.filter(r=>String(r[field])===String(value))
  }
  if (sort && rows.length && Object.hasOwn(rows[0],sort)) rows.sort((a,b)=>
    String(a[sort]).localeCompare(String(b[sort]),'en',{numeric:true})*(order==='desc'?-1:1))
  const limit=Math.min(250,Math.max(1,parseInt(req.query.limit,10)||100))
  const page=Math.max(1,parseInt(req.query.page,10)||1)
  res.json({data:rows.slice((page-1)*limit,page*limit),pagination:{total:rows.length,limit,page,totalPages:Math.ceil(rows.length/limit)}})
}

export async function write(req,res,route) {
  const {key,writes}=policy[req.user.role]
  const [action,fields]=writes[route]
  const resource=route.split(' ')[1].split('/')[0]
  const body=req.body ?? {}
  if(typeof body!=='object'||Array.isArray(body)) throw apiError('Expected a JSON object.')
  const id=req.params.id ? positive(req.params.id) : null
  if(id) await read(req,resource,id)
  const unexpected=Object.keys(body).filter(field=>!fields.includes(field))
  if(unexpected.length) throw apiError('This action does not permit one or more submitted fields.',403)
  if(req.method==='PUT' && !Object.keys(body).length) throw apiError('Provide a field to update.')
  for (const [field,value] of Object.entries(body)) {
    if(value!=null && !['string','number','boolean'].includes(typeof value)) throw apiError('Invalid field value.')
    if(field.endsWith('_id') && value!=null) positive(value)
    if(typeof value==='string' && (!value.trim() || value.length>4000)) throw apiError('Check required fields and lengths.')
  }
  if(body.project_id) {
    const project=await read(req,'projects',body.project_id).catch(error=>{
      if(error.status===404) throw apiError('Project outside your scope.',403)
      throw error
    })
    if(!project.length) throw apiError('Project outside your scope.',403)
  }
  const request=req.db.request().input('action',sql.NVarChar(64),action)
    .input('id',sql.Int,id).input('body',sql.NVarChar(sql.MAX),JSON.stringify(body))
  const result=await run(req,request,'EXEC dbo.usp_'+key+'_write @action,@id,@body;')
  // Nested workflow procedures can emit internal result sets. Never serialize them.
  const affected=result.recordsets.at(-1)?.[0]?.affected_id
  const row=affected && req.method!=='DELETE' ? (await read(req,resource,affected))[0] : null
  res.status(action.startsWith('create_') || ['raise','issue','generate'].includes(action)?201:200).json({data:row,ok:true})
}
