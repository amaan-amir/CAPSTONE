export const ADMIN_NAV = [
  { group: 'Overview', id: 'dashboard', label: 'Dashboard', path: '/admin' },
  { group: 'Projects & Planning', id: 'projects', label: 'Projects', path: '/admin/data/projects' },
  { group: 'Projects & Planning', id: 'milestones', label: 'Milestones', path: '/admin/data/milestones' },
  { group: 'Projects & Planning', id: 'project_assignments', label: 'Site Assignments', path: '/admin/data/project_assignments' },
  { group: 'Contractors & Contracts', id: 'subcontractors', label: 'Subcontractors', path: '/admin/data/subcontractors' },
  { group: 'Contractors & Contracts', id: 'contracts', label: 'Contracts', path: '/admin/data/contracts' },
  { group: 'Contractors & Contracts', id: 'site_inspections', label: 'Site Inspections', path: '/admin/data/site_inspections' },
  { group: 'Procurement', id: 'suppliers', label: 'Suppliers', path: '/admin/data/suppliers' },
  { group: 'Procurement', id: 'purchase_requests', label: 'Purchase Requests', path: '/admin/data/purchase_requests' },
  { group: 'Procurement', id: 'purchase_orders', label: 'Purchase Orders', path: '/admin/data/purchase_orders' },
  { group: 'Finance', id: 'budget_allocations', label: 'Budget Allocations', path: '/admin/data/budget_allocations' },
  { group: 'Finance', id: 'payment_certificates', label: 'Payment Certificates', path: '/admin/data/payment_certificates' },
  { group: 'People & Access', id: 'project_managers', label: 'Project Managers', path: '/admin/data/project_managers' },
  { group: 'People & Access', id: 'users', label: 'Users (Table)', path: '/admin/data/users' },
  { group: 'People & Access', id: 'roles', label: 'Roles', path: '/admin/data/roles' },
  { group: 'People & Access', id: 'audit_logs', label: 'Audit Logs (Raw)', path: '/admin/data/audit_logs' },
  { group: 'Controls', id: 'history', label: 'Change History', path: '/admin/history' },
  { group: 'Controls', id: 'user-management', label: 'User Management', path: '/admin/users' },
]

