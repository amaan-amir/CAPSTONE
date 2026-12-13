-- Run after migration and seed-users.js, as database owner. Re-runnable.
SET NOCOUNT ON;
-- Only for testing SQL permissions. Use 05 for the course SELECT examples.
-- EXECUTE AS runs the following queries as the test user. REVERT returns to your account.
-- TRY and CATCH let the tests continue after an expected access denial.
DECLARE @uid INT;
-- This checklist exists only while the test runs. It creates no database table.
DECLARE @permissions TABLE (resource SYSNAME,owner_key VARCHAR(10),permission_name SYSNAME);
INSERT INTO @permissions VALUES
 ('dbo.vw_admin_users','admin','SELECT'),
 ('dbo.vw_admin_managers','admin','SELECT'),
 ('dbo.vw_admin_assignments','admin','SELECT'),
 ('dbo.vw_admin_audit_logs','admin','SELECT'),
 ('dbo.vw_admin_projects','admin','SELECT'),
 ('dbo.vw_admin_milestones','admin','SELECT'),
 ('dbo.vw_admin_inspections','admin','SELECT'),
 ('dbo.vw_admin_budget','admin','SELECT'),
 ('dbo.vw_admin_subcontractors','admin','SELECT'),
 ('dbo.vw_admin_contracts','admin','SELECT'),
 ('dbo.vw_admin_payment_certificates','admin','SELECT'),
 ('dbo.vw_admin_suppliers','admin','SELECT'),
 ('dbo.vw_admin_requests','admin','SELECT'),
 ('dbo.vw_admin_purchase_orders','admin','SELECT'),
 ('dbo.vw_admin_overview','admin','SELECT'),
 ('dbo.usp_admin_write','admin','EXECUTE'),
 ('dbo.vw_pm_projects','pm','SELECT'),
 ('dbo.vw_pm_milestones','pm','SELECT'),
 ('dbo.vw_pm_inspections','pm','SELECT'),
 ('dbo.vw_pm_budget','pm','SELECT'),
 ('dbo.vw_pm_subcontractors','pm','SELECT'),
 ('dbo.vw_pm_contracts','pm','SELECT'),
 ('dbo.vw_pm_payment_certificates','pm','SELECT'),
 ('dbo.vw_pm_suppliers','pm','SELECT'),
 ('dbo.vw_pm_requests','pm','SELECT'),
 ('dbo.vw_pm_purchase_orders','pm','SELECT'),
 ('dbo.vw_pm_pending_approvals','pm','SELECT'),
 ('dbo.vw_pm_overview','pm','SELECT'),
 ('dbo.usp_pm_write','pm','EXECUTE'),
 ('dbo.vw_proc_projects','proc','SELECT'),
 ('dbo.vw_proc_budget_availability','proc','SELECT'),
 ('dbo.vw_proc_suppliers','proc','SELECT'),
 ('dbo.vw_proc_approved_requests','proc','SELECT'),
 ('dbo.vw_proc_purchase_orders','proc','SELECT'),
 ('dbo.vw_proc_supplier_ranking','proc','SELECT'),
 ('dbo.vw_proc_overview','proc','SELECT'),
 ('dbo.usp_proc_write','proc','EXECUTE'),
 ('dbo.vw_se_projects','se','SELECT'),
 ('dbo.vw_se_milestones','se','SELECT'),
 ('dbo.vw_se_inspections','se','SELECT'),
 ('dbo.vw_se_contract_scope','se','SELECT'),
 ('dbo.vw_se_requests','se','SELECT'),
 ('dbo.vw_se_deliveries','se','SELECT'),
 ('dbo.vw_se_overview','se','SELECT'),
 ('dbo.usp_se_write','se','EXECUTE'),
 ('dbo.vw_fin_projects','fin','SELECT'),
 ('dbo.vw_fin_budget','fin','SELECT'),
 ('dbo.vw_fin_contracts','fin','SELECT'),
 ('dbo.vw_fin_payment_queue','fin','SELECT'),
 ('dbo.vw_fin_requests','fin','SELECT'),
 ('dbo.vw_fin_purchase_orders','fin','SELECT'),
 ('dbo.vw_fin_retention_summary','fin','SELECT'),
 ('dbo.vw_fin_variance_report','fin','SELECT'),
 ('dbo.vw_fin_overview','fin','SELECT'),
 ('dbo.usp_fin_write','fin','EXECUTE');
