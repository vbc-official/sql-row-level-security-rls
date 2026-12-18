import fs from "node:fs";
import path from "node:path";

export interface SkillInputSpec {
  field: string;
  detail: string;
}

export interface WorkflowStepSpec {
  stepTitle: string;
  actions: string[];
}

export interface SkillSpecification {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  language: string;
  inputsRequired: SkillInputSpec[];
  workflowSteps: WorkflowStepSpec[];
  rules: string[];
  pitfalls: string[];
  checklist: string[];
}

export interface ValidationSummary {
  slug: string;
  ready: boolean;
  readinessPercent: number;
  presentFields: string[];
  missingFields: string[];
}

export const SKILL_SPEC: SkillSpecification = {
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

export function createInputTemplate(): Record<string, string> {
  const template: Record<string, string> = {};
  for (const item of SKILL_SPEC.inputsRequired) {
    template[item.field] = "";
  }
  return template;
}

export function validateSkillInput(payload: Record<string, unknown>): ValidationSummary {
  const presentFields: string[] = [];
  const missingFields: string[] = [];
  for (const item of SKILL_SPEC.inputsRequired) {
    const raw = payload[item.field];
    const hasValue = raw !== undefined && raw !== null && String(raw).trim().length > 0;
    if (hasValue) presentFields.push(item.field);
    else missingFields.push(item.field);
  }
  const total = SKILL_SPEC.inputsRequired.length;
  const readinessPercent = total > 0 ? Math.round((presentFields.length / total) * 1000) / 10 : 100;
  return { slug: SKILL_SPEC.slug, ready: missingFields.length === 0, readinessPercent, presentFields, missingFields };
}

function runCli(): void {
  const args = process.argv.slice(2);
  if (args.includes("--checklist")) {
    console.log(SKILL_SPEC.checklist.map((item, idx) => `${idx + 1}. [ ] ${item}`).join("\n"));
    return;
  }
  const tplIdx = args.indexOf("--template");
  if (tplIdx !== -1 && args[tplIdx + 1]) {
    const outPath = path.resolve(args[tplIdx + 1]);
    fs.writeFileSync(outPath, JSON.stringify(createInputTemplate(), null, 2) + "\n", "utf8");
    console.log("Wrote template:", outPath);
    return;
  }
  const valIdx = args.indexOf("--validate");
  if (valIdx !== -1 && args[valIdx + 1]) {
    const parsed = JSON.parse(fs.readFileSync(path.resolve(args[valIdx + 1]), "utf8")) as Record<string, unknown>;
    const result = validateSkillInput(parsed);
    console.log(JSON.stringify(result, null, 2));
    if (!result.ready) process.exitCode = 2;
    return;
  }
  console.log(JSON.stringify({
    id: SKILL_SPEC.id,
    slug: SKILL_SPEC.slug,
    title: SKILL_SPEC.title,
    category: SKILL_SPEC.category,
    inputs: SKILL_SPEC.inputsRequired.map((x) => x.field),
  }, null, 2));
}

if (process.argv[1] && process.argv[1].endsWith("skill_runner.ts")) {
  runCli();
}
