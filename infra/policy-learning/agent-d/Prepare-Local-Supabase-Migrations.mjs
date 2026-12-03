/**
 * Full historical migrations contain one known PostgreSQL return type change:
 * 202607290007 defines sync_partner_intermediary(uuid) RETURNS void,
 * 202607290009 redefines it RETURNS uuid without dropping the old function.
 * PostgreSQL 42P13 rejects that during CLEAN local Supabase replay.
 *
 * This applies a narrowly scoped compatibility fix to an IGNORE-listed LOCAL
 * COPY of migration 009; NEVER edits tracked migrations or a remote DB.
 */
import {readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {resolve,sep} from 'node:path';
const repo=resolve(import.meta.dirname,'../../..');
const target=realpathSync(resolve(repo,'.agent-d-disposable/workspace/supabase/migrations'));
const src=resolve(repo,'supabase/migrations');
const localFile=resolve(target,'202607290009_fix_partner_register_iib_status.sql');
const priorFile=resolve(target,'202607290007_sync_partner_register.sql');
const fail=code=>{throw Error('agent_d_local_migration_'+code)};
if(!target.startsWith(resolve(repo,'.agent-d-disposable')+sep)||
   target===src)fail('outside_isolated_copy');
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