INSERT INTO @permissions
 SELECT resource,'none',verb FROM (VALUES ('dbo.projects'),('dbo.project_managers'),('dbo.users'),('dbo.roles'),('dbo.refresh_tokens'),('dbo.project_assignments'),('dbo.budget_allocations'),('dbo.contracts'),('dbo.subcontractors'),('dbo.suppliers'),('dbo.purchase_requests'),('dbo.purchase_orders'),('dbo.site_inspections'),('dbo.payment_certificates'),('dbo.audit_logs'),('dbo.milestones')) AS t(resource)
 CROSS JOIN (VALUES ('SELECT'),('INSERT'),('UPDATE'),('DELETE')) AS p(verb);
SET XACT_ABORT OFF;
EXEC sys.sp_set_session_context @key=N'user_id',@value=NULL;
EXEC sys.sp_set_session_context @key=N'app_user_role',@value=NULL;
IF EXISTS(SELECT 1 FROM dbo.vw_admin_users) THROW 51050,'vw_admin_users leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_admin_managers) THROW 51050,'vw_admin_managers leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_admin_assignments) THROW 51050,'vw_admin_assignments leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_admin_audit_logs) THROW 51050,'vw_admin_audit_logs leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_admin_projects) THROW 51050,'vw_admin_projects leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_admin_milestones) THROW 51050,'vw_admin_milestones leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_admin_inspections) THROW 51050,'vw_admin_inspections leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_admin_budget) THROW 51050,'vw_admin_budget leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_admin_subcontractors) THROW 51050,'vw_admin_subcontractors leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_admin_contracts) THROW 51050,'vw_admin_contracts leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_admin_payment_certificates) THROW 51050,'vw_admin_payment_certificates leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_admin_suppliers) THROW 51050,'vw_admin_suppliers leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_admin_requests) THROW 51050,'vw_admin_requests leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_admin_purchase_orders) THROW 51050,'vw_admin_purchase_orders leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_admin_overview) THROW 51050,'vw_admin_overview leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_pm_projects) THROW 51050,'vw_pm_projects leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_pm_milestones) THROW 51050,'vw_pm_milestones leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_pm_inspections) THROW 51050,'vw_pm_inspections leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_pm_budget) THROW 51050,'vw_pm_budget leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_pm_subcontractors) THROW 51050,'vw_pm_subcontractors leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_pm_contracts) THROW 51050,'vw_pm_contracts leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_pm_payment_certificates) THROW 51050,'vw_pm_payment_certificates leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_pm_suppliers) THROW 51050,'vw_pm_suppliers leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_pm_requests) THROW 51050,'vw_pm_requests leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_pm_purchase_orders) THROW 51050,'vw_pm_purchase_orders leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_pm_pending_approvals) THROW 51050,'vw_pm_pending_approvals leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_pm_overview) THROW 51050,'vw_pm_overview leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_proc_projects) THROW 51050,'vw_proc_projects leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_proc_budget_availability) THROW 51050,'vw_proc_budget_availability leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_proc_suppliers) THROW 51050,'vw_proc_suppliers leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_proc_approved_requests) THROW 51050,'vw_proc_approved_requests leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_proc_purchase_orders) THROW 51050,'vw_proc_purchase_orders leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_proc_supplier_ranking) THROW 51050,'vw_proc_supplier_ranking leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_proc_overview) THROW 51050,'vw_proc_overview leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_se_projects) THROW 51050,'vw_se_projects leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_se_milestones) THROW 51050,'vw_se_milestones leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_se_inspections) THROW 51050,'vw_se_inspections leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_se_contract_scope) THROW 51050,'vw_se_contract_scope leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_se_requests) THROW 51050,'vw_se_requests leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_se_deliveries) THROW 51050,'vw_se_deliveries leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_se_overview) THROW 51050,'vw_se_overview leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_fin_projects) THROW 51050,'vw_fin_projects leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_fin_budget) THROW 51050,'vw_fin_budget leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_fin_contracts) THROW 51050,'vw_fin_contracts leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_fin_payment_queue) THROW 51050,'vw_fin_payment_queue leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_fin_requests) THROW 51050,'vw_fin_requests leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_fin_purchase_orders) THROW 51050,'vw_fin_purchase_orders leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_fin_retention_summary) THROW 51050,'vw_fin_retention_summary leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_fin_variance_report) THROW 51050,'vw_fin_variance_report leaked without context.',1;
IF EXISTS(SELECT 1 FROM dbo.vw_fin_overview) THROW 51050,'vw_fin_overview leaked without context.',1;
PRINT 'PASS: all role views fail closed';

