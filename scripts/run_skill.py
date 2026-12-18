#!/usr/bin/env python3
"""Python runner and input validator for sql-row-level-security-rls."""

import argparse
import json
import sys
from pathlib import Path
from typing import Any, Dict, List

SKILL_SPEC: Dict[str, Any] = json.loads(r"""{
  "id": "059",
  "slug": "sql-row-level-security-rls",
  "title": "Enforcing Multi-Tenant Isolation with PostgreSQL Row-Level Security",
  "description": "Implements defense-in-depth multi-tenant data isolation using PostgreSQL Row-Level Security (RLS) policies, session GUCs, and supporting indexes.",
  "category": "Database & SQL Engineering",
  "language": "en",
  "nd30Compliant": false,
  "inputsRequired": [
    {
      "field": "Tenant Hierarchy",
      "detail": "Single-level tenant_id or multi-level org -> workspace -> user hierarchy."
    },
    {
      "field": "Database Roles",
      "detail": "App runtime role, migration/owner role, and background job/analytics roles."
    },
    {
      "field": "Connection Pooling Setup",
      "detail": "Whether PgBouncer transaction pooling is used (requires SET LOCAL)."
    },
    {
      "field": "Performance & Scale",
      "detail": "Table sizes and latency targets for tenant-scoped queries."
    }
  ],
  "workflowSteps": [
    {
      "stepTitle": "Separate Migration Owner from Runtime Role",
      "actions": [
        "Ensure the application runtime role does NOT have SUPERUSER or BYPASSRLS privileges.",
        "Enable ALTER TABLE ... ENABLE ROW LEVEL SECURITY (and FORCE ROW LEVEL SECURITY if needed)."
      ]
    },
    {
      "stepTitle": "Write Explicit USING and WITH CHECK Policies",
      "actions": [
        "Define USING (...) for SELECT/UPDATE/DELETE visibility and WITH CHECK (...) for INSERT/UPDATE row validation.",
        "Use current_setting('app.tenant_id', true) with fail-closed behavior (NULL or missing setting returns zero rows)."
      ]
    },
    {
      "stepTitle": "Set Tenant Context Safely with Transaction Pooling",
      "actions": [
        "Execute SELECT set_config('app.tenant_id', $1, true) (is_local = true, equivalent to SET LOCAL) at the start of every transaction.",
        "Verify context is automatically cleared on COMMIT/ROLLBACK so PgBouncer never leaks tenant state across requests."
      ]
    },
    {
      "stepTitle": "Index Policy Columns and Optimize InitPlans",
      "actions": [
        "Create composite indexes with tenant_id as the leading column on every RLS-protected table.",
        "Wrap current_setting(...) inside a scalar subquery (SELECT current_setting(...)) to avoid per-row function evaluation."
      ]
    },
    {
      "stepTitle": "Write Automated Cross-Tenant Penetration Tests",
      "actions": [
        "Test queries as the runtime role with tenant A context attempting to read, update, or insert tenant B rows.",
        "Test with unset app.tenant_id to confirm zero rows are returned (fail-closed)."
      ]
    }
  ],
  "rules": [
    "PgBouncer Rule: Always use set_config(..., is_local => true) or SET LOCAL inside an explicit transaction; never use session-level SET.",
    "Fail-Closed Rule: current_setting('app.tenant_id', true) returns NULL when unset; comparing tenant_id = NULL evaluates to UNKNOWN (denies access).",
    "InitPlan Optimization: (SELECT current_setting('app.tenant_id', true)::uuid) evaluates once per query instead of once per row."
  ],
  "pitfalls": [
    "Connecting the application as the postgres superuser or table owner without FORCE ROW LEVEL SECURITY, silently bypassing all RLS policies.",
    "Using session-level SET app.tenant_id with PgBouncer transaction pooling, leaking tenant context to the next request on that backend.",
    "Writing RLS policies with slow correlated subqueries across 3-4 tables without supporting indexes, destroying query latency."
  ],
  "checklist": [
    "SQL migration enabling RLS and defining USING / WITH CHECK policies.",
    "Role privilege audit confirming runtime role lacks SUPERUSER and BYPASSRLS.",
    "Transaction middleware snippet calling set_config(..., true).",
    "Automated integration test suite verifying fail-closed and cross-tenant isolation."
  ]
}""")


def build_template() -> Dict[str, str]:
    """Create starter JSON keyed by every required field."""
    return {item["field"]: "" for item in SKILL_SPEC["inputsRequired"]}


def validate_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Validate input JSON against required fields."""
    missing: List[str] = []
    present: List[str] = []
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        val = payload.get(field)
        if val is None or (isinstance(val, str) and not val.strip()):
            missing.append(field)
        else:
            present.append(field)
    total = len(SKILL_SPEC["inputsRequired"])
    score = round((len(present) / total) * 100, 1) if total else 100.0
    return {
        "skill": SKILL_SPEC["slug"],
        "ready": len(missing) == 0,
        "readinessPercent": score,
        "presentFields": present,
        "missingFields": missing,
    }


def render_runbook(payload: Dict[str, Any]) -> str:
    """Render structured Markdown runbook from supplied inputs."""
    lines = [
        f"# Runbook: [{SKILL_SPEC['id']}] {SKILL_SPEC['title']}",
        f"- Category: {SKILL_SPEC['category']}",
        "",
        "## Provided Inputs",
    ]
    for item in SKILL_SPEC["inputsRequired"]:
        field = item["field"]
        lines.append(f"- **{field}**: {payload.get(field, '<missing>')}")
    lines.append("")
    lines.append("## Workflow Steps")
    for idx, step in enumerate(SKILL_SPEC["workflowSteps"], start=1):
        lines.append(f"{idx}. **{step['stepTitle']}**")
        for act in step["actions"]:
            lines.append(f"   - {act}")
    lines.append("")
    lines.append("## Checklist")
    for chk in SKILL_SPEC["checklist"]:
        lines.append(f"- [ ] {chk}")
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description=f"Runner for {SKILL_SPEC['slug']}")
    parser.add_argument("--info", action="store_true")
    parser.add_argument("--checklist", action="store_true")
    parser.add_argument("--template", metavar="FILE")
    parser.add_argument("--validate", metavar="FILE")
    parser.add_argument("--runbook", metavar="FILE")
    args = parser.parse_args()

    if args.template:
        out_path = Path(args.template)
        out_path.write_text(json.dumps(build_template(), indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Wrote starter input template to {out_path}")
        return 0
    if args.validate:
        data = json.loads(Path(args.validate).read_text(encoding="utf-8"))
        report = validate_payload(data)
        print(json.dumps(report, indent=2, ensure_ascii=False))
        return 0 if report["ready"] else 2
    if args.runbook:
        data = json.loads(Path(args.runbook).read_text(encoding="utf-8"))
        print(render_runbook(data))
        return 0
    if args.checklist:
        for idx, chk in enumerate(SKILL_SPEC["checklist"], start=1):
            print(f"{idx}. [ ] {chk}")
        return 0

    print(json.dumps({
        "id": SKILL_SPEC["id"],
        "slug": SKILL_SPEC["slug"],
        "title": SKILL_SPEC["title"],
        "category": SKILL_SPEC["category"],
        "requiredInputCount": len(SKILL_SPEC["inputsRequired"]),
        "workflowStepCount": len(SKILL_SPEC["workflowSteps"]),
    }, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
