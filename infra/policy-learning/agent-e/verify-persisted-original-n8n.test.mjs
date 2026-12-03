import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {verifyPersistedOriginalN8nProof} from './verify-persisted-original-n8n.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const bytes=Buffer.concat([Buffer.from('%PDF-1.4\n'),Buffer.alloc(1200,32)]);
const doc='11111111-1111-4111-8111-111111111111',intake='PIR-261202-41FF80',page='NONPRODUCTION TEST CONTENT';
const json=x=>({data:{main:[[{json:x}]]}});
const original={intake_number:intake,document_id:doc};
const execution={id:'4167',workflowId:'Oum88IdV3q25yJwW',status:'success',mode:'manual',
  data:{resultData:{runData:{
   'Manual Only - No Production':[json(original)],
   'Agent B Original Binary SHA256 (INACTIVE ONLY)':[json({original_pdf_sha256:sha(bytes)})],
   'Agent C Extract Original PDF Pages (INACTIVE)':[json({numpages:1,text:[page]})],
   'Agent C Protected Source Handoff (INACTIVE)':[json({ok:true,sourceShapeReady:true,protectedSourceCertified:false})]
 }}}};
const entry={intakeNumber:intake,pdf:bytes,independentOriginalSha:sha(bytes),
 document:{id:doc,intake_number:intake,is_current:true,mime_type:'application/pdf',
 storage_bucket:'policy-documents',file_size:bytes.length},
 execution,pages:[page],parser:()=>({ok:true,layout:'iffco_cpm',businessLine:'non_motor',
  fields:{sumInsuredPaise:685000000},premium:{netPaise:1483000,taxPaise:266940,roundingPaise:0,grossPaise:1749940},sourceRisk:{}})};
test('Real-schema C preview/handoff cannot impersonate absent Agent D original evidence node',async()=>{
 await assert.rejects(()=>verifyPersistedOriginalN8nProof(entry),/missing_exact_n8n_node:Agent D Verified Original Binary Evidence/);
});
test('Current private PDF byte/source-page drift fails before missing node',async()=>{
 await assert.rejects(()=>verifyPersistedOriginalN8nProof({...entry,pdf:Buffer.concat([bytes,Buffer.from('CHANGE')])}),/current_protected_document_identity_failed/);
 await assert.rejects(()=>verifyPersistedOriginalN8nProof({...entry,independentOriginalSha:'0'.repeat(64)}),/independently_pinned_original_sha_mismatch/);
 await assert.rejects(()=>verifyPersistedOriginalN8nProof({...entry,pages:['TAMPERED']}),/independently_extracted_original_pages_do_not_match_n8n/);
});
test('Execution identity cannot be caller-relabelled to a different n8n workflow',async()=>{
 await assert.rejects(()=>verifyPersistedOriginalN8nProof({...entry,execution:{...execution,workflowId:'wrong'}}),/inactive_n8n_execution_identity_unverified/);
 await assert.rejects(()=>verifyPersistedOriginalN8nProof({...entry,execution:{...execution,status:'running'}}),/inactive_n8n_execution_identity_unverified/);
});