export const TABLE_META = {
  projects: {
    label: 'Projects',
    pk: 'project_id',
    statusCol: 'status',
    statuses: ['Planning', 'Active', 'Completed'],
    dateCol: 'start_date',
    defaultCols: ['project_id', 'project_name', 'manager_name', 'client_name', 'location', 'total_budget', 'status', 'start_date', 'end_date'],
    fields: [
      { name: 'project_id', label: 'Project ID', type: 'pk', readOnly: true },
      { name: 'project_name', label: 'Project Name', type: 'text', maxLength: 150, required: true },
      { name: 'manager_id', label: 'Project Manager', type: 'fk', ref: 'project_managers', displayField: 'manager_name', required: true },
      { name: 'client_name', label: 'Client Name', type: 'text', maxLength: 100, required: true },
      { name: 'location', label: 'Location', type: 'text', maxLength: 120, required: true },
      { name: 'start_date', label: 'Start Date', type: 'date', required: true },
      { name: 'end_date', label: 'End Date', type: 'date', required: true, helper: 'Must be on or after start date' },
      { name: 'total_budget', label: 'Total Budget (PKR)', type: 'money', min: 0, step: 1000, required: true },
      { name: 'status', label: 'Status', type: 'select', options: ['Planning', 'Active', 'Completed'], required: true },
    ],
  },
  milestones: {
    label: 'Milestones',
    pk: 'milestone_id',
    statusCol: 'status',
    statuses: ['Pending', 'InProgress', 'Certified'],
    dateCol: 'planned_start',
    defaultCols: ['project_id', 'milestone_id', 'milestone_name', 'planned_end', 'actual_end', 'completion_pct', 'milestone_value', 'status'],
    fields: [
      { name: 'milestone_id', label: 'Milestone ID', type: 'pk', readOnly: true },
      { name: 'project_id', label: 'Project', type: 'fk', ref: 'projects', displayField: 'project_name', required: true },
      { name: 'milestone_name', label: 'Milestone Name', type: 'text', maxLength: 120, required: true },
      { name: 'planned_start', label: 'Planned Start', type: 'date', required: true },
      { name: 'planned_end', label: 'Planned End', type: 'date', required: true },
      { name: 'actual_end', label: 'Actual End', type: 'date', optional: true, helper: 'Required when status is Certified' },
      { name: 'completion_pct', label: 'Completion (%)', type: 'pct', min: 0, max: 100, step: 0.01, required: true },
      { name: 'milestone_value', label: 'Milestone Value (PKR)', type: 'money', min: 0, step: 0.01, required: true },
      { name: 'status', label: 'Status', type: 'select', options: ['Pending', 'InProgress', 'Certified'], required: true, helper: 'Certified requires 100% completion & actual end date' },
    ],
  },
  project_assignments: {
    label: 'Site Assignments',
    pk: 'assignment_id',
    dateCol: 'assigned_at',
    defaultCols: ['assignment_id', 'project_name', 'user_name', 'user_email', 'assigned_at'],
    fields: [
      { name: 'assignment_id', label: 'Assignment ID', type: 'pk', readOnly: true },
      { name: 'project_id', label: 'Project', type: 'fk', ref: 'projects', displayField: 'project_name', required: true },
      { name: 'user_id', label: 'Site Engineer / User', type: 'fk', ref: 'users', displayField: 'user_name', required: true },
      { name: 'assigned_at', label: 'Assigned At', type: 'datetime', readOnly: true },
    ],
  },
  subcontractors: {
    label: 'Subcontractors',
    pk: 'subcontractor_id',
    defaultCols: ['subcontractor_id', 'company_name', 'trade_specialty', 'contact_person', 'phone', 'performance_score', 'blacklist_flag'],
    fields: [
      { name: 'subcontractor_id', label: 'Subcontractor ID', type: 'pk', readOnly: true },
      { name: 'company_name', label: 'Company Name', type: 'text', maxLength: 120, required: true },
      { name: 'trade_specialty', label: 'Trade Specialty', type: 'text', maxLength: 80, required: true },
      { name: 'contact_person', label: 'Contact Person', type: 'text', maxLength: 100, required: true },
      { name: 'phone', label: 'Phone', type: 'text', maxLength: 20, required: true },
      { name: 'email', label: 'Email', type: 'text', maxLength: 120, required: true },
      { name: 'performance_score', label: 'Performance Score', type: 'score', readOnly: true, helper: 'Trigger-maintained from site inspections (1.00 - 5.00)' },
      { name: 'blacklist_flag', label: 'Blacklisted', type: 'bool', readOnly: true, helper: 'Trigger-maintained (3+ violations or any Fail)' },
    ],
  },
  contracts: {
    label: 'Contracts',
    pk: 'contract_id',
    statusCol: 'status',
    statuses: ['Active', 'Suspended', 'Completed'],
    dateCol: 'start_date',
    defaultCols: ['contract_id', 'project_name', 'subcontractor_name', 'contract_value', 'retention_pct', 'start_date', 'end_date', 'status'],
    fields: [
      { name: 'contract_id', label: 'Contract ID', type: 'pk', readOnly: true },
      { name: 'project_id', label: 'Project', type: 'fk', ref: 'projects', displayField: 'project_name', required: true },
      { name: 'subcontractor_id', label: 'Subcontractor', type: 'fk', ref: 'subcontractors', displayField: 'subcontractor_name', required: true },
      { name: 'contract_value', label: 'Contract Value (PKR)', type: 'money', min: 0, step: 0.01, required: true },
      { name: 'retention_pct', label: 'Retention (%)', type: 'pct', min: 5, max: 10, step: 0.01, required: true, helper: 'Must be between 5% and 10%' },
      { name: 'start_date', label: 'Start Date', type: 'date', required: true },
      { name: 'end_date', label: 'End Date', type: 'date', required: true },
      { name: 'scope_of_work', label: 'Scope of Work', type: 'textarea', maxLength: 20000, required: true },
      { name: 'status', label: 'Status', type: 'select', options: ['Active', 'Suspended', 'Completed'], required: true },
    ],
  },
  site_inspections: {
    label: 'Site Inspections',
    pk: 'inspection_id',
    statusCol: 'overall_rating',
    statuses: ['Pass', 'Conditional', 'Fail'],
    dateCol: 'inspection_date',
    defaultCols: ['inspection_id', 'project_name', 'subcontractor_name', 'inspector_name', 'inspection_date', 'inspection_type', 'violations_found', 'overall_rating', 'reinspection_required'],
    fields: [
      { name: 'inspection_id', label: 'Inspection ID', type: 'pk', readOnly: true },
      { name: 'project_id', label: 'Project', type: 'fk', ref: 'projects', displayField: 'project_name', required: true },
      { name: 'contract_id', label: 'Contract (Optional)', type: 'fk', ref: 'contracts', displayField: 'subcontractor_name', optional: true },
      { name: 'inspector_name', label: 'Inspector Name', type: 'text', maxLength: 100, required: true },
      { name: 'inspection_date', label: 'Inspection Date', type: 'date', required: true },
      { name: 'inspection_type', label: 'Inspection Type', type: 'select', options: ['Safety', 'Structural', 'Quality'], required: true },
      { name: 'violations_found', label: 'Violations Found', type: 'number', min: 0, step: 1, required: true },
      { name: 'overall_rating', label: 'Overall Rating', type: 'select', options: ['Pass', 'Conditional', 'Fail'], required: true },
      { name: 'reinspection_required', label: 'Reinspection Required', type: 'bool', helper: 'Required if rating is Fail' },
    ],
  },
  suppliers: {
    label: 'Suppliers',
    pk: 'supplier_id',
    statusCol: 'material_category',
    statuses: ['Cement', 'Steel', 'Bricks', 'Aggregates'],
    defaultCols: ['supplier_id', 'company_name', 'material_category', 'contact_person', 'phone', 'email', 'reliability_score'],
    fields: [
      { name: 'supplier_id', label: 'Supplier ID', type: 'pk', readOnly: true },
      { name: 'company_name', label: 'Company Name', type: 'text', maxLength: 120, required: true },
      { name: 'material_category', label: 'Material Category', type: 'select', options: ['Cement', 'Steel', 'Bricks', 'Aggregates'], required: true },
      { name: 'contact_person', label: 'Contact Person', type: 'text', maxLength: 100, required: true },
      { name: 'phone', label: 'Phone', type: 'text', maxLength: 20, required: true },
      { name: 'email', label: 'Email', type: 'text', maxLength: 120, required: true },
      { name: 'reliability_score', label: 'Reliability Score', type: 'score', readOnly: true, helper: 'Trigger-maintained from on-time PO deliveries (1.00 - 5.00)' },
    ],
  },
  purchase_requests: {
    label: 'Purchase Requests',
    pk: 'request_id',
    statusCol: 'approval_status',
    statuses: ['Pending', 'Approved', 'Rejected'],
    dateCol: 'request_date',
    defaultCols: ['request_id', 'project_name', 'requested_by_name', 'material_description', 'estimated_cost', 'urgency_level', 'approval_status', 'request_date'],
    fields: [
      { name: 'request_id', label: 'Request ID', type: 'pk', readOnly: true },
      { name: 'project_id', label: 'Project', type: 'fk', ref: 'projects', displayField: 'project_name', required: true },
      { name: 'requested_by', label: 'Responsible Manager', type: 'fk', ref: 'project_managers', displayField: 'requested_by_name', required: true },
      { name: 'approved_by', label: 'Approved By', type: 'fk', ref: 'project_managers', displayField: 'approved_by_name', optional: true, helper: 'Manager authority limit must cover estimated cost' },
      { name: 'material_description', label: 'Material Description', type: 'textarea', maxLength: 20000, required: true },
      { name: 'estimated_cost', label: 'Estimated Cost (PKR)', type: 'money', min: 0, step: 0.01, required: true },
      { name: 'urgency_level', label: 'Urgency Level', type: 'select', options: ['Normal', 'High', 'Critical'], required: true },
      { name: 'approval_status', label: 'Approval Status', type: 'select', options: ['Pending', 'Approved', 'Rejected'], required: true },
      { name: 'request_date', label: 'Request Date', type: 'date', required: true },
    ],
  },
  purchase_orders: {
    label: 'Purchase Orders',
    pk: 'po_id',
    statusCol: 'po_status',
    statuses: ['Issued', 'Delivered', 'Paid'],
    dateCol: 'order_date',
    defaultCols: ['po_id', 'project_name', 'supplier_name', 'cost_category', 'quantity', 'unit_price', 'total_po_value', 'po_status', 'order_date'],
    fields: [
      { name: 'po_id', label: 'PO ID', type: 'pk', readOnly: true },
      { name: 'request_id', label: 'Purchase Request', type: 'fk', ref: 'purchase_requests', displayField: 'material_description', required: true },
      { name: 'supplier_id', label: 'Supplier', type: 'fk', ref: 'suppliers', displayField: 'supplier_name', required: true },
      { name: 'project_id', label: 'Project', type: 'fk', ref: 'projects', displayField: 'project_name', required: true },
      { name: 'allocation_id', label: 'Budget Allocation', type: 'fk', ref: 'budget_allocations', displayField: 'cost_category', required: true },
      { name: 'quantity', label: 'Quantity', type: 'number', min: 0.01, step: 0.01, required: true },
      { name: 'unit_price', label: 'Unit Price (PKR)', type: 'money', min: 0, step: 0.01, required: true },
      { name: 'total_po_value', label: 'Total PO Value (PKR)', type: 'money', readOnly: true, helper: 'Computed automatically (quantity × unit price)' },
      { name: 'delivery_challan_no', label: 'Delivery Challan No.', type: 'text', maxLength: 50, optional: true },
      { name: 'order_date', label: 'Order Date', type: 'date', required: true },
      { name: 'delivery_date', label: 'Expected Delivery Date', type: 'date', optional: true },
      { name: 'actual_delivery_date', label: 'Actual Delivery Date', type: 'date', optional: true },
      { name: 'po_status', label: 'PO Status', type: 'select', options: ['Issued', 'Delivered', 'Paid'], required: true, helper: 'Must advance Issued -> Delivered -> Paid' },
    ],
  },
  budget_allocations: {
    label: 'Budget Allocations',
    pk: 'allocation_id',
    statusCol: 'cost_category',
    statuses: ['Civil', 'MEP', 'Steel', 'Finishes'],
    defaultCols: ['allocation_id', 'project_name', 'cost_category', 'allocated_amount', 'spent_to_date', 'committed_amount', 'variance'],
    fields: [
      { name: 'allocation_id', label: 'Allocation ID', type: 'pk', readOnly: true },
      { name: 'project_id', label: 'Project', type: 'fk', ref: 'projects', displayField: 'project_name', required: true },
      { name: 'cost_category', label: 'Cost Category', type: 'select', options: ['Civil', 'MEP', 'Steel', 'Finishes'], required: true },
      { name: 'allocated_amount', label: 'Allocated Amount (PKR)', type: 'money', min: 0, step: 0.01, required: true },
      { name: 'spent_to_date', label: 'Spent to Date (PKR)', type: 'money', readOnly: true, helper: 'Trigger-maintained from Delivered/Paid POs' },
      { name: 'committed_amount', label: 'Committed Amount (PKR)', type: 'money', readOnly: true, helper: 'Trigger-maintained from Issued POs' },
      { name: 'variance', label: 'Remaining Variance (PKR)', type: 'money', readOnly: true, helper: 'Computed (allocated - spent - committed)' },
    ],
  },
  payment_certificates: {
    label: 'Payment Certificates',
    pk: 'certificate_id',
    statusCol: 'payment_status',
    statuses: ['Draft', 'Approved', 'Paid'],
    dateCol: 'certificate_date',
    defaultCols: ['certificate_id', 'project_name', 'subcontractor_name', 'milestone_name', 'gross_amount', 'retention_deducted', 'net_payment_due', 'payment_status', 'certificate_date'],
    fields: [
      { name: 'certificate_id', label: 'Certificate ID', type: 'pk', readOnly: true },
      { name: 'contract_id', label: 'Contract', type: 'fk', ref: 'contracts', displayField: 'subcontractor_name', required: true },
      { name: 'milestone_id', label: 'Certified Milestone', type: 'fk', ref: 'milestones', displayField: 'milestone_name', required: true },
      { name: 'certified_by', label: 'Certified By', type: 'fk', ref: 'project_managers', displayField: 'certified_by_name', required: true },
      { name: 'gross_amount', label: 'Gross Amount (PKR)', type: 'money', min: 0, step: 0.01, required: true },
      { name: 'retention_deducted', label: 'Retention Deducted (PKR)', type: 'money', readOnly: true, helper: 'Calculated by INSTEAD OF trigger' },
      { name: 'net_payment_due', label: 'Net Payment Due (PKR)', type: 'money', readOnly: true, helper: 'Calculated by INSTEAD OF trigger' },
      { name: 'certificate_date', label: 'Certificate Date', type: 'date', required: true },
      { name: 'payment_status', label: 'Payment Status', type: 'select', options: ['Draft', 'Approved', 'Paid'], required: true },
    ],
  },
  project_managers: {
    label: 'Project Managers',
    pk: 'manager_id',
    defaultCols: ['manager_id', 'full_name', 'email', 'phone', 'certification_no', 'approval_authority_limit'],
    fields: [
      { name: 'manager_id', label: 'Manager ID', type: 'pk', readOnly: true },
      { name: 'full_name', label: 'Full Name', type: 'text', maxLength: 100, required: true },
      { name: 'email', label: 'Email', type: 'text', maxLength: 100, required: true },
      { name: 'phone', label: 'Phone', type: 'text', maxLength: 20, required: true },
      { name: 'certification_no', label: 'Certification No.', type: 'text', maxLength: 50, required: true },
      { name: 'approval_authority_limit', label: 'Approval Limit (PKR)', type: 'money', min: 0, step: 0.01, required: true },
    ],
  },
  users: {
    label: 'Users (Directory)',
    pk: 'user_id',
    statusCol: 'account_status',
    statuses: ['Pending', 'Active', 'Rejected', 'Disabled'],
    dateCol: 'created_at',
    readOnlyTable: true,
    defaultCols: ['user_id', 'full_name', 'email', 'role_name', 'manager_name', 'account_status', 'last_login_at'],
    fields: [
      { name: 'user_id', label: 'User ID', type: 'pk', readOnly: true },
      { name: 'full_name', label: 'Full Name', type: 'text', readOnly: true },
      { name: 'email', label: 'Email', type: 'text', readOnly: true },
      { name: 'role_name', label: 'Role', type: 'text', readOnly: true },
      { name: 'manager_name', label: 'Linked Manager', type: 'text', readOnly: true },
      { name: 'account_status', label: 'Status', type: 'text', readOnly: true },
      { name: 'last_login_at', label: 'Last Login', type: 'datetime', readOnly: true },
      { name: 'created_at', label: 'Created At', type: 'datetime', readOnly: true },
    ],
  },
  roles: {
    label: 'Roles',
    pk: 'role_id',
    defaultCols: ['role_id', 'role_name', 'description'],
    fields: [
      { name: 'role_id', label: 'Role ID', type: 'pk', readOnly: true },
      { name: 'role_name', label: 'Role Name', type: 'text', readOnly: true, helper: 'Role names are fixed by trg_roles_guard' },
      { name: 'description', label: 'Description', type: 'text', maxLength: 200, required: true },
    ],
  },
  audit_logs: {
    label: 'Audit Logs (Immutable)',
    pk: 'log_id',
    statusCol: 'action_type',
    statuses: ['INSERT', 'UPDATE', 'DELETE'],
    dateCol: 'action_timestamp',
    readOnlyTable: true,
    defaultCols: ['log_id', 'action_timestamp', 'actor_name', 'user_role', 'action_type', 'table_affected', 'record_id_affected', 'change_reason'],
    fields: [
      { name: 'log_id', label: 'Log ID', type: 'pk', readOnly: true },
      { name: 'action_timestamp', label: 'Timestamp (PKT)', type: 'datetime', readOnly: true },
      { name: 'actor_name', label: 'Actor', type: 'text', readOnly: true },
      { name: 'user_role', label: 'Role', type: 'text', readOnly: true },
      { name: 'action_type', label: 'Action', type: 'text', readOnly: true },
      { name: 'table_affected', label: 'Table', type: 'text', readOnly: true },
      { name: 'record_id_affected', label: 'Record ID', type: 'number', readOnly: true },
      { name: 'change_reason', label: 'Reason', type: 'text', readOnly: true },
    ],
  },
}

