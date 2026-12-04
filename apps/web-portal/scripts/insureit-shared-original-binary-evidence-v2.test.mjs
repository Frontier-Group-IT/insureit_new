import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {
 SHARED_ORIGINAL_EVIDENCE_VERSION,canonicalSourceFieldDigest,
 verifyInactiveBinaryObservation,certifySharedCurrentOriginalV2
} from '../lib/insureit-shared-original-binary-evidence-v2.mjs';
const sha=v=>createHash('sha256').update(v).digest('hex');
const uuid='11111111-1111-4111-8111-111111111111';
const intake='PIR-261202-41FF80';
const doc='22222222-2222-4222-8222-222222222222';
const obj='33333333-3333-4333-8333-333333333333';
const original=Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(2200,65)]);
const digest=sha(original),pages=['Independent native page one','Independent native page two'];
const fields={insured:'EXAMPLE',policyNo:'TEST-123'};
const premium={netPaise:71400,taxPaise:12800,totalPaise:84200};
const sourceRisk={category:'engineering_cpm'};
const srcDigest=canonicalSourceFieldDigest({fields,premium,sourceRisk});
const serializationCheck=sha(JSON.stringify({fields:{insured:'EXAMPLE',policyNo:'TEST-123'},premium:{netPaise:71400,taxPaise:12800,totalPaise:84200},sourceRisk:{category:'engineering_cpm'}}));
assert.equal(srcDigest,serializationCheck);
assert.equal(srcDigest,canonicalSourceFieldDigest({
 sourceRisk:{category:'engineering_cpm'},premium:{totalPaise:84200,taxPaise:12800,netPaise:71400},
 fields:{policyNo:'TEST-123',insured:'EXAMPLE'}}));
assert.throws(()=>canonicalSourceFieldDigest({fields,premium:{net:Infinity},sourceRisk}),/SOURCE_NUMBER_NOT_SAFE_INTEGER/);
assert.throws(()=>canonicalSourceFieldDigest({fields,premium:{net:undefined},sourceRisk}),/SOURCE_VALUE_NOT_JSON/);
const observation={contract:SHARED_ORIGINAL_EVIDENCE_VERSION,verificationLevel:'N8N_BINARY_OBSERVED',
 protectedSourceCertified:false,autoBookAllowed:false,intakeNumber:intake,intakeId:uuid,documentId:doc,
 inactiveWorkflowId:'Oum88IdV3q25yJwW',n8nExecutionId:null,
 actualExecutionIdOrigin:'PERSISTED_EXECUTION_METADATA',originalPdfSha256:digest,
 originalByteLength:original.length,extractedPageCount:pages.length,
 pageEvidence:pages.map((p,i)=>({page:i+1,characters:p.length,textSha256:sha(p)})),
 parserId:'agent_c_iffco_cpm_original_pdf',parserRevision:null,
 sourceFieldDigest:null,extractionFingerprint:null};
