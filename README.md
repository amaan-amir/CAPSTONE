# CAPSTONE

Construction procurement, contractor management and project payments. React and Vite build the frontend served by Express. The API uses mssql and SQL Server 2019/2022. Use Node 20+ and run commands from the repository root.

## Installation

Back up your database and stop the previous server before migration. For a **new database only**, run 01_schema.sql, 02_triggers.sql, 03_procedures_views.sql and 04_seed.sql in order in SSMS. 05_test_queries.sql is optional and changes the sample records. Script 01 drops tables. Never use it to upgrade an installation.

```powershell
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
```

Configure SQL authentication, TCP/IP, DB_SERVER, DB_PORT or DB_INSTANCE, DB_NAME, DB_USER, DB_PASSWORD and the exact allowed CORS_ORIGINS in backend/.env. Use two distinct long random JWT_SECRET and JWT_REFRESH_SECRET values. Generate each new key using `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. Keep existing keys on upgrades.

Only run `node backend/scripts/migrate-auth.js` for databases that lack 06_auth.sql. Existing authenticated deployments start here:

```powershell
node backend/scripts/migrate-auth.js --roles
node backend/scripts/seed-users.js
npm.cmd --prefix frontend run build
npm.cmd start
```

The roles command applies 07_roles_views.sql transactionally to DB_NAME. In SSMS select the application database before running 06, 07 or 08. After 07, do not reapply older scripts. Script 08 verifies SQL permissions. It works before or after demo seeding. It creates WITHOUT LOGIN test principals, and uses rolled-back fixtures for missing roles. The JavaScript seed command is for the local coursework dataset only. It assumes manager IDs 1 and 2 and projects 1 and 2 from 04. Re-running it restores the two sample assignments, skips existing account passwords and never promotes an existing account. Never seed production.

Open http://localhost:3001 or use `npm.cmd --prefix frontend run dev` for Vite on port 5173. Role menus use browser history. A forbidden page opens Access denied. Reload the browser after deployment. The first 07 migration invalidates older sessions.

## Roles and demo sign-in

The old Project Director becomes Admin. Existing manager and procurement logins keep their roles. Site Engineer assignment is explicit. Former Subcontractor logins are disabled and placed under the unassigned Site Engineer role for review. Their historical links remain. No external login receives finance permissions. Admin can review accounts in Users. Newly registered accounts start Pending with no assignments. Link a manager when activating a Project Manager, or use Site assignments for active engineers.

| Email | Role | Demo scope | Private password variable |
|---|---|---|---|
| admin@capstone.com | Admin | Portfolio administration | DEMO_ADMIN_PASSWORD |
| manager@capstone.com | Project Manager | Manager 1, projects 1 and 3 | DEMO_MANAGER_PASSWORD |
| manager2@capstone.com | Project Manager | Manager 2, projects 2 and 4 | DEMO_MANAGER2_PASSWORD |
| engineer@capstone.com | Site Engineer | Project 1 | DEMO_ENGINEER_PASSWORD |
| engineer2@capstone.com | Site Engineer | Project 2 | DEMO_ENGINEER2_PASSWORD |
| procurement@capstone.com | Procurement Officer | Procurement across all projects | DEMO_PROCUREMENT_PASSWORD |
| finance@capstone.com | Finance Officer | Financial records across all projects | DEMO_FINANCE_PASSWORD |

Seed passwords come from the ignored backend/.env. An empty variable generates a password displayed once for a new demo user. Existing password changes do not update seed variables. Never share .env or deploy demo credentials. For production provision a trusted Admin before disabling demos, rotate secrets, use HTTPS, set NODE_ENV=production and COOKIE_SECURE=true, restrict CORS and configure shared rate limiting for multiple processes.

Signup requires a unique lowercase email, full name and a password with upper and lower case, a digit and a symbol, 8 characters minimum and 72 UTF-8 bytes maximum. Passwords use bcrypt at cost 12. Five failures lock an account for 15 minutes. HttpOnly SameSite Strict cookies hold the 15-minute access JWT and rotating seven-day refresh token. The database stores refresh digests. Login, signup and refresh are public. Me, password change, logout, health and bootstrap require authentication. Password resets restrict access to authentication until changed. Access changes revoke the affected user's sessions. Admins cannot demote or disable themselves. Database and API checks preserve at least one active Admin.

## ERD changes

The original diagram files represent the earlier business model. The resulting schema has **16 tables and 27 foreign keys**.

- Scripts 01–05 retain the twelve business tables, 15 original FK columns plus purchase_orders.allocation_id and site_inspections.contract_id. Other original extensions include actual_delivery_date, po_status, separated contact, date and amount fields, computed variance and total_po_value, and trigger-maintained payment retention and net amount.
- 06 adds roles, users and refresh_tokens. Users reference roles, an optional uniquely linked manager (filtered index), and a legacy nullable subcontractor reference. Authentication includes must_change_password, login failures, lock and timestamp fields. Tokens reference users. Immutable audit_logs.user_id references the actor and permits null for historic, system and anonymous events. Role and status changes are audited. Accounts are disabled instead of deleted.
- 07 adds project_assignments with an identity PK, assignment timestamp, named project/user FKs, unique project-user pair and user lookup index. Assignments are audited and removed when leaving the engineer role. Managers are scoped by projects.manager_id alone. Only manager accounts retain a manager link.
- purchase_requests.raised_by_user_id is nullable for historic data. requested_by continues to reference the project's responsible manager. The procedure derives both keys. No guessing or retroactive assignment of historic requests. Engineers can submit estimates but cannot retrieve costs or prices. Deliveries are limited to orders for their own requests in assigned projects.
- subcontractors.registered_by_user_id preserves the creator so a manager can choose a newly registered company before its first contract. Managers see their own registrations and companies contracted on their projects.
- purchase_orders.received_by_user_id and received_at record engineer confirmation independently of Procurement delivery and Finance payment. Both user references and the request actor are nullable foreign keys. The receipt action requires recorded delivery and can run once.
- Role views, stored procedures, principals and grants are security objects. No role-specific copies of business data are stored.

## Role permissions

| Role | Read scope | Authorized changes |
|---|---|---|
| Admin | All business records, users and audit | User access, master data, project setup and assignments. No commercial approvals, certification, ordering or payment. |
| Project Manager | Projects with matching manager ID, related operations and basic suppliers | Milestones, contracts, contractor registration, requests and decisions, certificate generation and approval within authority |
| Procurement Officer | Approved requests, orders, suppliers, project names and remaining category balances | Suppliers, issue PO, record delivery date and challan |
| Site Engineer | Assigned projects, progress, inspections, contract contacts and scope, own requests and deliveries without prices | Progress only, inspection entry/edit, demand and receipt |
| Finance Officer | Financial data across projects without technical inspections | Create allocations, adjust allocated amount, pay approved certificates and delivered orders |

### GET endpoints and SQL view catalog

Every resource below is relative to /api. Cells give the exact SQL view. A dash indicates 403. Individual records use /:id on entity routes. A missing or invisible ID returns 404. Forbidden operations or foreign project references return 403. The server maps role and route to static identifiers in backend/config/permissions.js. Bootstrap includes only permitted datasets. Dashboard KPIs use the role's overview view. The portfolio selector filters an already scoped result.

| GET | Admin | Project Manager | Procurement Officer | Site Engineer | Finance Officer |
|---|---|---|---|---|---|
| approvals/pending | — | vw_pm_pending_approvals | — | — | — |
| audit-logs | vw_admin_audit_logs | — | — | — | — |
| budget-allocations | vw_admin_budget | vw_pm_budget | vw_proc_budget_availability | — | vw_fin_budget |
| contracts | vw_admin_contracts | vw_pm_contracts | — | vw_se_contract_scope | vw_fin_contracts |
| dashboard/kpis | vw_admin_overview | vw_pm_overview | vw_proc_overview | vw_se_overview | vw_fin_overview |
| finance/retention | — | — | — | — | vw_fin_retention_summary |
| finance/variance | — | — | — | — | vw_fin_variance_report |
| milestones | vw_admin_milestones | vw_pm_milestones | — | vw_se_milestones | — |
| payment-certificates | vw_admin_payment_certificates | vw_pm_payment_certificates | — | — | vw_fin_payment_queue |
| project-assignments | vw_admin_assignments | — | — | — | — |
| project-managers | vw_admin_managers | — | — | — | — |
| projects | vw_admin_projects | vw_pm_projects | vw_proc_projects | vw_se_projects | vw_fin_projects |
| purchase-orders | vw_admin_purchase_orders | vw_pm_purchase_orders | vw_proc_purchase_orders | vw_se_deliveries | vw_fin_purchase_orders |
| purchase-requests | vw_admin_requests | vw_pm_requests | vw_proc_approved_requests | vw_se_requests | vw_fin_requests |
| site-inspections | vw_admin_inspections | vw_pm_inspections | — | vw_se_inspections | — |
| subcontractors | vw_admin_subcontractors | vw_pm_subcontractors | — | — | — |
| suppliers | vw_admin_suppliers | vw_pm_suppliers | vw_proc_suppliers | — | — |
| suppliers/rankings | — | — | vw_proc_supplier_ranking | — | — |
| users | vw_admin_users | — | — | — | — |

Aliases budget/summary, payments/summary and subcontractors/rankings use the same scope as budget-allocations, payment-certificates and subcontractors respectively. Only Admin can call GET reports/changes (get_change_report reads vw_admin_audit_logs), PATCH users/:id or POST users/:id/reset-password. Audit records are read-only. Only DELETE project-assignments/:id is supported for removal.

### Business writes

Each allowed cell names the operation of the role-specific procedure. All other cells return 403. The API rejects unlisted input fields, including identity overrides. Use explicit action endpoints instead of writing approval or payment status directly.

| Method and route | Admin | Project Manager | Procurement Officer | Site Engineer | Finance Officer |
|---|---|---|---|---|---|
| DELETE project-assignments/:id | unassign | — | — | — | — |
| POST budget-allocations | — | — | — | — | create_budget_allocations |
| POST contracts | — | create_contracts | — | — | — |
| POST milestones | — | create_milestones | — | — | — |
| POST milestones/:id/certify | — | certify | — | — | — |
| POST payment-certificates/:id/approve | — | approve_certificate | — | — | — |
| POST payment-certificates/:id/pay | — | — | — | — | pay_certificate |
| POST payment-certificates/generate | — | generate | — | — | — |
| POST project-assignments | create_project_assignments | — | — | — | — |
| POST project-managers | create_project_managers | — | — | — | — |
| POST projects | create_projects | — | — | — | — |
| POST purchase-orders/:id/deliver | — | — | deliver | — | — |
| POST purchase-orders/:id/pay | — | — | — | — | pay_order |
| POST purchase-orders/:id/receive | — | — | — | receive | — |
| POST purchase-orders/issue | — | — | issue | — | — |
| POST purchase-requests | — | raise | — | raise | — |
| POST purchase-requests/:id/approve | — | approve | — | — | — |
| POST purchase-requests/:id/reject | — | reject | — | — | — |
| POST site-inspections | — | — | — | create_site_inspections | — |
| POST subcontractors | create_subcontractors | create_subcontractors | — | — | — |
| POST suppliers | create_suppliers | — | create_suppliers | — | — |
| PUT budget-allocations/:id | — | — | — | — | allocate |
| PUT contracts/:id | — | edit_contracts | — | — | — |
| PUT milestones/:id | — | edit_milestones | — | progress | — |
| PUT project-managers/:id | edit_project_managers | — | — | — | — |
| PUT projects/:id | edit_projects | — | — | — | — |
| PUT site-inspections/:id | — | — | — | edit_site_inspections | — |
| PUT subcontractors/:id | edit_subcontractors | — | — | — | — |
| PUT suppliers/:id | edit_suppliers | — | edit_suppliers | — | — |

## SQL boundary and connection handling

| Role | Database role | WITHOUT LOGIN execution user | Write procedure |
|---|---|---|---|
| Admin | role_admin | cap_admin | usp_admin_write |
| Project Manager | role_pm | cap_pm | usp_pm_write |
| Procurement Officer | role_procurement | cap_proc | usp_proc_write |
| Site Engineer | role_site_engineer | cap_se | usp_se_write |
| Finance Officer | role_finance | cap_fin | usp_fin_write |

The API verifies the cookie and current SQL session record. Each request pins one pooled connection with a transaction. It clears both context values at entry, then sets user_id and app_user_role from the authenticated account. Missing, inactive, password-reset-only and mismatched identities produce no actor. vw_actor and vw_my_projects are internal helpers. The 50 exposed views use them directly or through other scoped views. The browser never supplies an execution principal or a view name.

The application selects the role's fixed cap_* user for business queries and executes the selected batch under EXECUTE AS USER, with REVERT on success and error. All five principals are denied direct SELECT, INSERT, UPDATE and DELETE on all 16 base tables. They receive SELECT on their own views and EXECUTE on their own workflow procedure. The Admin principal can also execute get_change_report. Procedures check the active actor, role, project, linked keys and transition rules before changing records. Existing SQL budget, authority and status triggers remain in force. HTTP handlers never return raw workflow result sets. They reread through the authorized view.

SQL Server ownership chaining allows a granted view or static stored procedure to access underlying objects with the same owner without checking the caller's base-table permissions again. The schema uses dbo ownership. See [Microsoft's ownership chaining tutorial](https://learn.microsoft.com/en-us/sql/relational-databases/tutorial-ownership-chains-and-context-switching?view=sql-server-ver17).

The SQL credentials belong to a trusted application service. They must never be given to end users. SESSION_CONTEXT alone cannot authenticate a person with a direct SQL login. Business users have no SQL logins. Use a separate migration principal. The runtime service needs IMPERSONATE on the five cap_* principals, EXECUTE on the private usp_auth_* procedures and get_change_report, SELECT on vw_admin_users and vw_admin_audit_logs for administrative endpoints, access to resolve role IDs, plus the administrative account, manager creation, assignment cleanup and revocation permissions used by routes/users.js. Keep these service privileges separate from business roles. The private authentication procedures run before role selection or for session maintenance. No business principal receives credential access.

## Admin Portal (`/admin`)

The Admin Portal is mounted at `/admin` (with its dedicated login at `/admin/login` and API under `/api/admin/*`).

- **Database migration:** Run `node backend/scripts/migrate-auth.js --admin` (or execute `database/09_admin_portal.sql` in SSMS after `07_roles_views.sql`).
- Set `ADMIN_SEED_EMAIL` and a unique `ADMIN_SEED_PASSWORD` in `backend/.env`, then run `node backend/scripts/seed-admin.js` to create or update the demo admin account.
- **Security:** Server-side `adminPage` gate redirects unauthenticated visitors to `/admin/login` and returns `403 Access denied` to non-Admin users. State-changing `/api/admin/*` requests require a valid `X-CSRF-Token` header (`GET /api/auth/csrf`), enforce a 30-minute idle session timeout (`refresh_tokens.last_activity_at`), log Admin logins/logouts to `audit_logs`, and require a mandatory `reason` (`change_reason`) on every edit/delete.
- **Route Map:**
  - `/admin` — Admin Dashboard (KPIs, budget & 14-day activity charts, table counts, recent changes feed)
  - `/admin/data/:table` — Data Manager for all 15 tables (`projects`, `milestones`, `project_assignments`, `subcontractors`, `contracts`, `site_inspections`, `suppliers`, `purchase_requests`, `purchase_orders`, `budget_allocations`, `payment_certificates`, `project_managers`, `users`, `roles`, `audit_logs`) with server-side search, filtering, sorting, paging, FK dropdowns, row detail drawer, and CSV export
  - `/admin/history` — Change History Viewer (`usp_audit_search` + `audit_fields` `OPENJSON` diff, `Asia/Karachi` PKT conversion, timeline & table views, CSV export)
  - `/admin/users` — User Management (approve/reject signups, assign roles, link managers, disable accounts, reset passwords)
- **Additional ERD Deviations (`09_admin_portal.sql`):**
  - `audit_logs.change_reason NVARCHAR(255) NULL` — stores the mandatory admin reason for edits/deletes (passed via `SESSION_CONTEXT('change_reason')`).
  - `refresh_tokens.last_activity_at DATETIME2 NOT NULL` — tracks Admin idle session timeout.

## Verification

Run on a development instance with permission to create a disposable database. Execute from the project root:

```powershell
npm.cmd --prefix frontend run build
node backend/scripts/check-auth.js
```

For SQL checks alone use `node backend/scripts/check-auth.js --sql-only`. The runner creates a randomly named database, confirms its identity, runs 01–05 there, applies 06 and 07 twice, runs 08 before and after seeding, exercises the API on loopback and drops only its test database. The SQL batches use the same GO boundaries as the SSMS scripts. To inspect results in SSMS select the target database and open database/08_role_view_tests.sql. Each demo_* user exercises its own views, all effective view grants, workflow grants, four base permissions per table and expected access failures. Test SQL principals have no login. Test-only application rows, when needed, are rolled back.

- Verify anonymous access returns 401. Compare all five bootstrap key sets and GET routes against the matrix. Every disallowed write route must return 403. A manager and engineer cannot address the other account's project even with an Admin header, query or identity overrides.
- Check price, retention, total budget, contract and inspection redaction in the corresponding JSON responses. Exercise manager approval limits, assignment changes, inspection updates, financial allocation changes and the full demand → approval → issue → delivery → receipt → payment flow. Exercise progress → certification → certificate generation → PM approval → Finance payment.
- Verify signup, duplicate email, lockout, simulated expiry, token rotation, replay rejection, logout, forced reset, last-Admin checks and audit actors. The tests use randomized passwords isolated from working credentials.
- In a browser sign in with each demo account and follow its sidebar links. Open /users as a non-Admin to verify Access denied. Changing the obsolete localStorage role or sending X-User-Role does not grant access. Existing projects and legacy requests without raised_by_user_id are never attributed to an engineer by assumption.

## Role migration file manifest

- SQL: database/07_roles_views.sql and database/08_role_view_tests.sql.
- Backend: backend/.env.example, backend/config/permissions.js, backend/controllers/entities.js, backend/middleware/auth.js, backend/middleware/requestContext.js, backend/middleware/errors.js, backend/routes/api.js, backend/routes/auth.js, backend/routes/users.js, backend/scripts/migrate-auth.js, backend/scripts/seed-users.js and backend/scripts/check-auth.js.
- Frontend under frontend/src: App.jsx, data/appConfig.js, context/CapstoneContext.jsx, components/Sidebar.jsx, components/Topbar.jsx and components/Records.jsx.
- Pages under frontend/src/pages: Dashboard.jsx (Admin), ProjectsMilestones.jsx (manager), Procurement.jsx (procurement), BudgetInspections.jsx (engineer), ContractorsPayments.jsx (finance), AuditLogs.jsx, Reports.jsx, Users.jsx, LandingPage.jsx and LoginPage.jsx.
- README.md, local private backend/.env demo variables and the generated frontend/dist build. The source distribution excludes private settings, build output, node_modules and prior archives.
