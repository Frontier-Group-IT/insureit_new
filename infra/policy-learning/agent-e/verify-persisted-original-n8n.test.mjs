import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {verifyPersistedOriginalN8nProof} from './verify-persisted-original-n8n.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const bytes=Buffer.concat([Buffer.from('%PDF-1.4\n'),Buffer.alloc(1200,32),Buffer.from('\n%%EOF')]);
const intake='PIR-261202-41FF80',intakeId='22222222-2222-4222-8222-222222222222';
const documentId='11111111-1111-4111-8111-111111111111',page='SYNTHETIC TEST; NOT AN ORIGINAL PDF';
const json=v=>({data:{main:[[{json:v}]]}});
const saved={id:'9001',workflowId:'Oum88IdV3q25yJwW',status:'success',mode:'manual',
 data:{resultData:{runData:{
  'Agent B Original Binary SHA256 (INACTIVE ONLY)':[json({
   intake_number:intake,intake_id:intakeId,document_id:documentId,
   source_mode:'saved_original_binary',original_pdf_sha256:sha(bytes)
  })],
  'Agent C Collect Real Pages (INACTIVE)':[json({intakeNumber:intake,pages:[page],sourceVerified:false,currentDocumentMatched:false})],
  'Agent C Protected Source Handoff (INACTIVE)':[json({ok:true,protectedSourceCertified:false})]
 }}}};
const parser=()=>({ok:true,layout:'iffco_cpm',businessLine:'non_motor',fields:{sumInsuredPaise:685000000},
 premium:{netPaise:1483000,taxPaise:266940,roundingPaise:0,grossPaise:1749940},sourceRisk:{}});
const input={intakeNumber:intake,pdf:bytes,
 document:{id:documentId,intake_id:intakeId,intake_number:intake,is_current:true,
  mime_type:'application/pdf',storage_bucket:'policy-documents',file_size:bytes.length},
 queue:{state:'unsupported',parser_id:null,extraction_fingerprint:null,lease_id:null,leased_until:null,
  exception_codes:['unsupported_layout']},
 workflow:{id:'Oum88IdV3q25yJwW',active:false},
 execution:saved,independentOriginalSha:sha(bytes),pages:[page],parser};
const run=overrides=>verifyPersistedOriginalN8nProof({...input,...overrides});
test('v2 B+ C saved original nodes are checked without accepting a preview as booking authority',()=>{
 const v=run();assert.equal(v.contract,'insureit-agent-d-original-pdf-v2');
 assert.equal(v.parsedFinancialsExact,true);assert.equal(v.actorAuthenticated,false);
 assert.equal(v.canonicalPolicyBooked,false);assert.equal(v.autoBookAllowed,false);
});
test('v2 source cannot be certified by only a preview renamed to evidence',()=>{
 const other=structuredClone(saved);delete other.data.resultData.runData['Agent C Collect Real Pages (INACTIVE)'];
 assert.throws(()=>run({execution:other}),/exact_saved_node_missing:Agent C Collect Real Pages/);
});
test('original bytes and independent SHA, current document or pages changed -> fail closed',()=>{
 assert.throws(()=>run({independentOriginalSha:'0'.repeat(64)}),/independent_current_pdf_sha_mismatch/);
 assert.throws(()=>run({document:{...input.document,id:'33333333-3333-4333-8333-333333333333'}}),/B_saved_current_binary_intake_document_sha_mismatch/);
 assert.throws(()=>run({pages:['ALTERED']}),/C_saved_individual_page_current_original_parity_mismatch/);
});
test('workflow activation, execution mode or parser money drift fail closed',()=>{
 assert.throws(()=>run({workflow:{id:'Oum88IdV3q25yJwW',active:true}}),/workflow_inactive_status_missing/);
 assert.throws(()=>run({execution:{...saved,mode:'webhook'}}),/saved_inactive_original_execution_identity_mismatch/);
 assert.throws(()=>run({parser:()=>({...parser(),premium:{...parser().premium,roundingPaise:1}})}),/real_printed_original_money_mismatch/);
});
test('unsupported queue with a lease or forged parser fingerprint cannot be promoted',()=>{
 assert.throws(()=>run({queue:{...input.queue,lease_id:'88888888-8888-4888-8888-888888888888'}}),/unsupported_queue_unsafe_to_promote/);
 assert.throws(()=>run({queue:{...input.queue,extraction_fingerprint:'0'.repeat(64)}}),/unsupported_queue_unsafe_to_promote/);
});
