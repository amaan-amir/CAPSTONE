import { Router } from 'express'
import { sql } from '../config/db.js'
import adminSchema from '../config/adminSchema.js'
import { apiError } from '../controllers/entities.js'
import { reason } from '../middleware/admin.js'
import { wrap } from '../middleware/auth.js'

const admin = Router()

const PK = {
  audit_logs: 'log_id',
  budget_allocations: 'allocation_id',
  contracts: 'contract_id',
  milestones: 'milestone_id',
  payment_certificates: 'certificate_id',
  project_assignments: 'assignment_id',
  project_managers: 'manager_id',
  projects: 'project_id',
  purchase_orders: 'po_id',
  purchase_requests: 'request_id',
  roles: 'role_id',
  site_inspections: 'inspection_id',
  subcontractors: 'subcontractor_id',
  suppliers: 'supplier_id',
  users: 'user_id',
}

const DATE_COL = {
  audit_logs: 'action_timestamp',
  contracts: 'start_date',
  milestones: 'planned_start',
  payment_certificates: 'certificate_date',
  project_assignments: 'assigned_at',
  projects: 'start_date',
  purchase_orders: 'order_date',
  purchase_requests: 'request_date',
  site_inspections: 'inspection_date',
  users: 'created_at',
}

const STATUS_COL = {
  audit_logs: 'action_type',
  budget_allocations: 'cost_category',
  contracts: 'status',
  milestones: 'status',
  payment_certificates: 'payment_status',
  projects: 'status',
  purchase_orders: 'po_status',
  purchase_requests: 'approval_status',
  site_inspections: 'overall_rating',
  suppliers: 'material_category',
  users: 'account_status',
}

// Whitelisted readable queries per table (base columns + human-readable FK labels)
const TABLE_SELECT = {
  projects: `SELECT t.*, pm.full_name AS manager_name FROM dbo.projects t LEFT JOIN dbo.project_managers pm ON pm.manager_id = t.manager_id`,
  project_managers: `SELECT t.* FROM dbo.project_managers t`,
  project_assignments: `SELECT t.*, p.project_name, u.full_name AS user_name, u.email AS user_email FROM dbo.project_assignments t LEFT JOIN dbo.projects p ON p.project_id = t.project_id LEFT JOIN dbo.users u ON u.user_id = t.user_id`,
  milestones: `SELECT t.*, p.project_name FROM dbo.milestones t LEFT JOIN dbo.projects p ON p.project_id = t.project_id`,
  budget_allocations: `SELECT t.*, p.project_name FROM dbo.budget_allocations t LEFT JOIN dbo.projects p ON p.project_id = t.project_id`,
  subcontractors: `SELECT t.*, u.full_name AS registered_by_name FROM dbo.subcontractors t LEFT JOIN dbo.users u ON u.user_id = t.registered_by_user_id`,
  contracts: `SELECT t.*, p.project_name, s.company_name AS subcontractor_name FROM dbo.contracts t LEFT JOIN dbo.projects p ON p.project_id = t.project_id LEFT JOIN dbo.subcontractors s ON s.subcontractor_id = t.subcontractor_id`,
  site_inspections: `SELECT t.*, p.project_name, s.company_name AS subcontractor_name FROM dbo.site_inspections t LEFT JOIN dbo.projects p ON p.project_id = t.project_id LEFT JOIN dbo.contracts c ON c.contract_id = t.contract_id LEFT JOIN dbo.subcontractors s ON s.subcontractor_id = c.subcontractor_id`,
  payment_certificates: `SELECT t.*, c.project_id, p.project_name, s.company_name AS subcontractor_name, m.milestone_name, pm.full_name AS certified_by_name, c.retention_pct FROM dbo.payment_certificates t LEFT JOIN dbo.contracts c ON c.contract_id = t.contract_id LEFT JOIN dbo.projects p ON p.project_id = c.project_id LEFT JOIN dbo.subcontractors s ON s.subcontractor_id = c.subcontractor_id LEFT JOIN dbo.milestones m ON m.milestone_id = t.milestone_id LEFT JOIN dbo.project_managers pm ON pm.manager_id = t.certified_by`,
  suppliers: `SELECT t.* FROM dbo.suppliers t`,
  purchase_requests: `SELECT t.*, p.project_name, req.full_name AS requested_by_name, app.full_name AS approved_by_name, u.full_name AS raised_by_name FROM dbo.purchase_requests t LEFT JOIN dbo.projects p ON p.project_id = t.project_id LEFT JOIN dbo.project_managers req ON req.manager_id = t.requested_by LEFT JOIN dbo.project_managers app ON app.manager_id = t.approved_by LEFT JOIN dbo.users u ON u.user_id = t.raised_by_user_id`,
  purchase_orders: `SELECT t.*, p.project_name, s.company_name AS supplier_name, ba.cost_category, r.material_description, u.full_name AS received_by_name FROM dbo.purchase_orders t LEFT JOIN dbo.projects p ON p.project_id = t.project_id LEFT JOIN dbo.suppliers s ON s.supplier_id = t.supplier_id LEFT JOIN dbo.budget_allocations ba ON ba.allocation_id = t.allocation_id LEFT JOIN dbo.purchase_requests r ON r.request_id = t.request_id LEFT JOIN dbo.users u ON u.user_id = t.received_by_user_id`,
  audit_logs: `SELECT t.log_id, t.action_timestamp, t.user_role, t.action_type, t.table_affected, t.record_id_affected, t.user_id, t.change_reason, COALESCE(u.full_name, N'System') AS actor_name FROM dbo.audit_logs t LEFT JOIN dbo.users u ON u.user_id = t.user_id`,
  users: `SELECT t.user_id, t.full_name, t.email, t.role_id, r.role_name, t.manager_id, pm.full_name AS manager_name, t.subcontractor_id, t.account_status, t.must_change_password, t.failed_login_attempts, t.locked_until, t.last_login_at, t.created_at, t.updated_at FROM dbo.users t LEFT JOIN dbo.roles r ON r.role_id = t.role_id LEFT JOIN dbo.project_managers pm ON pm.manager_id = t.manager_id`,
  roles: `SELECT t.* FROM dbo.roles t`,
}

