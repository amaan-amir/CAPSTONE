export const initialData = {
  Project_Managers: [
    { manager_id: 'M-001', full_name: 'Ayesha Rahman', email: 'ayesha.rahman@buildsync.pk', phone: '+92 300 555 0184', certification_no: 'PEC-C-4182', approval_authority_limit: 25000000 },
    { manager_id: 'M-002', full_name: 'Fahad Siddiqui', email: 'fahad.siddiqui@buildsync.pk', phone: '+92 301 555 0112', certification_no: 'PEC-C-2901', approval_authority_limit: 10000000 },
  ],
  Projects: [
    { project_id: 'PRJ-001', manager_id: 'M-001', project_name: 'Lahore Airport Expansion', client_name: 'CAA', location: 'Lahore, Punjab', start_date: '2025-03-01', end_date: '2027-10-30', total_budget: 8500000000, status: 'Active' },
    { project_id: 'PRJ-002', manager_id: 'M-002', project_name: 'Nawaz Sharif Cancer Hospital', client_name: 'Health Dept', location: 'Lahore, Punjab', start_date: '2025-08-15', end_date: '2027-12-20', total_budget: 4200000000, status: 'Active' },
    { project_id: 'PRJ-003', manager_id: 'M-001', project_name: 'Rawalpindi Ring Road Interchange', client_name: 'Punjab C&W', location: 'Rawalpindi, Punjab', start_date: '2027-01-10', end_date: '2028-09-30', total_budget: 2800000000, status: 'Planning' },
  ],
  Milestones: [
    { milestone_id: 'MS-001', project_id: 'PRJ-001', milestone_name: 'Terminal foundations & substructure', planned_start: '2026-01-10', planned_end: '2026-11-25', actual_end: '', completion_pct: 84, milestone_value: 185000000, status: 'InProgress' },
    { milestone_id: 'MS-002', project_id: 'PRJ-001', milestone_name: 'Airside utilities diversion', planned_start: '2026-03-01', planned_end: '2026-12-18', actual_end: '', completion_pct: 68, milestone_value: 124000000, status: 'InProgress' },
    { milestone_id: 'MS-003', project_id: 'PRJ-001', milestone_name: 'Apron paving — package A', planned_start: '2026-08-15', planned_end: '2027-02-28', actual_end: '', completion_pct: 32, milestone_value: 215000000, status: 'InProgress' },
    { milestone_id: 'MS-004', project_id: 'PRJ-002', milestone_name: 'Main block structure — level 4', planned_start: '2026-04-10', planned_end: '2026-12-30', actual_end: '', completion_pct: 61, milestone_value: 162000000, status: 'InProgress' },
    { milestone_id: 'MS-005', project_id: 'PRJ-002', milestone_name: 'Medical gas & MEP rough-in', planned_start: '2026-06-01', planned_end: '2027-03-15', actual_end: '', completion_pct: 28, milestone_value: 98000000, status: 'InProgress' },
    { milestone_id: 'MS-006', project_id: 'PRJ-001', milestone_name: 'Site mobilisation & temporary works', planned_start: '2025-03-01', planned_end: '2025-07-30', actual_end: '2025-07-27', completion_pct: 100, milestone_value: 78000000, status: 'Certified' },
  ],
  Budget_Allocations: [
    { allocation_id: 'BA-001', project_id: 'PRJ-001', cost_category: 'Civil', allocated_amount: 3000000000, spent_to_date: 1810000000, committed_amount: 860000000, variance: 330000000 },
    { allocation_id: 'BA-002', project_id: 'PRJ-001', cost_category: 'MEP', allocated_amount: 2000000000, spent_to_date: 620000000, committed_amount: 980000000, variance: 400000000 },
    { allocation_id: 'BA-003', project_id: 'PRJ-001', cost_category: 'Steel', allocated_amount: 2500000000, spent_to_date: 1120000000, committed_amount: 940000000, variance: 440000000 },
    { allocation_id: 'BA-004', project_id: 'PRJ-001', cost_category: 'Finishes', allocated_amount: 1000000000, spent_to_date: 95000000, committed_amount: 210000000, variance: 695000000 },
    { allocation_id: 'BA-005', project_id: 'PRJ-002', cost_category: 'Civil', allocated_amount: 1600000000, spent_to_date: 820000000, committed_amount: 510000000, variance: 270000000 },
    { allocation_id: 'BA-006', project_id: 'PRJ-002', cost_category: 'MEP', allocated_amount: 1200000000, spent_to_date: 275000000, committed_amount: 490000000, variance: 435000000 },
    { allocation_id: 'BA-007', project_id: 'PRJ-002', cost_category: 'Steel', allocated_amount: 900000000, spent_to_date: 415000000, committed_amount: 340000000, variance: 145000000 },
    { allocation_id: 'BA-008', project_id: 'PRJ-002', cost_category: 'Finishes', allocated_amount: 500000000, spent_to_date: 0, committed_amount: 35000000, variance: 465000000 },
    { allocation_id: 'BA-009', project_id: 'PRJ-003', cost_category: 'Civil', allocated_amount: 1100000000, spent_to_date: 0, committed_amount: 0, variance: 1100000000 },
    { allocation_id: 'BA-010', project_id: 'PRJ-003', cost_category: 'MEP', allocated_amount: 600000000, spent_to_date: 0, committed_amount: 0, variance: 600000000 },
    { allocation_id: 'BA-011', project_id: 'PRJ-003', cost_category: 'Steel', allocated_amount: 800000000, spent_to_date: 0, committed_amount: 0, variance: 800000000 },
    { allocation_id: 'BA-012', project_id: 'PRJ-003', cost_category: 'Finishes', allocated_amount: 300000000, spent_to_date: 0, committed_amount: 0, variance: 300000000 },
  ],
  Subcontractors: [
    { subcontractor_id: 'SC-001', company_name: 'Apex Civil Works', trade_specialty: 'Civil & Earthworks', contact_person: 'Usman Tariq', phone: '+92 321 555 0192', email: 'ops@apexcivil.pk', performance_score: 4.7, blacklist_flag: false },
    { subcontractor_id: 'SC-002', company_name: 'Nexus MEP Systems', trade_specialty: 'MEP Services', contact_person: 'Sara Malik', phone: '+92 333 555 0128', email: 'projects@nexusmep.pk', performance_score: 4.5, blacklist_flag: false },
    { subcontractor_id: 'SC-003', company_name: 'Frontier Steel Fabricators', trade_specialty: 'Structural Steel', contact_person: 'Bilal Ahmed', phone: '+92 300 555 0171', email: 'sales@frontiersteel.pk', performance_score: 3.8, blacklist_flag: false },
    { subcontractor_id: 'SC-004', company_name: 'Prime Finish Contractors', trade_specialty: 'Architectural Finishes', contact_person: 'Mariam Raza', phone: '+92 302 555 0164', email: 'admin@primefinish.pk', performance_score: 2.4, blacklist_flag: true },
  ],
  Contracts: [
    { contract_id: 'CT-001', project_id: 'PRJ-001', subcontractor_id: 'SC-001', contract_value: 780000000, retention_pct: 7.5, start_date: '2025-04-01', end_date: '2027-06-30', scope_of_work: 'Terminal foundations, retaining structures and site-wide earthworks.', status: 'Active' },
    { contract_id: 'CT-002', project_id: 'PRJ-001', subcontractor_id: 'SC-002', contract_value: 465000000, retention_pct: 5, start_date: '2025-11-01', end_date: '2027-09-30', scope_of_work: 'Electrical, HVAC, fire protection and baggage handling interfaces.', status: 'Active' },
    { contract_id: 'CT-003', project_id: 'PRJ-002', subcontractor_id: 'SC-003', contract_value: 320000000, retention_pct: 10, start_date: '2026-01-15', end_date: '2027-06-15', scope_of_work: 'Fabrication and erection of hospital steel frame and canopies.', status: 'Active' },
    { contract_id: 'CT-004', project_id: 'PRJ-002', subcontractor_id: 'SC-004', contract_value: 145000000, retention_pct: 5, start_date: '2026-02-01', end_date: '2027-08-01', scope_of_work: 'Interior fit-out and specialist finishes.', status: 'Suspended' },
  ],
  Site_Inspections: [
    { inspection_id: 'IN-001', project_id: 'PRJ-001', inspector_name: 'Hamza Qureshi', inspection_date: '2026-11-28', inspection_type: 'Safety', violations_found: 2, overall_rating: 'Fail', reinspection_required: true },
    { inspection_id: 'IN-002', project_id: 'PRJ-002', inspector_name: 'Sana Khalid', inspection_date: '2026-11-29', inspection_type: 'Structural', violations_found: 0, overall_rating: 'Pass', reinspection_required: false },
    { inspection_id: 'IN-003', project_id: 'PRJ-001', inspector_name: 'Hamza Qureshi', inspection_date: '2026-11-24', inspection_type: 'Quality', violations_found: 1, overall_rating: 'Conditional', reinspection_required: true },
  ],
  Payment_Certificates: [
    { certificate_id: 'PC-001', contract_id: 'CT-001', milestone_id: 'MS-006', certified_by: 'Ayesha Rahman', gross_amount: 78000000, retention_deducted: 5850000, net_payment_due: 72150000, certificate_date: '2025-08-05', payment_date: '2025-08-18', payment_status: 'Paid' },
    { certificate_id: 'PC-002', contract_id: 'CT-002', milestone_id: 'MS-002', certified_by: 'Ayesha Rahman', gross_amount: 62000000, retention_deducted: 3100000, net_payment_due: 58900000, certificate_date: '2026-10-20', payment_date: '', payment_status: 'Approved' },
  ],
  Suppliers: [
    { supplier_id: 'SUP-001', company_name: 'Maple Leaf Cement', material_category: 'Cement', contact_person: 'Omar Farooq', phone: '+92 42 555 0101', email: 'tenders@mapleleaf.pk', reliability_score: 4.8 },
    { supplier_id: 'SUP-002', company_name: 'Cherat Cement Co.', material_category: 'Cement', contact_person: 'Nadia Shah', phone: '+92 91 555 0113', email: 'sales@cherat.pk', reliability_score: 4.4 },
    { supplier_id: 'SUP-003', company_name: 'Lucky Cement Supply', material_category: 'Cement', contact_person: 'Irfan Ali', phone: '+92 21 555 0183', email: 'supply@lucky.pk', reliability_score: 4.6 },
    { supplier_id: 'SUP-004', company_name: 'Amreli Steels', material_category: 'Steel', contact_person: 'Zainab Iqbal', phone: '+92 21 555 0154', email: 'projects@amreli.pk', reliability_score: 4.7 },
    { supplier_id: 'SUP-005', company_name: 'Mughal Steel', material_category: 'Steel', contact_person: 'Waqas Javed', phone: '+92 42 555 0190', email: 'orders@mughalsteel.pk', reliability_score: 4.3 },
    { supplier_id: 'SUP-006', company_name: 'International Steels', material_category: 'Steel', contact_person: 'Hira Saleem', phone: '+92 21 555 0127', email: 'procurement@isl.com.pk', reliability_score: 4.5 },
    { supplier_id: 'SUP-007', company_name: 'Khan Bricks & Blocks', material_category: 'Bricks', contact_person: 'Arsalan Khan', phone: '+92 300 555 0133', email: 'quotes@khanbricks.pk', reliability_score: 4.1 },
    { supplier_id: 'SUP-008', company_name: 'Punjab Clay Products', material_category: 'Bricks', contact_person: 'Sadia Noor', phone: '+92 42 555 0152', email: 'sales@punjabclay.pk', reliability_score: 4.6 },
    { supplier_id: 'SUP-009', company_name: 'Ravi Aggregate Works', material_category: 'Aggregates', contact_person: 'Kamran Yousaf', phone: '+92 321 555 0146', email: 'dispatch@raviaggregates.pk', reliability_score: 4.5 },
    { supplier_id: 'SUP-010', company_name: 'Margalla Stone Supply', material_category: 'Aggregates', contact_person: 'Shazia Akram', phone: '+92 51 555 0160', email: 'sales@margallastone.pk', reliability_score: 4.7 },
  ],
  Purchase_Requests: [
    { request_id: 'REQ-001', project_id: 'PRJ-001', requested_by: 'Hamza Qureshi', approved_by: '', material_description: 'OPC cement for terminal raft pours', estimated_cost: 18500000, cost_category: 'Civil', urgency_level: 'High', approval_status: 'Pending', request_date: '2026-12-01' },
    { request_id: 'REQ-002', project_id: 'PRJ-002', requested_by: 'Sana Khalid', approved_by: '', material_description: 'Grade 60 rebar, 16–25 mm', estimated_cost: 138000000, cost_category: 'Steel', urgency_level: 'Critical', approval_status: 'Pending', request_date: '2026-11-30' },
    { request_id: 'REQ-003', project_id: 'PRJ-001', requested_by: 'Hamza Qureshi', approved_by: 'Ayesha Rahman', material_description: 'Fire-rated cable tray supports', estimated_cost: 5400000, cost_category: 'MEP', urgency_level: 'Normal', approval_status: 'Approved', request_date: '2026-11-25' },
  ],
  Purchase_Orders: [
    { po_id: 'PO-001', request_id: 'REQ-003', supplier_id: 'SUP-004', project_id: 'PRJ-001', quantity: 240, unit_price: 22500, total_po_value: 5400000, delivery_challan_no: 'DC-26-1194', order_date: '2026-11-27', delivery_date: '2026-12-05', po_status: 'Dispatched' },
  ],
  Audit_Logs: [
    { log_id: 'LOG-003', action_timestamp: '2026-12-01T14:32:00.000Z', user_role: 'Procurement Officer', action_type: 'UPDATE', table_affected: 'Purchase_Orders', record_id_affected: 'PO-001', old_value: 'Issued', new_value: 'Dispatched' },
    { log_id: 'LOG-002', action_timestamp: '2026-11-30T11:14:00.000Z', user_role: 'Project Manager', action_type: 'INSERT', table_affected: 'Site_Inspections', record_id_affected: 'IN-002', old_value: '—', new_value: 'Structural · Pass · 0 violations' },
    { log_id: 'LOG-001', action_timestamp: '2026-11-27T09:05:00.000Z', user_role: 'Project Manager', action_type: 'INSERT', table_affected: 'Payment_Certificates', record_id_affected: 'PC-002', old_value: '—', new_value: 'Approved · PKR 58,900,000 due' },
  ],
}

export const roles = [
  'Project Director',
  'Project Manager',
  'Procurement Officer',
  'Site Engineer',
  'Subcontractor',
]

export const navigation = [
  { id: 'overview', label: 'Executive overview', group: 'Workspace', icon: 'LayoutDashboard' },
  { id: 'projects', label: 'Projects & milestones', group: 'Workspace', icon: 'PanelsTopLeft' },
  { id: 'procurement', label: 'Procurement pipeline', group: 'Delivery', icon: 'PackageSearch' },
  { id: 'contractors', label: 'Contractors & payments', group: 'Delivery', icon: 'HardHat' },
  { id: 'budget', label: 'Budget & site HSE', group: 'Controls', icon: 'ChartNoAxesCombined' },
  { id: 'audit', label: 'Audit trail', group: 'Controls', icon: 'ScrollText' },
]
