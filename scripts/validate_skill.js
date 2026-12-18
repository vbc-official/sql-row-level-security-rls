#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const SKILL_SPEC = {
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
};

function buildTemplate() {
  const tpl = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    tpl[item.field] = "";
  }
  return tpl;
}

function validateInput(payload) {
  const present = [];
  const missing = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const val = payload[item.field];
    if (val === undefined || val === null || String(val).trim() === "") missing.push(item.field);
    else present.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const score = total > 0 ? Math.round((present.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missing.length === 0, readinessPercent: score, presentFields: present, missingFields: missing };
}

function main() {
  const args = process.argv.slice(2);
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const target = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(target, JSON.stringify(buildTemplate(), null, 2) + "\n", "utf8");
    console.log("Created template:", target);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const result = validateInput(JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")));
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  if (args.includes("--checklist")) {
    SKILL_SPEC.checklist.forEach((item, i) => console.log(`${i + 1}. [ ] ${item}`));
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    requiredFields: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (require.main === module) {
  main();
}

module.exports = { SKILL_SPEC, buildTemplate, validateInput };
