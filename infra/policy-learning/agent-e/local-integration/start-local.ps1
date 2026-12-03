# Agent E — safe local A/B/C/D/E INTEGRATION using Agent D's reviewed
# Windows Docker Supabase Auth/Storage/PostgreSQL/operator bootstrap.
# One NEW Git worktree, no production credentials, no remote DB or deployment.
param([string]$Target = "")
Set-StrictMode -Version Latest
$ErrorActionPreference="Stop"
function Check([string]$Name) {
 if($LASTEXITCODE -ne 0){throw "$Name failed: $LASTEXITCODE. Never substitute either live database."}
}
$root=(& git rev-parse --show-toplevel).Trim()
Check "INSUREIT Git checkout"
if(-not (Test-Path (Join-Path $root "infra\policy-learning\agent-e\local-integration\assemble.mjs"))){
 throw "Run inside the Agent E INSUREIT checkout."
}
if(-not $Target){$Target=Join-Path $env:TEMP ("insureit-agent-e-"+(Get-Date -Format "yyyyMMdd-HHmmss"))}
if(Test-Path $Target){throw "Use a NEW empty target path."}
& docker info --format "{{.ServerVersion}}" | Out-Null
Check "Docker engine"
& node (Join-Path $root "infra\policy-learning\agent-e\local-integration\assemble.mjs") $Target
Check "A/B/C/D/E exact source integration"
Push-Location $Target
try{
 & npm install --no-audit --no-fund
 Check "Integrated Next.js and Supabase CLI dependencies"
 $dBootstrap=Join-Path $Target "infra\policy-learning\agent-d\Start-Insureit-Isolated.ps1"
 if(-not (Test-Path $dBootstrap)){throw "Latest D genuine local Auth/Storage/PG bootstrap missing."}
 # D installs the full real migrations, instance-nonce SQL, D atomic Non-Motor,
 # local Auth IT operator and local service credentials. NOT the live projects.
 & powershell -NoProfile -ExecutionPolicy Bypass -File $dBootstrap -NoWeb
 Check "Agent D disposable Auth Storage PostgreSQL bootstrap"
 & node "infra\policy-learning\agent-e\local-integration\verify-stack.mjs"
 Check "Independent Agent E local DB nonce and Auth/Storage origin"
 & node "infra\policy-learning\agent-e\local-integration\install-candidates.mjs"
 Check "Actual unified A Motor and D protected UIIC SQL"
 Write-Host "LOCAL A+B+C+D+E sources + Auth + Storage + Postgres + candidate SQL verified." -ForegroundColor Green
 Write-Host "No real PDFs or customer/partner identity have been imported; NO BOOKING." -ForegroundColor Yellow
 Write-Host ("Start the real Next app only after source proof: Set-Location -LiteralPath '"+$Target+"'; npm run dev:web")
}finally{Pop-Location}
