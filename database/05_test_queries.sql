USE [buildsync];
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
SET NOCOUNT ON;
GO

EXEC sys.sp_set_session_context @key = N'app_user_role', @value = N'Course demo';
GO

-- Multi-table operational query: project, manager, category allocation and variance.
SELECT p.project_name, pm.full_name AS project_manager, ba.cost_category,
       ba.allocated_amount, ba.spent_to_date, ba.committed_amount, ba.variance
FROM dbo.projects p
JOIN dbo.project_managers pm ON pm.manager_id = p.manager_id
JOIN dbo.budget_allocations ba ON ba.project_id = p.project_id
ORDER BY p.project_name, ba.cost_category;
GO

-- GROUP BY / HAVING: subcontractors with at least one linked inspection.
SELECT s.company_name, COUNT(i.inspection_id) AS inspections,
       SUM(i.violations_found) AS violations
FROM dbo.subcontractors s
JOIN dbo.contracts c ON c.subcontractor_id = s.subcontractor_id
JOIN dbo.site_inspections i ON i.contract_id = c.contract_id
GROUP BY s.subcontractor_id, s.company_name
HAVING COUNT(i.inspection_id) >= 1
ORDER BY violations DESC, s.company_name;
GO

-- Subquery: projects with a budget allocation below ten percent remaining.
SELECT p.project_name
FROM dbo.projects p
WHERE EXISTS (
    SELECT 1
    FROM dbo.budget_allocations ba
    WHERE ba.project_id = p.project_id
      AND ba.allocated_amount > 0
      AND ba.variance / NULLIF(ba.allocated_amount, 0) < 0.10
);
GO

-- CTE: aggregate delivered purchase-order values by project.
WITH ProjectOrders AS (
    SELECT project_id, COUNT(*) AS order_count,
           SUM(total_po_value) AS ordered_value
    FROM dbo.purchase_orders
    GROUP BY project_id
)
SELECT p.project_name, po.order_count, po.ordered_value
FROM ProjectOrders po
JOIN dbo.projects p ON p.project_id = po.project_id
ORDER BY po.ordered_value DESC;
GO

-- Reporting views.
SELECT * FROM dbo.v_project_budget_summary ORDER BY project_name;
SELECT * FROM dbo.v_subcontractor_performance ORDER BY performance_score DESC;
SELECT * FROM dbo.v_supplier_performance ORDER BY reliability_score DESC;
SELECT * FROM dbo.v_pending_approvals ORDER BY request_date;
SELECT * FROM dbo.v_contract_payment_summary ORDER BY project_name, contract_id;
SELECT * FROM dbo.v_project_dashboard_kpis ORDER BY project_name;
GO

-- Verify authority and budget rules directly through triggers.
DECLARE @authority_blocked BIT = 0;
DECLARE @budget_blocked BIT = 0;
DECLARE @milestone_blocked BIT = 0;
DECLARE @blacklist_blocked BIT = 0;
DECLARE @inspection_blocked BIT = 0;
DECLARE @po_transition_blocked BIT = 0;
DECLARE @audit_immutable BIT = 0;
DECLARE @request_cost DECIMAL(12,2);
DECLARE @allocation_id INT;
DECLARE @blacklisted_subcontractor_id INT;
DECLARE @audit_id INT;

SELECT @request_cost = estimated_cost
FROM dbo.purchase_requests WHERE request_id = 15;
BEGIN TRY
    UPDATE dbo.purchase_requests
    SET estimated_cost = 600000000.00
    WHERE request_id = 15;
    UPDATE dbo.purchase_requests
    SET approval_status = N'Approved', approved_by = 1
    WHERE request_id = 15;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 50006 SET @authority_blocked = 1;
    ELSE THROW;
END CATCH;
UPDATE dbo.purchase_requests
SET estimated_cost = @request_cost
WHERE request_id = 15 AND approval_status = N'Pending';

SELECT @allocation_id = allocation_id
FROM dbo.budget_allocations WHERE project_id = 1 AND cost_category = N'Civil';
BEGIN TRY
    UPDATE dbo.budget_allocations
    SET allocated_amount = spent_to_date + committed_amount - 1
    WHERE allocation_id = @allocation_id;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 50001 SET @budget_blocked = 1;
    ELSE THROW;
END CATCH;

BEGIN TRY
    EXEC dbo.issue_purchase_order
        @request_id = 1, @supplier_id = 1, @allocation_id = @allocation_id,
        @quantity = 1000000, @unit_price = 10000, @delivery_date = NULL;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 50014 SET @budget_blocked = 1;
    ELSE THROW;
END CATCH;

BEGIN TRY
    INSERT dbo.payment_certificates(contract_id, milestone_id, certified_by, gross_amount)
    VALUES (1, 3, 1, 1000000.00);
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 50015 SET @milestone_blocked = 1;
    ELSE THROW;
END CATCH;

