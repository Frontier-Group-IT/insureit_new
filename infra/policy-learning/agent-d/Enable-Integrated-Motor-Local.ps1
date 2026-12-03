# NONPRODUCTION ONLY: install A's authoritative consolidated Motor finalizer
# then Agent D's source-bound UIIC atomic wrapper. NEVER run against live DB.
[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$repo=(Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$container='supabase_db_insureit-agent-d-disposable'
$names=(& docker ps --filter "name=^/$container$" --format '{{.Names}}' | Out-String).Trim()
if($names -ne $container){throw 'Exact disposable local PostgreSQL container not running.'}
$envFile=Join-Path $repo 'apps\web-portal\.env.local'
if(-not (Test-Path $envFile)){throw 'Missing generated isolated local web environment.'}
$content=Get-Content $envFile -Raw
if($content -notmatch '(?m)^NEXT_PUBLIC_SUPABASE_URL=http://127\.0\.0\.1:54321\s*$' -or
   $content -notmatch '(?m)^INSUREIT_AGENT_D_ISOLATED_RUNTIME=local-cli\s*$'){
 throw 'Refusing nonisolated backend.'
}
$files=@(
 (Join-Path $repo 'infra\policy-learning\candidates\agent-a-iffco-tata-unified-motor-finalizer.sql'),
 (Join-Path $repo 'infra\policy-learning\agent-d\uiic-protected-source-finalizer-candidate.sql')
)
foreach($file in $files){
 if(-not(Test-Path $file)){throw "Missing pinned candidate: $file"}
 Get-Content -LiteralPath $file -Raw |
  & docker exec -i $container psql -X -U postgres -d postgres -v ON_ERROR_STOP=1 -f - | Out-Null
 if($LASTEXITCODE -ne 0){throw "LOCAL candidate failed; no further SQL will run."}
}
Write-Host 'Local unified A Motor finalizer + source-bound D UIIC protected wrapper installed.'
Write-Host 'No original current PDF was certified, no policy booked, no external DB touched.'
