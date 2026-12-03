#!/usr/bin/env node
// APPLY CANDIDATE FUNCTIONS ONLY TO NEW LOCAL DOCKER SUPABASE POSTGRES.
// This intentionally writes ONLY local ephemeral schema, never remote project.
// Must run after verify-stack.mjs, before importing approved genuine source.
import {spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
const root=process.cwd(),exec=(cmd,args,max=100000)=>{
 const r=spawnSync(cmd,args,{cwd:root,encoding:'utf8',timeout:120000,maxBuffer:max});
 if(r.status!==0||r.error)throw Error('LOCAL_STAGE_FAILED: '+cmd+' '+args.slice(0,3).join(' ')+
 ': '+String(r.stderr||r.error?.message||'').slice(0,350));
 return r.stdout.trim();
};
const report=JSON.parse(readFileSync('AGENT_E_LOCAL_INTEGRATION_CONFLICTS.json','utf8'));
if(report.collisions?.length||report.productionActivationAllowed||report.readyForBooking)
 throw Error('local source release gate failed');
const npx=process.platform==='win32'?'npx.cmd':'npx';
const st=JSON.parse(exec(npx,['--no-install','supabase','status','-o','json']));
const dsn=st.DB_URL??st.dbUrl??st.db_url;
let u;try{u=new URL(dsn)}catch{throw Error('no local PG from Supabase CLI')}
if(!['postgres:','postgresql:'].includes(u.protocol)||
 !['localhost','127.0.0.1'].includes(u.hostname)||u.port!=='54322'||
 u.pathname!=='/postgres'||!u.username||!u.password||
 ['ilzhsfqqjyppzzvfscmh','ubkwtjyvbdvepzbxoikq'].some(v=>dsn.includes(v)))
 throw Error('NOT_DISPOSABLE_LOOPBACK_POSTGRES');
const sql=q=>exec('psql',['-X','-At','-v','ON_ERROR_STOP=1','-d',dsn,'-c',q]);
if(sql("select coalesce((select count(*) from public.policies),-1)")!=='0')
 throw Error('LOCAL_DB_MUST_HAVE_ZERO_PREEXISTING_POLICIES');
if(sql("select to_regprocedure('public.finalize_policy_intake_motor_v1(uuid,jsonb,integer)') is not null")!=='t')
 throw Error('LOCAL_MOTOR_FUNCTION_NOT_IN_MIGRATED_SCHEMA');
const candidates=[
 'infra/policy-learning/candidates/agent-a-iffco-797e39-claim.sql',
 'infra/policy-learning/candidates/agent-a-iffco-797e39-terminal-finish.sql',
 'infra/policy-learning/candidates/agent-a-tata-8d0360-bh-repair-and-claim.sql',
 'infra/policy-learning/candidates/agent-a-tata-8d0360-terminal-finish.sql',
 'infra/policy-learning/candidates/agent-a-iffco-tata-unified-motor-finalizer.sql',
 'infra/policy-learning/agent-d/atomic-nonmotor-candidate.sql',
 'infra/policy-learning/agent-d/uiic-protected-source-finalizer-candidate.sql'
];
for(const rel of candidates){
 exec('psql',['-X','-q','-v','ON_ERROR_STOP=1','-d',dsn,'-f',join(root,rel)]);
 console.log('LOCAL SQL applied:',rel);
}
const test=sql("select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace "+
 "where n.nspname='public' and p.proname in ('finalize_policy_intake_motor_v1',"+
 "'certify_and_finalize_agent_d_nonmotor_v1','agent_d_uiic_protected_finalize_v1')");
if(test!=='3')throw Error('LOCAL_INTEGRATED_FINALIZERS_NOT_PRESENT');
const perms=sql("select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace "+
 "where n.nspname='public' and p.proname in ('certify_and_finalize_agent_d_nonmotor_v1',"+
 "'agent_d_uiic_protected_finalize_v1') and (has_function_privilege('anon',p.oid,'EXECUTE') "+
 "or has_function_privilege('authenticated',p.oid,'EXECUTE'))");
if(perms!=='0')throw Error('UNSAFE_AUTHENTICATED_CAN_EXECUTE_SERVICE_FINALIZER');
console.log('VERIFIED: isolated local A unified Motor, D Non-Motor and protected UIIC functions installed. NO booking attempted.');
