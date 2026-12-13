-- GRANT gives a role permission. DENY blocks access. REVOKE removes a previous permission setting.
-- CAPSTONE: run in the application database after 06_auth.sql.
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO
BEGIN TRANSACTION;
IF EXISTS(SELECT 1 FROM dbo.roles WHERE role_name='Project Director')
BEGIN
 ALTER TABLE dbo.roles DROP CONSTRAINT CK_roles_name;
 DISABLE TRIGGER dbo.trg_roles_guard ON dbo.roles;
 UPDATE dbo.roles SET role_name='Admin' WHERE role_name='Project Director';
 -- Former external users must never acquire company-wide finance privileges.
 UPDATE dbo.users SET account_status='Disabled',role_id=(SELECT role_id FROM dbo.roles WHERE role_name='Site Engineer'),
   updated_at=SYSUTCDATETIME() WHERE role_id=(SELECT role_id FROM dbo.roles WHERE role_name='Subcontractor');
 UPDATE dbo.roles SET role_name='Finance Officer' WHERE role_name='Subcontractor';
 ENABLE TRIGGER dbo.trg_roles_guard ON dbo.roles;
 ALTER TABLE dbo.roles ADD CONSTRAINT CK_roles_name CHECK(role_name IN ('Admin','Project Manager','Procurement Officer','Site Engineer','Finance Officer'));
 UPDATE dbo.refresh_tokens SET revoked_at=SYSUTCDATETIME() WHERE revoked_at IS NULL;
 UPDATE dbo.users SET manager_id=NULL,updated_at=SYSUTCDATETIME()
 WHERE manager_id IS NOT NULL AND role_id<>(SELECT role_id FROM dbo.roles WHERE role_name='Project Manager');
END;
UPDATE dbo.roles SET description=CASE role_name
 WHEN 'Admin' THEN 'Account, assignment and master data administration, portfolio oversight'
 WHEN 'Project Manager' THEN 'Manage assigned projects, requests and certification'
 WHEN 'Site Engineer' THEN 'Assigned progress, inspections, requests and receipt'
 WHEN 'Procurement Officer' THEN 'Approved demand, suppliers, ordering and delivery'
 ELSE 'Budget allocations, financial reporting and payment' END;
-- 16. A project can have many engineers. An engineer can work on many projects.
-- The unique pair prevents the same assignment being saved twice.
IF OBJECT_ID('dbo.project_assignments','U') IS NULL
BEGIN
 CREATE TABLE dbo.project_assignments(
   assignment_id INT IDENTITY CONSTRAINT PK_project_assignments PRIMARY KEY,
   project_id INT NOT NULL CONSTRAINT FK_assignments_projects REFERENCES dbo.projects(project_id),
   user_id INT NOT NULL CONSTRAINT FK_assignments_users REFERENCES dbo.users(user_id),
   assigned_at DATETIME2 NOT NULL CONSTRAINT DF_assignments_at DEFAULT SYSUTCDATETIME(),
   CONSTRAINT UQ_assignments_project_user UNIQUE(project_id,user_id)
 );
 CREATE INDEX IX_assignments_user ON dbo.project_assignments(user_id,project_id);
END;
IF COL_LENGTH('dbo.purchase_requests','raised_by_user_id') IS NULL
 ALTER TABLE dbo.purchase_requests ADD raised_by_user_id INT NULL CONSTRAINT FK_requests_raised REFERENCES dbo.users(user_id);
IF COL_LENGTH('dbo.subcontractors','registered_by_user_id') IS NULL
 ALTER TABLE dbo.subcontractors ADD registered_by_user_id INT NULL CONSTRAINT FK_subcontractors_registered REFERENCES dbo.users(user_id);
IF COL_LENGTH('dbo.purchase_orders','received_by_user_id') IS NULL
 ALTER TABLE dbo.purchase_orders ADD received_by_user_id INT NULL CONSTRAINT FK_orders_received REFERENCES dbo.users(user_id),received_at DATETIME2 NULL;
GO
CREATE OR ALTER TRIGGER dbo.trg_users_guard ON dbo.users AFTER INSERT,UPDATE,DELETE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM deleted d LEFT JOIN inserted i ON d.user_id=i.user_id WHERE i.user_id IS NULL)
  THROW 50100,'Disable accounts instead of deleting them.',1;
 IF EXISTS(SELECT 1 FROM deleted d JOIN dbo.roles r ON r.role_id=d.role_id WHERE r.role_name='Admin' AND d.account_status='Active')
 AND NOT EXISTS(SELECT 1 FROM dbo.users u WITH(UPDLOCK,HOLDLOCK) JOIN dbo.roles r ON r.role_id=u.role_id
 WHERE r.role_name='Admin' AND u.account_status='Active')
  THROW 50101,'Keep at least one active Admin.',1;

 INSERT INTO dbo.audit_logs(user_id,user_role,action_type,table_affected,record_id_affected,old_value,new_value)
 SELECT TRY_CONVERT(INT,SESSION_CONTEXT(N'user_id')),COALESCE(CONVERT(NVARCHAR(50),SESSION_CONTEXT(N'app_user_role')),N'System'),
 CASE WHEN d.user_id IS NULL THEN 'INSERT' ELSE 'UPDATE' END,'users',i.user_id,
 CASE WHEN d.user_id IS NOT NULL THEN (SELECT dr.role_name,d.account_status,d.manager_id,d.subcontractor_id,d.must_change_password FOR JSON PATH,WITHOUT_ARRAY_WRAPPER,INCLUDE_NULL_VALUES) END,
 (SELECT ir.role_name,i.account_status,i.manager_id,i.subcontractor_id,i.must_change_password,
 CASE WHEN d.user_id IS NULL THEN 'Registration' WHEN i.password_hash<>d.password_hash THEN 'Password changed' ELSE 'Account updated' END AS event
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER,INCLUDE_NULL_VALUES)
 FROM inserted i LEFT JOIN deleted d ON i.user_id=d.user_id
 JOIN dbo.roles ir ON ir.role_id=i.role_id LEFT JOIN dbo.roles dr ON dr.role_id=d.role_id
 -- Record account changes, but ignore ordinary updates to the login time.
 WHERE d.user_id IS NULL
    OR i.role_id <> d.role_id
    OR i.account_status <> d.account_status
    OR i.password_hash <> d.password_hash
    OR i.must_change_password <> d.must_change_password
    OR COALESCE(i.manager_id, 0) <> COALESCE(d.manager_id, 0)
    OR COALESCE(i.subcontractor_id, 0) <> COALESCE(d.subcontractor_id, 0);
END;
GO
COMMIT TRANSACTION;
GO

