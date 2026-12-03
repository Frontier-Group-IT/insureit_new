#!/usr/bin/env node
// Safe local assembler: Git fetch and disposable worktree only. NEVER merges,
// deploys, modifies production/active n8n, or silently resolves conflicts.
import {spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,relative,dirname,join} from 'node:path';
const branches=[
 ['A-unified','fix/agent-a-consolidated-motor-finalizer-20261203'],
 ['A-original','fix/agent-a-original-pdf-nonprod-harness-20261203'],
 ['B','fix/ai-intake-exceptions-agent-b-20261203'],
 ['C','fix/ai-intake-unsupported-agent-c-20261203'],
 ['D','feat/agent-d-atomic-nonmotor-20261203'],
 ['E','test/agent-e-canonical-e2e-verification-20261203']
];
function git(args,cwd,required=true){
 const r=spawnSync('git',args,{cwd,encoding:'utf8',maxBuffer:32*1024*1024,
   env:{...process.env,GIT_TERMINAL_PROMPT:'0'}});
 if(r.error||(required&&r.status!==0))throw Error('git '+args.join(' ')+' : '+(r.stderr||r.error?.message||'').slice(0,350));
 return r;
}
const root=git(['rev-parse','--show-toplevel'],process.cwd()).stdout.trim();
if(!existsSync(join(root,'.git')))throw Error('Run inside original INSUREIT git checkout');
if(!process.argv[2])throw Error('Provide a NEW directory outside the checkout');
const target=resolve(process.argv[2]);
if(target===root||relative(root,target)===''||!relative(root,target).startsWith('..'))
 throw Error('Destination must be outside INSUREIT checkout');
if(existsSync(target))throw Error('Destination exists; do not overwrite any existing database or worktree');
const remote=git(['remote','get-url','origin'],root).stdout.trim();
if(!/github\.com[:/]Frontier-Group-IT\/insureit_new(?:\.git)?$/i.test(remote))
 throw Error('Untrusted Git origin');
for(const [owner,name] of branches){
 const sha=git(['ls-remote','--heads','origin',name],root).stdout.trim().split(/\s+/)[0];
 if(!/^[a-f0-9]{40}$/.test(sha))throw Error('Missing expected '+owner+' branch');
 git(['fetch','--no-tags','origin','+refs/heads/'+name+':refs/remotes/origin/'+name],root);
}
git(['fetch','--no-tags','origin','+refs/heads/main:refs/remotes/origin/main'],root);
git(['worktree','add','--detach',target,'refs/remotes/origin/main'],root);
const owned=new Map(),collisions=[];
for(const [owner,branch] of branches){
 const base='refs/remotes/origin/main',head='refs/remotes/origin/'+branch;
 const rows=git(['diff','--name-status','--diff-filter=ACMR',base+'...'+head],root)
   .stdout.trim().split('\n').filter(Boolean);
 for(const row of rows){
  const file=row.split('\t').at(-1);
  if(!/^(apps\/web-portal\/|infra\/policy-learning\/|infra\/n8n-local\/|supabase\/migrations\/|scripts\/ai-intake-agent-b\/|\.github\/workflows\/)/.test(file))continue;
  const blob=git(['rev-parse',head+':'+file],root,false);
  if(blob.status!==0)throw Error('Cannot resolve '+owner+' '+file);
  const sha=blob.stdout.trim();
  if(owned.has(file)){
   const previous=owned.get(file);
   if(previous.sha!==sha)collisions.push({file,firstOwner:previous.owner,secondOwner:owner,firstSha:previous.sha,secondSha:sha});
   continue; // NEVER silently overwrite a competing implementation.
  }
  const bytes=spawnSync('git',['show',head+':'+file],{cwd:root,maxBuffer:40*1024*1024});
  if(bytes.status!==0)throw Error('Cannot read '+owner+' '+file);
  mkdirSync(dirname(join(target,file)),{recursive:true});
  writeFileSync(join(target,file),bytes.stdout);
  owned.set(file,{owner,sha});
 }
}
const refs=Object.fromEntries(branches.map(([o,b])=>[o,git(['rev-parse','refs/remotes/origin/'+b],root).stdout.trim()]));
const report={kind:'LOCAL_ONLY_NOT_REVIEWED',base:git(['rev-parse','refs/remotes/origin/main'],root).stdout.trim(),
 refs,overlaidFiles:owned.size,collisions,readyForBooking:false,productionReleaseApproved:false};
writeFileSync(join(target,'AGENT_E_LOCAL_INTEGRATION_CONFLICTS.json'),JSON.stringify(report,null,2)+'\n');
if(collisions.length){
 console.error('BLOCKED '+collisions.length+' cross-PR collisions (see AGENT_E_LOCAL_INTEGRATION_CONFLICTS.json)');
 for(const item of collisions)console.error(item.file+' '+item.firstOwner+' vs '+item.secondOwner);
 process.exitCode=2;
}else console.log('Assembled LOCAL ONLY, no collisions; separate auth/schema/source checks still required');
