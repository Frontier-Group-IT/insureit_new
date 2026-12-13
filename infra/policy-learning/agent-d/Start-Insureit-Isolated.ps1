# Agent D Windows disposable Supabase CLI + Auth + Storage + web bootstrap.
# ONE COMMAND from cloned repo: powershell -ExecutionPolicy Bypass -File .\infra\policy-learning\agent-d\Start-Insureit-Isolated.ps1
# Never performs supabase link, remote migrations, deployment, or live n8n edits.
[CmdletBinding()]
param(
 [switch]$ResetDisposable,
 [string]$PrivateSnapshotSql = "",
 [switch]$NoWeb
)
$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest
$repo = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$local = Join-Path $repo '.agent-d-disposable'
$work = Join-Path $local 'workspace'
$project = Join-Path $work 'supabase'
$expectedConfig = Join-Path $project 'config.toml'
if (-not (Test-Path (Join-Path $repo 'package-lock.json'))) { throw 'Run only inside INSUREIT repository.' }
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Docker Desktop required.' }
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { throw 'Node.js required.' }
if (-not (Test-Path (Join-Path $repo 'node_modules\.bin\supabase.cmd'))) {
 throw 'Run npm ci in repository first to install the pinned Supabase CLI; do not install globally.' }
& docker info --format '{{.ServerVersion}}' | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Docker Desktop engine is not running.' }
foreach ($port in 54321,54322,54323,54324) {
 $occupied = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
 if ($occupied -and -not (Test-Path $expectedConfig)) {
  throw "Local port $port in use; refusing to attach to an unknown Supabase instance."
 }
}
New-Item -ItemType Directory -Force -Path $project,(Join-Path $local 'private') | Out-Null
if (-not (Test-Path $expectedConfig)) {
 $config = @'
project_id = "insureit-agent-d-disposable"
[api]
enabled = true
port = 54321
schemas = ["public","graphql_public"]
extra_search_path = ["public","extensions"]
max_rows = 1000
[db]
port = 54322
shadow_port = 54320
major_version = 17
[studio]
enabled = true
port = 54323
[auth]
enabled = true
site_url = "http://127.0.0.1:3000"
additional_redirect_urls = ["http://127.0.0.1:3000"]
enable_signup = false
[storage]
enabled = true
file_size_limit = "30MiB"
[inbucket]
enabled = true
port = 54324
'@
 Set-Content -LiteralPath $expectedConfig -Value $config -Encoding UTF8
}
$sourceMigrations = Join-Path $repo 'supabase\migrations'
$targetMigrations = Join-Path $project 'migrations'
if (-not (Test-Path $targetMigrations)) {
 New-Item -ItemType Directory -Force $targetMigrations | Out-Null
 Copy-Item (Join-Path $sourceMigrations '*.sql') $targetMigrations -ErrorAction Stop
}
& node (Join-Path $PSScriptRoot 'Prepare-Local-Supabase-Migrations.mjs')
if($LASTEXITCODE -ne 0){throw 'Historical local migration preparation failed; no database started.'}
if ($ResetDisposable) {
 Write-Warning 'Resetting only the locally named disposable Supabase CLI database; never a remote target.'
}
Push-Location $work
try {
 $cli = Join-Path $repo 'node_modules\.bin\supabase.cmd'
 # NO --linked, --remote, --db-url, or project ref is ever allowed here.
 & $cli start
 if ($LASTEXITCODE -ne 0) { throw 'Supabase local start or committed schema migrations failed. Check migration errors; do not substitute a fixture schema.' }
 if ($ResetDisposable) {
   & $cli db reset --local --no-seed
   if ($LASTEXITCODE -ne 0) { throw 'Isolated full-schema db reset failed.' }
 }
 $status = (& $cli status -o env | Out-String)
 if ($LASTEXITCODE -ne 0) { throw 'Cannot read local Supabase status.' }
} finally { Pop-Location }
$vars = @{}
foreach($line in ($status -split "[\r\n]+")) {
 if ($line -match '^([A-Z_]+)=(.*)$') {
  $value=$Matches[2].Trim()
  if($value.StartsWith('"')){$value=$value.Trim('"')}
  $vars[$Matches[1]]=$value
 }
}
$api = $vars['API_URL']
if ($api -ne 'http://127.0.0.1:54321') { throw 'Local Supabase URL does not equal approved loopback endpoint.' }
$anon = $vars['ANON_KEY']; if(-not $anon){$anon=$vars['PUBLISHABLE_KEY']}
$service = $vars['SERVICE_ROLE_KEY']; if(-not $service){$service=$vars['SECRET_KEY']}
if (-not $anon -or -not $service) { throw 'Local anon/service credentials missing from CLI status.' }
$dbUrl = $vars['DB_URL']
if (-not $dbUrl) { $dbUrl = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres' }
$parsed = [uri]$dbUrl
if ($parsed.Host -notin @('127.0.0.1','localhost') -or $parsed.Port -ne 54322) {
 throw 'Refusing nonloopback PostgreSQL DSN.'
}
# Use psql INSIDE the disposable Docker container; no Windows PostgreSQL install.
$dbContainer='supabase_db_insureit-agent-d-disposable'
$named = (& docker ps --filter "name=^/$dbContainer$" --format '{{.Names}}' | Out-String).Trim()
if ($named -ne $dbContainer) { throw 'Exact disposable Supabase PostgreSQL container missing.' }
$nonceFile=Join-Path $local 'private\instance-nonce.txt'
if(Test-Path $nonceFile){$nonce=(Get-Content $nonceFile -Raw).Trim()}
else{$nonce=[guid]::NewGuid().ToString();Set-Content $nonceFile $nonce -NoNewline}
if ($nonce -notmatch '^[0-9a-f]{8}-[0-9a-f-]{27}$') { throw 'Instance nonce invalid.' }
Get-Content -LiteralPath (Join-Path $PSScriptRoot 'local-isolated-attestation.sql') -Raw |
  & docker exec -i $dbContainer psql -X -U postgres -d postgres -v ON_ERROR_STOP=1 -v "nonce=$nonce" -f - | Out-Null
if($LASTEXITCODE -ne 0){throw 'Local DB nonce attestation bootstrap failed.'}
# Apply Agent D candidate SQL ONLY inside the exact named disposable container.
# The repo's full canonical migrations have already been applied by Supabase CLI.
Get-Content -LiteralPath (Join-Path $PSScriptRoot 'atomic-nonmotor-candidate.sql') -Raw |
  & docker exec -i $dbContainer psql -X -U postgres -d postgres -v ON_ERROR_STOP=1 -f - | Out-Null
if($LASTEXITCODE -ne 0){throw 'Isolated Non-Motor canonical SQL install failed.'}
if($PrivateSnapshotSql){
 $snapshot=(Resolve-Path $PrivateSnapshotSql).Path
 if(-not $snapshot.StartsWith((Join-Path $local 'private')+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){
  throw 'Approved minimal local snapshot must be staged under .agent-d-disposable/private/ (never committed).'
 }
 Get-Content -LiteralPath $snapshot -Raw |
   & docker exec -i $dbContainer psql -X -U postgres -d postgres -v ON_ERROR_STOP=1 -f - | Out-Null
 if($LASTEXITCODE -ne 0){throw 'Isolated schema snapshot import failed; no live database was touched.'}
}
# Strict LOCAL grant parity with verified production profile grants. The isolated
# schema has been rebuilt inside the exact named disposable Docker container.
# Do not disable RLS or the primary-admin role guard, and never grant client roles.
$grantProbeSql = "select has_schema_privilege('service_role','public','USAGE')::text||'|'||has_table_privilege('service_role','public.profiles','SELECT')::text||'|'||has_table_privilege('service_role','public.profiles','INSERT')::text||'|'||has_table_privilege('service_role','public.profiles','UPDATE')::text"
$grants = (& docker exec $dbContainer psql -X -U postgres -d postgres -At -v ON_ERROR_STOP=1 -c $grantProbeSql | Out-String).Trim()
if ($LASTEXITCODE -ne 0) { throw 'Cannot inspect isolated service_role profile privileges.' }
if ($grants -ne 'true|true|true|true' -and $grants -ne 't|t|t|t') {
  & docker exec $dbContainer psql -X -U postgres -d postgres -v ON_ERROR_STOP=1 -c 'GRANT USAGE ON SCHEMA public TO service_role; GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO service_role;' | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Isolated service_role profile grant parity failed.' }
  $grants = (& docker exec $dbContainer psql -X -U postgres -d postgres -At -v ON_ERROR_STOP=1 -c $grantProbeSql | Out-String).Trim()
  if ($LASTEXITCODE -ne 0 -or ($grants -ne 'true|true|true|true' -and $grants -ne 't|t|t|t')) { throw 'Isolated profile grant parity not verified.' }
  Write-Host 'Restored isolated-only minimal service_role profile privileges.'
}

$rng=[Security.Cryptography.RandomNumberGenerator]::Create()
try {
 $tokenBytes=New-Object byte[] 48; $rng.GetBytes($tokenBytes)
 $passwordBytes=New-Object byte[] 36; $rng.GetBytes($passwordBytes)
 $runToken=[Convert]::ToBase64String($tokenBytes)
 $operatorPassword=[Convert]::ToBase64String($passwordBytes)
} finally { $rng.Dispose() }
$localEnv=Join-Path $repo 'apps\web-portal\.env.local'
if(Test-Path $localEnv){throw 'Existing web .env.local found. Refusing to overwrite possibly live credentials; back it up manually before running.'}
$lines=@(
 'NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321',
 "NEXT_PUBLIC_SUPABASE_ANON_KEY=$anon",
 "SUPABASE_SERVICE_ROLE_KEY=$service",
 'INSUREIT_AGENT_D_ISOLATED_RUNTIME=local-cli',
 'INSUREIT_AGENT_D_LOCAL_RUNTIME_APPROVED=isolated-loopback-only',
 "INSUREIT_AGENT_D_LOCAL_INSTANCE_NONCE=$nonce",
 'INSUREIT_AGENT_D_NONMOTOR_CANDIDATE=enabled-in-isolated-test',
 'INSUREIT_AI_AUTO_BOOKING_ENABLED=true',
 'INSUREIT_AI_AUTO_BOOKING_OPERATOR_EMAIL=agent-d-isolated@insureit.local',
 "INSUREIT_AI_AUTO_BOOKING_OPERATOR_PASSWORD=$operatorPassword",
 "INSUREIT_AGENT_D_ISOLATED_RUN_TOKEN=$runToken",
 'INSUREIT_AGENT_D_N8N_ORIGIN=http://127.0.0.1:5678'
)
# Never append fake PDF SHA, n8n ID, source/master/customer claims.
Set-Content -LiteralPath $localEnv -Value $lines -Encoding UTF8
$env:NEXT_PUBLIC_SUPABASE_URL=$api
$env:NEXT_PUBLIC_SUPABASE_ANON_KEY=$anon
$env:SUPABASE_SERVICE_ROLE_KEY=$service
$env:INSUREIT_AGENT_D_LOCAL_INSTANCE_NONCE=$nonce
$env:INSUREIT_AGENT_D_OPERATOR_EMAIL='agent-d-isolated@insureit.local'
$env:INSUREIT_AGENT_D_OPERATOR_PASSWORD=$operatorPassword
& node (Join-Path $PSScriptRoot 'seed-local-operator.mjs')
if($LASTEXITCODE -ne 0){ throw 'Local operator Auth/profile provisioning failed; resolve schema/role mismatch before running booking.' }
Write-Host 'Isolated local Supabase PostgreSQL/Auth/Storage started and DB nonce attested.'
Write-Host 'Web operator is local only. No original PDFs, customer identities, or n8n evidence were fabricated.'
Write-Host 'Put authorized real PDFs and minimized current-source snapshots only under .agent-d-disposable/private.'
Write-Host 'Configure independently attested original SHA and inactive n8n execution ID locally before POST.'
if(-not $NoWeb){
 Push-Location $repo
 try { & npm run dev:web } finally { Pop-Location }
}
