#!/usr/bin/env bash
set -euo pipefail

SKILL_ID="059"
SKILL_SLUG="sql-row-level-security-rls"
REPO_URL="https://github.com/vbc-official/sql-row-level-security-rls.git"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

show_help() {
  cat <<EOF
Usage: bash scripts/quickstart.sh [--info | --inputs | --checklist | --template FILE | --validate FILE | --install DIR]
Skill: [${SKILL_ID}] ${SKILL_SLUG}
EOF
}

show_info() {
  printf 'Skill ID: %s\n' "${SKILL_ID}"
  printf 'Slug:     %s\n' "${SKILL_SLUG}"
  printf 'Repo:     %s\n' "${REPO_URL}"
}

show_inputs() {
  printf 'Required inputs for %s:\n' "${SKILL_SLUG}"
  printf '  - %s: %s\n' "Tenant Hierarchy" "Single-level tenant_id or multi-level org -> workspace -> user hierarchy."
  printf '  - %s: %s\n' "Database Roles" "App runtime role, migration/owner role, and background job/analytics roles."
  printf '  - %s: %s\n' "Connection Pooling Setup" "Whether PgBouncer transaction pooling is used (requires SET LOCAL)."
  printf '  - %s: %s\n' "Performance & Scale" "Table sizes and latency targets for tenant-scoped queries."
}

show_checklist() {
  printf 'Verification checklist for %s:\n' "${SKILL_SLUG}"
  printf '%s\n' "1. [ ] SQL migration enabling RLS and defining USING / WITH CHECK policies."
  printf '%s\n' "2. [ ] Role privilege audit confirming runtime role lacks SUPERUSER and BYPASSRLS."
  printf '%s\n' "3. [ ] Transaction middleware snippet calling set_config(..., true)."
  printf '%s\n' "4. [ ] Automated integration test suite verifying fail-closed and cross-tenant isolation."
}

MODE="${1:---info}"
case "${MODE}" in
  --help|-h) show_help ;;
  --info) show_info ;;
  --inputs) show_inputs ;;
  --checklist) show_checklist ;;
  --playbook)
    printf 'Workflow Playbook for %s:\n' "${SKILL_SLUG}"
  printf '%s\n' "1. Separate Migration Owner from Runtime Role"
  printf '   - %s\n' "Ensure the application runtime role does NOT have SUPERUSER or BYPASSRLS privileges."
  printf '   - %s\n' "Enable ALTER TABLE ... ENABLE ROW LEVEL SECURITY (and FORCE ROW LEVEL SECURITY if needed)."
  printf '%s\n' "2. Write Explicit USING and WITH CHECK Policies"
  printf '   - %s\n' "Define USING (...) for SELECT/UPDATE/DELETE visibility and WITH CHECK (...) for INSERT/UPDATE row validation."
  printf '   - %s\n' "Use current_setting('app.tenant_id', true) with fail-closed behavior (NULL or missing setting returns zero rows)."
  printf '%s\n' "3. Set Tenant Context Safely with Transaction Pooling"
  printf '   - %s\n' "Execute SELECT set_config('app.tenant_id', $1, true) (is_local = true, equivalent to SET LOCAL) at the start of every transaction."
  printf '   - %s\n' "Verify context is automatically cleared on COMMIT/ROLLBACK so PgBouncer never leaks tenant state across requests."
  printf '%s\n' "4. Index Policy Columns and Optimize InitPlans"
  printf '   - %s\n' "Create composite indexes with tenant_id as the leading column on every RLS-protected table."
  printf '   - %s\n' "Wrap current_setting(...) inside a scalar subquery (SELECT current_setting(...)) to avoid per-row function evaluation."
  printf '%s\n' "5. Write Automated Cross-Tenant Penetration Tests"
  printf '   - %s\n' "Test queries as the runtime role with tenant A context attempting to read, update, or insert tenant B rows."
  printf '   - %s\n' "Test with unset app.tenant_id to confirm zero rows are returned (fail-closed)."
    printf '\nRules & Guardrails:\n'
  printf '  * %s\n' "PgBouncer Rule: Always use set_config(..., is_local => true) or SET LOCAL inside an explicit transaction; never use session-level SET."
  printf '  * %s\n' "Fail-Closed Rule: current_setting('app.tenant_id', true) returns NULL when unset; comparing tenant_id = NULL evaluates to UNKNOWN (denies access)."
  printf '  * %s\n' "InitPlan Optimization: (SELECT current_setting('app.tenant_id', true)::uuid) evaluates once per query instead of once per row."
    ;;
  --template)
    OUT_FILE="${2:-input-template.json}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --template "${OUT_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --template "${OUT_FILE}"; fi
    ;;
  --validate)
    IN_FILE="${2:?Missing input JSON file path}"
    if command -v python >/dev/null 2>&1; then python "${SCRIPT_DIR}/run_skill.py" --validate "${IN_FILE}"; else node "${SCRIPT_DIR}/validate_skill.js" --validate "${IN_FILE}"; fi
    ;;
  --install)
    TARGET_DIR="${2:-.agents/skills/${SKILL_SLUG}}"
    git clone "${REPO_URL}" "${TARGET_DIR}"
    ;;
  *)
    show_help
    exit 1
    ;;
esac
