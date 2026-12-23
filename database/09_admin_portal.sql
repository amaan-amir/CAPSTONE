-- Run in the application database after 07. No table resets.
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
IF COL_LENGTH('dbo.audit_logs','change_reason') IS NULL
 ALTER TABLE dbo.audit_logs ADD change_reason NVARCHAR(255) NULL;
IF COL_LENGTH('dbo.refresh_tokens','last_activity_at') IS NULL
 ALTER TABLE dbo.refresh_tokens ADD last_activity_at DATETIME2 NOT NULL
 CONSTRAINT DF_refresh_activity DEFAULT SYSUTCDATETIME();
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.audit_logs') AND name='IX_audit_logs_timestamp')
 CREATE INDEX IX_audit_logs_timestamp ON dbo.audit_logs(action_timestamp DESC);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.audit_logs') AND name='IX_audit_logs_table_record')
 CREATE INDEX IX_audit_logs_table_record ON dbo.audit_logs(table_affected,record_id_affected);
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.audit_logs') AND name='IX_audit_actor_time')
 CREATE INDEX IX_audit_actor_time ON dbo.audit_logs(user_id,action_timestamp DESC);
GO
CREATE OR ALTER VIEW dbo.vw_admin_audit_readable AS
 SELECT a.*,COALESCE(u.full_name,N'System') actor_name,r.role_name current_role
 FROM dbo.audit_logs a LEFT JOIN dbo.users u ON u.user_id=a.user_id
 LEFT JOIN dbo.roles r ON r.role_id=u.role_id;
GO
CREATE OR ALTER FUNCTION dbo.audit_fields(@old NVARCHAR(MAX),@new NVARCHAR(MAX))
RETURNS TABLE AS RETURN
 SELECT COALESCE(o.[key],n.[key]) field_name,o.value old_value,n.value new_value
 FROM OPENJSON(COALESCE(@old,N'{}')) o FULL JOIN OPENJSON(COALESCE(@new,N'{}')) n
 ON o.[key]=n.[key]
 WHERE COALESCE(o.[key],n.[key]) NOT IN ('password_hash','token_hash','refresh_token','password')
 AND (o.[key] IS NULL OR n.[key] IS NULL OR o.type<>n.type OR
 CONVERT(VARBINARY(MAX),o.value)<>CONVERT(VARBINARY(MAX),n.value));
GO
-- Bounds are UTC. The API converts an inclusive Pakistan end day to the next midnight.
CREATE OR ALTER PROCEDURE dbo.usp_audit_search
 @from DATETIME2=NULL,@to DATETIME2=NULL,@table SYSNAME=NULL,@action VARCHAR(10)=NULL,
 @user_id INT=NULL,@record_id INT=NULL,@page INT=1,@page_size INT=25,@role NVARCHAR(50)=NULL
AS
BEGIN
 SET NOCOUNT ON;
 IF @page<1 OR @page_size NOT BETWEEN 1 AND 500 THROW 51009,'Invalid page.',1;
 SELECT log_id,action_timestamp,table_affected,action_type,user_id,actor_name
 INTO #matches FROM dbo.vw_admin_audit_readable
 WHERE (@from IS NULL OR action_timestamp>=@from) AND (@to IS NULL OR action_timestamp<@to)
 AND (@table IS NULL OR table_affected=@table) AND (@action IS NULL OR action_type=@action)
 AND (@user_id IS NULL OR user_id=@user_id) AND (@record_id IS NULL OR record_id_affected=@record_id)
 AND (@role IS NULL OR user_role=@role) OPTION(RECOMPILE);
 SELECT a.log_id,a.action_timestamp,a.table_affected,a.record_id_affected,a.action_type,
 a.user_role,a.user_id,a.actor_name,a.change_reason,
 (SELECT * FROM dbo.audit_fields(a.old_value,a.new_value) FOR JSON PATH,INCLUDE_NULL_VALUES) changes
 FROM (SELECT log_id FROM #matches ORDER BY action_timestamp DESC,log_id DESC
 OFFSET (@page-1)*@page_size ROWS FETCH NEXT @page_size ROWS ONLY) p
 JOIN dbo.vw_admin_audit_readable a ON a.log_id=p.log_id ORDER BY a.action_timestamp DESC,a.log_id DESC;
 SELECT COUNT(*) total FROM #matches;
 SELECT table_affected label,COUNT(*) n FROM #matches GROUP BY table_affected ORDER BY n DESC;
 SELECT action_type label,COUNT(*) n FROM #matches GROUP BY action_type;
 SELECT TOP(5) actor_name label,COUNT(*) n FROM #matches GROUP BY user_id,actor_name ORDER BY n DESC;
 SELECT CONVERT(date,DATEADD(hour,5,action_timestamp)) label,COUNT(*) n FROM #matches
 GROUP BY CONVERT(date,DATEADD(hour,5,action_timestamp)) ORDER BY label;
