import { sql } from '../config/db.js'

const dateOnlyFields = new Set([
  'start_date', 'end_date', 'planned_start', 'planned_end', 'actual_end',
  'inspection_date', 'certificate_date', 'request_date', 'order_date',
  'delivery_date', 'actual_delivery_date',
])

const entityConfig = {
  projectManagers: {
    table: 'project_managers',
    key: 'manager_id',
    fields: ['full_name', 'email', 'phone', 'certification_no', 'approval_authority_limit'],
    required: ['full_name', 'email', 'phone', 'certification_no', 'approval_authority_limit'],
    search: ['full_name', 'email', 'certification_no'],
    select: 't.*',
    roles: ['Project Director'],
    types: {
      manager_id: sql.Int,
      full_name: sql.NVarChar(100),
      email: sql.NVarChar(100),
      phone: sql.NVarChar(20),
      certification_no: sql.NVarChar(50),
      approval_authority_limit: sql.Decimal(14, 2),
    },
  },
  projects: {
    table: 'projects',
    key: 'project_id',
    fields: ['manager_id', 'project_name', 'client_name', 'location', 'start_date', 'end_date', 'total_budget', 'status'],
    required: ['manager_id', 'project_name', 'client_name', 'location', 'start_date', 'end_date', 'total_budget', 'status'],
    search: ['project_name', 'client_name', 'location'],
    select: 't.*, pm.full_name AS manager_name',
    joins: 'JOIN dbo.project_managers pm ON pm.manager_id = t.manager_id',
    roles: ['Project Director'],
    types: {
      project_id: sql.Int,
      manager_id: sql.Int,
      project_name: sql.NVarChar(150),
      client_name: sql.NVarChar(100),
      location: sql.NVarChar(120),
      start_date: sql.Date,
      end_date: sql.Date,
      total_budget: sql.Decimal(15, 2),
      status: sql.NVarChar(20),
    },
  },
  milestones: {
    table: 'milestones',
    key: 'milestone_id',
    fields: ['project_id', 'milestone_name', 'planned_start', 'planned_end', 'actual_end', 'completion_pct', 'milestone_value', 'status'],
    required: ['project_id', 'milestone_name', 'planned_start', 'planned_end', 'completion_pct', 'milestone_value', 'status'],
    search: ['milestone_name'],
    select: 't.*, p.project_name',
    joins: 'JOIN dbo.projects p ON p.project_id = t.project_id',
    roles: ['Site Engineer', 'Project Manager', 'Project Director'],
    types: {
      milestone_id: sql.Int,
      project_id: sql.Int,
      milestone_name: sql.NVarChar(120),
      planned_start: sql.Date,
      planned_end: sql.Date,
      actual_end: sql.Date,
      completion_pct: sql.Decimal(5, 2),
      milestone_value: sql.Decimal(14, 2),
      status: sql.NVarChar(20),
    },
  },
  budgetAllocations: {
    table: 'budget_allocations',
    key: 'allocation_id',
    fields: ['project_id', 'cost_category', 'allocated_amount', 'spent_to_date', 'committed_amount'],
    writeFields: ['project_id', 'cost_category', 'allocated_amount'],
    required: ['project_id', 'cost_category', 'allocated_amount'],
    search: ['cost_category'],
    select: 't.*, p.project_name',
    joins: 'JOIN dbo.projects p ON p.project_id = t.project_id',
    roles: ['Project Director'],
    types: {
      allocation_id: sql.Int,
      project_id: sql.Int,
      cost_category: sql.NVarChar(20),
      allocated_amount: sql.Decimal(14, 2),
      spent_to_date: sql.Decimal(14, 2),
      committed_amount: sql.Decimal(14, 2),
    },
  },
  subcontractors: {
    table: 'subcontractors',
    key: 'subcontractor_id',
    fields: ['company_name', 'trade_specialty', 'contact_person', 'phone', 'email'],
    required: ['company_name', 'trade_specialty', 'contact_person', 'phone', 'email'],
    search: ['company_name', 'trade_specialty', 'contact_person', 'email'],
    select: 't.*',
    roles: ['Project Director', 'Project Manager'],
    types: {
      subcontractor_id: sql.Int,
      company_name: sql.NVarChar(120),
      trade_specialty: sql.NVarChar(80),
      contact_person: sql.NVarChar(100),
      phone: sql.NVarChar(20),
      email: sql.NVarChar(120),
    },
  },
  contracts: {
    table: 'contracts',
    key: 'contract_id',
    fields: ['project_id', 'subcontractor_id', 'contract_value', 'retention_pct', 'start_date', 'end_date', 'scope_of_work', 'status'],
    required: ['project_id', 'subcontractor_id', 'contract_value', 'retention_pct', 'start_date', 'end_date', 'scope_of_work', 'status'],
    search: ['scope_of_work'],
    select: 't.*, p.project_name, s.company_name AS subcontractor_name, s.trade_specialty',
    joins: 'JOIN dbo.projects p ON p.project_id = t.project_id JOIN dbo.subcontractors s ON s.subcontractor_id = t.subcontractor_id',
    roles: ['Project Director', 'Project Manager'],
    types: {
      contract_id: sql.Int,
      project_id: sql.Int,
      subcontractor_id: sql.Int,
      contract_value: sql.Decimal(14, 2),
      retention_pct: sql.Decimal(4, 2),
      start_date: sql.Date,
      end_date: sql.Date,
      scope_of_work: sql.NVarChar(sql.MAX),
      status: sql.NVarChar(20),
    },
  },
  siteInspections: {
    table: 'site_inspections',
    key: 'inspection_id',
    fields: ['project_id', 'contract_id', 'inspector_name', 'inspection_date', 'inspection_type', 'violations_found', 'overall_rating', 'reinspection_required'],
    required: ['project_id', 'inspector_name', 'inspection_date', 'inspection_type', 'violations_found', 'overall_rating', 'reinspection_required'],
    search: ['inspector_name', 'inspection_type', 'overall_rating'],
    select: 't.*, p.project_name, s.company_name AS subcontractor_name',
    joins: 'JOIN dbo.projects p ON p.project_id = t.project_id LEFT JOIN dbo.contracts c ON c.contract_id = t.contract_id LEFT JOIN dbo.subcontractors s ON s.subcontractor_id = c.subcontractor_id',
    roles: ['Site Engineer', 'Project Manager', 'Project Director'],
    types: {
      inspection_id: sql.Int,
      project_id: sql.Int,
      contract_id: sql.Int,
      inspector_name: sql.NVarChar(100),
      inspection_date: sql.Date,
      inspection_type: sql.NVarChar(50),
      violations_found: sql.Int,
      overall_rating: sql.NVarChar(20),
      reinspection_required: sql.Bit,
    },
  },
  paymentCertificates: {
    table: 'payment_certificates',
    key: 'certificate_id',
    fields: ['contract_id', 'milestone_id', 'certified_by', 'gross_amount', 'certificate_date', 'payment_status'],
    required: ['contract_id', 'milestone_id', 'certified_by', 'gross_amount', 'certificate_date', 'payment_status'],
    search: ['payment_status'],
    select: 't.*, pm.full_name AS certified_by_name, p.project_name, s.company_name AS subcontractor_name, m.milestone_name, c.retention_pct',
    joins: 'JOIN dbo.project_managers pm ON pm.manager_id = t.certified_by JOIN dbo.contracts c ON c.contract_id = t.contract_id JOIN dbo.projects p ON p.project_id = c.project_id JOIN dbo.subcontractors s ON s.subcontractor_id = c.subcontractor_id JOIN dbo.milestones m ON m.milestone_id = t.milestone_id',
    roles: ['Project Manager', 'Project Director'],
    types: {
      certificate_id: sql.Int,
      contract_id: sql.Int,
      milestone_id: sql.Int,
      certified_by: sql.Int,
      gross_amount: sql.Decimal(14, 2),
      certificate_date: sql.Date,
      payment_status: sql.NVarChar(20),
    },
  },
  suppliers: {
    table: 'suppliers',
    key: 'supplier_id',
    fields: ['company_name', 'material_category', 'contact_person', 'phone', 'email'],
    required: ['company_name', 'material_category', 'contact_person', 'phone', 'email'],
    search: ['company_name', 'material_category', 'contact_person', 'email'],
    select: 't.*',
    roles: ['Procurement Officer', 'Project Director'],
    types: {
      supplier_id: sql.Int,
      company_name: sql.NVarChar(120),
      material_category: sql.NVarChar(20),
      contact_person: sql.NVarChar(100),
      phone: sql.NVarChar(20),
      email: sql.NVarChar(120),
    },
  },
  purchaseRequests: {
    table: 'purchase_requests',
    key: 'request_id',
    fields: ['project_id', 'requested_by', 'approved_by', 'material_description', 'estimated_cost', 'urgency_level', 'approval_status', 'request_date'],
    required: ['project_id', 'requested_by', 'material_description', 'estimated_cost', 'urgency_level'],
    search: ['material_description', 'approval_status'],
    select: 't.*, p.project_name, requester.full_name AS requester_name, approver.full_name AS approved_by_name',
    joins: 'JOIN dbo.projects p ON p.project_id = t.project_id JOIN dbo.project_managers requester ON requester.manager_id = t.requested_by LEFT JOIN dbo.project_managers approver ON approver.manager_id = t.approved_by',
    roles: ['Site Engineer', 'Project Manager', 'Project Director'],
    createRoles: ['Site Engineer'],
    updateRoles: ['Project Manager', 'Project Director'],
    deleteRoles: ['Project Manager', 'Project Director'],
    types: {
      request_id: sql.Int,
      project_id: sql.Int,
      requested_by: sql.Int,
      approved_by: sql.Int,
      material_description: sql.NVarChar(sql.MAX),
      estimated_cost: sql.Decimal(12, 2),
      urgency_level: sql.NVarChar(20),
      approval_status: sql.NVarChar(20),
      request_date: sql.Date,
    },
  },
  purchaseOrders: {
    table: 'purchase_orders',
    key: 'po_id',
    fields: ['request_id', 'supplier_id', 'project_id', 'allocation_id', 'quantity', 'unit_price', 'delivery_challan_no', 'order_date', 'delivery_date', 'actual_delivery_date', 'po_status'],
    required: ['request_id', 'supplier_id', 'project_id', 'allocation_id', 'quantity', 'unit_price'],
    search: ['po_status', 'delivery_challan_no'],
    select: 't.*, p.project_name, s.company_name AS supplier_name, s.material_category, r.material_description, ba.cost_category',
    joins: 'JOIN dbo.projects p ON p.project_id = t.project_id JOIN dbo.suppliers s ON s.supplier_id = t.supplier_id JOIN dbo.purchase_requests r ON r.request_id = t.request_id JOIN dbo.budget_allocations ba ON ba.allocation_id = t.allocation_id',
    roles: ['Procurement Officer', 'Project Director'],
    types: {
      po_id: sql.Int,
      request_id: sql.Int,
      supplier_id: sql.Int,
      project_id: sql.Int,
      allocation_id: sql.Int,
      quantity: sql.Decimal(12, 2),
      unit_price: sql.Decimal(14, 2),
      delivery_challan_no: sql.NVarChar(50),
      order_date: sql.Date,
      delivery_date: sql.Date,
      actual_delivery_date: sql.Date,
      po_status: sql.NVarChar(20),
    },
  },
  auditLogs: {
    table: 'audit_logs',
    key: 'log_id',
    fields: ['user_role', 'action_type', 'table_affected', 'record_id_affected', 'old_value', 'new_value'],
    required: [],
    search: ['user_role', 'action_type', 'table_affected'],
    select: 't.*',
    readOnly: true,
    types: {
      log_id: sql.Int,
      user_role: sql.NVarChar(50),
      action_type: sql.NVarChar(10),
      table_affected: sql.NVarChar(50),
      record_id_affected: sql.Int,
      old_value: sql.NVarChar(sql.MAX),
      new_value: sql.NVarChar(sql.MAX),
    },
  },
}