IF DATABASE_PRINCIPAL_ID('demo_admin') IS NULL CREATE USER demo_admin WITHOUT LOGIN;
IF IS_ROLEMEMBER('role_admin','demo_admin')<>1 ALTER ROLE role_admin ADD MEMBER demo_admin;

SET @uid = (SELECT MIN(user_id) FROM dbo.users u JOIN dbo.roles r ON r.role_id=u.role_id WHERE r.role_name=N'Admin' AND u.account_status='Active' AND u.must_change_password=0);
BEGIN TRANSACTION;
IF @uid IS NULL
BEGIN
 -- Only needed on a fresh SSMS install before the Node demo seed.
 INSERT INTO dbo.users(full_name,email,password_hash,role_id,account_status,manager_id)
 SELECT N'SQL scope check',LOWER(CONVERT(NVARCHAR(36),NEWID()))+'@example.invalid',
   CONVERT(NVARCHAR(100),CRYPT_GEN_RANDOM(32),2),role_id,'Active',
   NULL
 FROM dbo.roles WHERE role_name=N'Admin';
 SET @uid=CONVERT(INT,SCOPE_IDENTITY());
END;
EXEC sys.sp_set_session_context @key=N'user_id',@value=@uid;
EXEC sys.sp_set_session_context @key=N'app_user_role',@value=N'Admin';
EXECUTE AS USER='demo_admin';
BEGIN TRY
 IF EXISTS(SELECT 1 FROM @permissions
  WHERE COALESCE(HAS_PERMS_BY_NAME(resource,'OBJECT',permission_name),0)<>CASE WHEN owner_key='admin' THEN 1 ELSE 0 END)
 THROW 51054,'Unexpected effective SQL permissions.',1;
 IF NOT EXISTS(SELECT 1 FROM dbo.vw_admin_overview) THROW 51052,'Missing scoped overview.',1;
 SELECT TOP(2) * FROM dbo.vw_admin_users;
 SELECT TOP(2) * FROM dbo.vw_admin_managers;
 SELECT TOP(2) * FROM dbo.vw_admin_assignments;
 SELECT TOP(2) * FROM dbo.vw_admin_audit_logs;
 SELECT TOP(2) * FROM dbo.vw_admin_projects;
 SELECT TOP(2) * FROM dbo.vw_admin_milestones;
 SELECT TOP(2) * FROM dbo.vw_admin_inspections;
 SELECT TOP(2) * FROM dbo.vw_admin_budget;
 SELECT TOP(2) * FROM dbo.vw_admin_subcontractors;
 SELECT TOP(2) * FROM dbo.vw_admin_contracts;
 SELECT TOP(2) * FROM dbo.vw_admin_payment_certificates;
 SELECT TOP(2) * FROM dbo.vw_admin_suppliers;
 SELECT TOP(2) * FROM dbo.vw_admin_requests;
 SELECT TOP(2) * FROM dbo.vw_admin_purchase_orders;
 SELECT TOP(2) * FROM dbo.vw_admin_overview;
 BEGIN TRY
  EXEC sys.sp_executesql N'SELECT TOP(0) * FROM dbo.projects';
  THROW 51053,'Unexpected read access.',1;
 END TRY
 BEGIN CATCH
  IF ERROR_NUMBER()<>229 THROW;
  PRINT 'PASS: admin denied dbo.projects';
 END CATCH;
 BEGIN TRY
  EXEC sys.sp_executesql N'SELECT TOP(0) * FROM dbo.users';
  THROW 51053,'Unexpected read access.',1;
 END TRY
 BEGIN CATCH
  IF ERROR_NUMBER()<>229 THROW;
  PRINT 'PASS: admin denied dbo.users';
 END CATCH;
 BEGIN TRY
  EXEC sys.sp_executesql N'SELECT TOP(0) * FROM dbo.vw_pm_projects';
  THROW 51053,'Unexpected read access.',1;
 END TRY
 BEGIN CATCH
  IF ERROR_NUMBER()<>229 THROW;
  PRINT 'PASS: admin denied dbo.vw_pm_projects';
 END CATCH;
 REVERT;
