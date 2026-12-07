import { Router } from 'express'
import { sql } from '../config/db.js'
import {
  apiError,
  bootstrap,
  createEntity,
  deleteEntity,
  entityConfig,
  getEntity,
  listEntity,
  normalizeRows,
  updateEntity,
} from '../controllers/entities.js'
import { requireRoles } from '../middleware/requestContext.js'

const api = Router()
const resourceNames = Object.keys(entityConfig)

api.get('/health', async (req, res, next) => {
  try {
    const { recordset } = await req.db.request().query(
      'SELECT DB_NAME() AS database_name, SYSUTCDATETIME() AS database_time',
    )
    res.json({ status: 'ok', database: recordset[0].database_name, time: recordset[0].database_time })
  } catch (error) {
    next(error)
  }
})

api.get('/bootstrap', bootstrap)

api.get('/dashboard/kpis', async (req, res, next) => {
  try {
    const projectId = req.query.project_id
    const request = req.db.request()
    let querySql = 'SELECT * FROM dbo.v_project_dashboard_kpis ORDER BY project_name'
    if (projectId && projectId !== 'all') {
      if (!/^\d+$/.test(String(projectId))) throw apiError('project_id must be a positive integer.')
      request.input('project_id', sql.Int, Number(projectId))
      querySql = 'SELECT * FROM dbo.v_project_dashboard_kpis WHERE project_id = @project_id'
    }
    const { recordset } = await request.query(querySql)
    res.json({ data: normalizeRows(recordset) })
  } catch (error) {
    next(error)
  }
})

api.get('/budget/summary', async (req, res, next) => {
  try {
    const projectId = req.query.project_id
    const request = req.db.request()
    let querySql = `SELECT v.project_id, v.project_name, v.manager_id, v.manager_name,
      b.cost_category, b.allocated_amount, b.spent_to_date, b.committed_amount, b.variance
      FROM dbo.v_project_budget_summary v
      JOIN dbo.budget_allocations b ON b.project_id = v.project_id
      ORDER BY v.project_name, b.cost_category`
    if (projectId && projectId !== 'all') {
      if (!/^\d+$/.test(String(projectId))) throw apiError('project_id must be a positive integer.')
      request.input('project_id', sql.Int, Number(projectId))
      querySql = `SELECT v.project_id, v.project_name, v.manager_id, v.manager_name,
        b.cost_category, b.allocated_amount, b.spent_to_date, b.committed_amount, b.variance
        FROM dbo.v_project_budget_summary v
        JOIN dbo.budget_allocations b ON b.project_id = v.project_id
        WHERE v.project_id = @project_id
        ORDER BY b.cost_category`
    }
    const { recordset } = await request.query(querySql)
    res.json({ data: normalizeRows(recordset) })
  } catch (error) {
    next(error)
  }
})

api.get('/approvals/pending', async (req, res, next) => {
  try {
    const { recordset } = await req.db.request().query(
      'SELECT * FROM dbo.v_pending_approvals ORDER BY request_date, request_id',
    )
    res.json({ data: normalizeRows(recordset) })
  } catch (error) {
    next(error)
  }
})

api.get('/suppliers/rankings', async (req, res, next) => {
  try {
    const { recordset } = await req.db.request().query(
      'SELECT * FROM dbo.v_supplier_performance ORDER BY reliability_score DESC, on_time_delivery_count DESC, company_name',
    )
    res.json({ data: normalizeRows(recordset) })
  } catch (error) {
    next(error)
  }
})

api.get('/subcontractors/rankings', async (req, res, next) => {
  try {
    const { recordset } = await req.db.request().query(
      'SELECT * FROM dbo.v_subcontractor_performance ORDER BY blacklist_flag ASC, performance_score DESC, company_name',
    )
    res.json({ data: normalizeRows(recordset) })
  } catch (error) {
    next(error)
  }
})

api.get('/payments/summary', async (req, res, next) => {
  try {
    const { recordset } = await req.db.request().query(
      'SELECT * FROM dbo.v_contract_payment_summary ORDER BY project_name, subcontractor_name',
    )
    res.json({ data: normalizeRows(recordset) })
  } catch (error) {
    next(error)
  }
})