CREATE OR ALTER TRIGGER dbo.trg_audit_assignments
ON dbo.project_assignments
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.audit_logs(user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
           CASE WHEN d.assignment_id IS NULL THEN N'INSERT' WHEN i.assignment_id IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'project_assignments', COALESCE(i.assignment_id, d.assignment_id),
           CASE WHEN d.assignment_id IS NOT NULL THEN (SELECT d.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END,
           CASE WHEN i.assignment_id IS NOT NULL THEN (SELECT i.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END
    FROM inserted i
    FULL OUTER JOIN deleted d ON d.assignment_id = i.assignment_id;
END;

GO
-- SESSION_CONTEXT holds the user ID and role verified by the server.
-- This view returns just that active user. Missing details produce no rows.
CREATE OR ALTER VIEW dbo.vw_actor AS
 SELECT u.user_id,u.full_name,u.manager_id,r.role_name
 FROM dbo.users u JOIN dbo.roles r ON r.role_id=u.role_id
 WHERE u.user_id=TRY_CONVERT(INT,SESSION_CONTEXT(N'user_id')) AND u.account_status='Active'
 AND u.must_change_password=0 AND r.role_name=CONVERT(NVARCHAR(50),SESSION_CONTEXT(N'app_user_role'));
GO
-- Managers see their own projects. Engineers see their assignments.
-- Each role view below also limits which columns that role can read.
CREATE OR ALTER VIEW dbo.vw_my_projects AS
 SELECT p.project_id,p.project_name,a.user_id,a.role_name
 FROM dbo.projects p CROSS JOIN dbo.vw_actor a
 WHERE a.role_name IN ('Admin','Finance Officer','Procurement Officer')
 OR (a.role_name='Project Manager' AND p.manager_id=a.manager_id)
 OR (a.role_name='Site Engineer' AND EXISTS(SELECT 1 FROM dbo.project_assignments x WHERE x.user_id=a.user_id AND x.project_id=p.project_id));
GO

IF DATABASE_PRINCIPAL_ID('role_admin') IS NULL CREATE ROLE role_admin AUTHORIZATION dbo;
IF DATABASE_PRINCIPAL_ID('cap_admin') IS NULL CREATE USER cap_admin WITHOUT LOGIN;
IF IS_ROLEMEMBER('role_admin','cap_admin')<>1 ALTER ROLE role_admin ADD MEMBER cap_admin;
GO
CREATE OR ALTER VIEW dbo.vw_admin_users AS
 SELECT t.user_id,t.full_name,t.email,t.manager_id,t.account_status,t.must_change_password,t.created_at,t.last_login_at,t.locked_until,r.role_name AS role,g.full_name AS manager_name
 FROM dbo.users t JOIN dbo.roles r ON r.role_id=t.role_id LEFT JOIN dbo.project_managers g ON g.manager_id=t.manager_id
 CROSS JOIN dbo.vw_actor v
 WHERE v.role_name=N'Admin';
GO
GRANT SELECT ON dbo.vw_admin_users TO role_admin;
GO
CREATE OR ALTER VIEW dbo.vw_admin_managers AS
 SELECT t.manager_id,t.full_name,t.email,t.phone,t.certification_no,t.approval_authority_limit
 FROM dbo.project_managers t
 CROSS JOIN dbo.vw_actor v
 WHERE v.role_name=N'Admin';
GO
GRANT SELECT ON dbo.vw_admin_managers TO role_admin;
GO
CREATE OR ALTER VIEW dbo.vw_admin_assignments AS
 SELECT t.assignment_id,t.user_id,t.project_id,v.project_name,u.full_name,t.assigned_at
 FROM dbo.project_assignments t JOIN dbo.users u ON u.user_id=t.user_id
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Admin';
GO
GRANT SELECT ON dbo.vw_admin_assignments TO role_admin;
GO
CREATE OR ALTER VIEW dbo.vw_admin_audit_logs AS
 SELECT t.log_id,t.user_id,u.full_name AS actor_name,t.action_timestamp,t.user_role,t.table_affected,t.action_type,t.record_id_affected,t.old_value,t.new_value
 FROM dbo.audit_logs t LEFT JOIN dbo.users u ON u.user_id=t.user_id
 CROSS JOIN dbo.vw_actor v
 WHERE v.role_name=N'Admin';
GO
GRANT SELECT ON dbo.vw_admin_audit_logs TO role_admin;
GO
CREATE OR ALTER VIEW dbo.vw_admin_projects AS
 SELECT t.project_id,t.project_name,t.client_name,t.location,t.start_date,t.end_date,t.status,g.full_name AS manager_name,t.manager_id,t.total_budget,g.approval_authority_limit
 FROM dbo.projects t JOIN dbo.project_managers g ON g.manager_id=t.manager_id
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Admin';
GO
GRANT SELECT ON dbo.vw_admin_projects TO role_admin;
GO
CREATE OR ALTER VIEW dbo.vw_admin_milestones AS
 SELECT t.milestone_id,t.project_id,v.project_name,t.milestone_name,t.planned_start,t.planned_end,t.actual_end,t.status,t.completion_pct,t.milestone_value
 FROM dbo.milestones t
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Admin';
GO
GRANT SELECT ON dbo.vw_admin_milestones TO role_admin;
GO
CREATE OR ALTER VIEW dbo.vw_admin_inspections AS
 SELECT t.inspection_id,t.project_id,v.project_name,t.contract_id,s.company_name,t.inspection_date,t.inspection_type,t.inspector_name,t.violations_found,t.overall_rating,t.reinspection_required
 FROM dbo.site_inspections t LEFT JOIN dbo.contracts c ON c.contract_id=t.contract_id AND t.project_id=c.project_id LEFT JOIN dbo.subcontractors s ON s.subcontractor_id=c.subcontractor_id
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Admin';
GO
GRANT SELECT ON dbo.vw_admin_inspections TO role_admin;
GO
CREATE OR ALTER VIEW dbo.vw_admin_budget AS
 SELECT t.allocation_id,t.project_id,v.project_name,t.cost_category,t.allocated_amount,t.spent_to_date,t.committed_amount,t.variance
 FROM dbo.budget_allocations t
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Admin';
GO
GRANT SELECT ON dbo.vw_admin_budget TO role_admin;
GO
CREATE OR ALTER VIEW dbo.vw_admin_subcontractors AS
 SELECT t.subcontractor_id,t.company_name,t.trade_specialty,t.contact_person,t.phone,t.email,t.performance_score,t.blacklist_flag
 FROM dbo.subcontractors t
 CROSS JOIN dbo.vw_actor v
 WHERE v.role_name=N'Admin';
GO
GRANT SELECT ON dbo.vw_admin_subcontractors TO role_admin;
GO
CREATE OR ALTER VIEW dbo.vw_admin_contracts AS
 SELECT t.contract_id,t.project_id,v.project_name,t.subcontractor_id,s.company_name,t.start_date,t.end_date,t.status,t.scope_of_work,t.contract_value,t.retention_pct
 FROM dbo.contracts t JOIN dbo.subcontractors s ON s.subcontractor_id=t.subcontractor_id
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Admin';
GO
GRANT SELECT ON dbo.vw_admin_contracts TO role_admin;
GO
CREATE OR ALTER VIEW dbo.vw_admin_payment_certificates AS
 SELECT t.certificate_id,t.contract_id,c.project_id,v.project_name,s.company_name,t.milestone_id,m.milestone_name,t.gross_amount,c.retention_pct,t.retention_deducted,t.net_payment_due,t.certificate_date,t.payment_status,g.full_name AS certified_by_name
 FROM dbo.payment_certificates t JOIN dbo.contracts c ON c.contract_id=t.contract_id JOIN dbo.subcontractors s ON s.subcontractor_id=c.subcontractor_id JOIN dbo.milestones m ON m.milestone_id=t.milestone_id AND m.project_id=c.project_id JOIN dbo.project_managers g ON g.manager_id=t.certified_by
 JOIN dbo.vw_my_projects v ON v.project_id=c.project_id
 WHERE v.role_name=N'Admin';
GO
GRANT SELECT ON dbo.vw_admin_payment_certificates TO role_admin;
GO
CREATE OR ALTER VIEW dbo.vw_admin_suppliers AS
 SELECT t.supplier_id,t.company_name,t.material_category,t.contact_person,t.phone,t.email,t.reliability_score
 FROM dbo.suppliers t
 CROSS JOIN dbo.vw_actor v
 WHERE v.role_name=N'Admin';
GO
GRANT SELECT ON dbo.vw_admin_suppliers TO role_admin;
GO
CREATE OR ALTER VIEW dbo.vw_admin_requests AS
 SELECT t.request_id,t.project_id,v.project_name,t.request_date,t.approval_status,t.material_description,t.urgency_level,COALESCE(u.full_name,g.full_name) AS requester_name,t.estimated_cost,t.requested_by,t.raised_by_user_id,t.approved_by,ap.full_name AS approved_by_name
 FROM dbo.purchase_requests t JOIN dbo.project_managers g ON g.manager_id=t.requested_by LEFT JOIN dbo.users u ON u.user_id=t.raised_by_user_id LEFT JOIN dbo.project_managers ap ON ap.manager_id=t.approved_by
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Admin';
GO
GRANT SELECT ON dbo.vw_admin_requests TO role_admin;
GO
CREATE OR ALTER VIEW dbo.vw_admin_purchase_orders AS
 SELECT t.po_id,t.project_id,v.project_name,t.request_id,s.company_name,t.po_status,t.order_date,t.actual_delivery_date,t.delivery_date,t.delivery_challan_no,t.quantity,r.material_description,t.received_at,t.total_po_value,t.supplier_id,t.allocation_id,t.unit_price
 FROM dbo.purchase_orders t JOIN dbo.purchase_requests r ON r.request_id=t.request_id AND r.project_id=t.project_id JOIN dbo.suppliers s ON s.supplier_id=t.supplier_id
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Admin';
GO
GRANT SELECT ON dbo.vw_admin_purchase_orders TO role_admin;
GO
CREATE OR ALTER VIEW dbo.vw_admin_overview AS
 SELECT a.user_id,
 (SELECT COUNT(*) FROM dbo.vw_admin_users WHERE account_status='Pending') AS users,
 (SELECT COUNT(*) FROM dbo.vw_admin_projects) AS projects,
 (SELECT COUNT(*) FROM dbo.vw_admin_assignments) AS assignments,
 (SELECT COUNT(*) FROM dbo.vw_admin_audit_logs) AS audit_logs FROM dbo.vw_actor a WHERE a.role_name='Admin';
GO
GRANT SELECT ON dbo.vw_admin_overview TO role_admin;
GO
IF DATABASE_PRINCIPAL_ID('role_pm') IS NULL CREATE ROLE role_pm AUTHORIZATION dbo;
IF DATABASE_PRINCIPAL_ID('cap_pm') IS NULL CREATE USER cap_pm WITHOUT LOGIN;
IF IS_ROLEMEMBER('role_pm','cap_pm')<>1 ALTER ROLE role_pm ADD MEMBER cap_pm;
GO
CREATE OR ALTER VIEW dbo.vw_pm_projects AS
 SELECT t.project_id,t.project_name,t.client_name,t.location,t.start_date,t.end_date,t.status,g.full_name AS manager_name,t.manager_id,t.total_budget,g.approval_authority_limit
 FROM dbo.projects t JOIN dbo.project_managers g ON g.manager_id=t.manager_id
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Project Manager';
GO
GRANT SELECT ON dbo.vw_pm_projects TO role_pm;
GO
CREATE OR ALTER VIEW dbo.vw_pm_milestones AS
 SELECT t.milestone_id,t.project_id,v.project_name,t.milestone_name,t.planned_start,t.planned_end,t.actual_end,t.status,t.completion_pct,t.milestone_value
 FROM dbo.milestones t
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Project Manager';
GO
GRANT SELECT ON dbo.vw_pm_milestones TO role_pm;
GO
CREATE OR ALTER VIEW dbo.vw_pm_inspections AS
 SELECT t.inspection_id,t.project_id,v.project_name,t.contract_id,s.company_name,t.inspection_date,t.inspection_type,t.inspector_name,t.violations_found,t.overall_rating,t.reinspection_required
 FROM dbo.site_inspections t LEFT JOIN dbo.contracts c ON c.contract_id=t.contract_id AND t.project_id=c.project_id LEFT JOIN dbo.subcontractors s ON s.subcontractor_id=c.subcontractor_id
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Project Manager';
GO
GRANT SELECT ON dbo.vw_pm_inspections TO role_pm;
GO
CREATE OR ALTER VIEW dbo.vw_pm_budget AS
 SELECT t.allocation_id,t.project_id,v.project_name,t.cost_category,t.allocated_amount,t.spent_to_date,t.committed_amount,t.variance
 FROM dbo.budget_allocations t
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Project Manager';
GO
GRANT SELECT ON dbo.vw_pm_budget TO role_pm;
GO
CREATE OR ALTER VIEW dbo.vw_pm_subcontractors AS
 SELECT t.subcontractor_id,t.company_name,t.trade_specialty,t.contact_person,t.phone,t.email,t.performance_score,t.blacklist_flag
 FROM dbo.subcontractors t
 CROSS JOIN dbo.vw_actor v
 WHERE v.role_name=N'Project Manager' AND (t.registered_by_user_id=v.user_id OR EXISTS(SELECT 1 FROM dbo.contracts c JOIN dbo.vw_my_projects p ON c.project_id=p.project_id WHERE c.subcontractor_id=t.subcontractor_id));
GO
GRANT SELECT ON dbo.vw_pm_subcontractors TO role_pm;
GO
CREATE OR ALTER VIEW dbo.vw_pm_contracts AS
 SELECT t.contract_id,t.project_id,v.project_name,t.subcontractor_id,s.company_name,t.start_date,t.end_date,t.status,t.scope_of_work,t.contract_value,t.retention_pct
 FROM dbo.contracts t JOIN dbo.subcontractors s ON s.subcontractor_id=t.subcontractor_id
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Project Manager';
GO
GRANT SELECT ON dbo.vw_pm_contracts TO role_pm;
GO
CREATE OR ALTER VIEW dbo.vw_pm_payment_certificates AS
 SELECT t.certificate_id,t.contract_id,c.project_id,v.project_name,s.company_name,t.milestone_id,m.milestone_name,t.gross_amount,c.retention_pct,t.retention_deducted,t.net_payment_due,t.certificate_date,t.payment_status,g.full_name AS certified_by_name
 FROM dbo.payment_certificates t JOIN dbo.contracts c ON c.contract_id=t.contract_id JOIN dbo.subcontractors s ON s.subcontractor_id=c.subcontractor_id JOIN dbo.milestones m ON m.milestone_id=t.milestone_id AND m.project_id=c.project_id JOIN dbo.project_managers g ON g.manager_id=t.certified_by
 JOIN dbo.vw_my_projects v ON v.project_id=c.project_id
 WHERE v.role_name=N'Project Manager';
GO
GRANT SELECT ON dbo.vw_pm_payment_certificates TO role_pm;
GO
CREATE OR ALTER VIEW dbo.vw_pm_suppliers AS
 SELECT t.supplier_id,t.company_name,t.material_category,t.contact_person,t.phone,t.email
 FROM dbo.suppliers t
 CROSS JOIN dbo.vw_actor v
 WHERE v.role_name=N'Project Manager';
GO
GRANT SELECT ON dbo.vw_pm_suppliers TO role_pm;
GO
CREATE OR ALTER VIEW dbo.vw_pm_requests AS
 SELECT t.request_id,t.project_id,v.project_name,t.request_date,t.approval_status,t.material_description,t.urgency_level,COALESCE(u.full_name,g.full_name) AS requester_name,t.estimated_cost,t.requested_by,t.raised_by_user_id,t.approved_by,ap.full_name AS approved_by_name
 FROM dbo.purchase_requests t JOIN dbo.project_managers g ON g.manager_id=t.requested_by LEFT JOIN dbo.users u ON u.user_id=t.raised_by_user_id LEFT JOIN dbo.project_managers ap ON ap.manager_id=t.approved_by
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Project Manager';
GO
GRANT SELECT ON dbo.vw_pm_requests TO role_pm;
GO
CREATE OR ALTER VIEW dbo.vw_pm_purchase_orders AS
 SELECT t.po_id,t.project_id,v.project_name,t.request_id,s.company_name,t.po_status,t.order_date,t.actual_delivery_date,t.delivery_date,t.delivery_challan_no,t.quantity,r.material_description,t.received_at,t.total_po_value,t.supplier_id,t.allocation_id,t.unit_price
 FROM dbo.purchase_orders t JOIN dbo.purchase_requests r ON r.request_id=t.request_id AND r.project_id=t.project_id JOIN dbo.suppliers s ON s.supplier_id=t.supplier_id
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Project Manager';
GO
GRANT SELECT ON dbo.vw_pm_purchase_orders TO role_pm;
GO
CREATE OR ALTER VIEW dbo.vw_pm_pending_approvals AS
 SELECT * FROM dbo.vw_pm_requests WHERE approval_status='Pending';
GO
GRANT SELECT ON dbo.vw_pm_pending_approvals TO role_pm;
GO
CREATE OR ALTER VIEW dbo.vw_pm_overview AS
 SELECT a.user_id,
 (SELECT COUNT(*) FROM dbo.vw_pm_projects) AS projects,
 (SELECT COUNT(*) FROM dbo.vw_pm_pending_approvals) AS pending_approvals,
 (SELECT COUNT(*) FROM dbo.vw_pm_payment_certificates WHERE payment_status='Draft') AS payment_certificates,
 (SELECT COUNT(*) FROM dbo.vw_pm_inspections WHERE reinspection_required=1) AS inspections FROM dbo.vw_actor a WHERE a.role_name='Project Manager';
GO
GRANT SELECT ON dbo.vw_pm_overview TO role_pm;
GO
IF DATABASE_PRINCIPAL_ID('role_procurement') IS NULL CREATE ROLE role_procurement AUTHORIZATION dbo;
IF DATABASE_PRINCIPAL_ID('cap_proc') IS NULL CREATE USER cap_proc WITHOUT LOGIN;
IF IS_ROLEMEMBER('role_procurement','cap_proc')<>1 ALTER ROLE role_procurement ADD MEMBER cap_proc;
GO
CREATE OR ALTER VIEW dbo.vw_proc_projects AS
 SELECT t.project_id,t.project_name
 FROM dbo.projects t JOIN dbo.project_managers g ON g.manager_id=t.manager_id
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Procurement Officer';
GO
GRANT SELECT ON dbo.vw_proc_projects TO role_procurement;
GO
CREATE OR ALTER VIEW dbo.vw_proc_budget_availability AS
 SELECT t.allocation_id,t.project_id,v.project_name,t.cost_category,t.variance AS available_balance
 FROM dbo.budget_allocations t
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Procurement Officer';
GO
GRANT SELECT ON dbo.vw_proc_budget_availability TO role_procurement;
GO
CREATE OR ALTER VIEW dbo.vw_proc_suppliers AS
 SELECT t.supplier_id,t.company_name,t.material_category,t.contact_person,t.phone,t.email,t.reliability_score
 FROM dbo.suppliers t
 CROSS JOIN dbo.vw_actor v
 WHERE v.role_name=N'Procurement Officer';
GO
GRANT SELECT ON dbo.vw_proc_suppliers TO role_procurement;
GO
CREATE OR ALTER VIEW dbo.vw_proc_approved_requests AS
 SELECT t.request_id,t.project_id,v.project_name,t.request_date,t.approval_status,t.material_description,t.urgency_level,COALESCE(u.full_name,g.full_name) AS requester_name,t.estimated_cost
 FROM dbo.purchase_requests t JOIN dbo.project_managers g ON g.manager_id=t.requested_by LEFT JOIN dbo.users u ON u.user_id=t.raised_by_user_id LEFT JOIN dbo.project_managers ap ON ap.manager_id=t.approved_by
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Procurement Officer' AND t.approval_status='Approved';
GO
GRANT SELECT ON dbo.vw_proc_approved_requests TO role_procurement;
GO
CREATE OR ALTER VIEW dbo.vw_proc_purchase_orders AS
 SELECT t.po_id,t.project_id,v.project_name,t.request_id,s.company_name,t.po_status,t.order_date,t.actual_delivery_date,t.delivery_date,t.delivery_challan_no,t.quantity,r.material_description,t.received_at,t.total_po_value,t.supplier_id,t.allocation_id,t.unit_price
 FROM dbo.purchase_orders t JOIN dbo.purchase_requests r ON r.request_id=t.request_id AND r.project_id=t.project_id JOIN dbo.suppliers s ON s.supplier_id=t.supplier_id
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Procurement Officer';
GO
GRANT SELECT ON dbo.vw_proc_purchase_orders TO role_procurement;
GO
CREATE OR ALTER VIEW dbo.vw_proc_supplier_ranking AS
 -- Rank = 1 plus the number of different scores higher than this score.
 SELECT s.*,
        1 + (SELECT COUNT(DISTINCT other.reliability_score)
             FROM dbo.vw_proc_suppliers other
             WHERE other.reliability_score > s.reliability_score) AS reliability_rank
 FROM dbo.vw_proc_suppliers s;
GO
GRANT SELECT ON dbo.vw_proc_supplier_ranking TO role_procurement;
GO
CREATE OR ALTER VIEW dbo.vw_proc_overview AS
 SELECT a.user_id,
 (SELECT COUNT(*) FROM dbo.vw_proc_approved_requests r WHERE NOT EXISTS(SELECT 1 FROM dbo.vw_proc_purchase_orders o WHERE o.request_id=r.request_id)) AS approved_requests,
 (SELECT COUNT(*) FROM dbo.vw_proc_purchase_orders WHERE po_status='Issued') AS purchase_orders,
 (SELECT COUNT(*) FROM dbo.vw_proc_suppliers) AS suppliers FROM dbo.vw_actor a WHERE a.role_name='Procurement Officer';
GO
GRANT SELECT ON dbo.vw_proc_overview TO role_procurement;
GO
IF DATABASE_PRINCIPAL_ID('role_site_engineer') IS NULL CREATE ROLE role_site_engineer AUTHORIZATION dbo;
IF DATABASE_PRINCIPAL_ID('cap_se') IS NULL CREATE USER cap_se WITHOUT LOGIN;
IF IS_ROLEMEMBER('role_site_engineer','cap_se')<>1 ALTER ROLE role_site_engineer ADD MEMBER cap_se;
GO
CREATE OR ALTER VIEW dbo.vw_se_projects AS
 SELECT t.project_id,t.project_name,t.client_name,t.location,t.start_date,t.end_date,t.status,g.full_name AS manager_name
 FROM dbo.projects t JOIN dbo.project_managers g ON g.manager_id=t.manager_id
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Site Engineer';
GO
GRANT SELECT ON dbo.vw_se_projects TO role_site_engineer;
GO
CREATE OR ALTER VIEW dbo.vw_se_milestones AS
 SELECT t.milestone_id,t.project_id,v.project_name,t.milestone_name,t.planned_start,t.planned_end,t.actual_end,t.status,t.completion_pct
 FROM dbo.milestones t
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Site Engineer';
GO
GRANT SELECT ON dbo.vw_se_milestones TO role_site_engineer;
GO
CREATE OR ALTER VIEW dbo.vw_se_inspections AS
 SELECT t.inspection_id,t.project_id,v.project_name,t.contract_id,s.company_name,t.inspection_date,t.inspection_type,t.inspector_name,t.violations_found,t.overall_rating,t.reinspection_required
 FROM dbo.site_inspections t LEFT JOIN dbo.contracts c ON c.contract_id=t.contract_id AND t.project_id=c.project_id LEFT JOIN dbo.subcontractors s ON s.subcontractor_id=c.subcontractor_id
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Site Engineer';
GO
GRANT SELECT ON dbo.vw_se_inspections TO role_site_engineer;
GO
CREATE OR ALTER VIEW dbo.vw_se_contract_scope AS
 SELECT t.contract_id,t.project_id,v.project_name,t.subcontractor_id,s.company_name,t.start_date,t.end_date,t.status,t.scope_of_work,s.trade_specialty,s.contact_person,s.phone,s.email
 FROM dbo.contracts t JOIN dbo.subcontractors s ON s.subcontractor_id=t.subcontractor_id
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Site Engineer';
GO
GRANT SELECT ON dbo.vw_se_contract_scope TO role_site_engineer;
GO
CREATE OR ALTER VIEW dbo.vw_se_requests AS
 SELECT t.request_id,t.project_id,v.project_name,t.request_date,t.approval_status,t.material_description,t.urgency_level,COALESCE(u.full_name,g.full_name) AS requester_name
 FROM dbo.purchase_requests t JOIN dbo.project_managers g ON g.manager_id=t.requested_by LEFT JOIN dbo.users u ON u.user_id=t.raised_by_user_id LEFT JOIN dbo.project_managers ap ON ap.manager_id=t.approved_by
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Site Engineer' AND t.raised_by_user_id=v.user_id;
GO
GRANT SELECT ON dbo.vw_se_requests TO role_site_engineer;
GO
CREATE OR ALTER VIEW dbo.vw_se_deliveries AS
 SELECT t.po_id,t.project_id,v.project_name,t.request_id,s.company_name,t.po_status,t.order_date,t.actual_delivery_date,t.delivery_date,t.delivery_challan_no,t.quantity,r.material_description,t.received_at
 FROM dbo.purchase_orders t JOIN dbo.purchase_requests r ON r.request_id=t.request_id AND r.project_id=t.project_id JOIN dbo.suppliers s ON s.supplier_id=t.supplier_id
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Site Engineer' AND r.raised_by_user_id=v.user_id;
GO
GRANT SELECT ON dbo.vw_se_deliveries TO role_site_engineer;
GO
CREATE OR ALTER VIEW dbo.vw_se_overview AS
 SELECT a.user_id,
 (SELECT COUNT(*) FROM dbo.vw_se_projects) AS projects,
 (SELECT COUNT(*) FROM dbo.vw_se_milestones WHERE status<>'Certified') AS milestones,
 (SELECT COUNT(*) FROM dbo.vw_se_requests) AS requests,
 (SELECT COUNT(*) FROM dbo.vw_se_deliveries WHERE received_at IS NULL) AS deliveries FROM dbo.vw_actor a WHERE a.role_name='Site Engineer';
GO
GRANT SELECT ON dbo.vw_se_overview TO role_site_engineer;
GO
IF DATABASE_PRINCIPAL_ID('role_finance') IS NULL CREATE ROLE role_finance AUTHORIZATION dbo;
IF DATABASE_PRINCIPAL_ID('cap_fin') IS NULL CREATE USER cap_fin WITHOUT LOGIN;
IF IS_ROLEMEMBER('role_finance','cap_fin')<>1 ALTER ROLE role_finance ADD MEMBER cap_fin;
GO
CREATE OR ALTER VIEW dbo.vw_fin_projects AS
 SELECT t.project_id,t.project_name
 FROM dbo.projects t JOIN dbo.project_managers g ON g.manager_id=t.manager_id
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Finance Officer';
GO
GRANT SELECT ON dbo.vw_fin_projects TO role_finance;
GO
CREATE OR ALTER VIEW dbo.vw_fin_budget AS
 SELECT t.allocation_id,t.project_id,v.project_name,t.cost_category,t.allocated_amount,t.spent_to_date,t.committed_amount,t.variance
 FROM dbo.budget_allocations t
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Finance Officer';
GO
GRANT SELECT ON dbo.vw_fin_budget TO role_finance;
GO
CREATE OR ALTER VIEW dbo.vw_fin_contracts AS
 SELECT t.contract_id,t.project_id,v.project_name,t.subcontractor_id,s.company_name,t.start_date,t.end_date,t.status,t.contract_value,t.retention_pct
 FROM dbo.contracts t JOIN dbo.subcontractors s ON s.subcontractor_id=t.subcontractor_id
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Finance Officer';
GO
GRANT SELECT ON dbo.vw_fin_contracts TO role_finance;
GO
CREATE OR ALTER VIEW dbo.vw_fin_payment_queue AS
 SELECT t.certificate_id,t.contract_id,c.project_id,v.project_name,s.company_name,t.milestone_id,m.milestone_name,t.gross_amount,c.retention_pct,t.retention_deducted,t.net_payment_due,t.certificate_date,t.payment_status,g.full_name AS certified_by_name
 FROM dbo.payment_certificates t JOIN dbo.contracts c ON c.contract_id=t.contract_id JOIN dbo.subcontractors s ON s.subcontractor_id=c.subcontractor_id JOIN dbo.milestones m ON m.milestone_id=t.milestone_id AND m.project_id=c.project_id JOIN dbo.project_managers g ON g.manager_id=t.certified_by
 JOIN dbo.vw_my_projects v ON v.project_id=c.project_id
 WHERE v.role_name=N'Finance Officer';
GO
GRANT SELECT ON dbo.vw_fin_payment_queue TO role_finance;
GO
CREATE OR ALTER VIEW dbo.vw_fin_requests AS
 SELECT t.request_id,t.project_id,v.project_name,t.request_date,t.approval_status,t.estimated_cost
 FROM dbo.purchase_requests t JOIN dbo.project_managers g ON g.manager_id=t.requested_by LEFT JOIN dbo.users u ON u.user_id=t.raised_by_user_id LEFT JOIN dbo.project_managers ap ON ap.manager_id=t.approved_by
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Finance Officer';
GO
GRANT SELECT ON dbo.vw_fin_requests TO role_finance;
GO
CREATE OR ALTER VIEW dbo.vw_fin_purchase_orders AS
 SELECT t.po_id,t.project_id,v.project_name,t.request_id,s.company_name,t.po_status,t.order_date,t.actual_delivery_date,t.total_po_value
 FROM dbo.purchase_orders t JOIN dbo.purchase_requests r ON r.request_id=t.request_id AND r.project_id=t.project_id JOIN dbo.suppliers s ON s.supplier_id=t.supplier_id
 JOIN dbo.vw_my_projects v ON v.project_id=t.project_id
 WHERE v.role_name=N'Finance Officer';
GO
GRANT SELECT ON dbo.vw_fin_purchase_orders TO role_finance;
GO
CREATE OR ALTER VIEW dbo.vw_fin_retention_summary AS
 SELECT project_id,project_name,SUM(retention_deducted) retention_held,SUM(net_payment_due) net_due FROM dbo.vw_fin_payment_queue GROUP BY project_id,project_name;
GO
GRANT SELECT ON dbo.vw_fin_retention_summary TO role_finance;
GO
CREATE OR ALTER VIEW dbo.vw_fin_variance_report AS
 SELECT project_id,project_name,SUM(allocated_amount) allocated,SUM(spent_to_date) spent,SUM(committed_amount) committed,SUM(variance) variance FROM dbo.vw_fin_budget GROUP BY project_id,project_name;
GO
GRANT SELECT ON dbo.vw_fin_variance_report TO role_finance;
GO
CREATE OR ALTER VIEW dbo.vw_fin_overview AS
 SELECT a.user_id,
 (SELECT COUNT(*) FROM dbo.vw_fin_budget) AS budget,
 (SELECT COUNT(*) FROM dbo.vw_fin_payment_queue WHERE payment_status='Approved') AS payment_queue,
 (SELECT COUNT(*) FROM dbo.vw_fin_purchase_orders WHERE po_status='Delivered') AS purchase_orders FROM dbo.vw_actor a WHERE a.role_name='Finance Officer';
GO
GRANT SELECT ON dbo.vw_fin_overview TO role_finance;
GO


-- The existing API sends form fields together. JSON_VALUE reads one field.
-- Each procedure checks the role and project again before saving changes.
-- HOLDLOCK keeps the relevant rows stable until the transaction ends.
CREATE OR ALTER PROCEDURE dbo.usp_admin_write
 @action NVARCHAR(64), @id INT=NULL, @body NVARCHAR(MAX)=N'{}'
AS
BEGIN
 SET NOCOUNT ON;
 SET XACT_ABORT ON;
 BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @actor INT,@manager INT,@name NVARCHAR(100),@authority DECIMAL(14,2),@project INT=JSON_VALUE(@body,'$.project_id');
 SELECT @actor=a.user_id,@manager=a.manager_id,@name=a.full_name,@authority=g.approval_authority_limit
 FROM dbo.vw_actor a WITH(HOLDLOCK) LEFT JOIN dbo.project_managers g ON g.manager_id=a.manager_id
 WHERE a.role_name=N'Admin';
 IF @actor IS NULL THROW 51003,'Access denied.',1;
 IF @action='create_projects'
 BEGIN
  
  
  INSERT INTO dbo.projects(manager_id,project_name,client_name,location,start_date,end_date,total_budget,status) VALUES(JSON_VALUE(@body,'$.manager_id'),JSON_VALUE(@body,'$.project_name'),JSON_VALUE(@body,'$.client_name'),JSON_VALUE(@body,'$.location'),JSON_VALUE(@body,'$.start_date'),JSON_VALUE(@body,'$.end_date'),JSON_VALUE(@body,'$.total_budget'),JSON_VALUE(@body,'$.status')); SET @id=CONVERT(INT,SCOPE_IDENTITY());
 END
 ELSE IF @action='edit_projects'
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.vw_admin_projects WITH(HOLDLOCK) WHERE project_id=@id) THROW 51004,'Record not found.',1;
  
  UPDATE dbo.projects SET manager_id=COALESCE(JSON_VALUE(@body,'$.manager_id'),manager_id),
     project_name=COALESCE(JSON_VALUE(@body,'$.project_name'),project_name),
     client_name=COALESCE(JSON_VALUE(@body,'$.client_name'),client_name),
     location=COALESCE(JSON_VALUE(@body,'$.location'),location),
     start_date=COALESCE(JSON_VALUE(@body,'$.start_date'),start_date),
     end_date=COALESCE(JSON_VALUE(@body,'$.end_date'),end_date),
     total_budget=COALESCE(JSON_VALUE(@body,'$.total_budget'),total_budget),
     status=COALESCE(JSON_VALUE(@body,'$.status'),status) WHERE project_id=@id;
 END
 ELSE IF @action='create_project_managers'
 BEGIN
  
  
  INSERT INTO dbo.project_managers(full_name,email,phone,certification_no,approval_authority_limit) VALUES(JSON_VALUE(@body,'$.full_name'),JSON_VALUE(@body,'$.email'),JSON_VALUE(@body,'$.phone'),JSON_VALUE(@body,'$.certification_no'),JSON_VALUE(@body,'$.approval_authority_limit')); SET @id=CONVERT(INT,SCOPE_IDENTITY());
 END
 ELSE IF @action='edit_project_managers'
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.vw_admin_managers WITH(HOLDLOCK) WHERE manager_id=@id) THROW 51004,'Record not found.',1;
  
  UPDATE dbo.project_managers SET full_name=COALESCE(JSON_VALUE(@body,'$.full_name'),full_name),
     email=COALESCE(JSON_VALUE(@body,'$.email'),email),
     phone=COALESCE(JSON_VALUE(@body,'$.phone'),phone),
     certification_no=COALESCE(JSON_VALUE(@body,'$.certification_no'),certification_no),
     approval_authority_limit=COALESCE(JSON_VALUE(@body,'$.approval_authority_limit'),approval_authority_limit) WHERE manager_id=@id;
 END
 ELSE IF @action='create_project_assignments'
 BEGIN
  
  IF NOT EXISTS(SELECT 1 FROM dbo.vw_my_projects WITH(HOLDLOCK) WHERE project_id=@project) THROW 51003,'Project outside your scope.',1; IF NOT EXISTS(SELECT 1 FROM dbo.vw_admin_users WHERE role='Site Engineer' AND account_status='Active' AND user_id=JSON_VALUE(@body,'$.user_id')) THROW 51003,'Choose an active engineer.',1;
  INSERT INTO dbo.project_assignments(project_id,user_id) VALUES(JSON_VALUE(@body,'$.project_id'),JSON_VALUE(@body,'$.user_id')); SET @id=CONVERT(INT,SCOPE_IDENTITY());
 END
 ELSE IF @action='unassign'
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.vw_admin_assignments WITH(HOLDLOCK) WHERE assignment_id=@id) THROW 51004,'Record not found.',1;
  DELETE FROM dbo.project_assignments WHERE assignment_id=@id;
 END
 ELSE IF @action='create_suppliers'
 BEGIN
  
  
  INSERT INTO dbo.suppliers(company_name,material_category,contact_person,phone,email) VALUES(JSON_VALUE(@body,'$.company_name'),JSON_VALUE(@body,'$.material_category'),JSON_VALUE(@body,'$.contact_person'),JSON_VALUE(@body,'$.phone'),JSON_VALUE(@body,'$.email')); SET @id=CONVERT(INT,SCOPE_IDENTITY());
 END
 ELSE IF @action='edit_suppliers'
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.vw_admin_suppliers WITH(HOLDLOCK) WHERE supplier_id=@id) THROW 51004,'Record not found.',1;
  
  UPDATE dbo.suppliers SET company_name=COALESCE(JSON_VALUE(@body,'$.company_name'),company_name),
     material_category=COALESCE(JSON_VALUE(@body,'$.material_category'),material_category),
     contact_person=COALESCE(JSON_VALUE(@body,'$.contact_person'),contact_person),
     phone=COALESCE(JSON_VALUE(@body,'$.phone'),phone),
     email=COALESCE(JSON_VALUE(@body,'$.email'),email) WHERE supplier_id=@id;
 END
 ELSE IF @action='create_subcontractors'
 BEGIN
  
  
  INSERT INTO dbo.subcontractors(company_name,trade_specialty,contact_person,phone,email,registered_by_user_id) VALUES(JSON_VALUE(@body,'$.company_name'),JSON_VALUE(@body,'$.trade_specialty'),JSON_VALUE(@body,'$.contact_person'),JSON_VALUE(@body,'$.phone'),JSON_VALUE(@body,'$.email'),@actor); SET @id=CONVERT(INT,SCOPE_IDENTITY());
 END
 ELSE IF @action='edit_subcontractors'
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.vw_admin_subcontractors WITH(HOLDLOCK) WHERE subcontractor_id=@id) THROW 51004,'Record not found.',1;
  
  UPDATE dbo.subcontractors SET company_name=COALESCE(JSON_VALUE(@body,'$.company_name'),company_name),
     trade_specialty=COALESCE(JSON_VALUE(@body,'$.trade_specialty'),trade_specialty),
     contact_person=COALESCE(JSON_VALUE(@body,'$.contact_person'),contact_person),
     phone=COALESCE(JSON_VALUE(@body,'$.phone'),phone),
     email=COALESCE(JSON_VALUE(@body,'$.email'),email) WHERE subcontractor_id=@id;
 END
 ELSE THROW 51003,'Action not permitted.',1;
 SELECT @id AS affected_id;
 COMMIT TRANSACTION;
 END TRY
 BEGIN CATCH
  IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
  THROW;
 END CATCH
