USE [buildsync];
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER PROCEDURE dbo.approve_purchase_request
    @request_id INT,
    @manager_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @request_status NVARCHAR(20);
        DECLARE @estimated_cost DECIMAL(12,2);
        SELECT @request_status = approval_status,
               @estimated_cost = estimated_cost
        FROM dbo.purchase_requests WITH (UPDLOCK, HOLDLOCK)
        WHERE request_id = @request_id;

        IF @request_status IS NULL
            THROW 50020, N'Purchase request was not found.', 1;
        IF @request_status <> N'Pending'
            THROW 50021, N'Only pending purchase requests can be approved.', 1;
        IF NOT EXISTS (
            SELECT 1 FROM dbo.project_managers
            WHERE manager_id = @manager_id
              AND approval_authority_limit >= @estimated_cost
        )
            THROW 50022, N'Approval authority exceeded: manager limit does not cover this request.', 1;

        UPDATE dbo.purchase_requests
        SET approval_status = N'Approved', approved_by = @manager_id
        WHERE request_id = @request_id;

        COMMIT TRANSACTION;
        SELECT request_id, approval_status, approved_by
        FROM dbo.purchase_requests
        WHERE request_id = @request_id;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

CREATE OR ALTER PROCEDURE dbo.issue_purchase_order
    @request_id INT,
    @supplier_id INT,
    @allocation_id INT,
    @quantity DECIMAL(12,2),
    @unit_price DECIMAL(14,2),
    @delivery_date DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @project_id INT;
        DECLARE @request_status NVARCHAR(20);
        DECLARE @allocation_project_id INT;
        DECLARE @po_id INT;

        SELECT @project_id = project_id, @request_status = approval_status
        FROM dbo.purchase_requests WITH (UPDLOCK, HOLDLOCK)
        WHERE request_id = @request_id;
        IF @request_status IS NULL
            THROW 50023, N'Purchase request was not found.', 1;
        IF @request_status <> N'Approved'
            THROW 50024, N'A purchase order can only be issued for an approved request.', 1;

        SELECT @allocation_project_id = project_id
        FROM dbo.budget_allocations WITH (UPDLOCK, HOLDLOCK)
        WHERE allocation_id = @allocation_id;
        IF @allocation_project_id IS NULL OR @allocation_project_id <> @project_id
            THROW 50025, N'Selected budget allocation does not belong to the purchase request project.', 1;
        IF NOT EXISTS (SELECT 1 FROM dbo.suppliers WHERE supplier_id = @supplier_id)
            THROW 50026, N'Selected supplier was not found.', 1;
        IF @quantity <= 0 OR @unit_price < 0
            THROW 50027, N'Quantity must be positive and unit price cannot be negative.', 1;

        DECLARE @created TABLE (po_id INT NOT NULL);
        INSERT dbo.purchase_orders
            (request_id, supplier_id, project_id, allocation_id, quantity, unit_price,
             delivery_date, po_status)
        OUTPUT INSERTED.po_id INTO @created(po_id)
        VALUES
            (@request_id, @supplier_id, @project_id, @allocation_id, @quantity,
             @unit_price, @delivery_date, N'Issued');

        SELECT TOP (1) @po_id = po_id FROM @created;
        COMMIT TRANSACTION;
        SELECT po.*, p.project_name, s.company_name AS supplier_name,
               s.material_category, r.material_description, ba.cost_category
        FROM dbo.purchase_orders po
        JOIN dbo.projects p ON p.project_id = po.project_id
        JOIN dbo.suppliers s ON s.supplier_id = po.supplier_id
        JOIN dbo.purchase_requests r ON r.request_id = po.request_id
        JOIN dbo.budget_allocations ba ON ba.allocation_id = po.allocation_id
        WHERE po.po_id = @po_id;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

CREATE OR ALTER PROCEDURE dbo.certify_milestone
    @milestone_id INT,
    @actual_end DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @completion DECIMAL(5,2);
        DECLARE @status NVARCHAR(20);
        SELECT @completion = completion_pct, @status = status
        FROM dbo.milestones WITH (UPDLOCK, HOLDLOCK)
        WHERE milestone_id = @milestone_id;

        IF @status IS NULL
            THROW 50028, N'Milestone was not found.', 1;
        IF @status = N'Certified'
            THROW 50029, N'Milestone is already certified.', 1;
        IF @completion <> 100
            THROW 50030, N'Milestone must be 100 percent complete before certification.', 1;

        UPDATE dbo.milestones
        SET status = N'Certified', actual_end = COALESCE(@actual_end, CONVERT(DATE, SYSDATETIME()))
        WHERE milestone_id = @milestone_id;

        COMMIT TRANSACTION;
        SELECT * FROM dbo.milestones WHERE milestone_id = @milestone_id;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

