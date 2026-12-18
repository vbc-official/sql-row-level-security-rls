<#
.SYNOPSIS
PowerShell runner for standalone skill repository sql-row-level-security-rls.
#>
[CmdletBinding()]
param(
    [ValidateSet('Info', 'Checklist', 'Template', 'Validate', 'InstallLocal')]
    [string]$Mode = 'Info',
    [string]$Path = '',
    [string]$TargetDir = '.agents/skills/sql-row-level-security-rls'
)

$ErrorActionPreference = 'Stop'
$SkillId = '059'
$SkillSlug = 'sql-row-level-security-rls'
$RepoUrl = 'https://github.com/vbc-official/sql-row-level-security-rls.git'

$RequiredInputs = @(
    @{ Field = 'Tenant Hierarchy'; Detail = 'Single-level tenant_id or multi-level org -> workspace -> user hierarchy.' },
    @{ Field = 'Database Roles'; Detail = 'App runtime role, migration/owner role, and background job/analytics roles.' },
    @{ Field = 'Connection Pooling Setup'; Detail = 'Whether PgBouncer transaction pooling is used (requires SET LOCAL).' },
    @{ Field = 'Performance & Scale'; Detail = 'Table sizes and latency targets for tenant-scoped queries.' }
)
$Checklist = @(
    'SQL migration enabling RLS and defining USING / WITH CHECK policies.',
    'Role privilege audit confirming runtime role lacks SUPERUSER and BYPASSRLS.',
    'Transaction middleware snippet calling set_config(..., true).',
    'Automated integration test suite verifying fail-closed and cross-tenant isolation.'
)

switch ($Mode) {
    'Info' {
        [PSCustomObject]@{
            Id = $SkillId
            Slug = $SkillSlug
            Title = 'Enforcing Multi-Tenant Isolation with PostgreSQL Row-Level Security'
            Category = 'Database & SQL Engineering'
            RequiredInputs = $RequiredInputs.Count
            ChecklistItems = $Checklist.Count
            CloneCommand = "git clone $RepoUrl $TargetDir"
        } | Format-List
    }
    'Checklist' {
        for ($i = 0; $i -lt $Checklist.Count; $i++) {
            Write-Output ("{0}. [ ] {1}" -f ($i + 1), $Checklist[$i])
        }
    }
    'Template' {
        $outPath = if ($Path) { $Path } else { "$SkillSlug-input.json" }
        $tpl = [ordered]@{}
        foreach ($item in $RequiredInputs) { $tpl[$item.Field] = '' }
        $tpl | ConvertTo-Json -Depth 4 | Set-Content -Path $outPath -Encoding UTF8
        Write-Output "Created template at $outPath"
    }
    'Validate' {
        if (-not $Path -or -not (Test-Path $Path)) { throw "Provide an existing JSON file via -Path." }
        $payload = Get-Content -Path $Path -Raw -Encoding UTF8 | ConvertFrom-Json
        $missing = @()
        $present = @()
        foreach ($item in $RequiredInputs) {
            $f = $item.Field
            $val = $payload.$f
            if ($null -eq $val -or [string]::IsNullOrWhiteSpace([string]$val)) { $missing += $f } else { $present += $f }
        }
        [PSCustomObject]@{ Skill = $SkillSlug; Ready = ($missing.Count -eq 0); Present = $present; Missing = $missing } | ConvertTo-Json -Depth 4
        if ($missing.Count -gt 0) { exit 2 }
    }
    'InstallLocal' {
        git clone $RepoUrl $TargetDir
    }
}