END TRY
BEGIN CATCH
 REVERT;
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 EXEC sys.sp_set_session_context @key=N'user_id',@value=NULL;
 EXEC sys.sp_set_session_context @key=N'app_user_role',@value=NULL;
 THROW;
END CATCH;
ROLLBACK TRANSACTION;
EXEC sys.sp_set_session_context @key=N'user_id',@value=NULL;
EXEC sys.sp_set_session_context @key=N'app_user_role',@value=NULL;

IF DATABASE_PRINCIPAL_ID('demo_pm') IS NULL CREATE USER demo_pm WITHOUT LOGIN;
IF IS_ROLEMEMBER('role_pm','demo_pm')<>1 ALTER ROLE role_pm ADD MEMBER demo_pm;

SET @uid = (SELECT MIN(user_id) FROM dbo.users u JOIN dbo.roles r ON r.role_id=u.role_id WHERE r.role_name=N'Project Manager' AND u.account_status='Active' AND u.must_change_password=0);
BEGIN TRANSACTION;
IF @uid IS NULL
BEGIN
 -- Only needed on a fresh SSMS install before the Node demo seed.
 INSERT INTO dbo.users(full_name,email,password_hash,role_id,account_status,manager_id)
 SELECT N'SQL scope check',LOWER(CONVERT(NVARCHAR(36),NEWID()))+'@example.invalid',
   CONVERT(NVARCHAR(100),CRYPT_GEN_RANDOM(32),2),role_id,'Active',
   (SELECT MIN(manager_id) FROM dbo.project_managers p
     WHERE NOT EXISTS(SELECT 1 FROM dbo.users u WHERE u.manager_id=p.manager_id))
 FROM dbo.roles WHERE role_name=N'Project Manager';
 SET @uid=CONVERT(INT,SCOPE_IDENTITY());
END;
EXEC sys.sp_set_session_context @key=N'user_id',@value=@uid;
EXEC sys.sp_set_session_context @key=N'app_user_role',@value=N'Project Manager';
EXECUTE AS USER='demo_pm';
BEGIN TRY
 IF EXISTS(SELECT 1 FROM @permissions
  WHERE COALESCE(HAS_PERMS_BY_NAME(resource,'OBJECT',permission_name),0)<>CASE WHEN owner_key='pm' THEN 1 ELSE 0 END)
 THROW 51054,'Unexpected effective SQL permissions.',1;
 IF NOT EXISTS(SELECT 1 FROM dbo.vw_pm_overview) THROW 51052,'Missing scoped overview.',1;
 SELECT TOP(2) * FROM dbo.vw_pm_projects;
 SELECT TOP(2) * FROM dbo.vw_pm_milestones;
 SELECT TOP(2) * FROM dbo.vw_pm_inspections;
 SELECT TOP(2) * FROM dbo.vw_pm_budget;
 SELECT TOP(2) * FROM dbo.vw_pm_subcontractors;
 SELECT TOP(2) * FROM dbo.vw_pm_contracts;
 SELECT TOP(2) * FROM dbo.vw_pm_payment_certificates;
 SELECT TOP(2) * FROM dbo.vw_pm_suppliers;
 SELECT TOP(2) * FROM dbo.vw_pm_requests;
 SELECT TOP(2) * FROM dbo.vw_pm_purchase_orders;
 SELECT TOP(2) * FROM dbo.vw_pm_pending_approvals;
 SELECT TOP(2) * FROM dbo.vw_pm_overview;
 BEGIN TRY
  EXEC sys.sp_executesql N'SELECT TOP(0) * FROM dbo.projects';
  THROW 51053,'Unexpected read access.',1;
 END TRY
 BEGIN CATCH
  IF ERROR_NUMBER()<>229 THROW;
  PRINT 'PASS: pm denied dbo.projects';
 END CATCH;
 BEGIN TRY
  EXEC sys.sp_executesql N'SELECT TOP(0) * FROM dbo.users';
  THROW 51053,'Unexpected read access.',1;
 END TRY
 BEGIN CATCH
  IF ERROR_NUMBER()<>229 THROW;
  PRINT 'PASS: pm denied dbo.users';
 END CATCH;
 BEGIN TRY
  EXEC sys.sp_executesql N'SELECT TOP(0) * FROM dbo.vw_admin_audit_logs';
  THROW 51053,'Unexpected read access.',1;
 END TRY
 BEGIN CATCH
  IF ERROR_NUMBER()<>229 THROW;
  PRINT 'PASS: pm denied dbo.vw_admin_audit_logs';
 END CATCH;
 REVERT;