END;
GO
GRANT EXECUTE ON dbo.usp_admin_write TO role_admin;
GO

CREATE OR ALTER PROCEDURE dbo.usp_pm_write
 @action NVARCHAR(64), @id INT=NULL, @body NVARCHAR(MAX)=N'{}'
AS
BEGIN
 SET NOCOUNT ON;
 SET XACT_ABORT ON;
 BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @actor INT,@manager INT,@name NVARCHAR(100),@authority DECIMAL(14,2),@project INT=JSON_VALUE(@body,'$.project_id');
 SELECT @actor=a.user_id,@manager=a.manager_id,@name=a.full_name,@authority=g.approval_authority_limit
 FROM dbo.vw_actor a WITH(HOLDLOCK) LEFT JOIN dbo.project_managers g ON g.manager_id=a.manager_id
 WHERE a.role_name=N'Project Manager';
 IF @actor IS NULL THROW 51003,'Access denied.',1;
 IF @action='create_subcontractors'
 BEGIN
  
  
  INSERT INTO dbo.subcontractors(company_name,trade_specialty,contact_person,phone,email,registered_by_user_id) VALUES(JSON_VALUE(@body,'$.company_name'),JSON_VALUE(@body,'$.trade_specialty'),JSON_VALUE(@body,'$.contact_person'),JSON_VALUE(@body,'$.phone'),JSON_VALUE(@body,'$.email'),@actor); SET @id=CONVERT(INT,SCOPE_IDENTITY());
 END
 ELSE IF @action='raise'
 BEGIN
  
  IF NOT EXISTS(SELECT 1 FROM dbo.vw_my_projects WITH(HOLDLOCK) WHERE project_id=@project) THROW 51003,'Project outside your scope.',1;
  INSERT INTO dbo.purchase_requests(project_id,requested_by,raised_by_user_id,material_description,estimated_cost,urgency_level)
  SELECT project_id,manager_id,@actor,JSON_VALUE(@body,'$.material_description'),JSON_VALUE(@body,'$.estimated_cost'),JSON_VALUE(@body,'$.urgency_level')
  FROM dbo.projects WHERE project_id=@project;
  SET @id=CONVERT(INT,SCOPE_IDENTITY());
 END
 ELSE IF @action='create_milestones'
 BEGIN
  
  IF NOT EXISTS(SELECT 1 FROM dbo.vw_my_projects WITH(HOLDLOCK) WHERE project_id=@project) THROW 51003,'Project outside your scope.',1;
  INSERT INTO dbo.milestones(project_id,milestone_name,planned_start,planned_end,milestone_value,completion_pct) VALUES(JSON_VALUE(@body,'$.project_id'),JSON_VALUE(@body,'$.milestone_name'),JSON_VALUE(@body,'$.planned_start'),JSON_VALUE(@body,'$.planned_end'),JSON_VALUE(@body,'$.milestone_value'),JSON_VALUE(@body,'$.completion_pct')); SET @id=CONVERT(INT,SCOPE_IDENTITY());
 END
 ELSE IF @action='edit_milestones'
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.vw_pm_milestones WITH(HOLDLOCK) WHERE milestone_id=@id) THROW 51004,'Record not found.',1;
  IF EXISTS(SELECT 1 FROM dbo.milestones WHERE milestone_id=@id AND status='Certified') THROW 51009,'Certified work is final.',1;
  UPDATE dbo.milestones SET milestone_name=COALESCE(JSON_VALUE(@body,'$.milestone_name'),milestone_name),
     planned_start=COALESCE(JSON_VALUE(@body,'$.planned_start'),planned_start),
     planned_end=COALESCE(JSON_VALUE(@body,'$.planned_end'),planned_end),
     milestone_value=COALESCE(JSON_VALUE(@body,'$.milestone_value'),milestone_value),
     completion_pct=COALESCE(JSON_VALUE(@body,'$.completion_pct'),completion_pct) WHERE milestone_id=@id;
 END
 ELSE IF @action='certify'
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.vw_pm_milestones WITH(HOLDLOCK) WHERE milestone_id=@id) THROW 51004,'Record not found.',1;
  DECLARE @end DATE=JSON_VALUE(@body,'$.actual_end'); EXEC dbo.certify_milestone @id,@end;
 END
 ELSE IF @action='create_contracts'
 BEGIN
  
  IF NOT EXISTS(SELECT 1 FROM dbo.vw_my_projects WITH(HOLDLOCK) WHERE project_id=@project) THROW 51003,'Project outside your scope.',1; IF NOT EXISTS(SELECT 1 FROM dbo.vw_pm_subcontractors WHERE subcontractor_id=JSON_VALUE(@body,'$.subcontractor_id')) THROW 51003,'Choose a registered subcontractor.',1;
  INSERT INTO dbo.contracts(project_id,subcontractor_id,contract_value,retention_pct,start_date,end_date,scope_of_work,status) VALUES(JSON_VALUE(@body,'$.project_id'),JSON_VALUE(@body,'$.subcontractor_id'),JSON_VALUE(@body,'$.contract_value'),JSON_VALUE(@body,'$.retention_pct'),JSON_VALUE(@body,'$.start_date'),JSON_VALUE(@body,'$.end_date'),JSON_VALUE(@body,'$.scope_of_work'),JSON_VALUE(@body,'$.status')); SET @id=CONVERT(INT,SCOPE_IDENTITY());
 END
 ELSE IF @action='edit_contracts'
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.vw_pm_contracts WITH(HOLDLOCK) WHERE contract_id=@id) THROW 51004,'Record not found.',1;
  IF JSON_VALUE(@body,'$.subcontractor_id') IS NOT NULL IF NOT EXISTS(SELECT 1 FROM dbo.vw_pm_subcontractors WHERE subcontractor_id=JSON_VALUE(@body,'$.subcontractor_id')) THROW 51003,'Choose a registered subcontractor.',1;
  UPDATE dbo.contracts SET subcontractor_id=COALESCE(JSON_VALUE(@body,'$.subcontractor_id'),subcontractor_id),
     contract_value=COALESCE(JSON_VALUE(@body,'$.contract_value'),contract_value),
     retention_pct=COALESCE(JSON_VALUE(@body,'$.retention_pct'),retention_pct),
     start_date=COALESCE(JSON_VALUE(@body,'$.start_date'),start_date),
     end_date=COALESCE(JSON_VALUE(@body,'$.end_date'),end_date),
     scope_of_work=COALESCE(JSON_VALUE(@body,'$.scope_of_work'),scope_of_work),
     status=COALESCE(JSON_VALUE(@body,'$.status'),status) WHERE contract_id=@id;
 END
 ELSE IF @action='approve'
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.vw_pm_requests WITH(HOLDLOCK) WHERE request_id=@id) THROW 51004,'Record not found.',1;
  IF NOT EXISTS(SELECT 1 FROM dbo.vw_pm_pending_approvals WHERE request_id=@id AND estimated_cost<=@authority)
   THROW 51003,'Pending request required within your approval authority.',1;
  EXEC dbo.approve_purchase_request @id,@manager;
 END
 ELSE IF @action='reject'
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.vw_pm_requests WITH(HOLDLOCK) WHERE request_id=@id) THROW 51004,'Record not found.',1;
  IF NOT EXISTS(SELECT 1 FROM dbo.vw_pm_pending_approvals WHERE request_id=@id AND estimated_cost<=@authority)
   THROW 51003,'Pending request required within your approval authority.',1;
  UPDATE dbo.purchase_requests SET approval_status='Rejected',approved_by=@manager WHERE request_id=@id AND approval_status='Pending';
 END
 ELSE IF @action='generate'
 BEGIN
  
  DECLARE @contract INT=JSON_VALUE(@body,'$.contract_id'), @milestone INT=JSON_VALUE(@body,'$.milestone_id');
  IF NOT EXISTS(SELECT 1 FROM dbo.vw_pm_contracts c WITH(HOLDLOCK) JOIN dbo.vw_pm_milestones m ON m.project_id=c.project_id
     WHERE c.contract_id=@contract AND m.milestone_id=@milestone AND m.status='Certified' AND m.milestone_value<=@authority)
   THROW 51003,'Choose certified work in your project within your authority.',1;
  IF EXISTS(SELECT 1 FROM dbo.payment_certificates WITH(UPDLOCK,HOLDLOCK) WHERE contract_id=@contract AND milestone_id=@milestone)
    THROW 51009,'Certificate already exists.',1;
  EXEC dbo.generate_payment_certificate @contract,@milestone,@manager;
 END
 ELSE IF @action='approve_certificate'
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.vw_pm_payment_certificates WITH(HOLDLOCK) WHERE certificate_id=@id) THROW 51004,'Record not found.',1;
  UPDATE dbo.payment_certificates SET payment_status='Approved',certified_by=@manager
   WHERE certificate_id=@id AND payment_status='Draft' AND gross_amount<=@authority;
  IF @@ROWCOUNT=0 THROW 51003,'Draft within your authority required.',1;
 END
 ELSE THROW 51003,'Action not permitted.',1;
 SELECT @id AS affected_id;
 COMMIT TRANSACTION;
 END TRY
 BEGIN CATCH
  IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
  THROW;
 END CATCH