const tableOrder = [
  'projectManagers', 'projects', 'milestones', 'budgetAllocations',
  'subcontractors', 'contracts', 'siteInspections', 'paymentCertificates',
  'suppliers', 'purchaseRequests', 'purchaseOrders', 'auditLogs',
]

const keyForBootstrap = {
  projectManagers: 'Project_Managers',
  projects: 'Projects',
  milestones: 'Milestones',
  budgetAllocations: 'Budget_Allocations',
  subcontractors: 'Subcontractors',
  contracts: 'Contracts',
  siteInspections: 'Site_Inspections',
  paymentCertificates: 'Payment_Certificates',
  suppliers: 'Suppliers',
  purchaseRequests: 'Purchase_Requests',
  purchaseOrders: 'Purchase_Orders',
  auditLogs: 'Audit_Logs',
}

function apiError(message, status = 400) {
  const error = new Error(message)
  error.status = status
  return error
}

function coerceValue(type, value) {
  if (value === undefined || value === null || value === '') {
    return null
  }
  if (type === sql.Int) {
    const parsed = Number(value)
    if (!Number.isInteger(parsed)) throw apiError(`Expected integer value, got "${value}".`)
    return parsed
  }
  if (type === sql.Bit) {
    return Boolean(value === true || value === 1 || value === '1' || value === 'true')
  }
  if (type && type.type === sql.Decimal) {
    const parsed = Number(value)
    if (!Number.isFinite(parsed)) throw apiError(`Expected numeric value, got "${value}".`)
    return parsed
  }
  if (type === sql.Date) {
    return new Date(`${String(value).slice(0, 10)}T00:00:00Z`)
  }
  return String(value)
}