END TRY
BEGIN CATCH
 REVERT;
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 EXEC sys.sp_set_session_context @key=N'user_id',@value=NULL;
 EXEC sys.sp_set_session_context @key=N'app_user_role',@value=NULL;
 THROW;
END CATCH;
ROLLBACK TRANSACTION;
EXEC sys.sp_set_session_context @key=N'user_id',@value=NULL;
EXEC sys.sp_set_session_context @key=N'app_user_role',@value=NULL;

IF DATABASE_PRINCIPAL_ID('demo_proc') IS NULL CREATE USER demo_proc WITHOUT LOGIN;
IF IS_ROLEMEMBER('role_procurement','demo_proc')<>1 ALTER ROLE role_procurement ADD MEMBER demo_proc;

SET @uid = (SELECT MIN(user_id) FROM dbo.users u JOIN dbo.roles r ON r.role_id=u.role_id WHERE r.role_name=N'Procurement Officer' AND u.account_status='Active' AND u.must_change_password=0);
BEGIN TRANSACTION;
IF @uid IS NULL
BEGIN
 -- Only needed on a fresh SSMS install before the Node demo seed.
 INSERT INTO dbo.users(full_name,email,password_hash,role_id,account_status,manager_id)
 SELECT N'SQL scope check',LOWER(CONVERT(NVARCHAR(36),NEWID()))+'@example.invalid',
   CONVERT(NVARCHAR(100),CRYPT_GEN_RANDOM(32),2),role_id,'Active',
   NULL
 FROM dbo.roles WHERE role_name=N'Procurement Officer';
 SET @uid=CONVERT(INT,SCOPE_IDENTITY());
END;
EXEC sys.sp_set_session_context @key=N'user_id',@value=@uid;
EXEC sys.sp_set_session_context @key=N'app_user_role',@value=N'Procurement Officer';
EXECUTE AS USER='demo_proc';
BEGIN TRY
 IF EXISTS(SELECT 1 FROM @permissions
  WHERE COALESCE(HAS_PERMS_BY_NAME(resource,'OBJECT',permission_name),0)<>CASE WHEN owner_key='proc' THEN 1 ELSE 0 END)
 THROW 51054,'Unexpected effective SQL permissions.',1;
 IF NOT EXISTS(SELECT 1 FROM dbo.vw_proc_overview) THROW 51052,'Missing scoped overview.',1;
 SELECT TOP(2) * FROM dbo.vw_proc_projects;
 SELECT TOP(2) * FROM dbo.vw_proc_budget_availability;
 SELECT TOP(2) * FROM dbo.vw_proc_suppliers;
 SELECT TOP(2) * FROM dbo.vw_proc_approved_requests;
 SELECT TOP(2) * FROM dbo.vw_proc_purchase_orders;
 SELECT TOP(2) * FROM dbo.vw_proc_supplier_ranking;
 SELECT TOP(2) * FROM dbo.vw_proc_overview;
 BEGIN TRY
  EXEC sys.sp_executesql N'SELECT TOP(0) * FROM dbo.projects';
  THROW 51053,'Unexpected read access.',1;
 END TRY
 BEGIN CATCH
  IF ERROR_NUMBER()<>229 THROW;
  PRINT 'PASS: proc denied dbo.projects';
 END CATCH;
 BEGIN TRY
  EXEC sys.sp_executesql N'SELECT TOP(0) * FROM dbo.users';
  THROW 51053,'Unexpected read access.',1;
 END TRY
 BEGIN CATCH
  IF ERROR_NUMBER()<>229 THROW;
  PRINT 'PASS: proc denied dbo.users';
 END CATCH;
 BEGIN TRY
  EXEC sys.sp_executesql N'SELECT TOP(0) * FROM dbo.vw_admin_audit_logs';
  THROW 51053,'Unexpected read access.',1;
 END TRY
 BEGIN CATCH
  IF ERROR_NUMBER()<>229 THROW;
  PRINT 'PASS: proc denied dbo.vw_admin_audit_logs';
 END CATCH;
 REVERT;