api.get('/reports/changes', requireRoles('Project Director', 'Project Manager', 'Procurement Officer', 'Site Engineer'), async (req, res, next) => {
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

api.post('/purchase-requests/:id/approve', requireRoles('Project Manager', 'Project Director'), async (req, res, next) => {
  try {
    if (!/^\d+$/.test(req.params.id)) throw apiError('Request ID must be a positive integer.')
    const managerId = Number(req.body?.manager_id)
    if (!Number.isInteger(managerId) || managerId <= 0) throw apiError('A valid manager_id is required.')
    const result = await req.db.request()
      .input('request_id', sql.Int, Number(req.params.id))
      .input('manager_id', sql.Int, managerId)
      .execute('dbo.approve_purchase_request')
    res.json({ data: normalizeRows(result.recordset || [])[0] || null })
  } catch (error) {
    next(error)
  }
})

api.post('/purchase-requests/:id/reject', requireRoles('Project Manager', 'Project Director'), async (req, res, next) => {
  try {
    if (!/^\d+$/.test(req.params.id)) throw apiError('Request ID must be a positive integer.')
    const managerId = Number(req.body?.manager_id)
    if (!Number.isInteger(managerId) || managerId <= 0) throw apiError('A valid manager_id is required.')
    const result = await req.db.request()
      .input('manager_id', sql.Int, managerId)
      .input('request_id', sql.Int, Number(req.params.id))
      .query("UPDATE dbo.purchase_requests SET approval_status = N'Rejected', approved_by = @manager_id WHERE request_id = @request_id AND approval_status = N'Pending'")
    if (!result.rowsAffected[0]) throw apiError('Only pending requests can be rejected.', 409)
    res.json({ message: 'Purchase request rejected.' })
  } catch (error) {
    next(error)
  }
})

api.post('/purchase-orders/issue', requireRoles('Procurement Officer', 'Project Director'), async (req, res, next) => {
  try {
    const { request_id, supplier_id, allocation_id, quantity, unit_price, delivery_date } = req.body || {}
    if (![request_id, supplier_id, allocation_id].every((id) => Number.isInteger(Number(id)) && Number(id) > 0)) {
      throw apiError('request_id, supplier_id and allocation_id must be positive integers.')
    }
    if (!Number.isFinite(Number(quantity)) || Number(quantity) <= 0 || !Number.isFinite(Number(unit_price)) || Number(unit_price) < 0) {
      throw apiError('Quantity must be positive and unit price must be zero or greater.')
    }
    const result = await req.db.request()
      .input('request_id', sql.Int, Number(request_id))
      .input('supplier_id', sql.Int, Number(supplier_id))
      .input('allocation_id', sql.Int, Number(allocation_id))
      .input('quantity', sql.Decimal(12, 2), Number(quantity))
      .input('unit_price', sql.Decimal(14, 2), Number(unit_price))
      .input('delivery_date', sql.Date, delivery_date ? new Date(`${String(delivery_date).slice(0, 10)}T00:00:00Z`) : null)
      .execute('dbo.issue_purchase_order')
    res.status(201).json({ data: normalizeRows(result.recordset || [])[0] || null })
  } catch (error) {
    next(error)
  }
})

api.post('/milestones/:id/certify', requireRoles('Project Manager', 'Project Director'), async (req, res, next) => {
  try {
    if (!/^\d+$/.test(req.params.id)) throw apiError('Milestone ID must be a positive integer.')
    const actualEnd = req.body?.actual_end ? new Date(`${String(req.body.actual_end).slice(0, 10)}T00:00:00Z`) : null
    const result = await req.db.request()
      .input('milestone_id', sql.Int, Number(req.params.id))
      .input('actual_end', sql.Date, actualEnd)
      .execute('dbo.certify_milestone')
    res.json({ data: normalizeRows(result.recordset || [])[0] || null })
  } catch (error) {
    next(error)
  }
})

api.post('/payment-certificates/generate', requireRoles('Project Manager', 'Project Director'), async (req, res, next) => {
  try {
    const { contract_id, milestone_id, manager_id } = req.body || {}
    if (![contract_id, milestone_id, manager_id].every((id) => Number.isInteger(Number(id)) && Number(id) > 0)) {
      throw apiError('contract_id, milestone_id and manager_id must be positive integers.')
    }
    const result = await req.db.request()
      .input('contract_id', sql.Int, Number(contract_id))
      .input('milestone_id', sql.Int, Number(milestone_id))
      .input('manager_id', sql.Int, Number(manager_id))
      .execute('dbo.generate_payment_certificate')
    res.status(201).json({ data: normalizeRows(result.recordset || [])[0] || null })
  } catch (error) {
    next(error)
  }
})

for (const resource of resourceNames) {
  const route = resource.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)
  const bindResource = (handler) => (req, res, next) => {
    req.params.resource = resource
    return handler(req, res, next)
  }
  api.get(`/${route}`, bindResource(listEntity))
  api.get(`/${route}/:id`, bindResource(getEntity))
  api.post(`/${route}`, bindResource(createEntity))
  api.put(`/${route}/:id`, bindResource(updateEntity))
  api.delete(`/${route}/:id`, bindResource(deleteEntity))
}

export default api
