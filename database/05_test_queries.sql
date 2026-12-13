-- CAPSTONE practice queries. These examples only read records.
-- Run after 01 to 04. They also work after 06 and 07 as the database owner.
-- Highlight a question and its SELECT statement in SSMS to run just that example.
USE [buildsync];
GO

-- 1. Which projects do we have?
SELECT project_id, project_name, location, status
FROM projects
ORDER BY project_id;

-- 2. Which material categories do suppliers offer?
SELECT DISTINCT material_category
FROM suppliers
ORDER BY material_category;

-- 3. How much money is left in each budget category?
SELECT project_id, cost_category, allocated_amount,
       allocated_amount - spent_to_date - committed_amount AS available_balance
FROM budget_allocations
ORDER BY project_id, cost_category;

-- 4. Which projects are active in Lahore?
SELECT project_name, location
FROM projects
WHERE location LIKE '%Lahore%' AND status = 'Active';

-- 5. Which high or critical requests are waiting for approval?
SELECT request_id, material_description, urgency_level
FROM purchase_requests
WHERE urgency_level IN ('High', 'Critical')
  AND approval_status = 'Pending';

-- 6. Which milestones are in progress?
SELECT milestone_name, completion_pct
FROM milestones
WHERE completion_pct > 0 AND completion_pct < 100
ORDER BY completion_pct DESC;

-- 7. Which orders have no recorded delivery date yet?
SELECT po_id, project_id, delivery_date
FROM purchase_orders
WHERE actual_delivery_date IS NULL;

-- 8. Which contracts have retention between 5 and 10 percent?
SELECT contract_id, scope_of_work, retention_pct
FROM contracts
WHERE retention_pct BETWEEN 5 AND 10;

-- 9. What are the smallest, largest and average request estimates?
SELECT MIN(estimated_cost) AS lowest_cost,
       MAX(estimated_cost) AS highest_cost,
       AVG(estimated_cost) AS average_cost
FROM purchase_requests;

-- 10. How much has each project ordered?
SELECT project_id, COUNT(*) AS order_count,
       SUM(quantity * unit_price) AS order_total
FROM purchase_orders
GROUP BY project_id
ORDER BY project_id;

-- 11. Which managers handle more than one project?
SELECT manager_id, COUNT(*) AS project_count
FROM projects
GROUP BY manager_id
HAVING COUNT(*) > 1;

-- 12. Which projects have a budget above the average?
SELECT project_name, total_budget
FROM projects
WHERE total_budget > (SELECT AVG(total_budget) FROM projects);

-- 13. Which projects have a failed inspection?
SELECT project_name
FROM projects
WHERE project_id IN
    (SELECT project_id
     FROM site_inspections
     WHERE overall_rating = 'Fail');

-- 14. Who manages each project? Match the manager IDs in both tables.
SELECT p.project_name, m.full_name AS manager_name
FROM projects p, project_managers m
WHERE p.manager_id = m.manager_id
ORDER BY p.project_name;

-- 15. Which subcontractors work on each project?
SELECT p.project_name, s.company_name, c.scope_of_work
FROM projects p, contracts c, subcontractors s
WHERE p.project_id = c.project_id
  AND c.subcontractor_id = s.subcontractor_id
ORDER BY p.project_name, s.company_name;

-- 16. What is the value of delivered and paid orders per project?
SELECT p.project_name, SUM(o.total_po_value) AS delivered_value
FROM projects p, purchase_orders o
WHERE p.project_id = o.project_id
  AND o.po_status IN ('Delivered', 'Paid')
GROUP BY p.project_name
ORDER BY p.project_name;

-- 17. What amount is due after retention?
SELECT certificate_id, gross_amount, retention_deducted,
       gross_amount - retention_deducted AS amount_due
FROM payment_certificates
ORDER BY certificate_id;
GO