END TRY
BEGIN CATCH
 REVERT;
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 EXEC sys.sp_set_session_context @key=N'user_id',@value=NULL;
 EXEC sys.sp_set_session_context @key=N'app_user_role',@value=NULL;
 THROW;
END CATCH;
ROLLBACK TRANSACTION;
EXEC sys.sp_set_session_context @key=N'user_id',@value=NULL;
EXEC sys.sp_set_session_context @key=N'app_user_role',@value=NULL;

IF DATABASE_PRINCIPAL_ID('demo_se') IS NULL CREATE USER demo_se WITHOUT LOGIN;
IF IS_ROLEMEMBER('role_site_engineer','demo_se')<>1 ALTER ROLE role_site_engineer ADD MEMBER demo_se;

SET @uid = (SELECT MIN(user_id) FROM dbo.users u JOIN dbo.roles r ON r.role_id=u.role_id WHERE r.role_name=N'Site Engineer' AND u.account_status='Active' AND u.must_change_password=0);
BEGIN TRANSACTION;
IF @uid IS NULL
BEGIN
 -- Only needed on a fresh SSMS install before the Node demo seed.
 INSERT INTO dbo.users(full_name,email,password_hash,role_id,account_status,manager_id)
 SELECT N'SQL scope check',LOWER(CONVERT(NVARCHAR(36),NEWID()))+'@example.invalid',
   CONVERT(NVARCHAR(100),CRYPT_GEN_RANDOM(32),2),role_id,'Active',
   NULL
 FROM dbo.roles WHERE role_name=N'Site Engineer';
 SET @uid=CONVERT(INT,SCOPE_IDENTITY());
 INSERT INTO dbo.project_assignments(project_id,user_id) SELECT MIN(project_id), @uid FROM dbo.projects HAVING COUNT(*) > 0;
END;
EXEC sys.sp_set_session_context @key=N'user_id',@value=@uid;
EXEC sys.sp_set_session_context @key=N'app_user_role',@value=N'Site Engineer';
EXECUTE AS USER='demo_se';
BEGIN TRY
 IF EXISTS(SELECT 1 FROM @permissions
  WHERE COALESCE(HAS_PERMS_BY_NAME(resource,'OBJECT',permission_name),0)<>CASE WHEN owner_key='se' THEN 1 ELSE 0 END)
 THROW 51054,'Unexpected effective SQL permissions.',1;
 IF NOT EXISTS(SELECT 1 FROM dbo.vw_se_overview) THROW 51052,'Missing scoped overview.',1;
 SELECT TOP(2) * FROM dbo.vw_se_projects;
 SELECT TOP(2) * FROM dbo.vw_se_milestones;
 SELECT TOP(2) * FROM dbo.vw_se_inspections;
 SELECT TOP(2) * FROM dbo.vw_se_contract_scope;
 SELECT TOP(2) * FROM dbo.vw_se_requests;
 SELECT TOP(2) * FROM dbo.vw_se_deliveries;
 SELECT TOP(2) * FROM dbo.vw_se_overview;
 BEGIN TRY
  EXEC sys.sp_executesql N'SELECT TOP(0) * FROM dbo.projects';
  THROW 51053,'Unexpected read access.',1;
 END TRY
 BEGIN CATCH
  IF ERROR_NUMBER()<>229 THROW;
  PRINT 'PASS: se denied dbo.projects';
 END CATCH;
 BEGIN TRY
  EXEC sys.sp_executesql N'SELECT TOP(0) * FROM dbo.users';
  THROW 51053,'Unexpected read access.',1;
 END TRY
 BEGIN CATCH
  IF ERROR_NUMBER()<>229 THROW;
  PRINT 'PASS: se denied dbo.users';
 END CATCH;
 BEGIN TRY
  EXEC sys.sp_executesql N'SELECT TOP(0) * FROM dbo.vw_admin_audit_logs';
  THROW 51053,'Unexpected read access.',1;
 END TRY
 BEGIN CATCH
  IF ERROR_NUMBER()<>229 THROW;
  PRINT 'PASS: se denied dbo.vw_admin_audit_logs';
 END CATCH;
 REVERT;
END TRY
BEGIN CATCH
 REVERT;
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 EXEC sys.sp_set_session_context @key=N'user_id',@value=NULL;
 EXEC sys.sp_set_session_context @key=N'app_user_role',@value=NULL;
 THROW;
