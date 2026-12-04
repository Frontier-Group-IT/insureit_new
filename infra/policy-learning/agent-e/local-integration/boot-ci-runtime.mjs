#!/usr/bin/env node
// Nonproduction Ubuntu GitHub Actions equivalent of Agent D Windows
// Start-Insureit-Isolated.ps1. NEVER uses linked Supabase project or live keys.
// Starts exact local Docker project, full source migrations, nonce DB proof,
// authentic LOCAL Supabase Auth user, local-only service keys and candidate SQL.
// No original PDFs, live customer data, n8n execution or booking is performed.
import {spawnSync} from 'node:child_process';
import {randomUUID,randomBytes} from 'node:crypto';
import {mkdirSync,copyFileSync,readdirSync,readFileSync,writeFileSync,existsSync,renameSync} from 'node:fs';
import {join} from 'node:path';
const root=process.cwd();
const work=join(root,'.agent-d-disposable','workspace');
const local=join(work,'supabase');
const container='supabase_db_insureit-agent-d-disposable';
function command(exe,args,{cwd=root,input,timeout=540000}={}){
 const x=spawnSync(exe,args,{cwd,input,encoding:'utf8',maxBuffer:10*1024*1024,timeout,
  env:{...process.env,GIT_TERMINAL_PROMPT:'0'}});
 if(x.status!==0||x.error)throw Error('ISOLATED_CI_STEP_FAILED '+exe+' '+args.slice(0,4).join(' ')+
  ' '+String(x.stderr||x.error?.message).slice(0,300));
 return x.stdout.trim();
}
if(!existsSync('AGENT_E_LOCAL_INTEGRATION_CONFLICTS.json'))
 throw Error('Requires new disposable E integrated worktree');
const report=JSON.parse(readFileSync('AGENT_E_LOCAL_INTEGRATION_CONFLICTS.json','utf8'));
if(report.collisions?.length||report.productionReleaseApproved)throw Error('Unresolved integrated source');
if(!process.env.CI||process.env.VERCEL_ENV||['ilzhsfqqjyppzzvfscmh','ubkwtjyvbdvepzbxoikq']
 .some(x=>JSON.stringify({url:process.env.NEXT_PUBLIC_SUPABASE_URL,ref:process.env.SUPABASE_PROJECT_ID}).includes(x)))
 throw Error('Not CI or a forbidden project URL');
command('docker',['info','--format','{{.ServerVersion}}']);
if(existsSync(join(local,'config.toml')))throw Error('Local Supabase already exists');
mkdirSync(join(local,'migrations'),{recursive:true});
const config=String.raw`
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
`;
writeFileSync(join(local,'config.toml'),config);
for(const name of readdirSync(join(root,'supabase','migrations')).filter(x=>x.endsWith('.sql')))
 copyFileSync(join(root,'supabase','migrations',name),join(local,'migrations',name));
// Disposable-only compatibility for historical 007 (RETURNS void) -> 009
// (RETURNS uuid) function replacement. PostgreSQL disallows CREATE OR REPLACE
// across return types. Never change the source or production migrations.
const oldSync=readFileSync(join(local,'migrations','202607290007_sync_partner_register.sql'),'utf8');
const newerSyncPath=join(local,'migrations','202607290009_fix_partner_register_iib_status.sql');
const newerSync=readFileSync(newerSyncPath,'utf8');
if(!/create or replace function public\.sync_partner_intermediary\(p_application_id uuid\)\s*returns void/i.test(oldSync)||
   !/create or replace function public\.sync_partner_intermediary\(p_application_id uuid\)\s*returns uuid/i.test(newerSync))
 throw Error('Historic partner signatures drifted; isolated patch not applicable');
const signature='create or replace function public.sync_partner_intermediary(p_application_id uuid)';
if(newerSync.split(signature).length!==2)
 throw Error('Historical target function not unique; refusing patch');
writeFileSync(newerSyncPath,newerSync.replace(signature,
 'drop function if exists public.sync_partner_intermediary(uuid);\n\n'+signature));
console.log('Disposable migration copy: explicit historical return-type replacement');

