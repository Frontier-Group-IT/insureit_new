#!/usr/bin/env node
// Safe local assembler: Git fetch and disposable worktree only. NEVER merges,
// deploys, modifies production/active n8n, or silently resolves conflicts.
import {spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs';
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
// Resolve exactly one reviewed additive overlap: A's Motor stage and D's
// separate Non-Motor handler, pinned to both original implementation blob SHAs.
const shared='apps/web-portal/lib/ai-policy-auto-booking-server.ts';
const currentA=git(['rev-parse','refs/remotes/origin/fix/agent-a-original-pdf-nonprod-harness-20261203:'+shared],root).stdout.trim();
const currentD=git(['rev-parse','refs/remotes/origin/feat/agent-d-atomic-nonmotor-20261203:'+shared],root).stdout.trim();
const expectedA='cd3131d678f46f931356b0a78a6c6accbfab2bc3';
const expectedD='0a8004cdb5eceff31dfef2f43bdef1f006c47814';
const combined=join(target,'infra','policy-learning','agent-e','local-integration','overlays','ai-policy-auto-booking-server.integrated.ts');
const allowed=collisions.filter(c=>c.file===shared);
if(allowed.length&&currentA===expectedA&&currentD===expectedD&&existsSync(combined)){
 const source=readFileSync(combined,'utf8');
 if(!source.includes('runAgentAExactTwoLocalStage')||
    !source.includes('runAgentDNonMotorCandidateOnce')||
    source.indexOf('export async function runAgentDNonMotorCandidateOnce')!==
    source.lastIndexOf('export async function runAgentDNonMotorCandidateOnce'))
   throw Error('Integrated shared worker missing exact additive handlers');
 writeFileSync(join(target,shared),source);
 for(let i=collisions.length-1;i>=0;i--)if(collisions[i].file===shared)collisions.splice(i,1);
 console.log('Reviewed A + D nonconflicting worker handlers composed from pinned source SHA');
}else if(allowed.length)console.error('BLOCKED: A or D shared source blob advanced; rebuild reviewed overlay');
// Case-specific C/D source collision: real legacy UNSUPPORTED queue has NULL
// parser_revision. D v2 derives a version only after checking original binary,
// preserving the saved revision for previously verified queues.
// Accept only independently reviewed pinned C and D source revisions.
const bridge='infra/n8n-local/extensions/agent-c-protected-original-to-d-certifier.mjs';
const expectedC='31ae77f9506b1ab18d37478f85549f8e65b022d1';
const expectedBridgeD='30dabcbabfbf9660eb224f716354804b342530f3';
const bridgeC=git(['rev-parse','refs/remotes/origin/fix/ai-intake-unsupported-agent-c-20261203:'+bridge],root).stdout.trim();
const bridgeD=git(['rev-parse','refs/remotes/origin/feat/agent-d-atomic-nonmotor-20261203:'+bridge],root).stdout.trim();
if(collisions.some(x=>x.file===bridge)){
 if(bridgeC!==expectedC||bridgeD!==expectedBridgeD)
  throw Error('Unreviewed C/D original-source bridge revision drift');
 const corrected=git(['show','refs/remotes/origin/feat/agent-d-atomic-nonmotor-20261203:'+bridge],root).stdout;
 if(!corrected.includes('queue.state==="unsupported"&&queue.parser_revision==null')||
    !corrected.includes('"agent_c_original_binary_v2":queue.parser_revision')||
    !corrected.includes('n.parserRevision!==revision'))
  throw Error('D original-source guarded revision change missing');
 writeFileSync(join(target,bridge),corrected);
 for(let i=collisions.length-1;i>=0;i--)if(collisions[i].file===bridge)collisions.splice(i,1);
 console.log('Reviewed D null-revision-safe original-source bridge, exact C/D blob SHA matched');
}
// Third reviewed B/E source collision: both fix Magma 075015 diagnostic.
// B now delegates exact allowlisted hold-code rendering to a standalone
// sanitizing helper, preserving E's intent while adding input validation.
// Use B's verified helper, never broaden to arbitrary backend errors.
const queueFile='apps/web-portal/lib/ai-policy-onboarding-queue-server.ts';
const Bqueue='32f0d65aae2542f01a232b34b301585b91c9149c';
const Equeue='a9197564e75156d980f7b15a8ad06731e770368b';
const currentB=git(['rev-parse','refs/remotes/origin/fix/ai-intake-exceptions-agent-b-20261203:'+queueFile],root).stdout.trim();
const currentE=git(['rev-parse','refs/remotes/origin/test/agent-e-canonical-e2e-verification-20261203:'+queueFile],root).stdout.trim();
if(collisions.some(x=>x.file===queueFile)){
 if(currentB!==Bqueue||currentE!==Equeue)throw Error('Unreviewed B/E source hold diagnostic drift');
 const queueSource=git(['show','refs/remotes/origin/fix/ai-intake-exceptions-agent-b-20261203:'+queueFile],root).stdout;
 const helper=git(['show','refs/remotes/origin/fix/ai-intake-exceptions-agent-b-20261203:apps/web-portal/lib/agent-b-source-hold-display.mjs'],root).stdout;
 if(!queueSource.includes('displayProtectedIntakeHoldCode(r.last_error_code)')||
    !helper.includes("'held_source_or_identity_unverified'")||
    !helper.includes('allowedNonN8n.has(code)?code:null'))
  throw Error('B safe exact Magma source-hold diagnostic helper missing');
 writeFileSync(join(target,queueFile),queueSource);
 for(let i=collisions.length-1;i>=0;i--)if(collisions[i].file===queueFile)collisions.splice(i,1);
 console.log('Reviewed B original hold-code allowlist preserves E Magma 075015 root reason');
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