export function formatPKR(val) {
  if (val === null || val === undefined || val === '') return '—'
  const n = Number(val)
  if (!Number.isFinite(n)) return String(val)
  return 'PKR ' + n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
}

export function formatDate(val) {
  if (!val) return '—'
  const d = new Date(String(val).length === 10 ? `${val}T00:00:00Z` : val)
  if (Number.isNaN(d.getTime())) return String(val)
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Karachi' })
}

export function formatPKT(val) {
  if (!val) return '—'
  const d = new Date(val)
  if (Number.isNaN(d.getTime())) return String(val)
  return d.toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: 'numeric', minute: '2-digit', hour12: true,
    timeZone: 'Asia/Karachi',
  })
}

export function pktDayKey(val) {
  if (!val) return ''
  const d = new Date(val)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

export function tableLabel(table) {
  return TABLE_META[table]?.label?.replace(/ \(.*\)$/, '') || table.replace(/_/g, ' ')
}

export function describeAuditEntry(entry) {
  const actor = entry.actor_name || 'System'
  const role = entry.user_role ? ` (${entry.user_role})` : ''
  const verb = entry.action_type === 'INSERT' ? 'created' : entry.action_type === 'DELETE' ? 'deleted' : 'updated'
  const entity = tableLabel(entry.table_affected).replace(/s$/, '')
  return `${actor}${role} ${verb} ${entity} #${entry.record_id_affected} on ${formatPKT(entry.action_timestamp)}`
}
