-- CAPSTONE. Run this file for a new installation.
-- These 12 tables plus 3 in 06 and 1 in 07 make 16 tables.
-- IDENTITY generates an ID. A primary key identifies one row.
-- A foreign key links rows. SQL Server blocks deletion of referenced rows.
-- DEFAULT fills in a missing value. CHECK limits the allowed values.
-- GO ends a batch in SQL Server Management Studio.

IF DB_ID('buildsync') IS NULL
    CREATE DATABASE [buildsync];
GO

USE [buildsync];
GO

-- 1. Each manager has a unique email and certification number.
IF OBJECT_ID('dbo.project_managers', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.project_managers (
        manager_id INT IDENTITY NOT NULL,
        full_name NVARCHAR(100) NOT NULL,
        email NVARCHAR(100) NOT NULL,
        phone NVARCHAR(20) NOT NULL,
        certification_no NVARCHAR(50) NOT NULL,
        approval_authority_limit DECIMAL(14,2) NOT NULL
            CONSTRAINT DF_project_managers_approval_authority_limit DEFAULT (0),
        CONSTRAINT PK_project_managers PRIMARY KEY (manager_id),
        CONSTRAINT UQ_project_managers_email UNIQUE (email),
        CONSTRAINT UQ_project_managers_certification_no UNIQUE (certification_no),
        CONSTRAINT CK_project_managers_authority CHECK (approval_authority_limit >= 0)
    );
END;
GO

-- 2. Each project refers to one manager.
IF OBJECT_ID('dbo.projects', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.projects (
        project_id INT IDENTITY NOT NULL,
        manager_id INT NOT NULL,
        project_name NVARCHAR(150) NOT NULL,
        client_name NVARCHAR(100) NOT NULL,
        location NVARCHAR(120) NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        total_budget DECIMAL(15,2) NOT NULL,
        status NVARCHAR(20) NOT NULL
            CONSTRAINT DF_projects_status DEFAULT (N'Planning'),
        CONSTRAINT PK_projects PRIMARY KEY (project_id),
        CONSTRAINT UQ_projects_name UNIQUE (project_name),
        CONSTRAINT FK_projects_manager FOREIGN KEY (manager_id)
            REFERENCES dbo.project_managers(manager_id),
        CONSTRAINT CK_projects_status CHECK (status IN (N'Planning', N'Active', N'Completed')),
        CONSTRAINT CK_projects_budget CHECK (total_budget >= 0),
        CONSTRAINT CK_projects_dates CHECK (end_date >= start_date)
    );
    CREATE INDEX IX_projects_manager_id ON dbo.projects(manager_id);
    CREATE INDEX IX_projects_status_dates ON dbo.projects(status, start_date, end_date);
END;
GO

-- 3. Each milestone belongs to a project.
IF OBJECT_ID('dbo.milestones', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.milestones (
        milestone_id INT IDENTITY NOT NULL,
        project_id INT NOT NULL,
        milestone_name NVARCHAR(120) NOT NULL,
        planned_start DATE NOT NULL,
        planned_end DATE NOT NULL,
        actual_end DATE NULL,
        completion_pct DECIMAL(5,2) NOT NULL
            CONSTRAINT DF_milestones_completion_pct DEFAULT (0),
        milestone_value DECIMAL(14,2) NOT NULL
            CONSTRAINT DF_milestones_milestone_value DEFAULT (0),
        status NVARCHAR(20) NOT NULL
            CONSTRAINT DF_milestones_status DEFAULT (N'Pending'),
        CONSTRAINT PK_milestones PRIMARY KEY (milestone_id),
        CONSTRAINT FK_milestones_project FOREIGN KEY (project_id)
            REFERENCES dbo.projects(project_id),
        CONSTRAINT CK_milestones_status CHECK (status IN (N'Pending', N'InProgress', N'Certified')),
        CONSTRAINT CK_milestones_completion CHECK (completion_pct BETWEEN 0 AND 100),
        CONSTRAINT CK_milestones_value CHECK (milestone_value >= 0),
        CONSTRAINT CK_milestones_dates CHECK (planned_end >= planned_start),
        -- The certification trigger checks completion and the actual end date together.
        CONSTRAINT CK_milestones_actual_end CHECK (actual_end IS NULL OR actual_end >= planned_start)
    );
    CREATE INDEX IX_milestones_project_id ON dbo.milestones(project_id);
    CREATE INDEX IX_milestones_status_dates ON dbo.milestones(status, planned_end);
END;
GO

-- 4. Remaining budget = allocated - spent - committed.
IF OBJECT_ID('dbo.budget_allocations', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.budget_allocations (
        allocation_id INT IDENTITY NOT NULL,
        project_id INT NOT NULL,
        cost_category NVARCHAR(20) NOT NULL,
        allocated_amount DECIMAL(14,2) NOT NULL,
        spent_to_date DECIMAL(14,2) NOT NULL
            CONSTRAINT DF_budget_allocations_spent DEFAULT (0),
        committed_amount DECIMAL(14,2) NOT NULL
            CONSTRAINT DF_budget_allocations_committed DEFAULT (0),
        variance AS CONVERT(DECIMAL(14,2), allocated_amount - spent_to_date - committed_amount),
        CONSTRAINT PK_budget_allocations PRIMARY KEY (allocation_id),
        CONSTRAINT UQ_budget_project_category UNIQUE (project_id, cost_category),
        CONSTRAINT FK_budget_allocations_project FOREIGN KEY (project_id)
            REFERENCES dbo.projects(project_id),
        CONSTRAINT CK_budget_allocations_category CHECK (cost_category IN (N'Civil', N'MEP', N'Steel', N'Finishes')),
        CONSTRAINT CK_budget_allocations_amounts CHECK (
            allocated_amount >= 0 AND spent_to_date >= 0 AND committed_amount >= 0
        )
    );
    CREATE INDEX IX_budget_allocations_project_id ON dbo.budget_allocations(project_id);
END;
GO

-- 5. Subcontractors perform work under contracts.
IF OBJECT_ID('dbo.subcontractors', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.subcontractors (
        subcontractor_id INT IDENTITY NOT NULL,
        company_name NVARCHAR(120) NOT NULL,
        trade_specialty NVARCHAR(80) NOT NULL,
        contact_person NVARCHAR(100) NOT NULL,
        phone NVARCHAR(20) NOT NULL,
        email NVARCHAR(120) NOT NULL,
        performance_score DECIMAL(3,2) NOT NULL
            CONSTRAINT DF_subcontractors_performance_score DEFAULT (5),
        blacklist_flag BIT NOT NULL
            CONSTRAINT DF_subcontractors_blacklist_flag DEFAULT (0),
        CONSTRAINT PK_subcontractors PRIMARY KEY (subcontractor_id),
        CONSTRAINT UQ_subcontractors_company UNIQUE (company_name),
        CONSTRAINT UQ_subcontractors_email UNIQUE (email),
        CONSTRAINT CK_subcontractors_score CHECK (performance_score BETWEEN 1 AND 5)
    );
    CREATE INDEX IX_subcontractors_performance ON dbo.subcontractors(performance_score, blacklist_flag);
END;
GO

-- 6. A contract links a project to a subcontractor.
IF OBJECT_ID('dbo.contracts', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.contracts (
        contract_id INT IDENTITY NOT NULL,
        project_id INT NOT NULL,
        subcontractor_id INT NOT NULL,
        contract_value DECIMAL(14,2) NOT NULL,
        retention_pct DECIMAL(4,2) NOT NULL,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        scope_of_work NVARCHAR(MAX) NOT NULL,
        status NVARCHAR(20) NOT NULL
            CONSTRAINT DF_contracts_status DEFAULT (N'Active'),
        CONSTRAINT PK_contracts PRIMARY KEY (contract_id),
        CONSTRAINT FK_contracts_project FOREIGN KEY (project_id)
            REFERENCES dbo.projects(project_id),
        CONSTRAINT FK_contracts_subcontractor FOREIGN KEY (subcontractor_id)
            REFERENCES dbo.subcontractors(subcontractor_id),
        CONSTRAINT CK_contracts_status CHECK (status IN (N'Active', N'Suspended', N'Completed')),
        CONSTRAINT CK_contracts_value CHECK (contract_value >= 0),
        CONSTRAINT CK_contracts_retention CHECK (retention_pct BETWEEN 5 AND 10),
        CONSTRAINT CK_contracts_dates CHECK (end_date >= start_date)
    );
    CREATE INDEX IX_contracts_project_id ON dbo.contracts(project_id);
    CREATE INDEX IX_contracts_subcontractor_id ON dbo.contracts(subcontractor_id);
    CREATE INDEX IX_contracts_status_dates ON dbo.contracts(status, start_date, end_date);
END;
GO

-- 7. An inspection may refer to a contract.
IF OBJECT_ID('dbo.site_inspections', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.site_inspections (
        inspection_id INT IDENTITY NOT NULL,
        project_id INT NOT NULL,
        contract_id INT NULL,
        inspector_name NVARCHAR(100) NOT NULL,
        inspection_date DATE NOT NULL,
        inspection_type NVARCHAR(50) NOT NULL,
        violations_found INT NOT NULL
            CONSTRAINT DF_site_inspections_violations DEFAULT (0),
        overall_rating NVARCHAR(20) NOT NULL,
        reinspection_required BIT NOT NULL
            CONSTRAINT DF_site_inspections_reinspection DEFAULT (0),
        CONSTRAINT PK_site_inspections PRIMARY KEY (inspection_id),
        CONSTRAINT FK_site_inspections_project FOREIGN KEY (project_id)
            REFERENCES dbo.projects(project_id),
        CONSTRAINT FK_site_inspections_contract FOREIGN KEY (contract_id)
            REFERENCES dbo.contracts(contract_id),
        CONSTRAINT CK_site_inspections_type CHECK (inspection_type IN (N'Safety', N'Structural', N'Quality')),
        CONSTRAINT CK_site_inspections_rating CHECK (overall_rating IN (N'Pass', N'Conditional', N'Fail')),
        CONSTRAINT CK_site_inspections_violations CHECK (violations_found >= 0)
    );
    CREATE INDEX IX_site_inspections_project_id ON dbo.site_inspections(project_id);
    CREATE INDEX IX_site_inspections_contract_id ON dbo.site_inspections(contract_id);
    CREATE INDEX IX_site_inspections_rating_date ON dbo.site_inspections(overall_rating, inspection_date);
END;
GO

-- 8. A payment certificate refers to a contract, milestone and manager.
IF OBJECT_ID('dbo.payment_certificates', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.payment_certificates (
        certificate_id INT IDENTITY NOT NULL,
        contract_id INT NOT NULL,
        milestone_id INT NOT NULL,
        certified_by INT NOT NULL,
        gross_amount DECIMAL(14,2) NOT NULL,
        retention_deducted DECIMAL(14,2) NOT NULL
            CONSTRAINT DF_payment_certificates_retention DEFAULT (0),
        net_payment_due DECIMAL(14,2) NOT NULL
            CONSTRAINT DF_payment_certificates_net DEFAULT (0),
        certificate_date DATE NOT NULL
            CONSTRAINT DF_payment_certificates_date DEFAULT (CONVERT(DATE, SYSDATETIME())),
        payment_status NVARCHAR(20) NOT NULL
            CONSTRAINT DF_payment_certificates_status DEFAULT (N'Draft'),
        CONSTRAINT PK_payment_certificates PRIMARY KEY (certificate_id),
        CONSTRAINT FK_payment_certificates_contract FOREIGN KEY (contract_id)
            REFERENCES dbo.contracts(contract_id),
        CONSTRAINT FK_payment_certificates_milestone FOREIGN KEY (milestone_id)
            REFERENCES dbo.milestones(milestone_id),
        CONSTRAINT FK_payment_certificates_manager FOREIGN KEY (certified_by)
            REFERENCES dbo.project_managers(manager_id),
        CONSTRAINT CK_payment_certificates_status CHECK (payment_status IN (N'Draft', N'Approved', N'Paid')),
        CONSTRAINT CK_payment_certificates_amounts CHECK (
            gross_amount >= 0 AND retention_deducted >= 0 AND net_payment_due >= 0
        )
    );
    CREATE INDEX IX_payment_certificates_contract_id ON dbo.payment_certificates(contract_id);
    CREATE INDEX IX_payment_certificates_milestone_id ON dbo.payment_certificates(milestone_id);
    CREATE INDEX IX_payment_certificates_certified_by ON dbo.payment_certificates(certified_by);
    CREATE INDEX IX_payment_certificates_status_date ON dbo.payment_certificates(payment_status, certificate_date);
END;
GO

-- 9. Suppliers provide materials.
IF OBJECT_ID('dbo.suppliers', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.suppliers (
        supplier_id INT IDENTITY NOT NULL,
        company_name NVARCHAR(120) NOT NULL,
        material_category NVARCHAR(20) NOT NULL,
        contact_person NVARCHAR(100) NOT NULL,
        phone NVARCHAR(20) NOT NULL,
        email NVARCHAR(120) NOT NULL,
        reliability_score DECIMAL(3,2) NOT NULL
            CONSTRAINT DF_suppliers_reliability_score DEFAULT (5),
        CONSTRAINT PK_suppliers PRIMARY KEY (supplier_id),
        CONSTRAINT UQ_suppliers_company UNIQUE (company_name),
        CONSTRAINT UQ_suppliers_email UNIQUE (email),
        CONSTRAINT CK_suppliers_category CHECK (material_category IN (N'Cement', N'Steel', N'Bricks', N'Aggregates')),
        CONSTRAINT CK_suppliers_score CHECK (reliability_score BETWEEN 1 AND 5)
    );
    CREATE INDEX IX_suppliers_category_rating ON dbo.suppliers(material_category, reliability_score);
END;
GO

-- 10. A request belongs to a project. Script 07 adds the user who raised it.
IF OBJECT_ID('dbo.purchase_requests', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.purchase_requests (
        request_id INT IDENTITY NOT NULL,
        project_id INT NOT NULL,
        requested_by INT NOT NULL,
        approved_by INT NULL,
        material_description NVARCHAR(MAX) NOT NULL,
        estimated_cost DECIMAL(12,2) NOT NULL,
        urgency_level NVARCHAR(20) NOT NULL
            CONSTRAINT DF_purchase_requests_urgency DEFAULT (N'Normal'),
        approval_status NVARCHAR(20) NOT NULL
            CONSTRAINT DF_purchase_requests_status DEFAULT (N'Pending'),
        request_date DATE NOT NULL
            CONSTRAINT DF_purchase_requests_date DEFAULT (CONVERT(DATE, SYSDATETIME())),
        CONSTRAINT PK_purchase_requests PRIMARY KEY (request_id),
        CONSTRAINT FK_purchase_requests_project FOREIGN KEY (project_id)
            REFERENCES dbo.projects(project_id),
        CONSTRAINT FK_purchase_requests_requested_by FOREIGN KEY (requested_by)
            REFERENCES dbo.project_managers(manager_id),
        CONSTRAINT FK_purchase_requests_approved_by FOREIGN KEY (approved_by)
            REFERENCES dbo.project_managers(manager_id),
        CONSTRAINT CK_purchase_requests_urgency CHECK (urgency_level IN (N'Normal', N'High', N'Critical')),
        CONSTRAINT CK_purchase_requests_status CHECK (approval_status IN (N'Pending', N'Approved', N'Rejected')),
        CONSTRAINT CK_purchase_requests_estimated_cost CHECK (estimated_cost >= 0)
    );
    CREATE INDEX IX_purchase_requests_project_id ON dbo.purchase_requests(project_id);
    CREATE INDEX IX_purchase_requests_requested_by ON dbo.purchase_requests(requested_by);
    CREATE INDEX IX_purchase_requests_approved_by ON dbo.purchase_requests(approved_by);
    CREATE INDEX IX_purchase_requests_status_date ON dbo.purchase_requests(approval_status, request_date);
END;
GO

-- 11. Order value = quantity multiplied by unit price.
IF OBJECT_ID('dbo.purchase_orders', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.purchase_orders (
        po_id INT IDENTITY NOT NULL,
        request_id INT NOT NULL,
        supplier_id INT NOT NULL,
        project_id INT NOT NULL,
        allocation_id INT NOT NULL,
        quantity DECIMAL(12,2) NOT NULL,
        unit_price DECIMAL(14,2) NOT NULL,
        total_po_value AS CONVERT(DECIMAL(14,2), quantity * unit_price),
        delivery_challan_no NVARCHAR(50) NULL,
        order_date DATE NOT NULL
            CONSTRAINT DF_purchase_orders_order_date DEFAULT (CONVERT(DATE, SYSDATETIME())),
        delivery_date DATE NULL,
        actual_delivery_date DATE NULL,
        po_status NVARCHAR(20) NOT NULL
            CONSTRAINT DF_purchase_orders_status DEFAULT (N'Issued'),
        CONSTRAINT PK_purchase_orders PRIMARY KEY (po_id),
        CONSTRAINT FK_purchase_orders_request FOREIGN KEY (request_id)
            REFERENCES dbo.purchase_requests(request_id),
        CONSTRAINT FK_purchase_orders_supplier FOREIGN KEY (supplier_id)
            REFERENCES dbo.suppliers(supplier_id),
        CONSTRAINT FK_purchase_orders_project FOREIGN KEY (project_id)
            REFERENCES dbo.projects(project_id),
        CONSTRAINT FK_purchase_orders_allocation FOREIGN KEY (allocation_id)
            REFERENCES dbo.budget_allocations(allocation_id),
        CONSTRAINT CK_purchase_orders_status CHECK (po_status IN (N'Issued', N'Delivered', N'Paid')),
        CONSTRAINT CK_purchase_orders_quantity_price CHECK (quantity > 0 AND unit_price >= 0),
        CONSTRAINT CK_purchase_orders_dates CHECK (delivery_date IS NULL OR delivery_date >= order_date),
        -- The purchase order trigger requires both a challan and an actual delivery date.
        CONSTRAINT CK_purchase_orders_actual_delivery CHECK (actual_delivery_date IS NULL OR actual_delivery_date >= order_date)
    );
    CREATE INDEX IX_purchase_orders_request_id ON dbo.purchase_orders(request_id);
    CREATE INDEX IX_purchase_orders_supplier_id ON dbo.purchase_orders(supplier_id);
    CREATE INDEX IX_purchase_orders_project_id ON dbo.purchase_orders(project_id);
    CREATE INDEX IX_purchase_orders_allocation_id ON dbo.purchase_orders(allocation_id);
    CREATE INDEX IX_purchase_orders_status_dates ON dbo.purchase_orders(po_status, order_date, delivery_date, actual_delivery_date);
END;
GO

-- 12. The audit log records old and new values. Script 06 adds the user ID.
IF OBJECT_ID('dbo.audit_logs', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.audit_logs (
        log_id INT IDENTITY NOT NULL,
        action_timestamp DATETIME2(3) NOT NULL
            CONSTRAINT DF_audit_logs_action_timestamp DEFAULT (SYSUTCDATETIME()),
        user_role NVARCHAR(50) NOT NULL
            CONSTRAINT DF_audit_logs_user_role DEFAULT (N'System'),
        action_type NVARCHAR(10) NOT NULL,
        table_affected NVARCHAR(50) NOT NULL,
        record_id_affected INT NOT NULL,
        old_value NVARCHAR(MAX) NULL,
        new_value NVARCHAR(MAX) NULL,
        CONSTRAINT PK_audit_logs PRIMARY KEY (log_id),
        CONSTRAINT CK_audit_logs_action_type CHECK (action_type IN (N'INSERT', N'UPDATE', N'DELETE')),
        CONSTRAINT CK_audit_logs_old_json CHECK (old_value IS NULL OR ISJSON(old_value) = 1),
        CONSTRAINT CK_audit_logs_new_json CHECK (new_value IS NULL OR ISJSON(new_value) = 1)
    );
    CREATE INDEX IX_audit_logs_timestamp ON dbo.audit_logs(action_timestamp DESC);
    CREATE INDEX IX_audit_logs_table_record ON dbo.audit_logs(table_affected, record_id_affected);
    CREATE INDEX IX_audit_logs_role_action ON dbo.audit_logs(user_role, action_type);
END;
GO