END;
GO
GRANT EXECUTE ON dbo.usp_pm_write TO role_pm;
GO

CREATE OR ALTER PROCEDURE dbo.usp_proc_write
 @action NVARCHAR(64), @id INT=NULL, @body NVARCHAR(MAX)=N'{}'
AS
BEGIN
 SET NOCOUNT ON;
 SET XACT_ABORT ON;
 BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @actor INT,@manager INT,@name NVARCHAR(100),@authority DECIMAL(14,2),@project INT=JSON_VALUE(@body,'$.project_id');
 SELECT @actor=a.user_id,@manager=a.manager_id,@name=a.full_name,@authority=g.approval_authority_limit
 FROM dbo.vw_actor a WITH(HOLDLOCK) LEFT JOIN dbo.project_managers g ON g.manager_id=a.manager_id
 WHERE a.role_name=N'Procurement Officer';
 IF @actor IS NULL THROW 51003,'Access denied.',1;
 IF @action='create_suppliers'
 BEGIN
  
  
  INSERT INTO dbo.suppliers(company_name,material_category,contact_person,phone,email) VALUES(JSON_VALUE(@body,'$.company_name'),JSON_VALUE(@body,'$.material_category'),JSON_VALUE(@body,'$.contact_person'),JSON_VALUE(@body,'$.phone'),JSON_VALUE(@body,'$.email')); SET @id=CONVERT(INT,SCOPE_IDENTITY());
 END
 ELSE IF @action='edit_suppliers'
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.vw_proc_suppliers WITH(HOLDLOCK) WHERE supplier_id=@id) THROW 51004,'Record not found.',1;
  
  UPDATE dbo.suppliers SET company_name=COALESCE(JSON_VALUE(@body,'$.company_name'),company_name),
     material_category=COALESCE(JSON_VALUE(@body,'$.material_category'),material_category),
     contact_person=COALESCE(JSON_VALUE(@body,'$.contact_person'),contact_person),
     phone=COALESCE(JSON_VALUE(@body,'$.phone'),phone),
     email=COALESCE(JSON_VALUE(@body,'$.email'),email) WHERE supplier_id=@id;
 END
 ELSE IF @action='issue'
 BEGIN
  
  DECLARE @request INT=JSON_VALUE(@body,'$.request_id'),@supplier INT=JSON_VALUE(@body,'$.supplier_id'),
   @allocation INT=JSON_VALUE(@body,'$.allocation_id'),@quantity DECIMAL(12,2)=JSON_VALUE(@body,'$.quantity'),
   @price DECIMAL(14,2)=JSON_VALUE(@body,'$.unit_price'),@due DATE=JSON_VALUE(@body,'$.delivery_date');
  IF NOT EXISTS(SELECT 1 FROM dbo.vw_proc_approved_requests WHERE request_id=@request) THROW 51003,'Approved demand required.',1;
  IF EXISTS(SELECT 1 FROM dbo.purchase_orders WITH(UPDLOCK,HOLDLOCK) WHERE request_id=@request) THROW 51009,'Order already issued.',1;
  EXEC dbo.issue_purchase_order @request,@supplier,@allocation,@quantity,@price,@due;
 END
 ELSE IF @action='deliver'
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.vw_proc_purchase_orders WITH(HOLDLOCK) WHERE po_id=@id) THROW 51004,'Record not found.',1;
  UPDATE dbo.purchase_orders SET po_status='Delivered',actual_delivery_date=JSON_VALUE(@body,'$.actual_delivery_date'),
   delivery_challan_no=NULLIF(TRIM(JSON_VALUE(@body,'$.delivery_challan_no')),'') WHERE po_id=@id AND po_status='Issued';
  IF @@ROWCOUNT=0 THROW 51009,'Issued order required.',1;
 END
 ELSE THROW 51003,'Action not permitted.',1;
 SELECT @id AS affected_id;
 COMMIT TRANSACTION;
 END TRY
 BEGIN CATCH
  IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
  THROW;
 END CATCH
