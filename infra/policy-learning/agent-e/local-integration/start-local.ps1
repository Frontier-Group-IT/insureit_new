# Agent E — disposable Windows PowerShell local integration bootstrap.
# Requires Docker Desktop, Git, Node/npm and local PostgreSQL psql client.
# NO production credentials, migrations, deployment, n8n activation or policy writes.
param([string]$Target = "")
Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
function Check-Exit([string]$Name) {
  if ($LASTEXITCODE -ne 0) { throw "$Name failed (exit $LASTEXITCODE); STOP, do not fall back to live Supabase." }
}
$repo = (& git rev-parse --show-toplevel).Trim()
Check-Exit "git root"
if (-not $repo -or -not (Test-Path (Join-Path $repo "infra\policy-learning\agent-e\local-integration\assemble.mjs"))) {
  throw "Run from the Agent E INSUREIT Git checkout."
}
if (-not $Target) {
  $Target = Join-Path $env:TEMP ("insureit-agent-e-" + (Get-Date -Format "yyyyMMdd-HHmmss"))
}
if (Test-Path $Target) { throw "Target already exists. Provide a new empty path." }
& docker info --format "{{.ServerVersion}}" | Out-Null
Check-Exit "Docker Desktop"
& node (Join-Path $repo "infra\policy-learning\agent-e\local-integration\assemble.mjs") $Target
Check-Exit "A/B/C/D/E integration: conflicts must be resolved by owners"
Push-Location $Target
try {
  & npm install --no-audit --no-fund
  Check-Exit "npm install"
  if (-not (Test-Path "supabase\config.toml")) {
    & npx --no-install supabase init
    Check-Exit "Supabase local init"
  }
  & npx --no-install supabase start
  Check-Exit "Supabase local Docker start"
  # Explicit LOCAL reset only. Target is a newly created disposable worktree;
  # never specify --linked, --remote, --db-url or project-ref.
  & npx --no-install supabase db reset --local
  Check-Exit "Supabase schema migrations: LOCAL ONLY"
  & node "infra\policy-learning\agent-e\local-integration\verify-stack.mjs" --write-local-env --install-local-overlay
  Check-Exit "Independent Auth Storage PostgreSQL loopback verification"
  & node "infra\policy-learning\agent-e\local-integration\install-candidates.mjs"
  Check-Exit "Isolated-only authoritative A and D candidate SQL installation"
  Write-Host "ISOLATED STACK VERIFIED. Candidate booking is still DISABLED." -ForegroundColor Green
  Write-Host "Location: $Target"
  Write-Host "Only after original binary, n8n evidence and local Auth profile are independently matched:"
  Write-Host ('  Set-Location -LiteralPath "'+$Target+'"; npm run dev')
  Write-Host "Do NOT enable auto-booking flags or call the booking endpoint until Agent E proof is green."
}
finally { Pop-Location }
