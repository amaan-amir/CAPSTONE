-- These triggers run automatically when data changes.
-- inserted contains the new rows and deleted contains the previous rows.
-- THROW stops a change that breaks a rule. CASE chooses a value based on a condition.
-- LEFT JOIN keeps a row even if it has no match. COALESCE supplies a value for NULL.
USE [buildsync];
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER TRIGGER dbo.trg_budget_allocations_guard
ON dbo.budget_allocations
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (
        SELECT 1
        FROM inserted
        WHERE allocated_amount < spent_to_date + committed_amount
    )
        THROW 50001, N'Budget allocation cannot be less than spent plus committed amounts.', 1;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_milestones_certification_guard
ON dbo.milestones
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        JOIN deleted d ON d.milestone_id = i.milestone_id
        WHERE d.status = N'Certified' AND i.status <> N'Certified'
    )
        THROW 50002, N'Certified milestones cannot be reverted.', 1;

    IF EXISTS (
        SELECT 1
        FROM inserted
        WHERE status = N'Certified'
          AND (completion_pct <> 100 OR actual_end IS NULL)
    )
        THROW 50003, N'Milestones must be 100 percent complete with an actual end date before certification.', 1;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_purchase_requests_authority_guard
ON dbo.purchase_requests
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        LEFT JOIN deleted d ON d.request_id = i.request_id
        WHERE d.request_id IS NULL
          AND (i.approval_status <> N'Pending' OR i.approved_by IS NOT NULL)
    )
        THROW 50004, N'Purchase requests must be created as Pending without an approver.', 1;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        JOIN deleted d ON d.request_id = i.request_id
        WHERE d.approval_status <> N'Pending'
          AND i.approval_status <> d.approval_status
    )
        THROW 50005, N'A reviewed purchase request cannot change approval status.', 1;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        LEFT JOIN dbo.project_managers pm ON pm.manager_id = i.approved_by
        WHERE (i.approval_status = N'Pending' AND i.approved_by IS NOT NULL)
           OR (i.approval_status IN (N'Approved', N'Rejected')
               AND (i.approved_by IS NULL OR pm.manager_id IS NULL
                    OR pm.approval_authority_limit < i.estimated_cost))
    )
        THROW 50006, N'Approval authority exceeded: reviewed requests require a manager whose limit covers the amount.', 1;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_contracts_blacklist_guard
ON dbo.contracts
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        LEFT JOIN deleted d ON d.contract_id = i.contract_id
        JOIN dbo.subcontractors s ON s.subcontractor_id = i.subcontractor_id
        WHERE s.blacklist_flag = 1
          AND (d.contract_id IS NULL OR d.subcontractor_id <> i.subcontractor_id)
    )
        THROW 50007, N'Contract blocked: the selected subcontractor is blacklisted.', 1;

    -- Group the inspections by subcontractor. A company with no inspections starts at 5.
    UPDATE s
    SET performance_score = CASE
            WHEN scores.points_lost > 4 THEN 1
            ELSE 5 - COALESCE(scores.points_lost, 0)
        END,
        blacklist_flag = CASE
            WHEN scores.violations >= 3 OR scores.failures > 0 THEN 1
            ELSE 0
        END
    FROM dbo.subcontractors s
    LEFT JOIN (
        SELECT c.subcontractor_id,
               SUM(i.violations_found) AS violations,
               SUM(CASE WHEN i.overall_rating = 'Fail' THEN 1 ELSE 0 END) AS failures,
               SUM(0.25 * i.violations_found +
                   CASE WHEN i.overall_rating = 'Fail' THEN 1.25 ELSE 0 END) AS points_lost
        FROM dbo.site_inspections i
        JOIN dbo.contracts c ON c.contract_id = i.contract_id
        GROUP BY c.subcontractor_id
    ) scores ON scores.subcontractor_id = s.subcontractor_id
    WHERE s.subcontractor_id IN (SELECT subcontractor_id FROM inserted)
       OR s.subcontractor_id IN (SELECT subcontractor_id FROM deleted);
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_site_inspections_guard
ON dbo.site_inspections
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        JOIN dbo.contracts c ON c.contract_id = i.contract_id
        WHERE i.contract_id IS NOT NULL AND c.project_id <> i.project_id
    )
        THROW 50008, N'Inspection contract must belong to the selected project.', 1;

    IF EXISTS (
        SELECT 1
        FROM inserted
        WHERE overall_rating = N'Fail' AND reinspection_required = 0
    )
        THROW 50009, N'Failed inspections require reinspection and a stop-work review.', 1;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_site_inspections_score
