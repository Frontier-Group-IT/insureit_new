#!/usr/bin/env node
// Independent READ-ONLY attestation of Agent D's actual disposable Docker CLI
// PostgreSQL / GoTrue Auth / Storage / schema / nonce. Never touches remote DB.
// Run from Agent E assembled worktree, AFTER D Start-Insureit-Isolated.ps1.
import {spawnSync} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
const root=process.cwd();
function run(command,args,cwd=root){
 const r=spawnSync(command,args,{cwd,encoding:'utf8',timeout:20000,maxBuffer:100000});
 if(r.status!==0||r.error)throw Error('LOCAL_TOOL_OR_SERVICE_FAILED: '+command+' '+args.slice(0,3).join(' '));
 return r.stdout.trim();
}
function fail(m){throw Error('LOCAL_ENVIRONMENT_NOT_ATTESTED: '+m);}
const reportFile=join(root,'AGENT_E_LOCAL_INTEGRATION_CONFLICTS.json');
if(!existsSync(reportFile))fail('not an assembled disposable A/B/C/D/E worktree');
const manifest=JSON.parse(readFileSync(reportFile,'utf8'));
if(manifest.collisions?.length||manifest.productionReleaseApproved)fail('unreviewed merge conflicts or release claim');
const sub=join(root,'.agent-d-disposable','workspace');
if(!existsSync(join(sub,'supabase','config.toml')))fail('D local Supabase CLI workspace not started');
const config=readFileSync(join(sub,'supabase','config.toml'),'utf8');
if(!/project_id\s*=\s*"insureit-agent-d-disposable"/.test(config))fail('unexpected Supabase CLI project ID');
run('docker',['info','--format','{{.ServerVersion}}']);
const npx=process.platform==='win32'?'npx.cmd':'npx';
let stat;try{stat=JSON.parse(run(npx,['--no-install','supabase','status','-o','json'],sub));}
catch{fail('unable to parse real local Supabase CLI status')}
const get=(...keys)=>keys.map(k=>stat[k]).find(v=>typeof v==='string'&&v);
const api=get('API_URL','apiUrl','api_url'),db=get('DB_URL','dbUrl','db_url');
const anon=get('ANON_KEY','anonKey','anon_key','PUBLISHABLE_KEY');
const service=get('SERVICE_ROLE_KEY','serviceRoleKey','service_role_key','SECRET_KEY');
function endpoint(value,kind,port,pth){
 let u;try{u=new URL(value)}catch{fail('invalid '+kind+' URL')}
 if(!['localhost','127.0.0.1'].includes(u.hostname)||u.port!==port||
    u.pathname!==pth||u.search||u.hash||
    u.protocol!==(kind==='api'?'http:':'postgresql:')||
    ['ilzhsfqqjyppzzvfscmh','ubkwtjyvbdvepzbxoikq'].some(x=>String(value).includes(x)))
   fail(kind+' pointed outside isolated local stack');
 return u;
}
endpoint(api,'api','54321','/');
endpoint(db,'db','54322','/postgres');
if(!anon||!service||anon.length<30||service.length<30)fail('local API credentials not generated');
const container='supabase_db_insureit-agent-d-disposable';
const containers=run('docker',['ps','--format','{{.Names}}','--filter','name=^/'+container+'$']);
if(containers!==container)fail('exact D disposable PostgreSQL container missing');
const query=sql=>run('docker',['exec',container,'psql','-X','-U','postgres','-d','postgres',
 '-At','-v','ON_ERROR_STOP=1','-c',sql]);
const ok=query("select (to_regclass('public.policies') is not null)::text||'|'||"+
 "(to_regclass('public.policy_intake_requests') is not null)::text||'|'||"+
 "(to_regclass('storage.objects') is not null)::text||'|'||"+
 "(to_regclass('auth.users') is not null)::text||'|'||"+
 "(to_regprocedure('public.agent_d_local_instance_attested_v1(text)') is not null)::text");
if(ok!=='true|true|true|true|true'&&ok!=='t|t|t|t|t')fail('full migrated INSUREIT/Auth/Storage/nonce schema not installed');
const envFile=join(root,'apps','web-portal','.env.local');
if(!existsSync(envFile))fail('D local Auth/operator configuration missing');
const env=Object.fromEntries(readFileSync(envFile,'utf8').split(/\r?\n/).filter(x=>/^[A-Z0-9_]+=.*/.test(x))
 .map(x=>[x.slice(0,x.indexOf('=')),x.slice(x.indexOf('=')+1)]));
if(env.NEXT_PUBLIC_SUPABASE_URL!==api||
   env.INSUREIT_AGENT_D_ISOLATED_RUNTIME!=='local-cli'||
   env.INSUREIT_AGENT_D_LOCAL_RUNTIME_APPROVED!=='isolated-loopback-only'||
   !/^[a-f0-9-]{36}$/i.test(env.INSUREIT_AGENT_D_LOCAL_INSTANCE_NONCE??'')||
   !env.INSUREIT_AI_AUTO_BOOKING_OPERATOR_EMAIL||
   !env.INSUREIT_AI_AUTO_BOOKING_OPERATOR_PASSWORD||
   !env.INSUREIT_AGENT_D_ISOLATED_RUN_TOKEN||
   env.SUPABASE_SERVICE_ROLE_KEY!==service)
   fail('application/Auth/PG origin or isolated operator/token mismatched CLI');
const nonce=env.INSUREIT_AGENT_D_LOCAL_INSTANCE_NONCE;
if(query("select public.agent_d_local_instance_attested_v1('"+nonce+"'::uuid)")!=='t')
 fail('database nonce not independently attested');
async function check(path,headers){
 const r=await fetch(new URL(path,api),{headers,redirect:'error',signal:AbortSignal.timeout(7000)});
 if(!r.ok)fail('real local '+path+' response '+r.status);
}
await check('/auth/v1/health',{'apikey':anon});
await check('/storage/v1/bucket',{'apikey':service,'Authorization':'Bearer '+service});
console.log('VERIFIED: actual local Docker Auth+Storage+Postgres, D database nonce and app origin MATCH. No booking attempted.');
