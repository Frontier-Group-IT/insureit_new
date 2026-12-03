import assert from 'node:assert/strict';
import {runAgentBUiicViaAgentDIsolated as run} from '../lib/agent-b-uiic-agent-d-isolated-finalizer.mjs';
const doc='bb044cb4-f102-4b8a-be92-14b3a62a5875',intakeId='7e874e1e-37da-4cf1-9cb4-85bfd44e48e9';
const actor='11111111-1111-4111-8111-111111111111';
const number='PIR-261202-EF9191';
const env={VERCEL_ENV:'preview',INSUREIT_AGENT_B_ISOLATED_UIIC_FINALIZE:'enabled-in-isolated-test',INSUREIT_AGENT_B_ISOLATED_SUPABASE_REF:'abcdefghijabcdefghij',NEXT_PUBLIC_SUPABASE_URL:'https://abcdefghijabcdefghij.supabase.co'};
const proof={ok:true,intakeNumber:number,independentCurrentStorageShaVerified:true,
 sourceAdmitted:false,autoBookAllowed:false,documentId:doc,
 originalPdfSha256:'a'.repeat(64),originalExecutionId:'4160',
 pageEvidence:[{page:1,chars:1250,textSha256:'b'.repeat(64)}],
 parserId:'united_india_two_wheeler_tp_native_pdf',
 parserRevision:'bridge-v1',processingFingerprint:'c'.repeat(64)};
const source={policyNumber:'INDEPENDENTLY-VERIFIED-ORIGINAL',issuanceDate:'2026-11-23',
 odFrom:'2026-11-24',odUpto:'2027-11-23',tpUpto:'2027-11-23',
 cpaUpto:null,od:0,tp:714,cpa:0,net:714,cgst:64,sgst:64,igst:0,gross:842,evidencePageLabelsVerified:true};
const handoff={independentOriginalSourceMatched:true,actorVerified:true,existingAtomicClaimVerified:true,
 operatorId:actor,intakeId,expectedRevision:4,sourceFieldDigest:'d'.repeat(64),
 sourceFieldsIndependentlyVerified:true,source,payload:{policy:{policyNumber:source.policyNumber}}};
let rpcCalls=0;
const db={rpc:async (name,args)=>{
 rpcCalls++;assert.equal(name,'agent_d_uiic_protected_finalize_v1');
 assert.equal(args.p_source.originalPdfSha256,proof.originalPdfSha256);
 assert.equal(args.p_source.cgst,64);assert.equal(args.p_source.sgst,64);
 assert.equal(args.p_source.gross,842);
 assert.equal(args.p_source.originalBinaryVerifiedByBackend,true);
 assert.equal(args.p_source.inactiveN8nExecutionId,'4160');
 return {data:{ok:true,policyId:actor},error:null};
}};
const args={intakeNumber:number,env,certifyOriginal:async()=>proof,getAuthenticatedCanonicalHandoff:async()=>handoff,isolatedDb:db};
const success=await run(args);
assert.equal(success.ok,true);
assert.equal(success.policyId,actor);
assert.equal(rpcCalls,1);
async function refused(change,reason){
 const x=await run({...args,...change});
 assert.equal(x.ok,false);assert.equal(x.code,reason);
}
await refused({env:{...env,NEXT_PUBLIC_SUPABASE_URL:'https://ilzhsfqqjyppzzvfscmh.supabase.co'}},'independent_nonproduction_database_not_configured');
await refused({env:{...env,VERCEL_ENV:'production'}},'independent_nonproduction_database_not_configured');
await refused({certifyOriginal:async()=>({...proof,independentCurrentStorageShaVerified:false})},'independent_original_pdf_and_inactive_n8n_unverified');
await refused({certifyOriginal:async()=>({...proof,processingFingerprint:null})},'uiic_parser_not_admitted_to_current_queue');
await refused({certifyOriginal:async()=>({...proof,parserId:null})},'uiic_parser_not_admitted_to_current_queue');
await refused({certifyOriginal:async()=>({...proof,originalExecutionId:'4159'})},'independent_original_pdf_and_inactive_n8n_unverified');
await refused({getAuthenticatedCanonicalHandoff:async()=>({...handoff,actorVerified:false})},'authenticated_actor_draft_claim_or_field_evidence_missing');
await refused({getAuthenticatedCanonicalHandoff:async()=>({...handoff,existingAtomicClaimVerified:false})},'authenticated_actor_draft_claim_or_field_evidence_missing');
await refused({getAuthenticatedCanonicalHandoff:async()=>({...handoff,sourceFieldsIndependentlyVerified:false})},'authenticated_actor_draft_claim_or_field_evidence_missing');
await refused({getAuthenticatedCanonicalHandoff:async()=>({...handoff,source:{...source,gross:842.52}})},'insurer_source_premium_coverage_or_page_evidence_conflict');
await refused({getAuthenticatedCanonicalHandoff:async()=>({...handoff,source:{...source,issuanceDate:'2026-13-40'}})},'insurer_source_premium_coverage_or_page_evidence_conflict');
const before=rpcCalls;
await refused({certifyOriginal:async()=>({...proof,processingFingerprint:null})},'uiic_parser_not_admitted_to_current_queue');
assert.equal(rpcCalls,before);
const rejected=await run({...args,isolatedDb:{rpc:async()=>({data:null,error:{code:'42883'}})}});
assert.equal(rejected.code,'agent_d_protected_finalizer_refused_or_not_installed');
console.log('PASS: real D protected RPC adapter invoked only with current independently certified PDF and server actor/claim; source and prod negatives fail before write');