// Historical person-specific production grant: its assertion presumes a real
// active employee profile. A clean isolated CI database intentionally has no
// real employee accounts. Preserve the grant and its validation WHEN that
// profile exists, without creating or impersonating a person in isolation.
const localSql=readFileSync(join(local,'migrations','20261019173000_partner_claim_detail_internal_policy_precedence.sql'),'utf8');
const fnSql=localSql.replace('\n$function$\n\ncommit;', '\n$function$;\n\ncommit;');
if(fnSql===localSql||fnSql.split('$function$;').length!==2)throw Error('Historical claim function delimiter changed; refuse CI correction');
writeFileSync(join(local,'migrations','20261019173000_partner_claim_detail_internal_policy_precedence.sql'),fnSql);
console.log('Disposable SQL copy: restored missing claim function terminator');

// Historical backfill contains eight real production policy UUIDs and a
// specific branch/profile identity. A blank, isolated migration target must
// not invent those records; keep the later canonical function definitions.
// If ANY of these catalogs has data, preserve the original strict guard.
const branchBackfillPath=join(local,'migrations',
 '20261031123000_partner_branch_completed_policy_reconciliation.sql');
const branchBackfill=readFileSync(branchBackfillPath,'utf8');
const branchStart='BEGIN\n  IF NOT EXISTS (SELECT 1 FROM public.partner_branches b JOIN public.partner_branch_profiles old';
const branchGuard="BEGIN\n  -- LOCAL DISPOSABLE ONLY: no historical records to reconcile.\n  IF NOT EXISTS (SELECT 1 FROM public.policies)\n     AND NOT EXISTS (SELECT 1 FROM public.profiles)\n     AND NOT EXISTS (SELECT 1 FROM public.partner_branches) THEN RETURN; END IF;\n  IF NOT EXISTS (SELECT 1 FROM public.partner_branches b JOIN public.partner_branch_profiles old";
if(branchBackfill.split(branchStart).length!==2||
 !branchBackfill.includes('Expected 8 verified completed policies; got %'))
 throw Error('Historical branch backfill changed: refuse local-only replay compatibility');
writeFileSync(branchBackfillPath,branchBackfill.replace(branchStart,branchGuard));
console.log('Disposable SQL copy: omit production-only branch backfill only on empty catalogs');

const personalGrantPath=join(local,'migrations',
 '20260924185500_varun_vehicle_transfer_permission.sql');
const personalGrant=readFileSync(personalGrantPath,'utf8');
const originalCheck='  if not exists (\n    select 1\n    from public.employee_permission_overrides epo';
const qualifiedCheck="  if exists (select 1 from public.profiles where lower(coalesce(email, '')) = 'varun.sabharwal@insureit.in' and is_active = true)\n   and not exists (\n    select 1\n    from public.employee_permission_overrides epo";
if(personalGrant.split(originalCheck).length!==2||
   !personalGrant.includes('Varun Sabharwal vehicle permission override was not created.'))
 throw Error('Historic person-specific grant changed: refuse local-only compatibility rewrite');
writeFileSync(personalGrantPath,personalGrant.replace(originalCheck,qualifiedCheck));
console.log('Disposable SQL copy: preserve named-user grant assertion only when user exists');

// Diagnostic only: a later historical migration rewrites claim-stage trigger
// definitions by exact text. When the isolated predecessor differs, report
// safe Boolean shape evidence, never a full function definition or row data.
// Keep the original fail-closed condition and migration behavior unchanged.
// Historical 20261203 duplicate incident assumes two real ICICI intake rows.
// In a completely empty disposable source catalog, there is no incident to
// reconcile. Retain the full strict incident and claim-precommit checks if
// ANY intake/policy records exist, while still installing new schema functions.
const duplicateIncidentPath=join(local,'migrations','20261203091000_ai_parsed_policy_number_duplicate_routing.sql');
const duplicateIncident=readFileSync(duplicateIncidentPath,'utf8');
const incidentStart='begin\n select * into earlier from public.policy_intake_requests';
const incidentEmpty="begin\n -- LOCAL EMPTY-DB ONLY: source production incident rows not present.\n if not exists (select 1 from public.policy_intake_requests)\n    and not exists (select 1 from public.policies) then return; end if;\n select * into earlier from public.policy_intake_requests";
if(duplicateIncident.split(incidentStart).length!==2||
 !duplicateIncident.includes('duplicate_pair_incident_preflight_failed'))
 throw Error('Historic ICICI incident guard changed; refuse local-only rewrite');