END;
GO
GRANT EXECUTE ON dbo.usp_proc_write TO role_procurement;
GO

CREATE OR ALTER PROCEDURE dbo.usp_se_write
 @action NVARCHAR(64), @id INT=NULL, @body NVARCHAR(MAX)=N'{}'
AS
BEGIN
 SET NOCOUNT ON;
 SET XACT_ABORT ON;
 BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @actor INT,@manager INT,@name NVARCHAR(100),@authority DECIMAL(14,2),@project INT=JSON_VALUE(@body,'$.project_id');
 SELECT @actor=a.user_id,@manager=a.manager_id,@name=a.full_name,@authority=g.approval_authority_limit
 FROM dbo.vw_actor a WITH(HOLDLOCK) LEFT JOIN dbo.project_managers g ON g.manager_id=a.manager_id
 WHERE a.role_name=N'Site Engineer';
 IF @actor IS NULL THROW 51003,'Access denied.',1;
 IF @action='raise'
 BEGIN
  
  IF NOT EXISTS(SELECT 1 FROM dbo.vw_my_projects WITH(HOLDLOCK) WHERE project_id=@project) THROW 51003,'Project outside your scope.',1;
  INSERT INTO dbo.purchase_requests(project_id,requested_by,raised_by_user_id,material_description,estimated_cost,urgency_level)
  SELECT project_id,manager_id,@actor,JSON_VALUE(@body,'$.material_description'),JSON_VALUE(@body,'$.estimated_cost'),JSON_VALUE(@body,'$.urgency_level')
  FROM dbo.projects WHERE project_id=@project;
  SET @id=CONVERT(INT,SCOPE_IDENTITY());
 END
 ELSE IF @action='progress'
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.vw_se_milestones WITH(HOLDLOCK) WHERE milestone_id=@id) THROW 51004,'Record not found.',1;
  UPDATE dbo.milestones SET completion_pct=JSON_VALUE(@body,'$.completion_pct'),
   status=CASE WHEN CONVERT(decimal(5,2),JSON_VALUE(@body,'$.completion_pct'))=0 THEN 'Pending' ELSE 'InProgress' END
   WHERE milestone_id=@id AND status<>'Certified';
  IF @@ROWCOUNT=0 THROW 51009,'Certified work is final.',1;
 END
 ELSE IF @action='create_site_inspections'
 BEGIN
  
  IF NOT EXISTS(SELECT 1 FROM dbo.vw_my_projects WITH(HOLDLOCK) WHERE project_id=@project) THROW 51003,'Project outside your scope.',1; IF JSON_VALUE(@body,'$.contract_id') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.vw_se_contract_scope WHERE contract_id=JSON_VALUE(@body,'$.contract_id') AND project_id=@project) THROW 51003,'Contract outside assigned project.',1;
  INSERT INTO dbo.site_inspections(project_id,contract_id,inspection_date,inspection_type,violations_found,overall_rating,reinspection_required,inspector_name) VALUES(JSON_VALUE(@body,'$.project_id'),JSON_VALUE(@body,'$.contract_id'),JSON_VALUE(@body,'$.inspection_date'),JSON_VALUE(@body,'$.inspection_type'),JSON_VALUE(@body,'$.violations_found'),JSON_VALUE(@body,'$.overall_rating'),JSON_VALUE(@body,'$.reinspection_required'),@name); SET @id=CONVERT(INT,SCOPE_IDENTITY());
 END
 ELSE IF @action='edit_site_inspections'
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.vw_se_inspections WITH(HOLDLOCK) WHERE inspection_id=@id) THROW 51004,'Record not found.',1;
  SELECT @project=project_id FROM dbo.vw_se_inspections WHERE inspection_id=@id; IF JSON_VALUE(@body,'$.contract_id') IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.vw_se_contract_scope WHERE contract_id=JSON_VALUE(@body,'$.contract_id') AND project_id=@project) THROW 51003,'Contract outside assigned project.',1;
  UPDATE dbo.site_inspections SET contract_id=COALESCE(JSON_VALUE(@body,'$.contract_id'),contract_id),
     inspection_date=COALESCE(JSON_VALUE(@body,'$.inspection_date'),inspection_date),
     inspection_type=COALESCE(JSON_VALUE(@body,'$.inspection_type'),inspection_type),
     violations_found=COALESCE(JSON_VALUE(@body,'$.violations_found'),violations_found),
     overall_rating=COALESCE(JSON_VALUE(@body,'$.overall_rating'),overall_rating),
     reinspection_required=COALESCE(JSON_VALUE(@body,'$.reinspection_required'),reinspection_required) WHERE inspection_id=@id;
 END
 ELSE IF @action='receive'
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.vw_se_deliveries WITH(HOLDLOCK) WHERE po_id=@id) THROW 51004,'Record not found.',1;
  UPDATE dbo.purchase_orders SET received_at=SYSUTCDATETIME(),received_by_user_id=@actor
   WHERE po_id=@id AND po_status IN ('Delivered','Paid') AND received_at IS NULL;
  IF @@ROWCOUNT=0 THROW 51009,'Delivery must be recorded and unconfirmed.',1;
 END
 ELSE THROW 51003,'Action not permitted.',1;
 SELECT @id AS affected_id;
 COMMIT TRANSACTION;
 END TRY
 BEGIN CATCH
  IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
  THROW;
 END CATCH
