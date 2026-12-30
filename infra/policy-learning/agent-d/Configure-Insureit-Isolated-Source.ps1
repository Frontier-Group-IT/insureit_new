# Configure pinned current original and read-only inactive n8n evidence for the
# local web SERVER *BEFORE* running npm run dev:web. No DB edits, no run.
[CmdletBinding()]
param(
 [Parameter(Mandatory=$true)][ValidateSet('PIR-261202-41FF80','PIR-261202-9A7F7D')]
 [string]$IntakeNumber,
 [Parameter(Mandatory=$true)][string]$PrivateManifest,
 [Parameter(Mandatory=$true)][string]$InactiveN8nExecutionId
)
$ErrorActionPreference='Stop'
Set-StrictMode -Version Latest
$repo=(Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$envFile=Join-Path $repo 'apps\web-portal\.env.local'
$private=(Resolve-Path (Join-Path $repo '.agent-d-disposable\private')).Path
if(-not(Test-Path $envFile)){throw 'Start-Insureit-Isolated.ps1 must succeed first.'}
$text=Get-Content $envFile -Raw
if($text -notmatch '(?m)^NEXT_PUBLIC_SUPABASE_URL=http://127\.0\.0\.1:54321\s*$' -or
  $text -notmatch '(?m)^INSUREIT_AGENT_D_ISOLATED_RUNTIME=local-cli\s*$'){
 throw 'Refusing to configure any nonlocal INSUREIT runtime.'
}
$path=(Resolve-Path $PrivateManifest).Path
if(-not $path.StartsWith($private+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){
 throw 'Original source manifest must be in ignored PRIVATE local workspace.'
}
$m=Get-Content $path -Raw | ConvertFrom-Json
if($m.intakeNumber -ne $IntakeNumber -or
   $m.expectedSha256 -notmatch '^[a-f0-9]{64}$'){
 throw 'Original source SHA and case must be independently verified.'
}
if($InactiveN8nExecutionId -notmatch '^[1-9][0-9]{0,14}$'){
 throw 'Genuine saved inactive n8n execution ID required.'
}
# Read private key ONLY from the caller's secure process environment, never
# from CLI args or GitHub. The generated .env.local is gitignored.
$key=$env:INSUREIT_AGENT_D_N8N_API_KEY
if(-not $key -or $key.Length -lt 20 -or $key.Contains("`n") -or $key.Contains("`r")){
 throw 'Set a read-only n8n API key in this PowerShell process first.'
}
$keyName=if($IntakeNumber.EndsWith('41FF80')){'41FF80'}else{'9A7F7D'}
$entries=@{
 'INSUREIT_AGENT_D_N8N_ORIGIN'='http://127.0.0.1:5678'
 'INSUREIT_AGENT_D_N8N_API_KEY'=$key
 ('INSUREIT_AGENT_D_ORIGINAL_PDF_SHA_'+$keyName)=[string]$m.expectedSha256
 ('INSUREIT_AGENT_D_N8N_EXECUTION_'+$keyName)=$InactiveN8nExecutionId
}
$existing=New-Object 'System.Collections.Generic.List[string]'
foreach($line in (Get-Content $envFile)){
 $candidate=$line.Split('=',2)[0]
 if(-not $entries.ContainsKey($candidate)){$existing.Add($line)}
}
foreach($pair in $entries.GetEnumerator()){
 if($pair.Value -match '[\r\n]'){throw 'Multiline runtime value forbidden.'}
 $existing.Add($pair.Key+'='+$pair.Value)
}
[IO.File]::WriteAllLines($envFile,$existing,[Text.UTF8Encoding]::new($false))
Write-Host 'PASS: local Next.js server now has current source pins and read-only inactive n8n credentials (values redacted).'
Write-Host 'NOW start or restart npm run dev:web. Configure before server starts.'