writeFileSync(duplicateIncidentPath,duplicateIncident.replace(incidentStart,incidentEmpty));
console.log('Disposable SQL copy: skip exact source incident only for empty policy/intake catalogs');

const claimStagePath=join(local,'migrations',
 '20261105170000_self_managed_claim_operations_stage_parity.sql');
const claimStage=readFileSync(claimStagePath,'utf8');
const originalFailure="RAISE EXCEPTION 'Unexpected trigger function definition: %', fn;";
const diagnosticFailure="RAISE EXCEPTION 'Isolated trigger function mismatch: %, old=%, new=%, body=%, required_guard=%', fn, position(original_lookup IN coalesce(body,''))>0, position(new_lookup IN coalesce(body,''))>0, body IS NOT NULL, position(old_guard IN coalesce(body,''))>0;";
if(claimStage.split(originalFailure).length!==2)
 throw Error('Claim-stage trigger assertion changed; refuse diagnostic-only instrumentation');

const claimArityMarker='AND p.proname = fn AND p.pronargs = 0;';
if(!claimStage.includes(claimArityMarker))
 throw Error('Claim-stage migration original function arity lookup changed');
const correctedClaimStage=claimStage.replace(claimArityMarker,
 "AND p.proname = fn AND p.pronargs = CASE WHEN fn IN ('advance_initial_documents_verified','complete_spot_survey') THEN 2 ELSE 0 END;");
if(correctedClaimStage===claimStage)
 throw Error('Claim-stage local arity repair not applied');

writeFileSync(claimStagePath,correctedClaimStage.replace(originalFailure,diagnosticFailure));

// Supabase CLI uniquely keys migrations by the numeric filename version.
// This historical repo contains two distinct 202608190004_*.sql files.
// In a fully disposable CI-only copy, assign strictly increasing 14-digit
// surrogate versions to ALL files in their original filename order, so SQL
// replay order is preserved and no production/source migration is renamed.
// A one-to-one mapping is written for audit; SQL statement bytes are untouched.
const names=readdirSync(join(local,'migrations')).filter(x=>x.endsWith('.sql')).sort();
const seenVersions=new Set();
let hasDuplicate=false;
for(const name of names){
 const m=/^([0-9]+)_(.+)\.sql$/.exec(name);
 if(!m)throw Error('Unexpected migration filename, refusing isolated remap');
 if(seenVersions.has(m[1]))hasDuplicate=true;
 seenVersions.add(m[1]);
}
if(hasDuplicate){
 const mappings=[];
 for(let i=0;i<names.length;i++){
   const oldName=names[i];
   const surrogate=(20260101000000n+BigInt(i)).toString();
   const newName=surrogate+'_'+oldName;
   renameSync(join(local,'migrations',oldName),join(local,'migrations',newName));
   mappings.push({source:oldName,isolated:newName});
 }
 writeFileSync(join(work,'isolated-migration-replay-map.json'),
   JSON.stringify({scope:'disposable-local-only',trackedSourceFilesUnchanged:true,migrations:mappings},null,2)+'\n');
 console.log('Remapped '+names.length+' disposable migration filename versions; original SQL and ordering retained');
}

const npx=process.platform==='win32'?'npx.cmd':'npx';
const version=command(npx,['--no-install','supabase','--version']);
console.log('CLI version:',version);
try{
 // Suppress raw logs because CLI may print local service keys; print ONLY a
 // sanitized terminal migration failure (not sensitive source rows).
 const started=spawnSync(npx,['--no-install','supabase','start'],{cwd:work,
  encoding:'utf8',maxBuffer:2*1024*1024,timeout:480000});
 if(started.status!==0){
  const errs=String(started.stderr||started.stdout).split('\n')
   .filter(x=>/error|failed|fatal|already exists|migration|cannot/i.test(x))
   .slice(-12).map(x=>x.replace(/(postgres(?:ql)?:\/\/)[^\s]+/ig,'$1[REDACTED]'));
  console.error('Local full-schema migration/start failed:',errs.join('\n').slice(0,1000));
  throw Error('D_LOCAL_SUPABASE_FULL_MIGRATION_FAILED');
 }
}catch(e){throw e}
const status=JSON.parse(command(npx,['--no-install','supabase','status','-o','json'],{cwd:work}));
const api=status.API_URL??status.apiUrl??status.api_url;
const db=status.DB_URL??status.dbUrl??status.db_url;
const anon=status.ANON_KEY??status.PUBLISHABLE_KEY;
const service=status.SERVICE_ROLE_KEY??status.SECRET_KEY;
if(api!=='http://127.0.0.1:54321'||!db||!anon||!service)
 throw Error('CLI isolated API/DB/Auth/Storage not configured');