END;
GO
GRANT EXECUTE ON dbo.usp_se_write TO role_site_engineer;
GO

CREATE OR ALTER PROCEDURE dbo.usp_fin_write
 @action NVARCHAR(64), @id INT=NULL, @body NVARCHAR(MAX)=N'{}'
AS
BEGIN
 SET NOCOUNT ON;
 SET XACT_ABORT ON;
 BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @actor INT,@manager INT,@name NVARCHAR(100),@authority DECIMAL(14,2),@project INT=JSON_VALUE(@body,'$.project_id');
 SELECT @actor=a.user_id,@manager=a.manager_id,@name=a.full_name,@authority=g.approval_authority_limit
 FROM dbo.vw_actor a WITH(HOLDLOCK) LEFT JOIN dbo.project_managers g ON g.manager_id=a.manager_id
 WHERE a.role_name=N'Finance Officer';
 IF @actor IS NULL THROW 51003,'Access denied.',1;
 IF @action='create_budget_allocations'
 BEGIN
  
  IF NOT EXISTS(SELECT 1 FROM dbo.vw_my_projects WITH(HOLDLOCK) WHERE project_id=@project) THROW 51003,'Project outside your scope.',1;
  INSERT INTO dbo.budget_allocations(project_id,cost_category,allocated_amount) VALUES(JSON_VALUE(@body,'$.project_id'),JSON_VALUE(@body,'$.cost_category'),JSON_VALUE(@body,'$.allocated_amount')); SET @id=CONVERT(INT,SCOPE_IDENTITY());
 END
 ELSE IF @action='allocate'
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.vw_fin_budget WITH(HOLDLOCK) WHERE allocation_id=@id) THROW 51004,'Record not found.',1;
  UPDATE dbo.budget_allocations SET allocated_amount=JSON_VALUE(@body,'$.allocated_amount') WHERE allocation_id=@id;
 END
 ELSE IF @action='pay_certificate'
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.vw_fin_payment_queue WITH(HOLDLOCK) WHERE certificate_id=@id) THROW 51004,'Record not found.',1;
  UPDATE dbo.payment_certificates SET payment_status='Paid' WHERE certificate_id=@id AND payment_status='Approved'; IF @@ROWCOUNT=0 THROW 51009,'Approved certificate required.',1;
 END
 ELSE IF @action='pay_order'
 BEGIN
  IF NOT EXISTS (SELECT 1 FROM dbo.vw_fin_purchase_orders WITH(HOLDLOCK) WHERE po_id=@id) THROW 51004,'Record not found.',1;
  UPDATE dbo.purchase_orders SET po_status='Paid' WHERE po_id=@id AND po_status='Delivered'; IF @@ROWCOUNT=0 THROW 51009,'Delivered order required.',1;
 END
 ELSE THROW 51003,'Action not permitted.',1;
 SELECT @id AS affected_id;
 COMMIT TRANSACTION;
 END TRY
 BEGIN CATCH
  IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
  THROW;
 END CATCH
