# BuildSync

BuildSync is a Construction Procurement & Contractor Lifecycle System for a General Contractor (EPC), modeled on Pakistani infrastructure projects. It pairs a **Microsoft SQL Server (2019/2022 T-SQL)** 12-table 3NF database with a **Node.js + Express (`mssql`)** API and a **React + Vite + Tailwind** frontend.

Budget controls, milestone-linked payment retention, approval authority checks, contractor blacklisting, supplier scoring, and immutable audit logs are enforced directly inside SQL Server.

---

## Prerequisites

- **Microsoft SQL Server 2019 or 2022** (Express, Developer, or Standard)
- **SQL Server Management Studio (SSMS)** (or `sqlcmd`)
- **Node.js 18+** and **npm**

---

## 1. Enable SQL Server Authentication & TCP/IP

1. Open **SSMS** and connect using Windows Authentication.
2. Right-click the server node -> **Properties** -> **Security** -> select **SQL Server and Windows Authentication mode** (Mixed Mode) -> **OK**.
3. Expand **Security** -> **Logins**, right-click **sa** (or create a dedicated login), set a password, and under **Status** ensure **Login: Enabled**.
4. Open **SQL Server Configuration Manager**:
   - Expand **SQL Server Network Configuration** -> **Protocols for SQLEXPRESS** (or `MSSQLSERVER`).
   - Enable **TCP/IP**.
   - Right-click **TCP/IP** -> **Properties** -> **IP Addresses** -> scroll to **IPAll** -> set **TCP Port** to `1433` (or leave **TCP Dynamic Ports** if using a named instance like `SQLEXPRESS` with SQL Server Browser running).
5. Restart the **SQL Server** service in **SQL Server Configuration Manager** (or `services.msc`).

---

## 2. Create & Seed the SQL Server Database

Open **SSMS** and execute the SQL scripts **in exact order**:

1. `database/01_schema.sql` — creates the `buildsync` database, all 12 normalized tables, constraints, computed columns, and indexes. *(Re-runnable: drops and recreates the 12 tables.)*
2. `database/02_triggers.sql` — creates all business-rule triggers (budget lock, retention calculation, certified-milestone guard, approval authority, contractor blacklisting/scoring, supplier reliability, immutable audit log, and 11 table audit triggers).
3. `database/03_procedures_views.sql` — creates the 4 stored procedures (`approve_purchase_request`, `issue_purchase_order`, `certify_milestone`, `generate_payment_certificate`) and 6 reporting views.
4. `database/04_seed.sql` — inserts realistic Pakistani infrastructure sample data (Lahore Airport Expansion, Nawaz Sharif Cancer Hospital, etc.) and runs a budget-overrun lock demonstration.
5. `database/05_test_queries.sql` — optional demo script for course presentation (JOINs, GROUP BY/HAVING, subqueries, CTEs, views, stored procedures, and trigger verification).

> You can also run them via `sqlcmd`:
> ```bat
> sqlcmd -S localhost -U sa -P YourPassword -i database\01_schema.sql
> sqlcmd -S localhost -U sa -P YourPassword -i database\02_triggers.sql
> sqlcmd -S localhost -U sa -P YourPassword -i database\03_procedures_views.sql
> sqlcmd -S localhost -U sa -P YourPassword -i database\04_seed.sql
> ```

---

## 3. Configure & Run the Application

1. Copy `backend/.env.example` to `backend/.env` and fill in your SQL Server connection details:
   ```env
   DB_SERVER=localhost
   DB_PORT=1433
   DB_INSTANCE=
   DB_USER=sa
   DB_PASSWORD=your_sql_password
   DB_NAME=buildsync
   DB_ENCRYPT=true
   DB_TRUST_SERVER_CERT=true
   PORT=3001
   CORS_ORIGINS=http://localhost:3001,http://localhost:5173
   ```
   *(If using SQL Server Express by instance name, set `DB_INSTANCE=SQLEXPRESS` and ensure the **SQL Server Browser** service is running.)*

2. Install dependencies and build the frontend:
   ```sh
   npm --prefix backend install
   npm --prefix frontend install
   npm --prefix frontend run build
   ```

3. Start the entire system with one command from the project root:
   ```sh
   npm start
   ```

4. Open **[http://localhost:3001](http://localhost:3001)** in your browser.
   - Health check: **[http://localhost:3001/api/health](http://localhost:3001/api/health)**

*(For frontend hot-reload during development, run `npm start` in one terminal and `npm --prefix frontend run dev` in another.)*

---

## Database Design & ERD Changes

The schema implements all 12 tables from the 3NF ERD (`project_managers`, `projects`, `milestones`, `budget_allocations`, `subcontractors`, `contracts`, `site_inspections`, `payment_certificates`, `suppliers`, `purchase_requests`, `purchase_orders`, `audit_logs`) and all 15 FK columns present in the ERD table definitions (note: the ERD summary box lists 13, while the tables define 15).

**Explicit ERD additions implemented (17 FKs total):**
1. `purchase_orders.allocation_id` (FK -> `budget_allocations`): required so the budget-lock trigger knows which cost category a PO spends against.
2. `site_inspections.contract_id` (nullable FK -> `contracts`): links site safety/quality violations to a subcontractor for automatic performance scoring and blacklisting.
3. `purchase_orders.actual_delivery_date` (`DATE`): required to compute supplier `reliability_score` from on-time deliveries.
4. `purchase_orders.po_status` (`NVARCHAR(20)` with CHECK `Issued | Delivered | Paid`): tracks PO lifecycle and moves funds from `committed_amount` to `spent_to_date` upon delivery.

**Column splits & computed columns:**
- Combined ERD lines (`phone / email`, `planned_start / end`, `start_date / end_date`, `quantity / unit_price`, `order_date / delivery_date`, `old_value / new_value`, `certificate_date / status`) are split into separate typed columns.
- `budget_allocations.variance` and `purchase_orders.total_po_value` are `PERSISTED` computed columns.
- `payment_certificates.retention_deducted` and `net_payment_due` are maintained by `INSTEAD OF` triggers.
- All foreign keys use `ON DELETE NO ACTION` to avoid SQL Server multiple-cascade-path errors and protect financial/procurement audit history.

---

## Troubleshooting

- **`Login failed for user 'sa'` (Error 18456)**: Mixed Mode authentication is not enabled, or the `sa` login is disabled/password mismatched. Enable Mixed Mode in SSMS -> Server Properties -> Security, enable `sa`, and restart SQL Server.
- **`Failed to connect to localhost:1433 - ECONNREFUSED`**: TCP/IP is disabled or listening on a dynamic port. Enable TCP/IP in SQL Server Configuration Manager, set `IPAll` -> `TCP Port = 1433`, and restart the SQL Server service.
- **`self-signed certificate` / TLS error**: Ensure `DB_TRUST_SERVER_CERT=true` is set in `backend/.env`.
- **`Cannot find database 'buildsync'`**: Run `database/01_schema.sql` through `database/04_seed.sql` in SSMS first.