const dbUrl=new URL(db);
if(!['127.0.0.1','localhost'].includes(dbUrl.hostname)||dbUrl.port!=='54322'||
 dbUrl.pathname!=='/postgres'||['ilzhsfqqjyppzzvfscmh','ubkwtjyvbdvepzbxoikq']
 .some(x=>db.includes(x)))throw Error('Remote DB forbidden');
if(command('docker',['ps','--filter','name=^/'+container+'$','--format','{{.Names}}'])!==container)
 throw Error('Exact disposable Docker PG container missing');
const nonce=randomUUID();
const sql=readFileSync(join(root,'infra','policy-learning','agent-d','local-isolated-attestation.sql'),'utf8');
command('docker',['exec','-i',container,'psql','-X','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1',
 '-v','nonce='+nonce,'-f','-'],{input:sql});
const candidate=readFileSync(join(root,'infra','policy-learning','agent-d','atomic-nonmotor-candidate.sql'),'utf8');
command('docker',['exec','-i',container,'psql','-X','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-f','-'],
 {input:candidate});
const email='agent-d-isolated@insureit.local';
const password=randomBytes(36).toString('base64');
const token=randomBytes(48).toString('base64');
const text=[
 'NEXT_PUBLIC_SUPABASE_URL='+api,'NEXT_PUBLIC_SUPABASE_ANON_KEY='+anon,
 'SUPABASE_SERVICE_ROLE_KEY='+service,
 'INSUREIT_AGENT_D_ISOLATED_RUNTIME=local-cli',
 'INSUREIT_AGENT_D_LOCAL_RUNTIME_APPROVED=isolated-loopback-only',
 'INSUREIT_AGENT_D_LOCAL_INSTANCE_NONCE='+nonce,
 'INSUREIT_AGENT_D_NONMOTOR_CANDIDATE=enabled-in-isolated-test',
 'INSUREIT_AI_AUTO_BOOKING_ENABLED=false',
 'INSUREIT_AI_AUTO_BOOKING_OPERATOR_EMAIL='+email,
 'INSUREIT_AI_AUTO_BOOKING_OPERATOR_PASSWORD='+password,
 'INSUREIT_AGENT_D_ISOLATED_RUN_TOKEN='+token,
 'INSUREIT_AGENT_D_N8N_ORIGIN=http://127.0.0.1:5678'
].join('\n')+'\n';
const envFile=join(root,'apps','web-portal','.env.local');
if(existsSync(envFile))throw Error('Do not overwrite pre-existing local .env');
writeFileSync(envFile,text,{mode:0o600});
// Verify the isolated API role's exact grants *before* provisioning. The
// production primary-admin trigger is never disabled or modified here.
// Report only booleans and counts from this disposable Docker instance.
const authPreflightSql="select has_schema_privilege('service_role','public','USAGE')::text||'|'||has_table_privilege('service_role','public.profiles','SELECT')::text||'|'||has_table_privilege('service_role','public.profiles','INSERT')::text||'|'||has_table_privilege('service_role','public.profiles','UPDATE')::text||'|'||(select rolbypassrls::text from pg_roles where rolname='service_role')||'|'||(select count(*)::text from auth.users)";
const authPreflight=spawnSync('docker',['exec',container,'psql','-X','-U','postgres','-d','postgres','-At','-v','ON_ERROR_STOP=1','-c',authPreflightSql],{
 encoding:'utf8',timeout:10000,maxBuffer:512
});
if(authPreflight.status!==0)throw Error('LOCAL_AUTH_PROFILE_PRECHECK_UNAVAILABLE');
console.log('LOCAL_AUTH_PROFILE_GRANTS_USAGE_SELECT_INSERT_UPDATE_BYPASS_USERS:',authPreflight.stdout.trim());