function assertTable(name) {
  if (!Object.hasOwn(adminSchema, name) || !Object.hasOwn(TABLE_SELECT, name)) {
    throw apiError('Unknown table.', 404)
  }
  return name
}

function parseId(value) {
  const n = Number(value)
  if (!Number.isInteger(n) || n < 1 || n > 2147483647) throw apiError('Invalid record ID.')
  return n
}

// Convert Pakistan time (Asia/Karachi, UTC+5, no DST) YYYY-MM-DD or YYYY-MM-DDTHH:mm to UTC Date
function pktToUtc(str, endInclusiveDate = false) {
  if (!str) return null
  const s = String(str).trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const ms = Date.parse(`${s}T00:00:00+05:00`)
    if (!Number.isFinite(ms)) throw apiError('Invalid date filter.')
    return new Date(endInclusiveDate ? ms + 86400000 : ms)
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(s)) {
    const ms = Date.parse(`${s.length === 16 ? s + ':00' : s}+05:00`)
    if (!Number.isFinite(ms)) throw apiError('Invalid datetime filter.')
    return new Date(ms)
  }
  throw apiError('Dates must be in YYYY-MM-DD format.')
}

function sqlTypeFor(meta) {
  switch (meta.type) {
    case 'int': return sql.Int
    case 'bit': return sql.Bit
    case 'date': return sql.Date
    case 'datetime2': return sql.DateTime2
    case 'decimal': return sql.Decimal(meta.precision || 14, meta.scale ?? 2)
    case 'nvarchar': return sql.NVarChar(meta.length > 4000 ? sql.MAX : (meta.length || 255))
    default: return sql.NVarChar(255)
  }
}

function coerceValue(col, raw, meta) {
  if (raw === '' || raw === null || raw === undefined) {
    if (meta.optional) return null
    throw apiError(`${col} is required.`)
  }
  if (meta.type === 'int') {
    const n = Number(raw)
    if (!Number.isInteger(n) || n < -2147483648 || n > 2147483647) throw apiError(`${col} must be a valid integer.`)
    if (meta.ref && n < 1) throw apiError(`${col} must be a valid selection.`)
    return n
  }
  if (meta.type === 'decimal') {
    const n = Number(raw)
    if (!Number.isFinite(n)) throw apiError(`${col} must be a valid number.`)
    return n
  }
  if (meta.type === 'bit') {
    if (typeof raw === 'boolean') return raw ? 1 : 0
    if (raw === 1 || raw === '1' || raw === 'true') return 1
    if (raw === 0 || raw === '0' || raw === 'false') return 0
    throw apiError(`${col} must be true or false.`)
  }
  if (meta.type === 'date') {
    const s = String(raw).slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(`${s}T00:00:00Z`))) {
      throw apiError(`${col} must be a valid date (YYYY-MM-DD).`)
    }
    return new Date(`${s}T00:00:00Z`)
  }
  const s = String(raw).trim()
  if (!s && !meta.optional) throw apiError(`${col} is required.`)
  if (meta.length && s.length > meta.length) throw apiError(`${col} exceeds maximum length of ${meta.length}.`)
  return s
}

