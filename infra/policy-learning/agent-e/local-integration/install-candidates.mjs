#!/usr/bin/env node
// Installs actual reviewed A and D candidate SQL ONLY inside exact disposable
// Docker container after independent verify-stack. No remote DB, no policy data.
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
const root=process.cwd();
function cmd(args,stdin=''){
 const r=spawnSync('docker',args,{cwd:root,encoding:'utf8',input:stdin,
  timeout:120000,maxBuffer:90000});
 if(r.status!==0||r.error)throw Error('DISPOSABLE_LOCAL_SQL_FAILED: '+args.slice(0,4).join(' ')+
 ': '+String(r.stderr??r.error?.message).slice(0,450));
 return r.stdout.trim();
}
const report=JSON.parse(readFileSync('AGENT_E_LOCAL_INTEGRATION_CONFLICTS.json','utf8'));
if(report.collisions?.length||report.productionReleaseApproved)throw Error('UNRESOLVED_INTEGRATION_COLLISIONS');
const container='supabase_db_insureit-agent-d-disposable';
const names=cmd(['ps','--filter','name=^/'+container+'$','--format','{{.Names}}']);
if(names!==container)throw Error('UNVERIFIED_DISPOSABLE_POSTGRES');
const sql=q=>cmd(['exec',container,'psql','-X','-U','postgres','-d','postgres','-At',
 '-v','ON_ERROR_STOP=1','-c',q]);
if(sql("select count(*) from public.policies")!=='0')throw Error('EXISTING_POLICY_ROWS_DO_NOT_APPLY_CANDIDATES');
if(sql("select to_regprocedure('public.finalize_policy_intake_motor_v1(uuid,jsonb,integer)') is not null")!=='t')
 throw Error('FULL_CANONICAL_MOTOR_MIGRATIONS_MISSING');
const paths=[
 'infra/policy-learning/candidates/agent-a-iffco-797e39-claim.sql',
 'infra/policy-learning/candidates/agent-a-iffco-797e39-terminal-finish.sql',
 'infra/policy-learning/candidates/agent-a-tata-8d0360-bh-repair-and-claim.sql',
 'infra/policy-learning/candidates/agent-a-tata-8d0360-terminal-finish.sql',
 'infra/policy-learning/candidates/agent-a-iffco-tata-unified-motor-finalizer.sql',
 'infra/policy-learning/agent-d/uiic-protected-source-finalizer-candidate.sql'
];
// D's Start-Insureit-Isolated.ps1 already installed D atomic Non-Motor in
// the verified container; don't run it twice or re-create its immutable ledger.
if(sql("select count(*) from pg_proc where proname='certify_and_finalize_agent_d_nonmotor_v1'")!=='1')
 throw Error('D_NONMOTOR_ATOMIC_CANDIDATE_MISSING');
for(const relative of paths){
 const content=readFileSync(join(root,relative),'utf8');
 cmd(['exec','-i',container,'psql','-X','-q','-U','postgres','-d','postgres',
   '-v','ON_ERROR_STOP=1','-f','-'],content);
 console.log('LOCAL_ONLY candidate installed: '+relative);
}
const fn=sql("select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace "+
 "where n.nspname='public' and p.proname in ('finalize_policy_intake_motor_v1',"+
 "'certify_and_finalize_agent_d_nonmotor_v1','agent_d_uiic_protected_finalize_v1')");
if(fn!=='3')throw Error('COMBINED_A_D_FINALIZERS_NOT_INSTALLED');
const publicAccess=sql("select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace "+
 "where n.nspname='public' and p.proname in ('certify_and_finalize_agent_d_nonmotor_v1',"+
 "'agent_d_uiic_protected_finalize_v1') and (has_function_privilege('anon',p.oid,'EXECUTE') "+
 "or has_function_privilege('authenticated',p.oid,'EXECUTE'))");
if(publicAccess!=='0')throw Error('UNSAFE_PUBLIC_CAN_EXECUTE_PROTECTED_BOOKING');
console.log('VERIFIED: isolated D Non-Motor + A consolidated Motor + D UIIC protected finalizers and service-only privileges. No policy booked.');
