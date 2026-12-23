// Explicit allowlist. No credentials or raw audit snapshots.
export default {
  audit_logs: {
    log_id: {"type":"int","read":true},
    action_timestamp: {"type":"datetime2","read":true},
    user_role: {"type":"nvarchar","length":50},
    action_type: {"type":"nvarchar","length":10},
    table_affected: {"type":"nvarchar","length":50},
    record_id_affected: {"type":"int"},
    user_id: {"type":"int","optional":true,"ref":"users"},
    change_reason: {"type":"nvarchar","length":255,"optional":true}
  },
  budget_allocations: {
    allocation_id: {"type":"int","read":true},
    project_id: {"type":"int","ref":"projects"},
    cost_category: {"type":"nvarchar","length":20},
    allocated_amount: {"type":"decimal","precision":14,"scale":2},
    spent_to_date: {"type":"decimal","precision":14,"scale":2},
    committed_amount: {"type":"decimal","precision":14,"scale":2},
    variance: {"type":"decimal","precision":14,"scale":2,"optional":true,"read":true}
  },
  contracts: {
    contract_id: {"type":"int","read":true},
    project_id: {"type":"int","ref":"projects"},
    subcontractor_id: {"type":"int","ref":"subcontractors"},
    contract_value: {"type":"decimal","precision":14,"scale":2},
    retention_pct: {"type":"decimal","precision":4,"scale":2},
    start_date: {"type":"date"},
    end_date: {"type":"date"},
    scope_of_work: {"type":"nvarchar","length":20000},
    status: {"type":"nvarchar","length":20}
  },
  milestones: {
    milestone_id: {"type":"int","read":true},
    project_id: {"type":"int","ref":"projects"},
    milestone_name: {"type":"nvarchar","length":120},
    planned_start: {"type":"date"},
    planned_end: {"type":"date"},
    actual_end: {"type":"date","optional":true},
    completion_pct: {"type":"decimal","precision":5,"scale":2},
    milestone_value: {"type":"decimal","precision":14,"scale":2},
    status: {"type":"nvarchar","length":20}
  },
  payment_certificates: {
    certificate_id: {"type":"int","read":true},
    contract_id: {"type":"int","ref":"contracts"},
    milestone_id: {"type":"int","ref":"milestones"},
    certified_by: {"type":"int","ref":"project_managers"},
    gross_amount: {"type":"decimal","precision":14,"scale":2},
    retention_deducted: {"type":"decimal","precision":14,"scale":2},
    net_payment_due: {"type":"decimal","precision":14,"scale":2},
    certificate_date: {"type":"date"},
    payment_status: {"type":"nvarchar","length":20}
  },
  project_assignments: {
    assignment_id: {"type":"int","read":true},
    project_id: {"type":"int","ref":"projects"},
    user_id: {"type":"int","ref":"users"},
    assigned_at: {"type":"datetime2","read":true}
  },
  project_managers: {
    manager_id: {"type":"int","read":true},
    full_name: {"type":"nvarchar","length":100},
    email: {"type":"nvarchar","length":100},
    phone: {"type":"nvarchar","length":20},
    certification_no: {"type":"nvarchar","length":50},
    approval_authority_limit: {"type":"decimal","precision":14,"scale":2}
  },
  projects: {
    project_id: {"type":"int","read":true},
    manager_id: {"type":"int","ref":"project_managers"},
    project_name: {"type":"nvarchar","length":150},
    client_name: {"type":"nvarchar","length":100},
    location: {"type":"nvarchar","length":120},
    start_date: {"type":"date"},
    end_date: {"type":"date"},
    total_budget: {"type":"decimal","precision":15,"scale":2},
    status: {"type":"nvarchar","length":20}
  },
  purchase_orders: {
    po_id: {"type":"int","read":true},
    request_id: {"type":"int","ref":"purchase_requests"},
    supplier_id: {"type":"int","ref":"suppliers"},
    project_id: {"type":"int","ref":"projects"},
    allocation_id: {"type":"int","ref":"budget_allocations"},
    quantity: {"type":"decimal","precision":12,"scale":2},
    unit_price: {"type":"decimal","precision":14,"scale":2},
    total_po_value: {"type":"decimal","precision":14,"scale":2,"optional":true,"read":true},
    delivery_challan_no: {"type":"nvarchar","length":50,"optional":true},
    order_date: {"type":"date"},
    delivery_date: {"type":"date","optional":true},
    actual_delivery_date: {"type":"date","optional":true},
    po_status: {"type":"nvarchar","length":20},
    received_by_user_id: {"type":"int","optional":true,"ref":"users"},
    received_at: {"type":"datetime2","optional":true,"read":true}
  },
  purchase_requests: {
    request_id: {"type":"int","read":true},
    project_id: {"type":"int","ref":"projects"},
    requested_by: {"type":"int","ref":"project_managers"},
    approved_by: {"type":"int","optional":true,"ref":"project_managers"},
    material_description: {"type":"nvarchar","length":20000},
    estimated_cost: {"type":"decimal","precision":12,"scale":2},
    urgency_level: {"type":"nvarchar","length":20},
    approval_status: {"type":"nvarchar","length":20},
    request_date: {"type":"date"},
    raised_by_user_id: {"type":"int","optional":true,"ref":"users"}
  },
  roles: {
    role_id: {"type":"int","read":true},
    role_name: {"type":"nvarchar","length":50},
    description: {"type":"nvarchar","length":200}
  },
  site_inspections: {
    inspection_id: {"type":"int","read":true},
    project_id: {"type":"int","ref":"projects"},
    contract_id: {"type":"int","optional":true,"ref":"contracts"},
    inspector_name: {"type":"nvarchar","length":100},
    inspection_date: {"type":"date"},
    inspection_type: {"type":"nvarchar","length":50},
    violations_found: {"type":"int"},
    overall_rating: {"type":"nvarchar","length":20},
    reinspection_required: {"type":"bit"}
  },
  subcontractors: {
    subcontractor_id: {"type":"int","read":true},
    company_name: {"type":"nvarchar","length":120},
    trade_specialty: {"type":"nvarchar","length":80},
    contact_person: {"type":"nvarchar","length":100},
    phone: {"type":"nvarchar","length":20},
    email: {"type":"nvarchar","length":120},
    performance_score: {"type":"decimal","precision":3,"scale":2},
    blacklist_flag: {"type":"bit"},
    registered_by_user_id: {"type":"int","optional":true,"ref":"users"}
  },
  suppliers: {
    supplier_id: {"type":"int","read":true},
    company_name: {"type":"nvarchar","length":120},
    material_category: {"type":"nvarchar","length":20},
    contact_person: {"type":"nvarchar","length":100},
    phone: {"type":"nvarchar","length":20},
    email: {"type":"nvarchar","length":120},
    reliability_score: {"type":"decimal","precision":3,"scale":2}
  },
  users: {
    user_id: {"type":"int","read":true},
    full_name: {"type":"nvarchar","length":100},
    email: {"type":"nvarchar","length":254},
    role_id: {"type":"int","ref":"roles"},
    manager_id: {"type":"int","optional":true,"ref":"project_managers"},
    subcontractor_id: {"type":"int","optional":true,"ref":"subcontractors"},
    account_status: {"type":"nvarchar","length":12},
    must_change_password: {"type":"bit"},
    failed_login_attempts: {"type":"int"},
    locked_until: {"type":"datetime2","optional":true,"read":true},
    last_login_at: {"type":"datetime2","optional":true,"read":true},
    created_at: {"type":"datetime2","read":true},
    updated_at: {"type":"datetime2","read":true}
  }
}