SELECT TOP (1) @blacklisted_subcontractor_id = subcontractor_id
FROM dbo.subcontractors WHERE blacklist_flag = 1 ORDER BY subcontractor_id;
BEGIN TRY
    INSERT dbo.contracts
        (project_id, subcontractor_id, contract_value, retention_pct,
         start_date, end_date, scope_of_work)
    VALUES
        (1, @blacklisted_subcontractor_id, 1000000.00, 5,
         CONVERT(DATE, SYSDATETIME()), DATEADD(DAY, 30, CONVERT(DATE, SYSDATETIME())),
         N'Expected to be rejected by the blacklist trigger.');
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 50007 SET @blacklist_blocked = 1;
    ELSE THROW;
END CATCH;

BEGIN TRY
    INSERT dbo.site_inspections
        (project_id, contract_id, inspector_name, inspection_date, inspection_type,
         violations_found, overall_rating, reinspection_required)
    VALUES (1, 1, N'Test Inspector', CONVERT(DATE, SYSDATETIME()),
            N'Safety', 0, N'Fail', 0);
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 50009 SET @inspection_blocked = 1;
    ELSE THROW;
END CATCH;

BEGIN TRY
    UPDATE dbo.purchase_orders
    SET po_status = N'Paid', delivery_challan_no = N'DC-INVALID-TRANSITION',
        actual_delivery_date = CONVERT(DATE, SYSDATETIME())
    WHERE po_id = 3;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 50012 SET @po_transition_blocked = 1;
    ELSE THROW;
END CATCH;

SELECT TOP (1) @audit_id = log_id FROM dbo.audit_logs ORDER BY log_id DESC;
BEGIN TRY
    UPDATE dbo.audit_logs SET user_role = N'tampered' WHERE log_id = @audit_id;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 50018 SET @audit_immutable = 1;
    ELSE THROW;
END CATCH;

SELECT
    CASE WHEN @authority_blocked = 1 THEN N'PASS' ELSE N'FAIL' END AS approval_authority_trigger,
    CASE WHEN @budget_blocked = 1 THEN N'PASS' ELSE N'FAIL' END AS budget_lock_trigger,
    CASE WHEN @milestone_blocked = 1 THEN N'PASS' ELSE N'FAIL' END AS certified_milestone_trigger,
    CASE WHEN @blacklist_blocked = 1 THEN N'PASS' ELSE N'FAIL' END AS blacklist_contract_trigger,
    CASE WHEN @inspection_blocked = 1 THEN N'PASS' ELSE N'FAIL' END AS failed_inspection_reinspection_trigger,
    CASE WHEN @po_transition_blocked = 1 THEN N'PASS' ELSE N'FAIL' END AS purchase_order_transition_trigger,
    CASE WHEN @audit_immutable = 1 THEN N'PASS' ELSE N'FAIL' END AS immutable_audit_trigger;
GO

-- Stored-procedure workflows on the fresh seed.
EXEC dbo.approve_purchase_request @request_id = 13, @manager_id = 2;
UPDATE dbo.milestones SET completion_pct = 100 WHERE milestone_id = 2;
EXEC dbo.certify_milestone @milestone_id = 2, @actual_end = NULL;
EXEC dbo.generate_payment_certificate @contract_id = 2, @milestone_id = 2, @manager_id = 1;
GO

-- Verify the computed budget and trigger-maintained retention values.
SELECT allocation_id, allocated_amount, spent_to_date, committed_amount, variance,
       allocated_amount - spent_to_date - committed_amount AS independently_calculated_variance
FROM dbo.budget_allocations
ORDER BY allocation_id;

SELECT pc.certificate_id, pc.gross_amount, pc.retention_deducted, pc.net_payment_due,
       ROUND(pc.gross_amount * c.retention_pct / 100.0, 2) AS independently_calculated_retention
FROM dbo.payment_certificates pc
JOIN dbo.contracts c ON c.contract_id = pc.contract_id
ORDER BY pc.certificate_id;

SELECT s.company_name, s.performance_score, s.blacklist_flag,
       (SELECT COUNT(*) FROM dbo.site_inspections i
        JOIN dbo.contracts c ON c.contract_id = i.contract_id
        WHERE c.subcontractor_id = s.subcontractor_id) AS linked_inspections
FROM dbo.subcontractors s
ORDER BY s.company_name;

SELECT s.company_name, s.reliability_score,
       COUNT(po.po_id) AS delivered_with_schedule,
       CONVERT(DECIMAL(3,2), 1 + 4.0 * SUM(CASE
           WHEN po.actual_delivery_date <= po.delivery_date THEN 1 ELSE 0 END)
           / NULLIF(COUNT(po.po_id), 0)) AS calculated_reliability
FROM dbo.suppliers s
LEFT JOIN dbo.purchase_orders po
  ON po.supplier_id = s.supplier_id
 AND po.actual_delivery_date IS NOT NULL
 AND po.delivery_date IS NOT NULL
GROUP BY s.supplier_id, s.company_name, s.reliability_score
ORDER BY s.company_name;

SELECT table_affected, action_type, COUNT(*) AS audit_events
FROM dbo.audit_logs
GROUP BY table_affected, action_type
ORDER BY table_affected, action_type;

EXEC sys.sp_set_session_context @key = N'app_user_role', @value = NULL;
GO
