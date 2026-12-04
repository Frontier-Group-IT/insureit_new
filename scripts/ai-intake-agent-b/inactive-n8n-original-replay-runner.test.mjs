import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {runInactiveOriginalPdfIntegration,AgentBReplayError} from './inactive-n8n-original-replay-runner.mjs';
const bytes=Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(1500,65)]);
const sha=createHash('sha256').update(bytes).digest('hex');
const intakeNumber='PIR-261202-D95E82',documentId='dc6788e3-2381-455f-b8e2-b8c9bf3b85ff';
const source={intakeNumber,intakeId:'592bff34-6517-4510-9db3-69cc479728b4',documentId,sourceDocumentIdentityChecked:true,autoBookAllowed:false,originalPdfBytes:bytes,pdfByteLength:bytes.length,pdfSha256:sha,parserRevision:'bridge-v1'};
const runData={
 'Agent B Original Binary SHA256 (INACTIVE ONLY)':[ {data:{main:[[{json:{original_pdf_sha256:sha}}]]}}],
 'Agent C Extract Original PDF Pages (INACTIVE)':[ {data:{main:[[{json:{numpages:2,text:['first original page','second original page']}}]]}}],
 'Agent C Verified Source Preview (INACTIVE)':[ {data:{main:[[{json:{intakeNumber,pagesSupplied:2,pageLevelProvenanceAvailable:true,autoBookAllowed:false,canonicalBookingTestAllowed:false,sourceTextChecksPassed:true,sourceFieldEvidenceCount:23,sourceAccountingIssues:['source_tax_head_unverified']}}]]}}]
};
let invoked=0;const n8n={
 getWorkflowDetails:async()=>({workflow:{id:'Oum88IdV3q25yJwW',active:false,activeVersionId:null,canExecute:true}}),
 testWorkflow:async args=>{invoked++;assert.equal(args.workflowId,'Oum88IdV3q25yJwW');assert.equal(args.pinData['Manual Only - No Production'][0].binary.data.mimeType,'application/pdf');return {executionId:'9012',status:'success'};},
 getWorkflowExecution:async()=>({execution:{status:'success'},data:{resultData:{runData}}})
};
const freshLedger=()=>{const claims=new Map();return {
 claim:async ({key})=>{if(claims.has(key))return {claimed:false};const token='test-claim-'+key.slice(0,16);claims.set(key,{token,status:'claimed'});return {claimed:true,token};},
 complete:async ({key,token,executionId})=>{const v=claims.get(key);if(v?.token!==token||v.status!=='claimed')return {completed:false};claims.set(key,{token,status:'completed',executionId});return {completed:true};}
}};
const args={intakeNumber,loadPrivatePdf:async()=>source,n8n,expectedCurrentSha256:sha,expectedParserRevision:'bridge-v1',expectedDocumentId:documentId,replayLedger:freshLedger()};
await assert.rejects(()=>runInactiveOriginalPdfIntegration({...args,replayLedger:null}),/ATOMIC_REPLAY_LEDGER_REQUIRED/);
const success=await runInactiveOriginalPdfIntegration(args);
assert.equal(success.executionId,'9012');
assert.match(success.idempotencyKey,/^[a-f0-9]{64}$/);
await assert.rejects(()=>runInactiveOriginalPdfIntegration(args),/DUPLICATE_OR_UNCERTAIN_REPLAY_CLAIM/);
assert.equal((await runInactiveOriginalPdfIntegration({...args,replayLedger:freshLedger()})).idempotencyKey,success.idempotencyKey);
assert.equal(new AgentBReplayError('STALE').retryable,false);
assert.equal(success.verifiedN8nExecution,true);
assert.equal(success.pages.length,2);
assert.equal(success.sourceCheckPassed,true);
assert.equal(success.protectedCanonicalBookingAllowed,false);
assert.equal(invoked,2); // Two distinct atomic ledgers; duplicate on same ledger was blocked BEFORE n8n.
await assert.rejects(()=>runInactiveOriginalPdfIntegration({...args,expectedCurrentSha256:'0'.repeat(64)}),/CURRENT_DOCUMENT_OR_REVISION_CHANGED/);
await assert.rejects(()=>runInactiveOriginalPdfIntegration({...args,expectedDocumentId:'11111111-1111-4111-8111-111111111111'}),/CURRENT_DOCUMENT_OR_REVISION_CHANGED/);
await assert.rejects(()=>runInactiveOriginalPdfIntegration({...args,expectedParserRevision:'changed'}),/CURRENT_DOCUMENT_OR_REVISION_CHANGED/);
await assert.rejects(()=>runInactiveOriginalPdfIntegration({...args,replayLedger:freshLedger(),n8n:{...n8n,getWorkflowDetails:async()=>({workflow:{id:'Oum88IdV3q25yJwW',active:true,activeVersionId:'live',canExecute:true}})}}),/WORKFLOW_NOT_INACTIVE/);
await assert.rejects(()=>runInactiveOriginalPdfIntegration({...args,replayLedger:freshLedger(),n8n:{...n8n,getWorkflowExecution:async()=>({execution:{status:'success'},data:{resultData:{runData:{...runData,'Agent B Original Binary SHA256 (INACTIVE ONLY)':[ {data:{main:[[{json:{original_pdf_sha256:'f'.repeat(64)}}]]}}]}}}})}}),/INACTIVE_N8N_BINARY_HASH_MISMATCH/);
await assert.rejects(()=>runInactiveOriginalPdfIntegration({...args,replayLedger:freshLedger(),n8n:{...n8n,getWorkflowExecution:async()=>({execution:{status:'success'},data:{resultData:{runData:{...runData,'Agent C Extract Original PDF Pages (INACTIVE)':[ {data:{main:[[{json:{numpages:2,text:['joined text']}}]]}}]}}}})}}),/INDIVIDUAL_SOURCE_PAGES_NOT_PROVEN/);
console.log('PASS: connector-driven inactive n8n SHA, current document, parser revision, actual execution ID and individual-page proof negatives');
