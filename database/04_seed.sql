USE [buildsync];
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
SET NOCOUNT ON;
SET XACT_ABORT ON;
GO

BEGIN TRY
    EXEC sys.sp_set_session_context @key = N'app_user_role', @value = N'Seed data';
    BEGIN TRANSACTION;

    IF NOT EXISTS (SELECT 1 FROM dbo.project_managers)
    BEGIN
        INSERT dbo.project_managers
            (full_name, email, phone, certification_no, approval_authority_limit)
        VALUES
            (N'Ayesha Rahman', N'ayesha.rahman@buildsync.pk', N'+92 300 555 0184', N'PEC-C-4182', 500000000.00),
            (N'Fahad Siddiqui', N'fahad.siddiqui@buildsync.pk', N'+92 301 555 0112', N'PEC-C-2901', 300000000.00),
            (N'Imran Khalid', N'imran.khalid@buildsync.pk', N'+92 302 555 0177', N'PEC-C-7715', 2000000000.00);

        INSERT dbo.projects
            (manager_id, project_name, client_name, location, start_date, end_date, total_budget, status)
        VALUES
            (1, N'Lahore Airport Expansion', N'CAA', N'Lahore, Punjab', '2025-03-01', '2027-10-30', 8500000000.00, N'Active'),
            (2, N'Nawaz Sharif Cancer Hospital', N'Health Department Punjab', N'Lahore, Punjab', '2025-08-15', '2027-12-20', 4200000000.00, N'Active'),
            (1, N'Rawalpindi Ring Road Interchange', N'Punjab C&W Department', N'Rawalpindi, Punjab', '2026-02-01', '2028-09-30', 2800000000.00, N'Planning'),
            (2, N'Multan Industrial Access Road', N'Punjab C&W Department', N'Multan, Punjab', '2026-01-15', '2027-11-30', 1500000000.00, N'Active');

        INSERT dbo.milestones
            (project_id, milestone_name, planned_start, planned_end, actual_end, completion_pct, milestone_value, status)
        VALUES
            (1, N'Terminal foundations and substructure', '2025-04-01', '2025-11-25', '2025-11-21', 100, 185000000, N'Certified'),
            (1, N'Airside utilities diversion', '2025-09-01', '2026-12-18', NULL, 68, 124000000, N'InProgress'),
            (1, N'Apron paving package A', '2026-08-15', '2027-02-28', NULL, 32, 215000000, N'InProgress'),
            (2, N'Main block structure through level four', '2025-10-10', '2026-12-30', NULL, 61, 162000000, N'InProgress'),
            (2, N'Medical gas and MEP rough-in', '2026-06-01', '2027-03-15', NULL, 28, 98000000, N'InProgress'),
            (2, N'Site mobilisation and temporary works', '2025-08-15', '2025-12-30', '2025-12-27', 100, 78000000, N'Certified'),
            (3, N'Northern interchange earthworks', '2026-02-01', '2026-09-30', NULL, 74, 112000000, N'InProgress'),
            (3, N'Bridge pier construction', '2026-06-01', '2027-02-28', NULL, 39, 144000000, N'InProgress'),
            (3, N'Drainage and utility relocation', '2026-03-15', '2026-11-30', '2026-11-25', 100, 68000000, N'Certified'),
            (4, N'Access road subgrade and drainage', '2026-01-15', '2026-08-31', '2026-08-28', 100, 56000000, N'Certified'),
            (4, N'Industrial access pavement', '2026-06-01', '2027-04-30', NULL, 48, 92000000, N'InProgress'),
            (4, N'Road lighting and safety barriers', '2026-10-01', '2027-08-31', NULL, 12, 74000000, N'InProgress');

        INSERT dbo.budget_allocations(project_id, cost_category, allocated_amount)
        VALUES
            (1, N'Civil', 3000000000.00), (1, N'MEP', 2000000000.00),
            (1, N'Steel', 2500000000.00), (1, N'Finishes', 1000000000.00),
            (2, N'Civil', 1600000000.00), (2, N'MEP', 1200000000.00),
            (2, N'Steel', 900000000.00), (2, N'Finishes', 500000000.00),
            (3, N'Civil', 1100000000.00), (3, N'MEP', 600000000.00),
            (3, N'Steel', 800000000.00), (3, N'Finishes', 300000000.00),
            (4, N'Civil', 600000000.00), (4, N'MEP', 400000000.00),
            (4, N'Steel', 300000000.00), (4, N'Finishes', 200000000.00);

        INSERT dbo.subcontractors
            (company_name, trade_specialty, contact_person, phone, email)
        VALUES
            (N'Apex Civil Works', N'Civil and earthworks', N'Usman Tariq', N'+92 321 555 0192', N'ops@apexcivil.pk'),
            (N'Nexus MEP Systems', N'MEP services', N'Sara Malik', N'+92 333 555 0128', N'projects@nexusmep.pk'),
            (N'Frontier Steel Fabricators', N'Structural steel', N'Bilal Ahmed', N'+92 300 555 0171', N'sales@frontiersteel.pk'),
            (N'Prime Finish Contractors', N'Architectural finishes', N'Mariam Raza', N'+92 302 555 0164', N'admin@primefinish.pk'),
            (N'Indus Road Builders', N'Roadworks and paving', N'Hamid Bashir', N'+92 301 555 0188', N'tenders@indusroads.pk'),
            (N'Metro Safety Services', N'Road safety systems', N'Nida Javed', N'+92 333 555 0141', N'work@metrosafety.pk');

        INSERT dbo.suppliers
            (company_name, material_category, contact_person, phone, email)
        VALUES
            (N'Maple Leaf Cement', N'Cement', N'Omar Farooq', N'+92 42 555 0101', N'tenders@mapleleaf.pk'),
            (N'Cherat Cement Company', N'Cement', N'Nadia Shah', N'+92 91 555 0113', N'sales@cherat.pk'),
            (N'Lucky Cement Supply', N'Cement', N'Irfan Ali', N'+92 21 555 0183', N'supply@lucky.pk'),
            (N'Amreli Steels', N'Steel', N'Zainab Iqbal', N'+92 21 555 0154', N'projects@amreli.pk'),
            (N'Mughal Steel', N'Steel', N'Waqas Javed', N'+92 42 555 0190', N'orders@mughalsteel.pk'),
            (N'International Steels', N'Steel', N'Hira Saleem', N'+92 21 555 0127', N'procurement@isl.com.pk'),
            (N'Khan Bricks and Blocks', N'Bricks', N'Arsalan Khan', N'+92 300 555 0133', N'quotes@khanbricks.pk'),
            (N'Punjab Clay Products', N'Bricks', N'Sadia Noor', N'+92 42 555 0152', N'sales@punjabclay.pk'),
            (N'Ravi Aggregate Works', N'Aggregates', N'Kamran Yousaf', N'+92 321 555 0146', N'dispatch@raviaggregates.pk'),
            (N'Margalla Stone Supply', N'Aggregates', N'Shazia Akram', N'+92 51 555 0160', N'sales@margallastone.pk'),
            (N'Gujranwala Brick Kilns', N'Bricks', N'Faisal Mehmood', N'+92 55 555 0194', N'orders@gujranwalabricks.pk'),
            (N'Potohar Aggregate Depot', N'Aggregates', N'Areeba Nawaz', N'+92 51 555 0197', N'supply@potoharaggregates.pk');

        INSERT dbo.contracts
            (project_id, subcontractor_id, contract_value, retention_pct, start_date, end_date, scope_of_work, status)
        VALUES
            (1, 1, 780000000.00, 7.50, '2025-04-01', '2027-06-30', N'Terminal foundations, retaining structures and site-wide earthworks.', N'Active'),
            (1, 2, 465000000.00, 5.00, '2025-11-01', '2027-09-30', N'Electrical, HVAC, fire protection and baggage handling interfaces.', N'Active'),
            (2, 3, 320000000.00, 10.00, '2026-01-15', '2027-06-15', N'Fabrication and erection of hospital steel frame and canopies.', N'Active'),
            (2, 4, 145000000.00, 5.00, '2026-02-01', '2027-08-01', N'Interior fit-out and specialist finishes.', N'Suspended'),
            (3, 5, 510000000.00, 7.00, '2026-02-01', '2028-05-30', N'Interchange earthworks, drainage and asphalt paving.', N'Active'),
            (3, 6, 185000000.00, 5.00, '2026-04-01', '2027-12-31', N'Road signs, barriers and traffic safety installations.', N'Active'),
            (4, 1, 260000000.00, 6.00, '2026-01-15', '2027-08-31', N'Access road subgrade, culverts and pavement layers.', N'Active'),
            (4, 2, 118000000.00, 8.00, '2026-03-01', '2027-10-31', N'Road lighting, electrical duct banks and commissioning.', N'Active');

        INSERT dbo.site_inspections
            (project_id, contract_id, inspector_name, inspection_date, inspection_type, violations_found, overall_rating, reinspection_required)
        VALUES
            (1, 1, N'Hamza Qureshi', '2026-11-28', N'Safety', 2, N'Fail', 1),
            (2, 3, N'Sana Khalid', '2026-11-29', N'Structural', 0, N'Pass', 0),
            (1, 2, N'Hamza Qureshi', '2026-11-24', N'Quality', 1, N'Conditional', 1),
            (3, 5, N'Muneeb Raza', '2026-11-21', N'Safety', 0, N'Pass', 0),
            (4, 8, N'Sana Khalid', '2026-11-20', N'Quality', 0, N'Pass', 0),
            (2, 4, N'Sana Khalid', '2026-10-18', N'Safety', 1, N'Fail', 1),
            (3, NULL, N'Muneeb Raza', '2026-11-25', N'Structural', 0, N'Pass', 0);

        INSERT dbo.purchase_requests
            (project_id, requested_by, material_description, estimated_cost, urgency_level, request_date)
        VALUES
            (1, 1, N'OPC cement for terminal raft pours', 18500000.00, N'High', '2026-12-01'),
            (1, 1, N'Grade 60 reinforcement bars, 16 to 25 mm', 138000000.00, N'Critical', '2026-11-30'),
            (1, 1, N'Fire-rated cable tray supports', 5400000.00, N'Normal', '2026-11-25'),
            (1, 1, N'Crushed aggregate for apron sub-base', 22800000.00, N'High', '2026-11-22'),
            (2, 2, N'Hospital structural steel plate and sections', 86000000.00, N'High', '2026-11-21'),
            (2, 2, N'Concrete blocks for service corridors', 9600000.00, N'Normal', '2026-11-19'),
            (2, 2, N'Cement for clinical block slab works', 14200000.00, N'High', '2026-11-16'),
            (3, 1, N'Bridge reinforcement steel', 64000000.00, N'Critical', '2026-11-15'),
            (3, 1, N'Aggregate for interchange embankment', 17800000.00, N'High', '2026-11-13'),
            (4, 2, N'Cement for road culvert headwalls', 8800000.00, N'Normal', '2026-11-10'),
            (4, 2, N'Road barrier anchor steel', 12500000.00, N'High', '2026-11-08'),
            (1, 1, N'Interlocking paving blocks for terminal service yard', 7200000.00, N'Normal', '2026-11-06'),
            (2, 2, N'Medical gas pipe supports', 4400000.00, N'Normal', '2026-11-04'),
            (3, 1, N'Temporary drainage pipe and fittings', 6800000.00, N'High', '2026-11-02'),
            (4, 2, N'High-mast lighting poles', 94000000.00, N'Critical', '2026-10-29');

        UPDATE dbo.purchase_requests
        SET approval_status = N'Approved',
            approved_by = CASE WHEN request_id IN (1,2,3,4,8,9,12,14) THEN 1 ELSE 2 END
        WHERE request_id IN (1,2,3,4,5,6,7,8,9,10,11,12,14);

        INSERT dbo.purchase_orders
            (request_id, supplier_id, project_id, allocation_id, quantity, unit_price,
             delivery_challan_no, order_date, delivery_date, actual_delivery_date, po_status)
        VALUES
            (1, 1, 1, 1, 10000, 1850.00, NULL, '2026-11-27', '2026-12-05', NULL, N'Issued'),
            (2, 4, 1, 3, 240, 22500.00, NULL, '2026-11-27', '2026-12-07', NULL, N'Issued'),
            (3, 4, 1, 2, 240, 22500.00, NULL, '2026-11-27', '2026-12-12', NULL, N'Issued'),
            (4, 9, 1, 1, 8000, 2850.00, NULL, '2026-11-23', '2026-11-30', NULL, N'Issued'),
            (5, 5, 2, 7, 300, 240000.00, NULL, '2026-11-22', '2026-11-29', NULL, N'Issued'),
            (6, 7, 2, 8, 12000, 790.00, NULL, '2026-11-20', '2026-11-28', NULL, N'Issued'),
            (7, 2, 2, 5, 7500, 1900.00, NULL, '2026-11-17', '2026-12-10', NULL, N'Issued'),
            (8, 6, 3, 11, 220, 245000.00, NULL, '2026-11-16', '2026-11-24', NULL, N'Issued'),
            (9, 10, 3, 9, 6000, 2950.00, NULL, '2026-11-14', '2026-11-21', NULL, N'Issued'),
            (10, 3, 4, 13, 4200, 2050.00, NULL, '2026-11-11', '2026-12-09', NULL, N'Issued'),
            (11, 5, 4, 15, 50, 250000.00, NULL, '2026-11-09', '2026-11-18', NULL, N'Issued'),
            (12, 7, 1, 4, 5000, 1350.00, NULL, '2026-11-07', '2026-11-16', NULL, N'Issued');

        UPDATE dbo.purchase_orders
        SET po_status = N'Delivered',
            delivery_challan_no = CASE po_id
                WHEN 1 THEN N'DC-LHE-261194' WHEN 2 THEN N'DC-LHE-261208'
                WHEN 4 THEN N'DC-LHE-261173' WHEN 5 THEN N'DC-NSH-261151'
                WHEN 6 THEN N'DC-NSH-261142' WHEN 8 THEN N'DC-RWP-261111'
                WHEN 9 THEN N'DC-RWP-261099' WHEN 11 THEN N'DC-MTN-261082'
                WHEN 12 THEN N'DC-LHE-261067' END,
            actual_delivery_date = CASE po_id
                WHEN 1 THEN CONVERT(DATE, '2026-12-04') WHEN 2 THEN CONVERT(DATE, '2026-12-07')
                WHEN 4 THEN CONVERT(DATE, '2026-12-02') WHEN 5 THEN CONVERT(DATE, '2026-11-28')
                WHEN 6 THEN CONVERT(DATE, '2026-11-28') WHEN 8 THEN CONVERT(DATE, '2026-11-23')
                WHEN 9 THEN CONVERT(DATE, '2026-11-22') WHEN 11 THEN CONVERT(DATE, '2026-11-18')
                WHEN 12 THEN CONVERT(DATE, '2026-11-15') END
        WHERE po_id IN (1,2,4,5,6,8,9,11,12);

        UPDATE dbo.purchase_orders SET po_status = N'Paid' WHERE po_id IN (5,8,12);

        INSERT dbo.payment_certificates
            (contract_id, milestone_id, certified_by, gross_amount, certificate_date, payment_status)
        VALUES
            (1, 1, 1, 185000000.00, '2025-12-02', N'Draft'),
            (2, 1, 1, 62000000.00, '2026-10-20', N'Draft'),
            (3, 6, 2, 78000000.00, '2026-01-10', N'Draft'),
            (5, 9, 1, 68000000.00, '2026-11-26', N'Draft'),
            (7, 10, 2, 56000000.00, '2026-09-03', N'Draft'),
            (6, 9, 1, 68000000.00, '2026-11-26', N'Draft');

        UPDATE dbo.payment_certificates
        SET payment_status = N'Approved'
        WHERE certificate_id IN (1,2,3,5);
        UPDATE dbo.payment_certificates
        SET payment_status = N'Paid'
        WHERE certificate_id IN (1,3,5);
    END
    ELSE
    BEGIN
        PRINT N'Seed skipped: project managers already exist. Re-run 01_schema.sql only if you intend to reset the demo tables.';
    END;

    COMMIT TRANSACTION;
    EXEC sys.sp_set_session_context @key = N'app_user_role', @value = NULL;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    EXEC sys.sp_set_session_context @key = N'app_user_role', @value = NULL;
    THROW;
END CATCH;
GO

-- Budget lock demonstration. The intentionally oversized PO must fail and add no rows.
BEGIN TRY
    EXEC dbo.issue_purchase_order
        @request_id = 1,
        @supplier_id = 1,
        @allocation_id = 1,
        @quantity = 1000000,
        @unit_price = 10000,
        @delivery_date = NULL;
    THROW 50040, N'Budget lock test failed: the overrun was accepted.', 1;
END TRY
BEGIN CATCH
    IF ERROR_NUMBER() = 50014
        PRINT N'PASS: budget variance lock rejected the deliberately oversized purchase order.';
    ELSE
        THROW;
END CATCH;
GO
