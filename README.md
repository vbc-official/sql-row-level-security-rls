# Enforcing Multi-Tenant Isolation with PostgreSQL Row-Level Security (Thực thi Cô lập Multi-Tenant bằng PostgreSQL Row-Level Security)

> **Category / Danh mục:** Database & SQL Engineering | **Repository:** `vbc-official/sql-row-level-security-rls` | **License:** MIT

- **EN:** Implements defense-in-depth multi-tenant data isolation using PostgreSQL Row-Level Security (RLS) policies, session GUCs, and supporting indexes.
- **VI:** **Thực thi Cô lập Multi-Tenant bằng PostgreSQL Row-Level Security** - Triển khai cô lập dữ liệu multi-tenant theo chiều sâu bằng chính sách PostgreSQL Row-Level Security (RLS), biến phiên GUC và chỉ mục hỗ trợ.

---

## 1. Overview & Core Capabilities / Tổng quan & Chức năng

This bilingual SEO skill equips AI agents and practitioners with a complete, repeatable execution workflow for **Enforcing Multi-Tenant Isolation with PostgreSQL Row-Level Security** (**Thực thi Cô lập Multi-Tenant bằng PostgreSQL Row-Level Security**):
1. **Input Schema Enforcement / Kiểm tra đầu vào:** Validates 4 required input fields before execution begins.
2. **Structured 5-Step Workflow / Quy trình 5 bước chuẩn:** Guides execution from discovery and standards checks through final deliverable generation.
3. **Guardrails & Quality Gate / Kiểm soát chất lượng:** Enforces domain rules, highlights common failure modes, and provides a 4-item verification checklist.

## 2. When to Use & Sample Prompts / Khi nào sử dụng & Câu lệnh mẫu

- Building a shared-database, shared-schema multi-tenant SaaS application where cross-tenant leaks are unacceptable.
- Enforcing fine-grained access control directly in PostgreSQL alongside application authorization.
- Exposing direct SQL or PostgREST/Supabase queries to untrusted or semi-trusted clients.

**Sample Prompts (EN / VI):**
- *"Use `sql-row-level-security-rls` to execute Enforcing Multi-Tenant Isolation with PostgreSQL Row-Level Security for my current project."*
- *"Áp dụng skill `sql-row-level-security-rls` (Thực thi Cô lập Multi-Tenant bằng PostgreSQL Row-Level Security) cho dự án hiện tại và xuất checklist nghiệm thu."*
- *"Generate the required input template and verification checklist for Enforcing Multi-Tenant Isolation with PostgreSQL Row-Level Security."*

## 3. Core Principles & Standards / Nguyên tắc & Tiêu chuẩn

- RLS is a defense-in-depth boundary: even if an application query omits WHERE tenant_id = ..., PostgreSQL enforces isolation.
- Use FORCE ROW LEVEL SECURITY for table owners if the application connects as the owner, or better yet, connect as a non-owner, non-BYPASSRLS role.
- Wrap session GUC lookups in (SELECT current_setting('app.tenant_id', true)::uuid) so the planner caches the initPlan per statement rather than re-evaluating per row.

## 4. Required Inputs / Dữ liệu đầu vào

| Input Field | Requirement & Format |
| :--- | :--- |
| **Tenant Hierarchy** | Single-level tenant_id or multi-level org -> workspace -> user hierarchy. |
| **Database Roles** | App runtime role, migration/owner role, and background job/analytics roles. |
| **Connection Pooling Setup** | Whether PgBouncer transaction pooling is used (requires SET LOCAL). |
| **Performance & Scale** | Table sizes and latency targets for tenant-scoped queries. |

**Sample JSON Payload (`input.json`):**
```json
{
  "Tenant Hierarchy": "<Single-level tenant_id or multi-level org -> wor>",
  "Database Roles": "<App runtime role, migration/owner role, and back>",
  "Connection Pooling Setup": "<Whether PgBouncer transaction pooling is used (r>",
  "Performance & Scale": "<Table sizes and latency targets for tenant-scope>"
}
```

## 5. Step-by-Step Workflow / Quy trình thực hiện từng bước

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

## 6. Rules, Formulas & Guardrails / Quy tắc & Định mức kiểm soát

- PgBouncer Rule: Always use set_config(..., is_local => true) or SET LOCAL inside an explicit transaction; never use session-level SET.
- Fail-Closed Rule: current_setting('app.tenant_id', true) returns NULL when unset; comparing tenant_id = NULL evaluates to UNKNOWN (denies access).
- InitPlan Optimization: (SELECT current_setting('app.tenant_id', true)::uuid) evaluates once per query instead of once per row.

## 7. Common Pitfalls & Verification Checklist / Lỗi thường gặp & Checklist nghiệm thu

### Common Pitfalls to Avoid
- [!] Connecting the application as the postgres superuser or table owner without FORCE ROW LEVEL SECURITY, silently bypassing all RLS policies.
- [!] Using session-level SET app.tenant_id with PgBouncer transaction pooling, leaking tenant context to the next request on that backend.
- [!] Writing RLS policies with slow correlated subqueries across 3-4 tables without supporting indexes, destroying query latency.

### Verification Checklist
- [ ] SQL migration enabling RLS and defining USING / WITH CHECK policies.
- [ ] Role privilege audit confirming runtime role lacks SUPERUSER and BYPASSRLS.
- [ ] Transaction middleware snippet calling set_config(..., true).
- [ ] Automated integration test suite verifying fail-closed and cross-tenant isolation.

## 8. Installation & Repository Layout / Hướng dẫn Cài đặt & Cấu trúc Kho

### Quick Install / Cài đặt nhanh
```bash
git clone https://github.com/vbc-official/sql-row-level-security-rls.git
```

- **Antigravity Plugin:** Copy this repository into `%USERPROFILE%\.gemini\config\plugins\sql-row-level-security-rls` (Windows) or `~/.gemini/config/plugins/sql-row-level-security-rls` (macOS/Linux).
- **Standalone Skill (Antigravity / Claude Code / Codex / Cursor / Gemini CLI):** Copy `skills/sql-row-level-security-rls/` into `.agents/skills/sql-row-level-security-rls` or `.claude/skills/sql-row-level-security-rls`.

### Repository Layout / Cấu trúc tệp
```text
sql-row-level-security-rls/
├── SKILL.md                              # Bilingual EN/VI agent instruction specification
├── skills/sql-row-level-security-rls/SKILL.md         # Plugin-compatible skill path
├── plugin.json                           # Antigravity plugin manifest
├── README.md                             # Bilingual EN/VI user & SEO guide
└── assets/icon.svg
```

## License / Giấy phép

MIT License - Copyright (c) 2026 Vietnam Enterprise Community Development Co., Ltd. (VBC).