END CATCH;
ROLLBACK TRANSACTION;
EXEC sys.sp_set_session_context @key=N'user_id',@value=NULL;
EXEC sys.sp_set_session_context @key=N'app_user_role',@value=NULL;

IF DATABASE_PRINCIPAL_ID('demo_fin') IS NULL CREATE USER demo_fin WITHOUT LOGIN;
IF IS_ROLEMEMBER('role_finance','demo_fin')<>1 ALTER ROLE role_finance ADD MEMBER demo_fin;

SET @uid = (SELECT MIN(user_id) FROM dbo.users u JOIN dbo.roles r ON r.role_id=u.role_id WHERE r.role_name=N'Finance Officer' AND u.account_status='Active' AND u.must_change_password=0);
BEGIN TRANSACTION;
IF @uid IS NULL
BEGIN
 -- Only needed on a fresh SSMS install before the Node demo seed.
 INSERT INTO dbo.users(full_name,email,password_hash,role_id,account_status,manager_id)
 SELECT N'SQL scope check',LOWER(CONVERT(NVARCHAR(36),NEWID()))+'@example.invalid',
   CONVERT(NVARCHAR(100),CRYPT_GEN_RANDOM(32),2),role_id,'Active',
   NULL
 FROM dbo.roles WHERE role_name=N'Finance Officer';
 SET @uid=CONVERT(INT,SCOPE_IDENTITY());
END;
EXEC sys.sp_set_session_context @key=N'user_id',@value=@uid;
EXEC sys.sp_set_session_context @key=N'app_user_role',@value=N'Finance Officer';
EXECUTE AS USER='demo_fin';
BEGIN TRY
 IF EXISTS(SELECT 1 FROM @permissions
  WHERE COALESCE(HAS_PERMS_BY_NAME(resource,'OBJECT',permission_name),0)<>CASE WHEN owner_key='fin' THEN 1 ELSE 0 END)
 THROW 51054,'Unexpected effective SQL permissions.',1;
 IF NOT EXISTS(SELECT 1 FROM dbo.vw_fin_overview) THROW 51052,'Missing scoped overview.',1;
 SELECT TOP(2) * FROM dbo.vw_fin_projects;
 SELECT TOP(2) * FROM dbo.vw_fin_budget;
 SELECT TOP(2) * FROM dbo.vw_fin_contracts;
 SELECT TOP(2) * FROM dbo.vw_fin_payment_queue;
 SELECT TOP(2) * FROM dbo.vw_fin_requests;
 SELECT TOP(2) * FROM dbo.vw_fin_purchase_orders;
 SELECT TOP(2) * FROM dbo.vw_fin_retention_summary;
 SELECT TOP(2) * FROM dbo.vw_fin_variance_report;
 SELECT TOP(2) * FROM dbo.vw_fin_overview;
 BEGIN TRY
  EXEC sys.sp_executesql N'SELECT TOP(0) * FROM dbo.projects';
  THROW 51053,'Unexpected read access.',1;
 END TRY
 BEGIN CATCH
  IF ERROR_NUMBER()<>229 THROW;
  PRINT 'PASS: fin denied dbo.projects';
 END CATCH;
 BEGIN TRY
  EXEC sys.sp_executesql N'SELECT TOP(0) * FROM dbo.users';
  THROW 51053,'Unexpected read access.',1;
 END TRY
 BEGIN CATCH
  IF ERROR_NUMBER()<>229 THROW;
  PRINT 'PASS: fin denied dbo.users';
 END CATCH;
 BEGIN TRY
  EXEC sys.sp_executesql N'SELECT TOP(0) * FROM dbo.vw_admin_audit_logs';
  THROW 51053,'Unexpected read access.',1;
 END TRY
 BEGIN CATCH
  IF ERROR_NUMBER()<>229 THROW;
  PRINT 'PASS: fin denied dbo.vw_admin_audit_logs';
 END CATCH;
 REVERT;
END TRY
BEGIN CATCH
 REVERT;
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 EXEC sys.sp_set_session_context @key=N'user_id',@value=NULL;
 EXEC sys.sp_set_session_context @key=N'app_user_role',@value=NULL;
 THROW;
END CATCH;
ROLLBACK TRANSACTION;
EXEC sys.sp_set_session_context @key=N'user_id',@value=NULL;
EXEC sys.sp_set_session_context @key=N'app_user_role',@value=NULL;


GO