ON dbo.site_inspections
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    -- Group the inspections by subcontractor. A company with no inspections starts at 5.
    UPDATE s
    SET performance_score = CASE
            WHEN scores.points_lost > 4 THEN 1
            ELSE 5 - COALESCE(scores.points_lost, 0)
        END,
        blacklist_flag = CASE
            WHEN scores.violations >= 3 OR scores.failures > 0 THEN 1
            ELSE 0
        END
    FROM dbo.subcontractors s
    LEFT JOIN (
        SELECT c.subcontractor_id,
               SUM(i.violations_found) AS violations,
               SUM(CASE WHEN i.overall_rating = 'Fail' THEN 1 ELSE 0 END) AS failures,
               SUM(0.25 * i.violations_found +
                   CASE WHEN i.overall_rating = 'Fail' THEN 1.25 ELSE 0 END) AS points_lost
        FROM dbo.site_inspections i
        JOIN dbo.contracts c ON c.contract_id = i.contract_id
        GROUP BY c.subcontractor_id
    ) scores ON scores.subcontractor_id = s.subcontractor_id
    WHERE s.subcontractor_id IN (
        SELECT subcontractor_id FROM dbo.contracts
        WHERE contract_id IN (SELECT contract_id FROM inserted)
           OR contract_id IN (SELECT contract_id FROM deleted)
    );
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_purchase_orders_budget
ON dbo.purchase_orders
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        JOIN dbo.purchase_requests r ON r.request_id = i.request_id
        WHERE i.project_id <> r.project_id OR r.approval_status <> N'Approved'
    )
        THROW 50010, N'Purchase orders require an approved request from the same project.', 1;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        JOIN dbo.budget_allocations ba ON ba.allocation_id = i.allocation_id
        WHERE i.project_id <> ba.project_id
    )
        THROW 50011, N'Budget lock: allocation does not belong to this project.', 1;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        LEFT JOIN deleted d ON d.po_id = i.po_id
        WHERE (d.po_id IS NULL AND i.po_status <> N'Issued')
           OR (d.po_id IS NOT NULL AND i.po_status <> d.po_status
               AND NOT ((d.po_status = N'Issued' AND i.po_status = N'Delivered')
                     OR (d.po_status = N'Delivered' AND i.po_status = N'Paid')))
    )
        THROW 50012, N'Purchase order status must advance from Issued to Delivered to Paid.', 1;

    IF EXISTS (
        SELECT 1
        FROM inserted
        WHERE po_status <> N'Issued'
          AND (delivery_challan_no IS NULL OR actual_delivery_date IS NULL)
    )
        THROW 50013, N'A delivered or paid purchase order requires a challan and actual delivery date.', 1;

    -- Add new order amounts and subtract the old amounts for each category.
    -- UNION ALL keeps every order, even when two orders have the same value.
    DECLARE @delta TABLE (
        allocation_id INT PRIMARY KEY,
        committed_delta DECIMAL(19,2) NOT NULL,
        spent_delta DECIMAL(19,2) NOT NULL
    );

    INSERT INTO @delta(allocation_id, committed_delta, spent_delta)
    SELECT allocation_id, SUM(committed_delta), SUM(spent_delta)
    FROM (
        SELECT allocation_id,
               CONVERT(DECIMAL(19,2), CASE WHEN po_status = N'Issued' THEN total_po_value ELSE 0 END) AS committed_delta,
               CONVERT(DECIMAL(19,2), CASE WHEN po_status <> N'Issued' THEN total_po_value ELSE 0 END) AS spent_delta
        FROM inserted
        UNION ALL
        SELECT allocation_id,
               CONVERT(DECIMAL(19,2), -CASE WHEN po_status = N'Issued' THEN total_po_value ELSE 0 END),
               CONVERT(DECIMAL(19,2), -CASE WHEN po_status <> N'Issued' THEN total_po_value ELSE 0 END)
        FROM deleted
    ) changes
    GROUP BY allocation_id;

    IF EXISTS (
        SELECT 1
        FROM dbo.budget_allocations ba WITH (UPDLOCK, HOLDLOCK)
        JOIN @delta d ON d.allocation_id = ba.allocation_id
        WHERE ba.spent_to_date + ba.committed_amount
                  + d.spent_delta + d.committed_delta > ba.allocated_amount
           OR ba.spent_to_date + d.spent_delta < 0
           OR ba.committed_amount + d.committed_delta < 0
    )
        THROW 50014, N'Budget variance lock: purchase order exceeds the remaining allocation.', 1;

    UPDATE ba
    SET committed_amount = ba.committed_amount + d.committed_delta,
        spent_to_date = ba.spent_to_date + d.spent_delta
    FROM dbo.budget_allocations ba
    JOIN @delta d ON d.allocation_id = ba.allocation_id
    WHERE d.committed_delta <> 0 OR d.spent_delta <> 0;

    -- A supplier earns 1 point plus up to 4 points for on-time deliveries.
    UPDATE s
    SET reliability_score = COALESCE(1.0 + 4.0 * d.on_time_count / d.delivery_count, 5.0)
    FROM dbo.suppliers s
    LEFT JOIN (
        SELECT supplier_id, COUNT(*) AS delivery_count,
               SUM(CASE WHEN actual_delivery_date <= delivery_date THEN 1 ELSE 0 END) AS on_time_count
        FROM dbo.purchase_orders
        WHERE actual_delivery_date IS NOT NULL AND delivery_date IS NOT NULL
        GROUP BY supplier_id
    ) d ON d.supplier_id = s.supplier_id
    WHERE s.supplier_id IN (SELECT supplier_id FROM inserted)
       OR s.supplier_id IN (SELECT supplier_id FROM deleted);
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_payment_certificates_insert
ON dbo.payment_certificates
INSTEAD OF INSERT
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        LEFT JOIN dbo.contracts c ON c.contract_id = i.contract_id
        LEFT JOIN dbo.milestones m ON m.milestone_id = i.milestone_id
        LEFT JOIN dbo.project_managers pm ON pm.manager_id = i.certified_by
        WHERE i.payment_status <> N'Draft'
           OR i.gross_amount < 0
           OR c.contract_id IS NULL OR m.milestone_id IS NULL OR pm.manager_id IS NULL
           OR m.status <> N'Certified'
           OR c.project_id <> m.project_id
           OR pm.approval_authority_limit < i.gross_amount
    )
        THROW 50015, N'Certificate blocked: require a certified same-project milestone and a manager whose authority covers the amount.', 1;

    INSERT INTO dbo.payment_certificates
        (contract_id, milestone_id, certified_by, gross_amount, retention_deducted,
         net_payment_due, certificate_date, payment_status)
    SELECT i.contract_id, i.milestone_id, i.certified_by, i.gross_amount,
           CONVERT(DECIMAL(14,2), ROUND(i.gross_amount * c.retention_pct / 100.0, 2)),
           CONVERT(DECIMAL(14,2), i.gross_amount - ROUND(i.gross_amount * c.retention_pct / 100.0, 2)),
           i.certificate_date, i.payment_status
    FROM inserted i
    JOIN dbo.contracts c ON c.contract_id = i.contract_id;