END;
GO
-- Reinstall the existing audit definitions, including missing triggers.

CREATE OR ALTER TRIGGER dbo.trg_audit_project_managers
ON dbo.project_managers
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.audit_logs(change_reason,user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT CONVERT(NVARCHAR(255),SESSION_CONTEXT(N'change_reason')), TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
           CASE WHEN d.manager_id IS NULL THEN N'INSERT' WHEN i.manager_id IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'project_managers', COALESCE(i.manager_id, d.manager_id),
           CASE WHEN d.manager_id IS NOT NULL THEN (SELECT d.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END,
           CASE WHEN i.manager_id IS NOT NULL THEN (SELECT i.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END
    FROM inserted i
    FULL OUTER JOIN deleted d ON d.manager_id = i.manager_id;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_audit_projects
ON dbo.projects
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.audit_logs(change_reason,user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT CONVERT(NVARCHAR(255),SESSION_CONTEXT(N'change_reason')), TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
           CASE WHEN d.project_id IS NULL THEN N'INSERT' WHEN i.project_id IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'projects', COALESCE(i.project_id, d.project_id),
           CASE WHEN d.project_id IS NOT NULL THEN (SELECT d.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END,
           CASE WHEN i.project_id IS NOT NULL THEN (SELECT i.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END
    FROM inserted i
    FULL OUTER JOIN deleted d ON d.project_id = i.project_id;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_audit_milestones
ON dbo.milestones
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.audit_logs(change_reason,user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT CONVERT(NVARCHAR(255),SESSION_CONTEXT(N'change_reason')), TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
           CASE WHEN d.milestone_id IS NULL THEN N'INSERT' WHEN i.milestone_id IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'milestones', COALESCE(i.milestone_id, d.milestone_id),
           CASE WHEN d.milestone_id IS NOT NULL THEN (SELECT d.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END,
           CASE WHEN i.milestone_id IS NOT NULL THEN (SELECT i.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END
    FROM inserted i
    FULL OUTER JOIN deleted d ON d.milestone_id = i.milestone_id;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_audit_budget_allocations
ON dbo.budget_allocations
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.audit_logs(change_reason,user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT CONVERT(NVARCHAR(255),SESSION_CONTEXT(N'change_reason')), TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
           CASE WHEN d.allocation_id IS NULL THEN N'INSERT' WHEN i.allocation_id IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'budget_allocations', COALESCE(i.allocation_id, d.allocation_id),
           CASE WHEN d.allocation_id IS NOT NULL THEN (SELECT d.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END,
           CASE WHEN i.allocation_id IS NOT NULL THEN (SELECT i.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END
    FROM inserted i
    FULL OUTER JOIN deleted d ON d.allocation_id = i.allocation_id;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_audit_subcontractors
ON dbo.subcontractors
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.audit_logs(change_reason,user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT CONVERT(NVARCHAR(255),SESSION_CONTEXT(N'change_reason')), TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
           CASE WHEN d.subcontractor_id IS NULL THEN N'INSERT' WHEN i.subcontractor_id IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'subcontractors', COALESCE(i.subcontractor_id, d.subcontractor_id),
           CASE WHEN d.subcontractor_id IS NOT NULL THEN (SELECT d.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END,
           CASE WHEN i.subcontractor_id IS NOT NULL THEN (SELECT i.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END
    FROM inserted i
    FULL OUTER JOIN deleted d ON d.subcontractor_id = i.subcontractor_id;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_audit_contracts
ON dbo.contracts
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.audit_logs(change_reason,user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT CONVERT(NVARCHAR(255),SESSION_CONTEXT(N'change_reason')), TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
           CASE WHEN d.contract_id IS NULL THEN N'INSERT' WHEN i.contract_id IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'contracts', COALESCE(i.contract_id, d.contract_id),
           CASE WHEN d.contract_id IS NOT NULL THEN (SELECT d.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END,
           CASE WHEN i.contract_id IS NOT NULL THEN (SELECT i.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END
    FROM inserted i
    FULL OUTER JOIN deleted d ON d.contract_id = i.contract_id;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_audit_site_inspections
ON dbo.site_inspections
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.audit_logs(change_reason,user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT CONVERT(NVARCHAR(255),SESSION_CONTEXT(N'change_reason')), TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
           CASE WHEN d.inspection_id IS NULL THEN N'INSERT' WHEN i.inspection_id IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'site_inspections', COALESCE(i.inspection_id, d.inspection_id),
           CASE WHEN d.inspection_id IS NOT NULL THEN (SELECT d.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END,
           CASE WHEN i.inspection_id IS NOT NULL THEN (SELECT i.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END
    FROM inserted i
    FULL OUTER JOIN deleted d ON d.inspection_id = i.inspection_id;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_audit_payment_certificates
ON dbo.payment_certificates
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.audit_logs(change_reason,user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT CONVERT(NVARCHAR(255),SESSION_CONTEXT(N'change_reason')), TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
           CASE WHEN d.certificate_id IS NULL THEN N'INSERT' WHEN i.certificate_id IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'payment_certificates', COALESCE(i.certificate_id, d.certificate_id),
           CASE WHEN d.certificate_id IS NOT NULL THEN (SELECT d.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END,
           CASE WHEN i.certificate_id IS NOT NULL THEN (SELECT i.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END
    FROM inserted i
    FULL OUTER JOIN deleted d ON d.certificate_id = i.certificate_id;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_audit_suppliers
ON dbo.suppliers
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.audit_logs(change_reason,user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT CONVERT(NVARCHAR(255),SESSION_CONTEXT(N'change_reason')), TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
           CASE WHEN d.supplier_id IS NULL THEN N'INSERT' WHEN i.supplier_id IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'suppliers', COALESCE(i.supplier_id, d.supplier_id),
           CASE WHEN d.supplier_id IS NOT NULL THEN (SELECT d.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END,
           CASE WHEN i.supplier_id IS NOT NULL THEN (SELECT i.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END
    FROM inserted i
    FULL OUTER JOIN deleted d ON d.supplier_id = i.supplier_id;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_audit_purchase_requests
ON dbo.purchase_requests
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.audit_logs(change_reason,user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT CONVERT(NVARCHAR(255),SESSION_CONTEXT(N'change_reason')), TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
           CASE WHEN d.request_id IS NULL THEN N'INSERT' WHEN i.request_id IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'purchase_requests', COALESCE(i.request_id, d.request_id),
           CASE WHEN d.request_id IS NOT NULL THEN (SELECT d.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END,
           CASE WHEN i.request_id IS NOT NULL THEN (SELECT i.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END
    FROM inserted i
    FULL OUTER JOIN deleted d ON d.request_id = i.request_id;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_audit_purchase_orders
ON dbo.purchase_orders
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.audit_logs(change_reason,user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT CONVERT(NVARCHAR(255),SESSION_CONTEXT(N'change_reason')), TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
           CASE WHEN d.po_id IS NULL THEN N'INSERT' WHEN i.po_id IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'purchase_orders', COALESCE(i.po_id, d.po_id),
           CASE WHEN d.po_id IS NOT NULL THEN (SELECT d.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END,
           CASE WHEN i.po_id IS NOT NULL THEN (SELECT i.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END
    FROM inserted i
    FULL OUTER JOIN deleted d ON d.po_id = i.po_id;
END;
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

 INSERT INTO dbo.audit_logs(change_reason,user_id,user_role,action_type,table_affected,record_id_affected,old_value,new_value)
 SELECT CONVERT(NVARCHAR(255),SESSION_CONTEXT(N'change_reason')), TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')),COALESCE(CONVERT(NVARCHAR(50),SESSION_CONTEXT(N'app_user_role')),N'System'),
 CASE WHEN d.user_id IS NULL THEN 'INSERT' ELSE 'UPDATE' END,'users',i.user_id,
 CASE WHEN d.user_id IS NOT NULL THEN (SELECT d.full_name,d.email,dr.role_name,d.account_status,d.manager_id,d.subcontractor_id,d.must_change_password FOR JSON PATH,WITHOUT_ARRAY_WRAPPER,INCLUDE_NULL_VALUES) END,
 (SELECT i.full_name,i.email,ir.role_name,i.account_status,i.manager_id,i.subcontractor_id,i.must_change_password,
 CASE WHEN d.user_id IS NULL THEN 'Registration' WHEN i.password_hash<>d.password_hash THEN 'Password changed' ELSE 'Account updated' END AS event
 FOR JSON PATH,WITHOUT_ARRAY_WRAPPER,INCLUDE_NULL_VALUES)
 FROM inserted i LEFT JOIN deleted d ON i.user_id=d.user_id
 JOIN dbo.roles ir ON ir.role_id=i.role_id LEFT JOIN dbo.roles dr ON dr.role_id=d.role_id
 -- Record account changes, but ignore ordinary updates to the login time.
 WHERE d.user_id IS NULL
    OR i.full_name COLLATE Latin1_General_100_BIN2 <> d.full_name OR i.email <> d.email OR i.role_id <> d.role_id
    OR i.account_status <> d.account_status
    OR i.password_hash <> d.password_hash
    OR i.must_change_password <> d.must_change_password
    OR COALESCE(i.manager_id, 0) <> COALESCE(d.manager_id, 0)
    OR COALESCE(i.subcontractor_id, 0) <> COALESCE(d.subcontractor_id, 0);
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_audit_assignments
ON dbo.project_assignments
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.audit_logs(change_reason,user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT CONVERT(NVARCHAR(255),SESSION_CONTEXT(N'change_reason')), TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
           CASE WHEN d.assignment_id IS NULL THEN N'INSERT' WHEN i.assignment_id IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'project_assignments', COALESCE(i.assignment_id, d.assignment_id),
           CASE WHEN d.assignment_id IS NOT NULL THEN (SELECT d.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END,
           CASE WHEN i.assignment_id IS NOT NULL THEN (SELECT i.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END
    FROM inserted i
    FULL OUTER JOIN deleted d ON d.assignment_id = i.assignment_id;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_audit_logs_immutable
ON dbo.audit_logs
INSTEAD OF UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    ;THROW 50018, N'Audit log is immutable; UPDATE and DELETE are not permitted.', 1;
END;
GO
CREATE OR ALTER TRIGGER dbo.trg_audit_roles
ON dbo.roles
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.audit_logs(change_reason,user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT CONVERT(NVARCHAR(255),SESSION_CONTEXT(N'change_reason')), TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
           CASE WHEN d.role_id IS NULL THEN N'INSERT' WHEN i.role_id IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'roles', COALESCE(i.role_id, d.role_id),
           CASE WHEN d.role_id IS NOT NULL THEN (SELECT d.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END,
           CASE WHEN i.role_id IS NOT NULL THEN (SELECT i.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END
    FROM inserted i
    FULL OUTER JOIN deleted d ON d.role_id = i.role_id;
END;
GO
-- Private authentication procedures. Never grant these to the five business roles.
CREATE OR ALTER PROCEDURE dbo.usp_auth_verify @id INT,@sid BIGINT
AS
BEGIN
 SET NOCOUNT ON;
 SELECT u.user_id,u.full_name,u.email,u.manager_id,u.must_change_password,r.role_name AS role FROM dbo.users u JOIN dbo.roles r ON u.role_id=r.role_id JOIN dbo.refresh_tokens t ON t.user_id=u.user_id
      WHERE u.user_id=@id AND u.account_status='Active' AND t.token_id=@sid
      AND t.revoked_at IS NULL AND t.expires_at>SYSUTCDATETIME() AND (t.last_activity_at>DATEADD(minute,-30,SYSUTCDATETIME()) OR NOT EXISTS(SELECT 1 FROM dbo.roles ar WHERE ar.role_id=u.role_id AND ar.role_name='Admin'));
END;
GO
CREATE OR ALTER PROCEDURE dbo.usp_auth_rotate @hash BINARY(32),@id INT
AS
BEGIN
 SET NOCOUNT ON;
 UPDATE t SET revoked_at=SYSUTCDATETIME() OUTPUT INSERTED.token_id FROM dbo.refresh_tokens t JOIN dbo.users u ON u.user_id=t.user_id
      WHERE t.token_hash=@hash AND t.user_id=@id AND t.revoked_at IS NULL
      AND t.expires_at>SYSUTCDATETIME() AND (t.last_activity_at>DATEADD(minute,-30,SYSUTCDATETIME()) OR NOT EXISTS(SELECT 1 FROM dbo.roles ar WHERE ar.role_id=u.role_id AND ar.role_name='Admin')) AND u.account_status='Active';
END;
GO
