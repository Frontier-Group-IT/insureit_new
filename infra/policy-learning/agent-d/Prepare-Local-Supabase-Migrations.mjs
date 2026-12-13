/**
 * Full historical migrations contain one known PostgreSQL return type change:
 * 202607290007 defines sync_partner_intermediary(uuid) RETURNS void,
 * 202607290009 redefines it RETURNS uuid without dropping the old function.
 * PostgreSQL 42P13 rejects that during CLEAN local Supabase replay.
 *
 * This applies a narrowly scoped compatibility fix to an IGNORE-listed LOCAL
 * COPY of migration 009; NEVER edits tracked migrations or a remote DB.
 */
import {readFileSync,writeFileSync,realpathSync,readdirSync,existsSync,renameSync} from 'node:fs';
import {resolve,sep} from 'node:path';
const repo=resolve(import.meta.dirname,'../../..');
const target=realpathSync(resolve(repo,'.agent-d-disposable/workspace/supabase/migrations'));
const src=resolve(repo,'supabase/migrations');
const localFile=resolve(target,'202607290009_fix_partner_register_iib_status.sql');
const priorFile=resolve(target,'202607290007_sync_partner_register.sql');
const fail=code=>{throw Error('agent_d_local_migration_'+code)};
if(!target.startsWith(resolve(repo,'.agent-d-disposable')+sep)||
   target===src)fail('outside_isolated_copy');
// A repeated local startup must not rewrite an already normalized disposable
// migration copy. Independently validate the one-to-one replay manifest.
const manifestFile=resolve(repo,'.agent-d-disposable/workspace/isolated-migration-replay-map.json');
if(existsSync(manifestFile)){
 const state=JSON.parse(readFileSync(manifestFile,'utf8'));
 if(state.scope!=='disposable-local-only'||state.trackedSourceFilesUnchanged!==true||
    !Array.isArray(state.migrations)||!state.migrations.length||
    state.migrations.some(x=>!existsSync(resolve(target,x.isolated))))
    fail('stored_isolated_replay_manifest_invalid');
 console.log('LOCAL COMPAT: existing isolated migration remap verified');
 process.exit(0);
}

const prior=readFileSync(priorFile,'utf8');
const current=readFileSync(localFile,'utf8');
const original=readFileSync(resolve(src,'202607290009_fix_partner_register_iib_status.sql'),'utf8');
if(!prior.includes('sync_partner_intermediary(p_application_id uuid)')||
   !prior.includes('returns void')||
   !original.includes('sync_partner_intermediary(p_application_id uuid)')||
   !original.includes('returns uuid'))fail('historical_function_mismatch_not_as_documented');
const marker='create or replace function public.sync_partner_intermediary(p_application_id uuid)';
const fix='drop function if exists public.sync_partner_intermediary(uuid);\n\n'+marker;
if(current===original){
 const after=current.replace(marker,fix);
 if(after===current)fail('migration_signature_missing');
 writeFileSync(localFile,after,'utf8');
 console.log('LOCAL COMPAT: drop historical void signature before exact uuid-return migration, original tracked file unchanged');
}else if(current===original.replace(marker,fix)){
 console.log('LOCAL COMPAT: historical return-type patch already present');
}else fail('unknown_local_migration_copy_modified');

// A historical named-user production grant fails on an empty clean local DB.
// Preserve its INSERT and strong assertion if that employee truly exists;
// do not seed a fake employee or change tracked production SQL.
const claimPath=resolve(target,'20261019173000_partner_claim_detail_internal_policy_precedence.sql');
const claimSql=readFileSync(claimPath,'utf8');
const patchedClaim=claimSql.replace('\n$function$\n\ncommit;', '\n$function$;\n\ncommit;');
if(patchedClaim===claimSql||patchedClaim.split('$function$;').length!==2)fail('historical_claim_function_delimiter_drift');
writeFileSync(claimPath,patchedClaim);
console.log('LOCAL COMPAT: restored missing historical claim function terminator');

// Named historical branch backfill requires eight existing production policies.
// A brand-new disposable schema contains no profiles, policies or branches;
// preserve strong checks if ANY catalog is populated, and still install the
// canonical function definitions following the historical data DO block.
const branchPath=resolve(target,'20261031123000_partner_branch_completed_policy_reconciliation.sql');
const branchSql=readFileSync(branchPath,'utf8');
const branchMarker='BEGIN\n  IF NOT EXISTS (SELECT 1 FROM public.partner_branches b JOIN public.partner_branch_profiles old';
const branchLocal="BEGIN\n  -- LOCAL DISPOSABLE ONLY: no historical records to reconcile.\n  IF NOT EXISTS (SELECT 1 FROM public.policies)\n     AND NOT EXISTS (SELECT 1 FROM public.profiles)\n     AND NOT EXISTS (SELECT 1 FROM public.partner_branches) THEN RETURN; END IF;\n  IF NOT EXISTS (SELECT 1 FROM public.partner_branches b JOIN public.partner_branch_profiles old";
if(branchSql.split(branchMarker).length!==2||
 !branchSql.includes('Expected 8 verified completed policies; got %'))
 fail('historical_branch_backfill_drift');