END;
GO
GRANT EXECUTE ON dbo.usp_fin_write TO role_finance;
GO

CREATE OR ALTER PROCEDURE dbo.get_change_report
    @start_date DATE,
    @end_date DATE = NULL,
    @table_affected NVARCHAR(50) = NULL,
    @user_role NVARCHAR(50) = NULL,
    @action_type NVARCHAR(10) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @range_start DATETIME2(3) = CONVERT(DATETIME2(3), @start_date);
    DECLARE @range_end DATETIME2(3) = DATEADD(DAY, 1, CONVERT(DATETIME2(3), COALESCE(@end_date, @start_date)));

    IF @range_end <= @range_start
        THROW 50035, N'End date must be on or after start date.', 1;

    -- Result set 1: Summary metrics for the selected day or time period.
    SELECT COUNT(*) AS total_changes,
           COALESCE(SUM(CASE WHEN action_type = N'INSERT' THEN 1 ELSE 0 END), 0) AS inserts,
           COALESCE(SUM(CASE WHEN action_type = N'UPDATE' THEN 1 ELSE 0 END), 0) AS updates,
           COALESCE(SUM(CASE WHEN action_type = N'DELETE' THEN 1 ELSE 0 END), 0) AS deletes,
           COUNT(DISTINCT table_affected) AS tables_touched,
           COUNT(DISTINCT user_role) AS active_roles
    FROM dbo.vw_admin_audit_logs
    WHERE action_timestamp >= @range_start
      AND action_timestamp < @range_end
      AND (@table_affected IS NULL OR table_affected = @table_affected)
      AND (@user_role IS NULL OR user_role = @user_role)
      AND (@action_type IS NULL OR action_type = @action_type);

    -- Result set 2: Breakdown by table and action type.
    SELECT table_affected,
           action_type,
           COUNT(*) AS change_count
    FROM dbo.vw_admin_audit_logs
    WHERE action_timestamp >= @range_start
      AND action_timestamp < @range_end
      AND (@table_affected IS NULL OR table_affected = @table_affected)
      AND (@user_role IS NULL OR user_role = @user_role)
      AND (@action_type IS NULL OR action_type = @action_type)
    GROUP BY table_affected, action_type
    ORDER BY change_count DESC, table_affected, action_type;

    -- Result set 3: Full detailed change records.
    SELECT log_id, user_id, action_timestamp, user_role, action_type,
           table_affected, record_id_affected, old_value, new_value
    FROM dbo.vw_admin_audit_logs
    WHERE action_timestamp >= @range_start
      AND action_timestamp < @range_end
      AND (@table_affected IS NULL OR table_affected = @table_affected)
      AND (@user_role IS NULL OR user_role = @user_role)
      AND (@action_type IS NULL OR action_type = @action_type)
    ORDER BY action_timestamp DESC, log_id DESC;
