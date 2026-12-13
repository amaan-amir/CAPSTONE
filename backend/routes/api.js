import {Router} from 'express'
import {sql} from '../config/db.js'
import {apiError,bootstrap,list,write,normalizeRows} from '../controllers/entities.js'
import {all,actions,policy,readers,writers} from '../config/permissions.js'
import {authorize,wrap} from '../middleware/auth.js'

const api=Router()
api.get('/health',authorize(...all),(req,res)=>res.json({status:'ok',database:process.env.DB_NAME||'buildsync',time:new Date()}))
api.get('/bootstrap',authorize(...all),wrap(bootstrap))
const paths = new Set(Object.values(policy).flatMap(p=>Object.keys(p.views)))
for(const path of paths) {
  if(path==='users') continue
  const handlers=[authorize(...readers(path)),wrap((req,res)=>list(req,res,path))]
  api.get('/'+path,...handlers)
  if(!path.includes('/')) api.get('/'+path+'/:id(\\d+)',...handlers)
}
for(const route of new Set(Object.values(policy).flatMap(p=>Object.keys(p.writes)))) {
  const [method,path]=route.split(' ')
  api[method.toLowerCase()]('/'+path,authorize(...writers(route)),wrap((req,res)=>write(req,res,route)))
}
for(const [alias,path] of Object.entries({
  'budget/summary':'budget-allocations', 'payments/summary':'payment-certificates',
  'subcontractors/rankings':'subcontractors',
})) {
  api.get('/'+alias,authorize(...readers(path)),wrap((req,res)=>list(req,res,path)))
}
api.get('/reports/changes', authorize(...actions.reports), async (req, res, next) => {
  try {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/
    const today = new Date().toISOString().slice(0, 10)
    const startStr = String(req.query.start_date || req.query.date || today).slice(0, 10)
    const endStr = String(req.query.end_date || startStr).slice(0, 10)

    if (!dateRegex.test(startStr) || !dateRegex.test(endStr)) {
      throw apiError('Dates must be in YYYY-MM-DD format.')
    }
    if (endStr < startStr) {
      throw apiError('end_date must be on or after start_date.')
    }

    const tableAffected = req.query.table_affected ? String(req.query.table_affected).trim() : null
    const userRole = req.query.user_role ? String(req.query.user_role).trim() : null
    const actionType = req.query.action_type ? String(req.query.action_type).trim() : null

    const result = await req.db.request()
      .input('start_date', sql.Date, new Date(`${startStr}T00:00:00Z`))
      .input('end_date', sql.Date, new Date(`${endStr}T00:00:00Z`))
      .input('table_affected', sql.NVarChar(50), tableAffected || null)
      .input('user_role', sql.NVarChar(50), userRole || null)
      .input('action_type', sql.NVarChar(10), actionType || null)
      .execute('dbo.get_change_report')

    const summary = result.recordsets[0]?.[0] || {
      total_changes: 0, inserts: 0, updates: 0, deletes: 0, tables_touched: 0, active_roles: 0,
    }
    const breakdown = result.recordsets[1] || []
    const changes = normalizeRows(result.recordsets[2] || [])

    res.json({
      data: {
        period: { start_date: startStr, end_date: endStr },
        summary,
        breakdown,
        changes,
      },
    })
  } catch (error) {
    next(error)
  }
})


api.use((req,res)=>res.status(403).json({error:'This action is not available for your role.'}))
export default api