const item=json=>[{data:{main:[[{json}]]}}];
const runData={
 'Agent D Verified Original Binary Evidence':item(observation),
 'Manual Only - No Production':item({intake_number:intake,intake_id:uuid,document_id:doc}),
 'Agent B Original Binary SHA256 (INACTIVE ONLY)':item({original_pdf_sha256:digest}),
 'Agent C Extract Original PDF Pages (INACTIVE)':item({numpages:pages.length,text:pages})
};
const exec={id:'4200',workflowId:'Oum88IdV3q25yJwW',status:'success',mode:'manual',data:{resultData:{runData}}};
assert.equal(verifyInactiveBinaryObservation({execution:exec,intakeNumber:intake,documentId:doc}).sha256,digest);
assert.throws(()=>verifyInactiveBinaryObservation({execution:{...exec,workflowId:'0uGscm0WUegvxa6V'},intakeNumber:intake,documentId:doc}),/EXECUTION_IDENTITY_INVALID/);
assert.throws(()=>verifyInactiveBinaryObservation({execution:{...exec,data:{resultData:{runData:{...runData,'Agent D Verified Original Binary Evidence':item({...observation,protectedSourceCertified:true})}}}},intakeNumber:intake,documentId:doc}),/OBSERVATION_CONTRACT_INVALID/);
assert.throws(()=>verifyInactiveBinaryObservation({execution:{...exec,data:{resultData:{runData:{...runData,'Agent C Extract Original PDF Pages (INACTIVE)':item({numpages:2,text:['tampered',pages[1]]})}}}},intakeNumber:intake,documentId:doc}),/PAGE_EVIDENCE_DIGEST_MISMATCH/);
const path='intakes/'+uuid+'/original.pdf';
const d={id:doc,intake_id:uuid,is_current:true,storage_bucket:'policy-documents',storage_path:path,mime_type:'application/pdf',file_size:original.length};
const q={intake_id:uuid,document_id:doc,parser_id:'agent_c_iffco_cpm_original_pdf',parser_revision:'rev2',extraction_fingerprint:'a'.repeat(64),state:'verified'};
const r={id:uuid,intake_number:intake,status:'processing',final_policy_id:null};
const stored={id:obj,bucket:'policy-documents',path,size:original.length,etag:'private-etag-v2-123456'};
function db({bytes=original,docAfter=d,queueBefore=q,queueAfter=q,intakeAfter=r}={}){
 const calls={policy_intake_requests:0,policy_intake_documents:0,policy_intake_ai_processing_queue:0};
 return {
  storage:{from:bucket=>{assert.equal(bucket,'policy-documents');return {download:async()=>({data:{arrayBuffer:async()=>bytes},error:null})};}},
  from:table=>({select(){return this;},eq(){return this;},limit(){return this;},
    then(resolve,reject){const count=++calls[table];const value=table==='policy_intake_requests'?(count===1?r:intakeAfter):
      table==='policy_intake_documents'?(count===1?d:docAfter):(count===1?queueBefore:queueAfter);
     return Promise.resolve({data:[value],error:null}).then(resolve,reject);}})
 };
}
function capabilities({bytes=original,docAfter=d,queueBefore=q,queueAfter=q,intakeAfter=r,etagAfter=stored.etag,execution=exec,fieldsDigest=srcDigest}={}){
 let count=0;
 return {intakeNumber:intake,serverDb:db({bytes,docAfter,queueBefore,queueAfter,intakeAfter}),
  storageObjectIdentity:async()=>({...stored,etag:++count===1?stored.etag:etagAfter}),
  loadSavedN8nExecution:async()=>execution,
  parseCurrentOriginalBytes:async input=>{
   assert.equal(input.intakeNumber,intake);
   return {intakeNumber:intake,documentId:doc,parserId:'agent_c_iffco_cpm_original_pdf',
    parserRevision:'rev2',sourceTextChecksPassed:true,fields,premium,sourceRisk,
    extractionFingerprint:'a'.repeat(64),sourceFieldDigest:fieldsDigest,
    pageEvidence:pages.map((p,i)=>({page:i+1,textSha256:sha(p)}))}
  }
 };
}
const yes=await certifySharedCurrentOriginalV2(capabilities());
assert.equal(yes.ok,true);
assert.equal(yes.verificationLevel,'SERVER_SOURCE_CERTIFIED');
assert.equal(yes.independentlyVerifiedCurrentStorage,true);
assert.equal(yes.sourceAdmitted,true);
assert.equal(yes.sourceFieldDigest,srcDigest);
assert.equal(yes.storageObject.id,obj);
assert.equal(yes.n8nExecutionId,'4200');
assert.equal(yes.autoBookAllowed,false);
const altered=Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(2200,66)]);
assert.equal((await certifySharedCurrentOriginalV2(capabilities({bytes:altered}))).code,'CURRENT_STORAGE_SHA_DIFFERS_FROM_N8N');
assert.equal((await certifySharedCurrentOriginalV2(capabilities({etagAfter:'etag-different-after-download'}))).code,'SOURCE_CHANGED_DURING_CERTIFICATION');
assert.equal((await certifySharedCurrentOriginalV2(capabilities({docAfter:{...d,id:obj}}))).code,'SOURCE_CHANGED_DURING_CERTIFICATION');
assert.equal((await certifySharedCurrentOriginalV2(capabilities({queueAfter:{...q,extraction_fingerprint:'b'.repeat(64)}}))).code,'SOURCE_CHANGED_DURING_CERTIFICATION');
const unadmitted=await certifySharedCurrentOriginalV2(capabilities({queueBefore:{...q,state:'exception',extraction_fingerprint:null},queueAfter:{...q,state:'exception',extraction_fingerprint:null}}));
assert.equal(unadmitted.ok,true);
assert.equal(unadmitted.sourceAdmitted,false);
assert.equal((await certifySharedCurrentOriginalV2({...capabilities(),intakeNumber:'PIR-261202-26A988'})).code,'INTAKE_NOT_AUTOMATION_SCOPE');
console.log('PASS: shared v2 persisted n8n observation vs independently current Storage byte/object identity, D canonical source digest, page SHA, parser/fingerprint and swap/replacement/Marine negatives');