END;
GO



-- Views and procedures share dbo ownership with their underlying tables.
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.projects TO role_admin, role_pm, role_procurement, role_site_engineer, role_finance;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.project_managers TO role_admin, role_pm, role_procurement, role_site_engineer, role_finance;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.users TO role_admin, role_pm, role_procurement, role_site_engineer, role_finance;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.roles TO role_admin, role_pm, role_procurement, role_site_engineer, role_finance;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.refresh_tokens TO role_admin, role_pm, role_procurement, role_site_engineer, role_finance;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.project_assignments TO role_admin, role_pm, role_procurement, role_site_engineer, role_finance;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.budget_allocations TO role_admin, role_pm, role_procurement, role_site_engineer, role_finance;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.contracts TO role_admin, role_pm, role_procurement, role_site_engineer, role_finance;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.subcontractors TO role_admin, role_pm, role_procurement, role_site_engineer, role_finance;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.suppliers TO role_admin, role_pm, role_procurement, role_site_engineer, role_finance;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.purchase_requests TO role_admin, role_pm, role_procurement, role_site_engineer, role_finance;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.purchase_orders TO role_admin, role_pm, role_procurement, role_site_engineer, role_finance;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.site_inspections TO role_admin, role_pm, role_procurement, role_site_engineer, role_finance;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.payment_certificates TO role_admin, role_pm, role_procurement, role_site_engineer, role_finance;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.audit_logs TO role_admin, role_pm, role_procurement, role_site_engineer, role_finance;
DENY SELECT, INSERT, UPDATE, DELETE ON dbo.milestones TO role_admin, role_pm, role_procurement, role_site_engineer, role_finance;
GRANT EXECUTE ON dbo.get_change_report TO role_admin;
GO

-- Private authentication procedures. Never grant these to the five business roles.
CREATE OR ALTER PROCEDURE dbo.usp_auth_verify @id INT,@sid BIGINT
AS
BEGIN
 SET NOCOUNT ON;
 SELECT u.user_id,u.full_name,u.email,u.manager_id,u.must_change_password,r.role_name AS role FROM dbo.users u JOIN dbo.roles r ON u.role_id=r.role_id JOIN dbo.refresh_tokens t ON t.user_id=u.user_id
      WHERE u.user_id=@id AND u.account_status='Active' AND t.token_id=@sid
      AND t.revoked_at IS NULL AND t.expires_at>SYSUTCDATETIME();
END;
GO
CREATE OR ALTER PROCEDURE dbo.usp_auth_issue @id INT,@hash BINARY(32),@seconds INT,@ip NVARCHAR(64),@ua NVARCHAR(512)
AS
BEGIN
 SET NOCOUNT ON;
 INSERT INTO dbo.refresh_tokens(user_id,token_hash,expires_at,ip_address,user_agent)
      OUTPUT INSERTED.token_id VALUES(@id,@hash,DATEADD(SECOND,@seconds,SYSUTCDATETIME()),@ip,@ua);
END;
GO
CREATE OR ALTER PROCEDURE dbo.usp_auth_signup @email NVARCHAR(254),@name NVARCHAR(100),@hash NVARCHAR(255)
AS
BEGIN
 SET NOCOUNT ON;
 INSERT INTO dbo.users(full_name,email,password_hash,role_id)
       SELECT @name,@email,@hash,role_id FROM dbo.roles WHERE role_name='Site Engineer';
END;
GO
CREATE OR ALTER PROCEDURE dbo.usp_auth_credentials @email NVARCHAR(254)
AS
BEGIN
 SET NOCOUNT ON;
 SELECT u.user_id,u.full_name,u.email,u.manager_id,u.must_change_password,r.role_name AS role, u.password_hash,u.account_status,
       CASE WHEN locked_until>SYSUTCDATETIME() THEN 1 ELSE 0 END locked
       FROM dbo.users u WITH (UPDLOCK,ROWLOCK) JOIN dbo.roles r ON r.role_id=u.role_id WHERE u.email=@email;
END;
GO
CREATE OR ALTER PROCEDURE dbo.usp_auth_failure @id INT
AS
BEGIN
 SET NOCOUNT ON;
 UPDATE dbo.users SET
        failed_login_attempts=CASE WHEN locked_until IS NOT NULL THEN 1 ELSE failed_login_attempts+1 END,
        locked_until=CASE WHEN locked_until IS NULL AND failed_login_attempts>=4 THEN DATEADD(MINUTE,15,SYSUTCDATETIME()) END,
        updated_at=SYSUTCDATETIME() WHERE user_id=@id;
END;
GO
CREATE OR ALTER PROCEDURE dbo.usp_auth_success @id INT,@role NVARCHAR(50)
AS
BEGIN
 SET NOCOUNT ON;
 UPDATE dbo.users SET failed_login_attempts=0,locked_until=NULL,last_login_at=SYSUTCDATETIME(),
      updated_at=SYSUTCDATETIME() WHERE user_id=@id;
      INSERT INTO dbo.audit_logs(user_id,user_role,action_type,table_affected,record_id_affected,new_value)
      VALUES(@id,@role,'UPDATE','users',@id,N'{"event":"Login"}');
END;
GO
CREATE OR ALTER PROCEDURE dbo.usp_auth_rotate @hash BINARY(32),@id INT
AS
BEGIN
 SET NOCOUNT ON;
 UPDATE t SET revoked_at=SYSUTCDATETIME() OUTPUT INSERTED.token_id FROM dbo.refresh_tokens t JOIN dbo.users u ON u.user_id=t.user_id
      WHERE t.token_hash=@hash AND t.user_id=@id AND t.revoked_at IS NULL
      AND t.expires_at>SYSUTCDATETIME() AND u.account_status='Active';
END;
GO
CREATE OR ALTER PROCEDURE dbo.usp_auth_logout @sid BIGINT
AS
BEGIN
 SET NOCOUNT ON;
 UPDATE dbo.refresh_tokens SET revoked_at=SYSUTCDATETIME() WHERE token_id=@sid;
END;
GO
CREATE OR ALTER PROCEDURE dbo.usp_auth_current @id INT
AS
BEGIN
 SET NOCOUNT ON;
 SELECT password_hash FROM dbo.users WITH(UPDLOCK) WHERE user_id=@id;
END;
GO
CREATE OR ALTER PROCEDURE dbo.usp_auth_change @id INT,@hash NVARCHAR(255)
AS
BEGIN
 SET NOCOUNT ON;
 UPDATE dbo.users SET password_hash=@hash,must_change_password=0,updated_at=SYSUTCDATETIME(),
      failed_login_attempts=0,locked_until=NULL WHERE user_id=@id;
      UPDATE dbo.refresh_tokens SET revoked_at=SYSUTCDATETIME() WHERE user_id=@id AND revoked_at IS NULL;
END;
GO
