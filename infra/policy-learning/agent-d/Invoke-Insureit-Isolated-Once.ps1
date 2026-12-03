# Run ONE authenticated original PDF attempt against ONLY 127.0.0.1
# First run Start-Insureit-Isolated.ps1 -NoWeb and launch npm run dev:web.
# This script never executes active n8n workflows or touches remote projects.
[CmdletBinding()]
param(
 [Parameter(Mandatory=$true)]
 [ValidateSet('PIR-261202-41FF80','PIR-261202-9A7F7D')]
 [string]$IntakeNumber,
 [Parameter(Mandatory=$true)] [string]$PrivateManifest,
 [Parameter(Mandatory=$true)] [string]$InactiveN8nExecutionId
)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$repo=(Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$envFile=Join-Path $repo 'apps\web-portal\.env.local'
if(-not (Test-Path $envFile)){throw 'Run isolated bootstrap first.'}
foreach($line in [IO.File]::ReadAllLines($envFile)){
 if($line -match '^([A-Z][A-Z0-9_]*)=(.*)$'){
  [Environment]::SetEnvironmentVariable($Matches[1],$Matches[2],'Process')
 }
}
if($env:NEXT_PUBLIC_SUPABASE_URL -ne 'http://127.0.0.1:54321' -or
   $env:INSUREIT_AGENT_D_ISOLATED_RUNTIME -ne 'local-cli'){
 throw 'Production or nonlocal Supabase is forbidden.'
}
$env:INSUREIT_AGENT_D_N8N_ORIGIN='http://127.0.0.1:5678'
if($InactiveN8nExecutionId -notmatch '^[1-9][0-9]{0,14}$'){
 throw 'Only saved numeric inactive original-binary execution IDs are accepted.'
}
if($IntakeNumber -eq 'PIR-261202-41FF80'){
 $env:INSUREIT_AGENT_D_N8N_EXECUTION_41FF80=$InactiveN8nExecutionId
}else{
 $env:INSUREIT_AGENT_D_N8N_EXECUTION_9A7F7D=$InactiveN8nExecutionId
}
$manifest=(Resolve-Path $PrivateManifest).Path
$private=(Resolve-Path (Join-Path $repo '.agent-d-disposable\private')).Path
if(-not $manifest.StartsWith($private+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){
 throw 'Manifest must be under disposable PRIVATE folder.'
}
$m=Get-Content $manifest -Raw | ConvertFrom-Json
if($m.intakeNumber -ne $IntakeNumber -or
 $m.expectedSha256 -notmatch '^[a-f0-9]{64}$'){
 throw 'Exact intake and independently authenticated original SHA missing.'
}
if($IntakeNumber -eq 'PIR-261202-41FF80'){
 $env:INSUREIT_AGENT_D_ORIGINAL_PDF_SHA_41FF80=$m.expectedSha256
}else{
 $env:INSUREIT_AGENT_D_ORIGINAL_PDF_SHA_9A7F7D=$m.expectedSha256
}
if(-not $env:INSUREIT_AGENT_D_N8N_API_KEY){
 throw 'Set INSUREIT_AGENT_D_N8N_API_KEY in the current private process session only; never commit it.'
}
# Guaranteed independent SHA, local source registry and private object parity.
Push-Location $repo
try{
 & node (Join-Path $PSScriptRoot 'stage-local-original.mjs') $manifest
 if($LASTEXITCODE -ne 0){throw 'Source staging failed; no booking attempt.'}
 $url='http://127.0.0.1:3000/api/internal/ai-policy-onboarding/agent-d-nonmotor-isolated'
 $headers=@{'X-INSUREIT-AGENT-D-ISOLATED-TOKEN'=$env:INSUREIT_AGENT_D_ISOLATED_RUN_TOKEN}
 $body=@{intakeNumber=$IntakeNumber} | ConvertTo-Json -Compress
 try{
  $result=Invoke-RestMethod -Method Post -Uri $url -Headers $headers -ContentType 'application/json' -Body $body -TimeoutSec 120
 }catch{
  throw 'Isolated endpoint rejected or unavailable; inspect structured reason in local response, not a booking.'
 }
 if($result.ok -ne $true -or $result.policyId -notmatch '^[a-f0-9-]{36}$'){
  throw 'No successful authenticated booking confirmation; investigate current source, customer or queue hold.'
 }
 & node (Join-Path $PSScriptRoot 'verify-local-canonical.mjs') $result.policyId $IntakeNumber
 if($LASTEXITCODE -ne 0){throw 'Canonical persistence audit FAILED: do not retry; reconcile transaction.'}
 Write-Host 'PASS: one genuine authenticated original-binary source to canonical policy, finance, document, insured and terminal ledger on ISOLATED local Supabase.'
}finally{Pop-Location}