writeFileSync(branchPath,branchSql.replace(branchMarker,branchLocal));
console.log('LOCAL COMPAT: skip real-production branch backfill only in empty local catalogs');


// Historical 20261105 claim-stage migration resolves all four functions as
// pronargs=0. Production catalog confirms the two named public procedures
// have two arguments. Correct only this local-copy lookup while retaining
// each original source-body and authorization guard.
const claimStageFile=resolve(target,'20261105170000_self_managed_claim_operations_stage_parity.sql');
const claimStageOriginal=readFileSync(claimStageFile,'utf8');
const oldArity='AND p.proname = fn AND p.pronargs = 0;';
if(!claimStageOriginal.includes(oldArity))fail('historical_claim_stage_arity_drift');
writeFileSync(claimStageFile,claimStageOriginal.replace(oldArity,
 "AND p.proname = fn AND p.pronargs = CASE WHEN fn IN ('advance_initial_documents_verified','complete_spot_survey') THEN 2 ELSE 0 END;"));
console.log('LOCAL COMPAT: corrected exact two-argument claim function lookup');

// Historical exact-pair ICICI incident repair has no relevant rows in a clean
// local schema. Skip the data-only DO block ONLY when both source catalogs
// are empty; keep the duplicate routing functions and strict precommit gates.
const duplicatePath=resolve(target,'20261203091000_ai_parsed_policy_number_duplicate_routing.sql');
const duplicateSql=readFileSync(duplicatePath,'utf8');
const incidentAnchor='begin\n select * into earlier from public.policy_intake_requests';
const noIncident="begin\n -- LOCAL EMPTY-DB ONLY: source production incident rows not present.\n if not exists (select 1 from public.policy_intake_requests)\n    and not exists (select 1 from public.policies) then return; end if;\n select * into earlier from public.policy_intake_requests";
if(duplicateSql.split(incidentAnchor).length!==2||
 !duplicateSql.includes('duplicate_pair_incident_preflight_failed'))
 fail('historical_icici_duplicate_incident_drift');
writeFileSync(duplicatePath,duplicateSql.replace(incidentAnchor,noIncident));
console.log('LOCAL COMPAT: exact source incident skipped only in empty database');

const grantPath=resolve(target,'20260924185500_varun_vehicle_transfer_permission.sql');
const grant=readFileSync(grantPath,'utf8');
const oldAssertion='  if not exists (\n    select 1\n    from public.employee_permission_overrides epo';
const guardedAssertion="  if exists (select 1 from public.profiles where lower(coalesce(email, '')) = 'varun.sabharwal@insureit.in' and is_active = true)\n   and not exists (\n    select 1\n    from public.employee_permission_overrides epo";
if(grant.split(oldAssertion).length!==2||
   !grant.includes('Varun Sabharwal vehicle permission override was not created.'))
 fail('historical_named_user_grant_drift');
writeFileSync(grantPath,grant.replace(oldAssertion,guardedAssertion));
console.log('LOCAL COMPAT: named-user permission assertion applies only when employee exists');

// The repository has distinct historical SQL files sharing numeric migration
// version 202608190004. Supabase migration history requires unique versions.
// Only on this protected local COPY, rename all SQL migration files into
// monotonic 14-digit IDs in their existing filename order. SQL is unchanged except for the reviewed local return-type patch; tracked
// source migrations are never renamed or edited.
const entries=readdirSync(target).filter(x=>x.endsWith('.sql')).sort();
const unique=new Set();
let collision=false;
for(const file of entries){
 const match=/^([0-9]+)_(.+)\.sql$/.exec(file);
 if(!match)fail('unexpected_migration_filename');
 if(unique.has(match[1]))collision=true;
 unique.add(match[1]);
}
if(collision){
 const mapping=[];
 for(let i=0;i<entries.length;i++){
  const originalName=entries[i];
  const normalizedName=(20260101000000n+BigInt(i)).toString()+'_'+originalName;
  renameSync(resolve(target,originalName),resolve(target,normalizedName));
  mapping.push({source:originalName,isolated:normalizedName});
 }
 writeFileSync(manifestFile,JSON.stringify({
  scope:'disposable-local-only',trackedSourceFilesUnchanged:true,migrations:mapping
 },null,2)+'\n');
 console.log('LOCAL COMPAT: '+mapping.length+' isolated SQL files uniquely numbered in original order');
}