export function normalizeRows(rows) {
  return rows.map((row) => {
    const normalized = { ...row }
    for (const [key, value] of Object.entries(normalized)) {
      if (value instanceof Date) {
        normalized[key] = dateOnlyFields.has(key)
          ? value.toISOString().slice(0, 10)
          : value.toISOString()
      }
    }
    return normalized
  })
}

function bindInputs(request, inputs) {
  for (const { name, type, value } of inputs) {
    request.input(name, type, value)
  }
  return request
}

function buildWhere(config, queryObj) {
  const clauses = []
  const inputs = []
  let idx = 0

  for (const [field, rawValue] of Object.entries(queryObj)) {
    if (config.fields.includes(field) && rawValue !== undefined && rawValue !== '') {
      const paramName = `f_${idx++}`
      const sqlType = config.types[field] || sql.NVarChar(sql.MAX)
      clauses.push(`t.[${field}] = @${paramName}`)
      inputs.push({ name: paramName, type: sqlType, value: coerceValue(sqlType, rawValue) })
    }
  }

  const q = String(queryObj.q || '').trim()
  if (q && config.search.length) {
    const searchable = config.search.map((field) => `CONVERT(NVARCHAR(MAX), t.[${field}]) LIKE @search_q`)
    clauses.push(`(${searchable.join(' OR ')})`)
    inputs.push({ name: 'search_q', type: sql.NVarChar(255), value: `%${q}%` })
  }

  return {
    whereSql: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '',
    inputs,
  }
}