function csvEscape(v) {
  if (v === null || v === undefined) return ''
  const s = v instanceof Date ? v.toISOString() : String(v)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function sendCsv(res, filename, rows) {
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
  if (!rows.length) return res.send('')
  const cols = Object.keys(rows[0])
  const lines = [cols.map(csvEscape).join(',')]
  for (const r of rows) lines.push(cols.map(c => csvEscape(r[c])).join(','))
  res.send('\uFEFF' + lines.join('\r\n'))
}

function formatRows(rows) {
  return rows.map(row => Object.fromEntries(Object.entries(row).map(([k, v]) => [
    k,
    v instanceof Date && !/(timestamp|_at|until)$/.test(k) ? v.toISOString().slice(0, 10) : v,
  ])))
}

async function friendlyDbError(req, table, id, error) {
  const num = Number(error.number || error.originalError?.info?.number)
  if (num === 50014 && table === 'purchase_orders') {
    const allocId = req.body?.allocation_id
    if (allocId) {
      const r = await req.db.request().input('aid', sql.Int, Number(allocId))
        .query('SELECT cost_category, variance FROM dbo.budget_allocations WHERE allocation_id = @aid')
      if (r.recordset[0]) {
        const { cost_category, variance } = r.recordset[0]
        const fmt = Number(variance).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
        return apiError(`Cannot save: this purchase order would exceed the remaining budget of PKR ${fmt} for ${cost_category}.`, 409)
      }
    }
  }
  if (num === 547 && req.method === 'DELETE') {
    const deps = []
    if (table === 'projects') {
      const r = await req.db.request().input('id', sql.Int, id).query(`
        SELECT (SELECT COUNT(*) FROM dbo.milestones WHERE project_id=@id) AS milestones,
               (SELECT COUNT(*) FROM dbo.contracts WHERE project_id=@id) AS contracts,
               (SELECT COUNT(*) FROM dbo.budget_allocations WHERE project_id=@id) AS budget_allocations,
               (SELECT COUNT(*) FROM dbo.purchase_requests WHERE project_id=@id) AS purchase_requests,
               (SELECT COUNT(*) FROM dbo.purchase_orders WHERE project_id=@id) AS purchase_orders,
               (SELECT COUNT(*) FROM dbo.site_inspections WHERE project_id=@id) AS site_inspections,
               (SELECT COUNT(*) FROM dbo.project_assignments WHERE project_id=@id) AS project_assignments`)
      for (const [k, v] of Object.entries(r.recordset[0])) if (v > 0) deps.push(`${v} ${k.replace(/_/g, ' ')}`)
    } else if (table === 'project_managers') {
      const r = await req.db.request().input('id', sql.Int, id).query(`
        SELECT (SELECT COUNT(*) FROM dbo.projects WHERE manager_id=@id) AS projects,
               (SELECT COUNT(*) FROM dbo.payment_certificates WHERE certified_by=@id) AS payment_certificates,
               (SELECT COUNT(*) FROM dbo.purchase_requests WHERE requested_by=@id OR approved_by=@id) AS purchase_requests,
               (SELECT COUNT(*) FROM dbo.users WHERE manager_id=@id) AS users`)
      for (const [k, v] of Object.entries(r.recordset[0])) if (v > 0) deps.push(`${v} ${k.replace(/_/g, ' ')}`)
    } else if (table === 'subcontractors') {
      const r = await req.db.request().input('id', sql.Int, id).query(`SELECT COUNT(*) AS contracts FROM dbo.contracts WHERE subcontractor_id=@id`)
      if (r.recordset[0].contracts > 0) deps.push(`${r.recordset[0].contracts} contracts`)
    } else if (table === 'contracts') {
      const r = await req.db.request().input('id', sql.Int, id).query(`
        SELECT (SELECT COUNT(*) FROM dbo.payment_certificates WHERE contract_id=@id) AS payment_certificates,
               (SELECT COUNT(*) FROM dbo.site_inspections WHERE contract_id=@id) AS site_inspections`)
      for (const [k, v] of Object.entries(r.recordset[0])) if (v > 0) deps.push(`${v} ${k.replace(/_/g, ' ')}`)
    } else if (table === 'milestones') {
      const r = await req.db.request().input('id', sql.Int, id).query(`SELECT COUNT(*) AS payment_certificates FROM dbo.payment_certificates WHERE milestone_id=@id`)
      if (r.recordset[0].payment_certificates > 0) deps.push(`${r.recordset[0].payment_certificates} payment certificates`)
    } else if (table === 'suppliers') {
      const r = await req.db.request().input('id', sql.Int, id).query(`SELECT COUNT(*) AS purchase_orders FROM dbo.purchase_orders WHERE supplier_id=@id`)
      if (r.recordset[0].purchase_orders > 0) deps.push(`${r.recordset[0].purchase_orders} purchase orders`)
    } else if (table === 'purchase_requests') {
      const r = await req.db.request().input('id', sql.Int, id).query(`SELECT COUNT(*) AS purchase_orders FROM dbo.purchase_orders WHERE request_id=@id`)
      if (r.recordset[0].purchase_orders > 0) deps.push(`${r.recordset[0].purchase_orders} purchase orders`)
    } else if (table === 'budget_allocations') {
      const r = await req.db.request().input('id', sql.Int, id).query(`SELECT COUNT(*) AS purchase_orders FROM dbo.purchase_orders WHERE allocation_id=@id`)
      if (r.recordset[0].purchase_orders > 0) deps.push(`${r.recordset[0].purchase_orders} purchase orders`)
    }
    if (deps.length) {
      return apiError(`Cannot delete: ${deps.join(', ')} depend on this ${table.replace(/_/g, ' ').replace(/s$/, '')}.`, 409)
    }
  }
  return error
}

// 1. ADMIN DASHBOARD
admin.get('/dashboard', wrap(async (req, res) => {
  const result = await req.db.request().query(`
    SELECT
      (SELECT COUNT(*) FROM dbo.projects) AS total_projects,
      (SELECT COUNT(*) FROM dbo.projects WHERE status = N'Planning') AS planning_projects,
      (SELECT COUNT(*) FROM dbo.projects WHERE status = N'Active') AS active_projects,
      (SELECT COUNT(*) FROM dbo.projects WHERE status = N'Completed') AS completed_projects,
      (SELECT COUNT(*) FROM dbo.contracts WHERE status = N'Active') AS active_contracts,
      (SELECT COALESCE(SUM(contract_value), 0) FROM dbo.contracts WHERE status = N'Active') AS active_contracts_value,
      (SELECT COALESCE(SUM(allocated_amount), 0) FROM dbo.budget_allocations) AS total_allocated,
      (SELECT COALESCE(SUM(spent_to_date), 0) FROM dbo.budget_allocations) AS total_spent,
      (SELECT COALESCE(SUM(committed_amount), 0) FROM dbo.budget_allocations) AS total_committed,
      (SELECT COUNT(*) FROM dbo.purchase_requests WHERE approval_status = N'Pending') AS pending_requests,
      (SELECT COUNT(*) FROM dbo.payment_certificates WHERE payment_status = N'Approved') AS awaiting_payment_count,
      (SELECT COALESCE(SUM(net_payment_due), 0) FROM dbo.payment_certificates WHERE payment_status = N'Approved') AS awaiting_payment_amount,
      (SELECT COUNT(*) FROM dbo.subcontractors WHERE blacklist_flag = 1) AS blacklisted_subcontractors,
      (SELECT COUNT(*) FROM dbo.users WHERE account_status = N'Pending') AS pending_users;

    SELECT t.name AS table_name, SUM(p.rows) AS row_count
    FROM sys.tables t
    JOIN sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0, 1)
    WHERE t.schema_id = SCHEMA_ID('dbo') AND t.name <> 'refresh_tokens'
    GROUP BY t.name
    ORDER BY t.name;

    SELECT TOP 15
      a.log_id, a.action_timestamp, a.user_role, a.action_type, a.table_affected,
      a.record_id_affected, a.user_id, a.actor_name, a.change_reason,
      (SELECT * FROM dbo.audit_fields(a.old_value, a.new_value) FOR JSON PATH, INCLUDE_NULL_VALUES) AS changes
    FROM dbo.vw_admin_audit_readable a
    ORDER BY a.action_timestamp DESC, a.log_id DESC;

    SELECT TOP 8
      p.project_id, p.project_name,
      COALESCE(SUM(ba.allocated_amount), 0) AS allocated,
      COALESCE(SUM(ba.spent_to_date), 0) AS spent,
      COALESCE(SUM(ba.committed_amount), 0) AS committed
    FROM dbo.projects p
    LEFT JOIN dbo.budget_allocations ba ON ba.project_id = p.project_id
    GROUP BY p.project_id, p.project_name
    ORDER BY allocated DESC, p.project_id;

    SELECT
      CONVERT(DATE, DATEADD(HOUR, 5, action_timestamp)) AS day,
      COUNT(*) AS total,
      SUM(CASE WHEN action_type = N'INSERT' THEN 1 ELSE 0 END) AS inserts,
      SUM(CASE WHEN action_type = N'UPDATE' THEN 1 ELSE 0 END) AS updates,
      SUM(CASE WHEN action_type = N'DELETE' THEN 1 ELSE 0 END) AS deletes
    FROM dbo.audit_logs
    WHERE action_timestamp >= DATEADD(DAY, -14, SYSUTCDATETIME())
    GROUP BY CONVERT(DATE, DATEADD(HOUR, 5, action_timestamp))
    ORDER BY day ASC;
  `)

  const tableCounts = {}
  for (const r of result.recordsets[1]) tableCounts[r.table_name] = Number(r.row_count)

  res.json({
    data: {
      kpis: result.recordsets[0][0],
      tableCounts,
      recentChanges: result.recordsets[2].map(r => ({
        ...r,
        changes: r.changes ? JSON.parse(r.changes) : [],
      })),
      budgetByProject: result.recordsets[3],
      activity14Days: formatRows(result.recordsets[4]),
    },
  })
}))

// 2. LOOKUPS FOR FOREIGN KEY DROPDOWNS
admin.get('/lookups', wrap(async (req, res) => {
  const result = await req.db.request().query(`
    SELECT project_id AS id, project_name AS label, status FROM dbo.projects ORDER BY project_name;
    SELECT manager_id AS id, full_name AS label, approval_authority_limit FROM dbo.project_managers ORDER BY full_name;
    SELECT subcontractor_id AS id, company_name AS label, blacklist_flag FROM dbo.subcontractors ORDER BY company_name;
    SELECT c.contract_id AS id, CONCAT(p.project_name, N' — ', s.company_name, N' (#', c.contract_id, N')') AS label, c.project_id
      FROM dbo.contracts c JOIN dbo.projects p ON p.project_id = c.project_id JOIN dbo.subcontractors s ON s.subcontractor_id = c.subcontractor_id ORDER BY c.contract_id DESC;
    SELECT m.milestone_id AS id, CONCAT(p.project_name, N' — ', m.milestone_name, N' (', m.status, N')') AS label, m.project_id, m.status
      FROM dbo.milestones m JOIN dbo.projects p ON p.project_id = m.project_id ORDER BY m.milestone_id DESC;
    SELECT supplier_id AS id, CONCAT(company_name, N' (', material_category, N')') AS label FROM dbo.suppliers ORDER BY company_name;
    SELECT r.request_id AS id, CONCAT(N'#', r.request_id, N' ', p.project_name, N' — ', LEFT(r.material_description, 45)) AS label, r.project_id, r.approval_status
      FROM dbo.purchase_requests r JOIN dbo.projects p ON p.project_id = r.project_id ORDER BY r.request_id DESC;
    SELECT ba.allocation_id AS id, CONCAT(p.project_name, N' — ', ba.cost_category, N' (Avail: PKR ', FORMAT(ba.variance, 'N0'), N')') AS label, ba.project_id, ba.variance
      FROM dbo.budget_allocations ba JOIN dbo.projects p ON p.project_id = ba.project_id ORDER BY p.project_name, ba.cost_category;
    SELECT user_id AS id, CONCAT(full_name, N' (', email, N')') AS label, account_status FROM dbo.users ORDER BY full_name;
    SELECT role_id AS id, role_name AS label FROM dbo.roles ORDER BY role_id;
  `)
  const keys = ['projects', 'project_managers', 'subcontractors', 'contracts', 'milestones', 'suppliers', 'purchase_requests', 'budget_allocations', 'users', 'roles']
  const lookups = {}
  keys.forEach((k, i) => { lookups[k] = result.recordsets[i] })
  res.json({ data: lookups })
}))

// 3. DATA MANAGER: LIST + SEARCH + FILTER + SORT + PAGINATION + CSV EXPORT
admin.get('/tables/:table', wrap(async (req, res) => {
  const table = assertTable(req.params.table)
  const schema = adminSchema[table]
  const pk = PK[table]
  const baseSql = TABLE_SELECT[table]

  const request = req.db.request()
  const where = []

  const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''
  if (q) {
    request.input('q', sql.NVarChar(200), `%${q}%`)
    const searchable = Object.entries(schema)
      .filter(([, m]) => ['nvarchar', 'int', 'decimal'].includes(m.type))
      .map(([col]) => `CONVERT(NVARCHAR(MAX), t.[${col}]) LIKE @q`)
    if (searchable.length) where.push(`(${searchable.join(' OR ')})`)
  }

  // Per-column exact / text filters (whitelisted against adminSchema)
  for (const [col, meta] of Object.entries(schema)) {
    const val = req.query[`f_${col}`]
    if (val === undefined || val === '') continue
    const param = `f_${col}`
    if (meta.type === 'nvarchar') {
      request.input(param, sql.NVarChar(200), `%${String(val).trim()}%`)
      where.push(`t.[${col}] LIKE @${param}`)
    } else if (meta.type === 'int' || meta.type === 'bit') {
      const n = Number(val)
      if (!Number.isInteger(n)) throw apiError(`Invalid filter value for ${col}.`)
      request.input(param, sql.Int, n)
      where.push(`t.[${col}] = @${param}`)
    } else if (meta.type === 'date') {
      request.input(param, sql.Date, coerceValue(col, val, meta))
      where.push(`t.[${col}] = @${param}`)
    }
  }

  const statusVal = typeof req.query.status === 'string' ? req.query.status.trim() : ''
  if (statusVal && STATUS_COL[table]) {
    request.input('status_filter', sql.NVarChar(50), statusVal)
    where.push(`t.[${STATUS_COL[table]}] = @status_filter`)
  }

  const dateCol = DATE_COL[table]
  if (dateCol) {
    if (req.query.from) {
      const fromD = pktToUtc(req.query.from, false)
      request.input('date_from', sql.DateTime2, fromD)
      where.push(`t.[${dateCol}] >= @date_from`)
    }
    if (req.query.to) {
      const toD = pktToUtc(req.query.to, true)
      request.input('date_to', sql.DateTime2, toD)
      where.push(`t.[${dateCol}] < @date_to`)
    }
  }

  const whereClause = where.length ? ` WHERE ${where.join(' AND ')}` : ''
  const sortCol = typeof req.query.sort === 'string' && Object.hasOwn(schema, req.query.sort) ? req.query.sort : pk
  const sortDir = String(req.query.order || '').toLowerCase() === 'asc' ? 'ASC' : 'DESC'

  if (req.query.format === 'csv') {
    const csvRes = await request.query(`${baseSql}${whereClause} ORDER BY t.[${sortCol}] ${sortDir}`)
    return sendCsv(res, `${table}_${new Date().toISOString().slice(0, 10)}.csv`, formatRows(csvRes.recordset))
  }

  const page = Math.max(1, parseInt(req.query.page, 10) || 1)
  const pageSize = Math.min(200, Math.max(1, parseInt(req.query.page_size || req.query.limit, 10) || 25))
  request.input('offset', sql.Int, (page - 1) * pageSize)
  request.input('pageSize', sql.Int, pageSize)

  const result = await request.query(`
    SELECT COUNT(*) AS total FROM dbo.[${table}] t${whereClause};
    ${baseSql}${whereClause}
    ORDER BY t.[${sortCol}] ${sortDir}
    OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY;
  `)

  const total = result.recordsets[0][0].total
  res.json({
    data: formatRows(result.recordsets[1]),
    pagination: {
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    },
  })
}))

// 4. DATA MANAGER: ROW DETAIL + RELATED RECORDS + RECORD HISTORY
admin.get('/tables/:table/:id', wrap(async (req, res) => {
  const table = assertTable(req.params.table)
  const id = parseId(req.params.id)
  const pk = PK[table]

  const rowRes = await req.db.request().input('id', sql.Int, id)
    .query(`${TABLE_SELECT[table]} WHERE t.[${pk}] = @id`)
  if (!rowRes.recordset[0]) throw apiError('Record not found.', 404)

  const histRes = await req.db.request().input('t', sql.NVarChar(50), table).input('id', sql.Int, id)
    .query(`SELECT TOP 50 a.log_id, a.action_timestamp, a.user_role, a.action_type, a.table_affected, a.record_id_affected, a.user_id, a.actor_name, a.change_reason,
      (SELECT * FROM dbo.audit_fields(a.old_value, a.new_value) FOR JSON PATH, INCLUDE_NULL_VALUES) AS changes
      FROM dbo.vw_admin_audit_readable a
      WHERE a.table_affected = @t AND a.record_id_affected = @id
      ORDER BY a.action_timestamp DESC, a.log_id DESC`)

  const related = {}
  if (table === 'projects') {
    const rel = await req.db.request().input('id', sql.Int, id).query(`
      SELECT milestone_id, milestone_name, status, completion_pct, planned_end, milestone_value FROM dbo.milestones WHERE project_id = @id ORDER BY milestone_id;
      SELECT c.contract_id, s.company_name AS subcontractor_name, c.contract_value, c.status FROM dbo.contracts c JOIN dbo.subcontractors s ON s.subcontractor_id = c.subcontractor_id WHERE c.project_id = @id;
      SELECT allocation_id, cost_category, allocated_amount, spent_to_date, committed_amount, variance FROM dbo.budget_allocations WHERE project_id = @id;
      SELECT po.po_id, s.company_name AS supplier_name, po.total_po_value, po.po_status, po.order_date FROM dbo.purchase_orders po JOIN dbo.suppliers s ON s.supplier_id = po.supplier_id WHERE po.project_id = @id ORDER BY po.po_id DESC;
      SELECT inspection_id, inspection_date, inspection_type, overall_rating, violations_found FROM dbo.site_inspections WHERE project_id = @id ORDER BY inspection_date DESC;
    `)
    related.milestones = formatRows(rel.recordsets[0])
    related.contracts = formatRows(rel.recordsets[1])
    related.budget_allocations = formatRows(rel.recordsets[2])
    related.purchase_orders = formatRows(rel.recordsets[3])
    related.site_inspections = formatRows(rel.recordsets[4])
  } else if (table === 'contracts') {
    const rel = await req.db.request().input('id', sql.Int, id).query(`
      SELECT certificate_id, milestone_id, gross_amount, retention_deducted, net_payment_due, payment_status, certificate_date FROM dbo.payment_certificates WHERE contract_id = @id;
      SELECT inspection_id, inspection_date, inspection_type, overall_rating, violations_found FROM dbo.site_inspections WHERE contract_id = @id;
    `)
    related.payment_certificates = formatRows(rel.recordsets[0])
    related.site_inspections = formatRows(rel.recordsets[1])
  } else if (table === 'subcontractors') {
    const rel = await req.db.request().input('id', sql.Int, id).query(`
      SELECT c.contract_id, p.project_name, c.contract_value, c.status FROM dbo.contracts c JOIN dbo.projects p ON p.project_id = c.project_id WHERE c.subcontractor_id = @id;
    `)
    related.contracts = formatRows(rel.recordsets[0])
  } else if (table === 'purchase_requests') {
    const rel = await req.db.request().input('id', sql.Int, id).query(`
      SELECT po_id, supplier_id, quantity, unit_price, total_po_value, po_status FROM dbo.purchase_orders WHERE request_id = @id;
    `)
    related.purchase_orders = formatRows(rel.recordsets[0])
  }

  res.json({
    data: formatRows(rowRes.recordset)[0],
    related,
    history: histRes.recordset.map(r => ({ ...r, changes: r.changes ? JSON.parse(r.changes) : [] })),
  })
}))

// 5. DATA MANAGER: CREATE / UPDATE / DELETE (WITH MANDATORY REASON & FULL TRIGGER ENFORCEMENT)
admin.post('/tables/:table', reason, wrap(async (req, res) => {
  const table = assertTable(req.params.table)
  if (['audit_logs', 'users', 'roles'].includes(table)) {
    throw apiError(table === 'users' ? 'Use the Users section to manage accounts.' : `${table} records cannot be created here.`, 403)
  }
  const schema = adminSchema[table]
  const body = req.body || {}
  const cols = []
  const params = []
  const request = req.db.request()

  for (const [col, meta] of Object.entries(schema)) {
    if (meta.read) continue
    if (body[col] === undefined && meta.optional) continue
    if (body[col] === undefined && col === 'spent_to_date') continue
    if (body[col] === undefined && col === 'committed_amount') continue
    if (body[col] === undefined && col === 'retention_deducted') continue
    if (body[col] === undefined && col === 'net_payment_due') continue
    if (body[col] === undefined && col === 'performance_score') continue
    if (body[col] === undefined && col === 'reliability_score') continue
    if (body[col] === undefined && col === 'blacklist_flag') continue
    const val = coerceValue(col, body[col], meta)
    cols.push(`[${col}]`)
    params.push(`@${col}`)
    request.input(col, sqlTypeFor(meta), val)
  }
  if (!cols.length) throw apiError('No fields provided.')

  const pk = PK[table]
  try {
    const inserted = await request.query(`
      DECLARE @out TABLE (id INT);
      INSERT INTO dbo.[${table}] (${cols.join(', ')})
      OUTPUT INSERTED.[${pk}] INTO @out(id)
      VALUES (${params.join(', ')});
      SELECT id FROM @out;
    `)
    const newId = inserted.recordset[0].id
    const rowRes = await req.db.request().input('id', sql.Int, newId).query(`${TABLE_SELECT[table]} WHERE t.[${pk}] = @id`)
    res.status(201).json({ data: formatRows(rowRes.recordset)[0], ok: true })
  } catch (error) {
    throw await friendlyDbError(req, table, null, error)
  }
}))

admin.put('/tables/:table/:id', reason, wrap(async (req, res) => {
  const table = assertTable(req.params.table)
  const id = parseId(req.params.id)
  if (table === 'audit_logs') throw apiError('Audit logs are immutable and cannot be edited.', 403)
  if (table === 'users') throw apiError('Use the Users section to edit accounts.', 403)

  const schema = adminSchema[table]
  const pk = PK[table]
  const body = req.body || {}
  const sets = []
  const request = req.db.request().input('pk_id', sql.Int, id)

  for (const [col, meta] of Object.entries(schema)) {
    if (meta.read || !Object.hasOwn(body, col)) continue
    // Prevent editing trigger-maintained computed/score fields directly
    if (['spent_to_date', 'committed_amount', 'retention_deducted', 'net_payment_due', 'performance_score', 'reliability_score', 'blacklist_flag'].includes(col)) {
      continue
    }
    const val = coerceValue(col, body[col], meta)
    sets.push(`[${col}] = @${col}`)
    request.input(col, sqlTypeFor(meta), val)
  }
  if (!sets.length) throw apiError('No editable fields provided.')

  try {
    const upd = await request.query(`UPDATE dbo.[${table}] SET ${sets.join(', ')} WHERE [${pk}] = @pk_id; SELECT @@ROWCOUNT AS n;`)
    if (!upd.recordset[0].n) throw apiError('Record not found.', 404)
    const rowRes = await req.db.request().input('id', sql.Int, id).query(`${TABLE_SELECT[table]} WHERE t.[${pk}] = @id`)
    res.json({ data: formatRows(rowRes.recordset)[0], ok: true })
  } catch (error) {
    throw await friendlyDbError(req, table, id, error)
  }
}))

admin.delete('/tables/:table/:id', reason, wrap(async (req, res) => {
  const table = assertTable(req.params.table)
  const id = parseId(req.params.id)
  if (table === 'audit_logs') throw apiError('Audit logs are immutable and cannot be deleted.', 403)
  if (table === 'users') throw apiError('Disable user accounts instead of deleting them.', 403)
  if (table === 'roles') throw apiError('System roles cannot be deleted.', 403)

  const pk = PK[table]
  try {
    const del = await req.db.request().input('id', sql.Int, id).query(`DELETE FROM dbo.[${table}] WHERE [${pk}] = @id; SELECT @@ROWCOUNT AS n;`)
    if (!del.recordset[0].n) throw apiError('Record not found.', 404)
    res.json({ ok: true })
  } catch (error) {
    throw await friendlyDbError(req, table, id, error)
  }
}))

// 6. CHANGE HISTORY VIEWER (POWERED BY usp_audit_search + audit_fields OPENJSON)
admin.get('/audit', wrap(async (req, res) => {
  const fromUtc = pktToUtc(req.query.from, false)
  const toUtc = pktToUtc(req.query.to, true)
  const table = req.query.table ? String(req.query.table).trim() : null
  const action = req.query.action ? String(req.query.action).trim().toUpperCase() : null
  const role = req.query.role ? String(req.query.role).trim() : null
  const userId = req.query.user_id ? parseId(req.query.user_id) : null
  const recordId = req.query.record_id ? parseId(req.query.record_id) : null

  if (table && !Object.hasOwn(adminSchema, table)) throw apiError('Invalid table filter.')
  if (action && !['INSERT', 'UPDATE', 'DELETE'].includes(action)) throw apiError('Invalid action filter.')

  const isCsv = req.query.format === 'csv'
  const page = isCsv ? 1 : Math.max(1, parseInt(req.query.page, 10) || 1)
  const pageSize = isCsv ? 500 : Math.min(200, Math.max(1, parseInt(req.query.page_size, 10) || 25))

  const result = await req.db.request()
    .input('from', sql.DateTime2, fromUtc)
    .input('to', sql.DateTime2, toUtc)
    .input('table', sql.NVarChar(128), table)
    .input('action', sql.VarChar(10), action)
    .input('user_id', sql.Int, userId)
    .input('record_id', sql.Int, recordId)
    .input('page', sql.Int, page)
    .input('page_size', sql.Int, pageSize)
    .input('role', sql.NVarChar(50), role)
    .execute('dbo.usp_audit_search')

  const rows = result.recordsets[0].map(r => ({
    ...r,
    changes: r.changes ? JSON.parse(r.changes) : [],
  }))

  if (isCsv) {
    const flat = rows.map(r => ({
      log_id: r.log_id,
      timestamp_utc: r.action_timestamp,
      actor: r.actor_name,
      role: r.user_role,
      action: r.action_type,
      table: r.table_affected,
      record_id: r.record_id_affected,
      reason: r.change_reason || '',
      changed_fields: r.changes.map(c => `${c.field_name}: ${c.old_value ?? 'null'} -> ${c.new_value ?? 'null'}`).join('; '),
    }))
    return sendCsv(res, `audit_history_${new Date().toISOString().slice(0, 10)}.csv`, flat)
  }

  const total = result.recordsets[1]?.[0]?.total || 0
  res.json({
    data: rows,
    pagination: { total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
    summary: {
      total,
      byTable: result.recordsets[2] || [],
      byAction: result.recordsets[3] || [],
      topActors: result.recordsets[4] || [],
      byDay: formatRows(result.recordsets[5] || []),
    },
  })
}))

admin.get('/audit/actors', wrap(async (req, res) => {
  const r = await req.db.request().query(`
    SELECT user_id, full_name, email FROM dbo.users ORDER BY full_name;
    SELECT role_name FROM dbo.roles ORDER BY role_id;
  `)
  res.json({ data: { users: r.recordsets[0], roles: r.recordsets[1].map(x => x.role_name) } })
}))

export default admin