CREATE OR ALTER PROCEDURE dbo.generate_payment_certificate
    @contract_id INT,
    @milestone_id INT,
    @manager_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        DECLARE @contract_project_id INT;
        DECLARE @milestone_project_id INT;
        DECLARE @milestone_status NVARCHAR(20);
        DECLARE @gross_amount DECIMAL(14,2);
        DECLARE @certificate_id INT;

        SELECT @contract_project_id = project_id
        FROM dbo.contracts WITH (UPDLOCK, HOLDLOCK)
        WHERE contract_id = @contract_id;
        IF @contract_project_id IS NULL
            THROW 50031, N'Contract was not found.', 1;

        SELECT @milestone_project_id = project_id, @milestone_status = status,
               @gross_amount = milestone_value
        FROM dbo.milestones WITH (UPDLOCK, HOLDLOCK)
        WHERE milestone_id = @milestone_id;
        IF @milestone_status IS NULL
            THROW 50032, N'Milestone was not found.', 1;
        IF @milestone_status <> N'Certified'
            THROW 50033, N'Payment certificate blocked: milestone must be Certified.', 1;
        IF @contract_project_id <> @milestone_project_id
            THROW 50034, N'Payment certificate contract and milestone must belong to the same project.', 1;

        DECLARE @created TABLE (certificate_id INT NOT NULL);
        INSERT dbo.payment_certificates
            (contract_id, milestone_id, certified_by, gross_amount)
        OUTPUT INSERTED.certificate_id INTO @created(certificate_id)
        VALUES (@contract_id, @milestone_id, @manager_id, @gross_amount);

        SELECT TOP (1) @certificate_id = certificate_id FROM @created;
        COMMIT TRANSACTION;
        SELECT pc.*, pm.full_name AS certified_by_name,
               p.project_name, s.company_name AS subcontractor_name,
               m.milestone_name, c.retention_pct
        FROM dbo.payment_certificates pc
        JOIN dbo.project_managers pm ON pm.manager_id = pc.certified_by
        JOIN dbo.contracts c ON c.contract_id = pc.contract_id
        JOIN dbo.projects p ON p.project_id = c.project_id
        JOIN dbo.subcontractors s ON s.subcontractor_id = c.subcontractor_id
        JOIN dbo.milestones m ON m.milestone_id = pc.milestone_id
        WHERE pc.certificate_id = @certificate_id;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

CREATE OR ALTER VIEW dbo.v_project_budget_summary
AS
SELECT p.project_id, p.project_name, p.client_name, p.status AS project_status,
       pm.manager_id, pm.full_name AS manager_name,
       COALESCE(SUM(ba.allocated_amount), 0.00) AS allocated_amount,
       COALESCE(SUM(ba.spent_to_date), 0.00) AS spent_to_date,
       COALESCE(SUM(ba.committed_amount), 0.00) AS committed_amount,
       COALESCE(SUM(ba.variance), 0.00) AS variance
FROM dbo.projects p
JOIN dbo.project_managers pm ON pm.manager_id = p.manager_id
LEFT JOIN dbo.budget_allocations ba ON ba.project_id = p.project_id
GROUP BY p.project_id, p.project_name, p.client_name, p.status,
         pm.manager_id, pm.full_name;
GO

CREATE OR ALTER VIEW dbo.v_subcontractor_performance
AS
SELECT s.subcontractor_id, s.company_name, s.trade_specialty,
       s.performance_score, s.blacklist_flag,
       COUNT(DISTINCT c.contract_id) AS contract_count,
       COUNT(DISTINCT i.inspection_id) AS inspection_count,
       COALESCE(SUM(i.violations_found), 0) AS total_violations,
       COALESCE(SUM(CASE WHEN i.overall_rating = N'Fail' THEN 1 ELSE 0 END), 0) AS failed_inspections
FROM dbo.subcontractors s
LEFT JOIN dbo.contracts c ON c.subcontractor_id = s.subcontractor_id
LEFT JOIN dbo.site_inspections i ON i.contract_id = c.contract_id
GROUP BY s.subcontractor_id, s.company_name, s.trade_specialty,
         s.performance_score, s.blacklist_flag;
