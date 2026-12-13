-- 13. roles lists the types of accounts.
-- 14. users stores each account and a password hash.
-- 15. refresh_tokens records sessions and their expiry dates.
-- OBJECT_ID checks whether a table already exists. The filtered unique index
-- allows many unlinked users but only one account per linked manager.
-- This file sets up authentication. Run 07 next for the final role names.
-- Run in the application database, after 01-05. No USE or destructive reset.
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
IF OBJECT_ID('dbo.roles','U') IS NULL
CREATE TABLE dbo.roles (
 role_id INT IDENTITY CONSTRAINT PK_roles PRIMARY KEY,
 role_name NVARCHAR(50) NOT NULL CONSTRAINT UQ_roles_name UNIQUE,
 description NVARCHAR(200) NOT NULL,
 CONSTRAINT CK_roles_name CHECK(role_name IN ('Project Director','Project Manager','Procurement Officer','Site Engineer','Subcontractor'))
);
GO
INSERT INTO dbo.roles(role_name,description)
SELECT name,detail FROM (VALUES
 ('Project Director','Administrator, budget and payment oversight'),
 ('Project Manager','Manage contracts, certify milestones and approve requests'),
 ('Procurement Officer','Manage suppliers and purchase orders'),
 ('Site Engineer','Submit requests, progress and inspections'),
 ('Subcontractor','Read assigned work and certificates')
) r(name,detail) WHERE NOT EXISTS(SELECT 1 FROM dbo.roles WHERE role_name=r.name);
GO
IF OBJECT_ID('dbo.users','U') IS NULL
CREATE TABLE dbo.users (
 user_id INT IDENTITY CONSTRAINT PK_users PRIMARY KEY,
 full_name NVARCHAR(100) NOT NULL,
 email NVARCHAR(254) NOT NULL CONSTRAINT UQ_users_email UNIQUE,
 password_hash NVARCHAR(255) NOT NULL,
 role_id INT NOT NULL CONSTRAINT FK_users_roles REFERENCES dbo.roles(role_id),
 manager_id INT NULL CONSTRAINT FK_users_managers REFERENCES dbo.project_managers(manager_id),
 subcontractor_id INT NULL CONSTRAINT FK_users_subcontractors REFERENCES dbo.subcontractors(subcontractor_id),
 account_status NVARCHAR(12) NOT NULL CONSTRAINT DF_users_status DEFAULT 'Pending',
 must_change_password BIT NOT NULL CONSTRAINT DF_users_change DEFAULT 0,
 failed_login_attempts INT NOT NULL CONSTRAINT DF_users_attempts DEFAULT 0,
 locked_until DATETIME2 NULL, last_login_at DATETIME2 NULL,
 created_at DATETIME2 NOT NULL CONSTRAINT DF_users_created DEFAULT SYSUTCDATETIME(),
 updated_at DATETIME2 NOT NULL CONSTRAINT DF_users_updated DEFAULT SYSUTCDATETIME(),
 CONSTRAINT CK_users_email CHECK(email COLLATE Latin1_General_100_BIN2=LOWER(email) AND LEN(email)>0),
 CONSTRAINT CK_users_status CHECK(account_status IN ('Pending','Active','Rejected','Disabled')),
 CONSTRAINT CK_users_attempts CHECK(failed_login_attempts>=0)
);
IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.users') AND name='IX_users_manager')
 CREATE UNIQUE INDEX IX_users_manager ON dbo.users(manager_id) WHERE manager_id IS NOT NULL;
GO
IF OBJECT_ID('dbo.refresh_tokens','U') IS NULL
BEGIN
 CREATE TABLE dbo.refresh_tokens (
  token_id BIGINT IDENTITY CONSTRAINT PK_refresh_tokens PRIMARY KEY,
  user_id INT NOT NULL CONSTRAINT FK_refresh_users REFERENCES dbo.users(user_id),
  token_hash BINARY(32) NOT NULL CONSTRAINT UQ_refresh_hash UNIQUE,
  expires_at DATETIME2 NOT NULL, revoked_at DATETIME2 NULL,
  created_at DATETIME2 NOT NULL CONSTRAINT DF_refresh_created DEFAULT SYSUTCDATETIME(),
  ip_address NVARCHAR(64) NULL, user_agent NVARCHAR(512) NULL
 );
 CREATE INDEX IX_refresh_user ON dbo.refresh_tokens(user_id,revoked_at);
END;
IF COL_LENGTH('dbo.audit_logs','user_id') IS NULL
 ALTER TABLE dbo.audit_logs ADD user_id INT NULL CONSTRAINT FK_audit_users REFERENCES dbo.users(user_id);
GO
CREATE OR ALTER TRIGGER dbo.trg_users_guard ON dbo.users AFTER INSERT,UPDATE,DELETE AS
BEGIN
 SET NOCOUNT ON;
 IF EXISTS(SELECT 1 FROM deleted d LEFT JOIN inserted i ON d.user_id=i.user_id WHERE i.user_id IS NULL)
  THROW 50100,'Disable accounts instead of deleting them.',1;
 IF EXISTS(SELECT 1 FROM deleted d JOIN dbo.roles r ON r.role_id=d.role_id WHERE r.role_name='Project Director' AND d.account_status='Active')
 AND NOT EXISTS(SELECT 1 FROM dbo.users u WITH(UPDLOCK,HOLDLOCK) JOIN dbo.roles r ON r.role_id=u.role_id
 WHERE r.role_name='Project Director' AND u.account_status='Active')
  THROW 50101,'Keep at least one active Project Director.',1;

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
CREATE OR ALTER TRIGGER dbo.trg_roles_guard ON dbo.roles AFTER UPDATE,DELETE AS
BEGIN
 IF UPDATE(role_name) OR EXISTS(SELECT 1 FROM deleted d LEFT JOIN inserted i ON i.role_id=d.role_id WHERE i.role_id IS NULL)
 THROW 50102,'Role names are fixed.',1;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_audit_project_managers
ON dbo.project_managers
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.audit_logs(user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_id, user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT TRY_CONVERT(INT, SESSION_CONTEXT(N'user_id')), COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
           CASE WHEN d.po_id IS NULL THEN N'INSERT' WHEN i.po_id IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'purchase_orders', COALESCE(i.po_id, d.po_id),
           CASE WHEN d.po_id IS NOT NULL THEN (SELECT d.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END,
           CASE WHEN i.po_id IS NOT NULL THEN (SELECT i.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END
    FROM inserted i
    FULL OUTER JOIN deleted d ON d.po_id = i.po_id;
END;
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
    FROM dbo.audit_logs
    WHERE action_timestamp >= @range_start
      AND action_timestamp < @range_end
      AND (@table_affected IS NULL OR table_affected = @table_affected)
      AND (@user_role IS NULL OR user_role = @user_role)
      AND (@action_type IS NULL OR action_type = @action_type);

    -- Result set 2: Breakdown by table and action type.
    SELECT table_affected,
           action_type,
           COUNT(*) AS change_count
    FROM dbo.audit_logs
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
    FROM dbo.audit_logs
    WHERE action_timestamp >= @range_start
      AND action_timestamp < @range_end
      AND (@table_affected IS NULL OR table_affected = @table_affected)
      AND (@user_role IS NULL OR user_role = @user_role)
      AND (@action_type IS NULL OR action_type = @action_type)
    ORDER BY action_timestamp DESC, log_id DESC;
END;
GO