function validateBody(config, body, creating) {
  if (!body || Array.isArray(body) || typeof body !== 'object') {
    throw apiError('Request body must be a JSON object.')
  }
  const writableFields = config.writeFields || config.fields
  const invalid = Object.keys(body).filter((field) => !writableFields.includes(field))
  if (invalid.length) throw apiError(`Fields cannot be written here: ${invalid.join(', ')}.`)
  if (creating) {
    const missing = config.required.filter((field) => body[field] === undefined || body[field] === null || body[field] === '')
    if (missing.length) throw apiError(`Missing required fields: ${missing.join(', ')}.`)
  } else if (!Object.keys(body).length) {
    throw apiError('Provide at least one field to update.')
  }
}

export async function listEntity(req, res, next) {
  try {
    const config = entityConfig[req.params.resource]
    if (!config) throw apiError('Unknown entity.', 404)

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
    const limit = Math.min(250, Math.max(1, Number.parseInt(req.query.limit, 10) || 100))
    const offset = (page - 1) * limit
    const order = String(req.query.order || 'asc').toLowerCase() === 'desc' ? 'DESC' : 'ASC'
    const sort = String(req.query.sort || config.key)
    if (sort !== config.key && !config.fields.includes(sort)) {
      throw apiError(`Invalid sort field: ${sort}`)
    }

    const { whereSql, inputs } = buildWhere(config, req.query)
    const fromSql = `FROM dbo.[${config.table}] t ${config.joins || ''} ${whereSql}`

    const listReq = bindInputs(req.db.request(), inputs)
      .input('offset', sql.Int, offset)
      .input('limit', sql.Int, limit)
    const { recordset: rows } = await listReq.query(
      `SELECT ${config.select} ${fromSql} ORDER BY t.[${sort}] ${order} OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`,
    )

    const countReq = bindInputs(req.db.request(), inputs)
    const { recordset: countRows } = await countReq.query(
      `SELECT COUNT(*) AS total FROM dbo.[${config.table}] t ${whereSql}`,
    )

    const total = Number(countRows[0]?.total || 0)
    res.json({
      data: normalizeRows(rows),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    next(error)
  }
}

export async function getEntity(req, res, next) {
  try {
    const config = entityConfig[req.params.resource]
    if (!config) throw apiError('Unknown entity.', 404)
    if (!/^\d+$/.test(req.params.id)) throw apiError('Record ID must be a positive integer.')

    const { recordset: rows } = await req.db.request()
      .input('id', sql.Int, Number(req.params.id))
      .query(`SELECT ${config.select} FROM dbo.[${config.table}] t ${config.joins || ''} WHERE t.[${config.key}] = @id`)

    if (!rows.length) throw apiError('Record not found.', 404)
    res.json({ data: normalizeRows(rows)[0] })
  } catch (error) {
    next(error)
  }
}

export async function createEntity(req, res, next) {
  try {
    const config = entityConfig[req.params.resource]
    if (!config) throw apiError('Unknown entity.', 404)
    if (config.readOnly) throw apiError('Audit logs are read-only.', 405)
    if (!(config.createRoles || config.roles).includes(req.userRole)) {
      throw apiError('This role cannot create this record.', 403)
    }
    validateBody(config, req.body, true)

    const fields = Object.keys(req.body)
    const columns = fields.map((field) => `[${field}]`).join(', ')
    const valuesSql = fields.map((field) => `@${field}`).join(', ')

    const insertReq = req.db.request()
    for (const field of fields) {
      const sqlType = config.types[field] || sql.NVarChar(sql.MAX)
      insertReq.input(field, sqlType, coerceValue(sqlType, req.body[field]))
    }

    const { recordset: inserted } = await insertReq.query(
      `INSERT INTO dbo.[${config.table}] (${columns}) OUTPUT INSERTED.[${config.key}] AS id VALUES (${valuesSql})`,
    )
    const insertedId = inserted[0]?.id

    const { recordset: rows } = await req.db.request()
      .input('id', sql.Int, insertedId)
      .query(`SELECT ${config.select} FROM dbo.[${config.table}] t ${config.joins || ''} WHERE t.[${config.key}] = @id`)

    res.status(201).json({ data: normalizeRows(rows)[0] })
  } catch (error) {
    next(error)
  }
}

export async function updateEntity(req, res, next) {
  try {
    const config = entityConfig[req.params.resource]
    if (!config) throw apiError('Unknown entity.', 404)
    if (config.readOnly) throw apiError('Audit logs are read-only.', 405)
    if (!(config.updateRoles || config.roles).includes(req.userRole)) {
      throw apiError('This role cannot update this record.', 403)
    }
    if (req.params.resource === 'purchaseRequests'
        && ('approval_status' in (req.body || {}) || 'approved_by' in (req.body || {}))
        && !['Project Manager', 'Project Director'].includes(req.userRole)) {
      throw apiError('Only a Project Manager or Director can review a purchase request.', 403)
    }
    if (req.params.resource === 'paymentCertificates'
        && req.body?.payment_status === 'Paid'
        && req.userRole !== 'Project Director') {
      throw apiError('Only a Project Director can release a payment certificate.', 403)
    }
    if (req.params.resource === 'milestones' && req.body?.status === 'Certified') {
      throw apiError('Use the milestone certification workflow to certify completed work.', 409)
    }
    if (!/^\d+$/.test(req.params.id)) throw apiError('Record ID must be a positive integer.')
    validateBody(config, req.body, false)

    const id = Number(req.params.id)
    const { recordset: existing } = await req.db.request()
      .input('id', sql.Int, id)
      .query(`SELECT 1 FROM dbo.[${config.table}] WITH (UPDLOCK, HOLDLOCK) WHERE [${config.key}] = @id`)
    if (!existing.length) throw apiError('Record not found.', 404)

    const fields = Object.keys(req.body)
    const sets = fields.map((field) => `[${field}] = @${field}`).join(', ')
    const updateReq = req.db.request().input('id', sql.Int, id)
    for (const field of fields) {
      const sqlType = config.types[field] || sql.NVarChar(sql.MAX)
      updateReq.input(field, sqlType, coerceValue(sqlType, req.body[field]))
    }

    await updateReq.query(`UPDATE dbo.[${config.table}] SET ${sets} WHERE [${config.key}] = @id`)

    const { recordset: rows } = await req.db.request()
      .input('id', sql.Int, id)
      .query(`SELECT ${config.select} FROM dbo.[${config.table}] t ${config.joins || ''} WHERE t.[${config.key}] = @id`)

    res.json({ data: normalizeRows(rows)[0] })
  } catch (error) {
    next(error)
  }
}

export async function deleteEntity(req, res, next) {
  try {
    const config = entityConfig[req.params.resource]
    if (!config) throw apiError('Unknown entity.', 404)
    if (config.readOnly) throw apiError('Audit logs are read-only.', 405)
    if (!(config.deleteRoles || config.roles).includes(req.userRole)) {
      throw apiError('This role cannot delete this record.', 403)
    }
    if (!/^\d+$/.test(req.params.id)) throw apiError('Record ID must be a positive integer.')

    const result = await req.db.request()
      .input('id', sql.Int, Number(req.params.id))
      .query(`DELETE FROM dbo.[${config.table}] WHERE [${config.key}] = @id`)

    if (!result.rowsAffected[0]) throw apiError('Record not found.', 404)
    res.json({ message: 'Record deleted.' })
  } catch (error) {
    next(error)
  }
}

export async function bootstrap(req, res, next) {
  try {
    const payload = {}
    for (const resource of tableOrder) {
      const config = entityConfig[resource]
      const { recordset: rows } = await req.db.request().query(
        `SELECT TOP (1000) ${config.select} FROM dbo.[${config.table}] t ${config.joins || ''} ORDER BY t.[${config.key}] DESC`,
      )
      payload[keyForBootstrap[resource]] = normalizeRows(rows)
    }
    res.json(payload)
  } catch (error) {
    next(error)
  }
}

export { entityConfig, apiError }
