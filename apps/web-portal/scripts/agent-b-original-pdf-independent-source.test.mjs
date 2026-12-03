import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {certifyCurrentOriginalAgainstN8n,AGENT_B_PRIOR_ORIGINAL_EXECUTIONS}
 from '../lib/agent-b-original-pdf-independent-source.mjs';
const intakeNumber='PIR-261202-EF9191';
const intakeId='7e874e1e-37da-4cf1-9cb4-85bfd44e48e9';
const documentId='bb044cb4-f102-4b8a-be92-14b3a62a5875';
const bytes=Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(1800,65)]);
const sha=createHash('sha256').update(bytes).digest('hex');
const intake={id:intakeId,intake_number:intakeNumber,status:'processing',final_policy_id:null};
const document={id:documentId,intake_id:intakeId,is_current:true,storage_bucket:'policy-documents',storage_path:'intakes/'+intakeId+'/original.pdf',mime_type:'application/pdf',file_size:bytes.length};
const queue={intake_id:intakeId,document_id:documentId,parser_id:null,parser_revision:null,extraction_fingerprint:null,state:'exception'};
const pack=json=>[{data:{main:[[{json}]]}}];
const data={
 'Manual Only - No Production':pack({intake_number:intakeNumber,intake_id:intakeId,document_id:documentId}),
 'Agent B Original Binary SHA256 (INACTIVE ONLY)':pack({original_pdf_sha256:sha}),
 'Agent D Verified Original Binary Evidence':pack({contract:'insureit-original-binary-evidence-v2',verificationLevel:'N8N_BINARY_OBSERVED',protectedSourceCertified:false,autoBookAllowed:false,inactiveWorkflowId:'Oum88IdV3q25yJwW',intakeNumber,documentId,originalByteLength:bytes.length,originalPdfSha256:sha,pageEvidence:['First source page','Second source page'].map((v,i)=>({page:i+1,characters:v.length,textSha256:createHash('sha256').update(v).digest('hex')}))}),
 'Agent C Extract Original PDF Pages (INACTIVE)':pack({numpages:2,text:['First source page','Second source page']}),
 'Agent B Validate Re-extracted PDF (TEST ONLY)':pack({sourceChecksPassed:true,checksPassed:24,checksTotal:24})
};
const exec={id:'4166',workflowId:'Oum88IdV3q25yJwW',status:'success',mode:'manual',data:{resultData:{runData:data}}};
function source({sourceBytes=bytes,oldDoc=document,newDoc=document,oldQueue=queue,newQueue=queue,sourceIntake=intake,etagAfter='etag-original-123456789',objectId='33333333-3333-4333-8333-333333333333'}={}){
 let infoCount=0;
 const count={policy_intake_requests:0,policy_intake_documents:0,policy_intake_ai_processing_queue:0};
 return {
  storage:{from(bucket){assert.equal(bucket,'policy-documents');return{info:async()=>({data:{id:objectId,size:bytes.length,etag:++infoCount===1?'etag-original-123456789':etagAfter},error:null}),download:async()=>({data:{arrayBuffer:async()=>sourceBytes},error:null})};}},
  from(table){const query={
   select(){return this;},eq(){return this;},limit(){return this;},
   then(resolve,reject){count[table]++;const val=table==='policy_intake_requests'?sourceIntake:
      table==='policy_intake_documents'?(count[table]===1?oldDoc:newDoc):
      (count[table]===1?oldQueue:newQueue);
    return Promise.resolve({data:[val],error:null}).then(resolve,reject);
   }
  };return query;}
 };
}
const run=(db,execution=exec,id=intakeNumber)=>certifyCurrentOriginalAgainstN8n({
 intakeNumber:id,sourceDb:db,loadN8nExecution:async name=>{
 assert.equal(name,'4166');return execution;
 }});
assert.equal(AGENT_B_PRIOR_ORIGINAL_EXECUTIONS[intakeNumber].executionId,'4166');
const ok=await run(source());
assert.equal(ok.ok,true);
assert.equal(ok.originalExecutionId,'4166');
assert.equal(ok.documentId,documentId);
assert.equal(ok.originalPdfSha256,sha);
assert.equal(ok.pageEvidence.length,2);
assert.equal(ok.storageObjectIdentity.id,'33333333-3333-4333-8333-333333333333');
assert.equal(ok.storageObjectIdentity.etag,'etag-original-123456789');
assert.equal(ok.pageEvidence[0].textSha256,createHash('sha256').update('First source page').digest('hex'));
assert.equal(ok.autoBookAllowed,false);
assert.equal(ok.sourceAdmitted,false);
assert.equal(ok.parserRevision,null);
assert.equal((await run(source({sourceBytes:Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(1800,66)])}))).code,'saved_n8n_v2_binary_observation_not_valid');
assert.equal((await run(source({etagAfter:'etag-swapped-after'}))).code,'current_original_document_revision_raced');
assert.equal((await run(source({newDoc:{...document,id:'11111111-1111-4111-8111-111111111111'}}))).code,'current_original_document_revision_raced');
assert.equal((await run(source({oldQueue:{...queue,document_id:'11111111-1111-4111-8111-111111111111'}}))).code,'current_document_or_queue_identity_mismatch');
assert.equal((await run(source(),{...exec,workflowId:'0uGscm0WUegvxa6V'})).code,'n8n_execution_identity_or_result_invalid');
assert.equal((await run(source(),{...exec,data:{resultData:{runData:{...data,
 'Agent C Extract Original PDF Pages (INACTIVE)':pack({numpages:2,text:['merged']})}}}})).code,'independent_n8n_pdf_page_evidence_missing');
assert.equal((await run(source(),{...exec,data:{resultData:{runData:{...data,
 'Manual Only - No Production':pack({intake_number:intakeNumber,intake_id:intakeId,document_id:'11111111-1111-4111-8111-111111111111'})}}}})).code,'original_pdf_sha_or_document_mismatch');
assert.equal((await certifyCurrentOriginalAgainstN8n({intakeNumber:'PIR-261202-26A988',sourceDb:source(),loadN8nExecution:async()=>exec})).code,'source_intake_not_allowlisted');
console.log('PASS: independent current private Storage info ID/etag and PDF bytes versus saved v2 n8n 4166; page hashes, parser hold and source replacement denial');