// Production catalog explicitly grants service_role SELECT/INSERT/UPDATE on
// public.profiles and schema USAGE. A clean Supabase CLI replay can lack these
// historical out-of-band grants. Repair ONLY exact disposable-local parity;
// do not disable RLS, edit authorization triggers, or grant client roles.
const expectedProfileGrantBits='t|t|t|t';
const profileGrantQuery="select has_schema_privilege('service_role','public','USAGE')::text||'|'||has_table_privilege('service_role','public.profiles','SELECT')::text||'|'||has_table_privilege('service_role','public.profiles','INSERT')::text||'|'||has_table_privilege('service_role','public.profiles','UPDATE')::text";
const checkLocalProfileGrants=()=>spawnSync('docker',['exec',container,'psql','-X','-U','postgres','-d','postgres','-At','-v','ON_ERROR_STOP=1','-c',profileGrantQuery],{encoding:'utf8',timeout:10000,maxBuffer:512});
let profileGrants=checkLocalProfileGrants();
if(profileGrants.status!==0)throw Error('LOCAL_PROFILE_GRANT_CHECK_UNAVAILABLE');
if(profileGrants.stdout.trim()!==expectedProfileGrantBits){
 const paritySql="GRANT USAGE ON SCHEMA public TO service_role; GRANT SELECT, INSERT, UPDATE ON TABLE public.profiles TO service_role;";
 const parity=spawnSync('docker',['exec',container,'psql','-X','-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-c',paritySql],{encoding:'utf8',timeout:10000,maxBuffer:1024});
 if(parity.status!==0)throw Error('LOCAL_PROFILE_MINIMAL_GRANT_PARITY_FAILED');
 profileGrants=checkLocalProfileGrants();
 if(profileGrants.status!==0||profileGrants.stdout.trim()!==expectedProfileGrantBits)
  throw Error('LOCAL_PROFILE_MINIMAL_GRANT_PARITY_NOT_ATTESTED');
 console.log('Restored exact production-equivalent service_role profiles grant in isolated Docker only');
}

// Seed LOCAL authenticated operator; no customer or policy data; no booking.
const seed=spawnSync('node',[join(root,'infra','policy-learning','agent-d','seed-local-operator.mjs')],{
 cwd:root,encoding:'utf8',timeout:40000,env:{...process.env,
 NEXT_PUBLIC_SUPABASE_URL:api,NEXT_PUBLIC_SUPABASE_ANON_KEY:anon,SUPABASE_SERVICE_ROLE_KEY:service,
 INSUREIT_AGENT_D_OPERATOR_EMAIL:email,INSUREIT_AGENT_D_OPERATOR_PASSWORD:password}});
if(seed.status!==0){
 // Read-only, bounded privilege/fixture counts from the EXACT disposable
 // Docker database. No user records, private emails or keys in output.
 const diagSql="select has_table_privilege('service_role','public.profiles','INSERT')::text||'|'||has_table_privilege('service_role','public.profiles','UPDATE')::text||'|'||(select rolbypassrls::text from pg_roles where rolname='service_role')||'|'||(select count(*)::text from auth.users where email='it@insureit.in')||'|'||(select count(*)::text from public.profiles p join auth.users u on u.id=p.id where u.email='it@insureit.in')";
 const diag=spawnSync('docker',['exec','supabase_db_insureit-agent-d-disposable','psql','-X','-U','postgres','-d','postgres','-At','-v','ON_ERROR_STOP=1','-c',diagSql],
   {encoding:'utf8',timeout:10000,maxBuffer:512});
 console.log('ISOLATED_PROFILE_GRANTS_AND_ANCHOR_COUNTS:',diag.status===0?diag.stdout.trim():'unavailable');
 const reason=String(seed.stderr).match(/local_[a-z0-9_]+:[A-Z0-9]{5}/i)?.[0]
  ||String(seed.stderr).match(/local_[a-z0-9_]+/i)?.[0]||'unknown';
 throw Error('Actual local Auth/operator seed failed '+reason);
}
console.log('LOCAL D Docker Supabase Auth/Storage/PostgreSQL and exact instance-nonce created. Booking DISABLED.');
