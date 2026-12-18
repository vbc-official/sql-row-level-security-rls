---
name: sql-row-level-security-rls
description: >-
  Use when: Building a shared-database, shared-schema multi-tenant SaaS application where cross-tenant leaks are unacceptable. Implements defense-in-depth multi-tenant data isolation using PostgreSQL Row-Level Security (RLS) policies, session GUCs, and supporting indexes. Produces: SQL migration enabling RLS and defining USING / WITH CHECK policies. | Kích hoạt khi cần: Thực thi Cô lập Multi-Tenant bằng PostgreSQL Row-Level Security - Triển khai cô lập dữ liệu multi-tenant theo chiều sâu bằng chính sách PostgreSQL Row-Level Security (RLS), biến phiên GUC và chỉ mục hỗ trợ..
---

# Enforcing Multi-Tenant Isolation with PostgreSQL Row-Level Security (Thực thi Cô lập Multi-Tenant bằng PostgreSQL Row-Level Security)

> **Language Rule / Quy tắc ngôn ngữ:** Respond in the user's language (English or Vietnamese) or bilingually when requested.
> **Category / Danh mục:** Database & SQL Engineering | **Repository:** `vbc-official/sql-row-level-security-rls`
> **VI Summary:** Triển khai cô lập dữ liệu multi-tenant theo chiều sâu bằng chính sách PostgreSQL Row-Level Security (RLS), biến phiên GUC và chỉ mục hỗ trợ.

## 1. When to Use / Khi nào kích hoạt
- Building a shared-database, shared-schema multi-tenant SaaS application where cross-tenant leaks are unacceptable.
- Enforcing fine-grained access control directly in PostgreSQL alongside application authorization.
- Exposing direct SQL or PostgREST/Supabase queries to untrusted or semi-trusted clients.

## 2. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn
- RLS is a defense-in-depth boundary: even if an application query omits WHERE tenant_id = ..., PostgreSQL enforces isolation.
- Use FORCE ROW LEVEL SECURITY for table owners if the application connects as the owner, or better yet, connect as a non-owner, non-BYPASSRLS role.
- Wrap session GUC lookups in (SELECT current_setting('app.tenant_id', true)::uuid) so the planner caches the initPlan per statement rather than re-evaluating per row.

## 3. Required Inputs / Dữ liệu đầu vào
| Input Field | Requirement & Format |
| :--- | :--- |
| **Tenant Hierarchy** | Single-level tenant_id or multi-level org -> workspace -> user hierarchy. |
| **Database Roles** | App runtime role, migration/owner role, and background job/analytics roles. |
| **Connection Pooling Setup** | Whether PgBouncer transaction pooling is used (requires SET LOCAL). |
| **Performance & Scale** | Table sizes and latency targets for tenant-scoped queries. |

## 4. Step-by-Step Workflow / Quy trình thực hiện
### Step 1: Separate Migration Owner from Runtime Role
  - Ensure the application runtime role does NOT have SUPERUSER or BYPASSRLS privileges.
  - Enable ALTER TABLE ... ENABLE ROW LEVEL SECURITY (and FORCE ROW LEVEL SECURITY if needed).

### Step 2: Write Explicit USING and WITH CHECK Policies
  - Define USING (...) for SELECT/UPDATE/DELETE visibility and WITH CHECK (...) for INSERT/UPDATE row validation.
  - Use current_setting('app.tenant_id', true) with fail-closed behavior (NULL or missing setting returns zero rows).

### Step 3: Set Tenant Context Safely with Transaction Pooling
  - Execute SELECT set_config('app.tenant_id', $1, true) (is_local = true, equivalent to SET LOCAL) at the start of every transaction.
  - Verify context is automatically cleared on COMMIT/ROLLBACK so PgBouncer never leaks tenant state across requests.

### Step 4: Index Policy Columns and Optimize InitPlans
  - Create composite indexes with tenant_id as the leading column on every RLS-protected table.
  - Wrap current_setting(...) inside a scalar subquery (SELECT current_setting(...)) to avoid per-row function evaluation.

### Step 5: Write Automated Cross-Tenant Penetration Tests
  - Test queries as the runtime role with tenant A context attempting to read, update, or insert tenant B rows.
  - Test with unset app.tenant_id to confirm zero rows are returned (fail-closed).

## 5. Rules, Formulas & Guardrails / Quy tắc kiểm soát
- PgBouncer Rule: Always use set_config(..., is_local => true) or SET LOCAL inside an explicit transaction; never use session-level SET.
- Fail-Closed Rule: current_setting('app.tenant_id', true) returns NULL when unset; comparing tenant_id = NULL evaluates to UNKNOWN (denies access).
- InitPlan Optimization: (SELECT current_setting('app.tenant_id', true)::uuid) evaluates once per query instead of once per row.

## 6. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu
### Common Pitfalls to Avoid
- [!] Connecting the application as the postgres superuser or table owner without FORCE ROW LEVEL SECURITY, silently bypassing all RLS policies.
- [!] Using session-level SET app.tenant_id with PgBouncer transaction pooling, leaking tenant context to the next request on that backend.
- [!] Writing RLS policies with slow correlated subqueries across 3-4 tables without supporting indexes, destroying query latency.

### Verification Checklist
- [ ] SQL migration enabling RLS and defining USING / WITH CHECK policies.
- [ ] Role privilege audit confirming runtime role lacks SUPERUSER and BYPASSRLS.
- [ ] Transaction middleware snippet calling set_config(..., true).
- [ ] Automated integration test suite verifying fail-closed and cross-tenant isolation.