END;
GO

CREATE OR ALTER TRIGGER dbo.trg_payment_certificates_update
ON dbo.payment_certificates
INSTEAD OF UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        JOIN deleted d ON d.certificate_id = i.certificate_id
        WHERE i.payment_status <> d.payment_status
          AND NOT ((d.payment_status = N'Draft' AND i.payment_status = N'Approved')
                OR (d.payment_status = N'Approved' AND i.payment_status = N'Paid'))
    )
        THROW 50016, N'Payment certificate status must advance from Draft to Approved to Paid.', 1;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        LEFT JOIN dbo.contracts c ON c.contract_id = i.contract_id
        LEFT JOIN dbo.milestones m ON m.milestone_id = i.milestone_id
        LEFT JOIN dbo.project_managers pm ON pm.manager_id = i.certified_by
        WHERE i.gross_amount < 0
           OR c.contract_id IS NULL OR m.milestone_id IS NULL OR pm.manager_id IS NULL
           OR m.status <> N'Certified'
           OR c.project_id <> m.project_id
           OR pm.approval_authority_limit < i.gross_amount
    )
        THROW 50017, N'Certificate blocked: require a certified same-project milestone and a manager whose authority covers the amount.', 1;

    UPDATE pc
    SET contract_id = i.contract_id,
        milestone_id = i.milestone_id,
        certified_by = i.certified_by,
        gross_amount = i.gross_amount,
        retention_deducted = CONVERT(DECIMAL(14,2), ROUND(i.gross_amount * c.retention_pct / 100.0, 2)),
        net_payment_due = CONVERT(DECIMAL(14,2), i.gross_amount - ROUND(i.gross_amount * c.retention_pct / 100.0, 2)),
        certificate_date = i.certificate_date,
        payment_status = i.payment_status
    FROM dbo.payment_certificates pc
    JOIN inserted i ON i.certificate_id = pc.certificate_id
    JOIN dbo.contracts c ON c.contract_id = i.contract_id;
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

-- Each audit trigger matches old and new rows by primary key.
-- FULL OUTER JOIN includes inserts and deletes, where only one side exists.
-- FOR JSON saves a copy of each row as text for the audit screen.
CREATE OR ALTER TRIGGER dbo.trg_audit_project_managers
ON dbo.project_managers
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO dbo.audit_logs(user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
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
    INSERT INTO dbo.audit_logs(user_role, action_type, table_affected, record_id_affected, old_value, new_value)
    SELECT COALESCE(CONVERT(NVARCHAR(50), SESSION_CONTEXT(N'app_user_role')), N'System'),
           CASE WHEN d.po_id IS NULL THEN N'INSERT' WHEN i.po_id IS NULL THEN N'DELETE' ELSE N'UPDATE' END,
           N'purchase_orders', COALESCE(i.po_id, d.po_id),
           CASE WHEN d.po_id IS NOT NULL THEN (SELECT d.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END,
           CASE WHEN i.po_id IS NOT NULL THEN (SELECT i.* FOR JSON PATH, WITHOUT_ARRAY_WRAPPER, INCLUDE_NULL_VALUES) END
    FROM inserted i
    FULL OUTER JOIN deleted d ON d.po_id = i.po_id;
END;
GO