GO

CREATE OR ALTER VIEW dbo.v_supplier_performance
AS
SELECT s.supplier_id, s.company_name, s.material_category,
       s.reliability_score,
       COUNT(po.po_id) AS purchase_order_count,
       COALESCE(SUM(CASE WHEN po.actual_delivery_date IS NOT NULL THEN 1 ELSE 0 END), 0) AS delivered_order_count,
       COALESCE(SUM(CASE WHEN po.actual_delivery_date IS NOT NULL
                              AND po.delivery_date IS NOT NULL
                              AND po.actual_delivery_date <= po.delivery_date
                         THEN 1 ELSE 0 END), 0) AS on_time_delivery_count
FROM dbo.suppliers s
LEFT JOIN dbo.purchase_orders po ON po.supplier_id = s.supplier_id
GROUP BY s.supplier_id, s.company_name, s.material_category, s.reliability_score;
GO

CREATE OR ALTER VIEW dbo.v_pending_approvals
AS
SELECT r.request_id, r.project_id, p.project_name, r.material_description,
       r.estimated_cost, r.urgency_level, r.request_date, r.requested_by,
       requester.full_name AS requester_name, p.manager_id AS assigned_manager_id,
       approver.full_name AS approved_by_name
FROM dbo.purchase_requests r
JOIN dbo.projects p ON p.project_id = r.project_id
JOIN dbo.project_managers requester ON requester.manager_id = r.requested_by
LEFT JOIN dbo.project_managers approver ON approver.manager_id = r.approved_by
WHERE r.approval_status = N'Pending';
GO

CREATE OR ALTER VIEW dbo.v_contract_payment_summary
AS
SELECT c.contract_id, c.project_id, p.project_name,
       c.subcontractor_id, s.company_name AS subcontractor_name,
       c.contract_value, c.retention_pct,
       COUNT(pc.certificate_id) AS certificate_count,
       COALESCE(SUM(pc.gross_amount), 0.00) AS gross_certified,
       COALESCE(SUM(pc.retention_deducted), 0.00) AS retention_held,
       COALESCE(SUM(pc.net_payment_due), 0.00) AS net_payment_due,
       COALESCE(SUM(CASE WHEN pc.payment_status = N'Paid' THEN 1 ELSE 0 END), 0) AS paid_certificate_count
FROM dbo.contracts c
JOIN dbo.projects p ON p.project_id = c.project_id
JOIN dbo.subcontractors s ON s.subcontractor_id = c.subcontractor_id
LEFT JOIN dbo.payment_certificates pc ON pc.contract_id = c.contract_id
GROUP BY c.contract_id, c.project_id, p.project_name, c.subcontractor_id,
         s.company_name, c.contract_value, c.retention_pct;
GO

CREATE OR ALTER VIEW dbo.v_project_dashboard_kpis
AS
SELECT p.project_id, p.project_name, p.status AS project_status,
       (SELECT COUNT(*) FROM dbo.projects active_p WHERE active_p.status = N'Active') AS active_project_count,
       COALESCE((SELECT SUM(ba.allocated_amount) FROM dbo.budget_allocations ba WHERE ba.project_id = p.project_id), 0.00) AS allocated_amount,
       COALESCE((SELECT SUM(ba.spent_to_date) FROM dbo.budget_allocations ba WHERE ba.project_id = p.project_id), 0.00) AS spent_to_date,
       COALESCE((SELECT SUM(ba.committed_amount) FROM dbo.budget_allocations ba WHERE ba.project_id = p.project_id), 0.00) AS committed_amount,
       (SELECT COUNT(*) FROM dbo.purchase_requests r
        WHERE r.project_id = p.project_id AND r.approval_status = N'Pending') AS pending_request_count,
       COALESCE((SELECT SUM(i.violations_found) FROM dbo.site_inspections i
        WHERE i.project_id = p.project_id AND i.overall_rating = N'Fail'
          AND i.reinspection_required = 1), 0) AS open_hse_violations,
       COALESCE((SELECT SUM(pc.retention_deducted)
        FROM dbo.payment_certificates pc
        JOIN dbo.contracts c ON c.contract_id = pc.contract_id
        WHERE c.project_id = p.project_id), 0.00) AS retention_held
FROM dbo.projects p;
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
    SELECT log_id, action_timestamp, user_role, action_type,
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
