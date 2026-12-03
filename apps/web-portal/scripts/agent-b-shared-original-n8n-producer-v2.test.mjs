import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {runInNewContext} from 'node:vm';

const source=readFileSync('infra/n8n-local/extensions/agent-b-shared-original-binary-evidence-v2-inactive.js','utf8');
const sha=value=>createHash('sha256').update(value,'utf8').digest('hex');
const UUID='11111111-1111-4111-8111-111111111111';
const DOC='22222222-2222-4222-8222-222222222222';
const NUMBER='PIR-261202-41FF80';
const pages=['First source page: ₹ ₹', 'Second source page: भारत - JCB'];
const hash='a'.repeat(64);
const plain={
 'Manual Only - No Production':{json:{intake_number:NUMBER,intake_id:UUID,document_id:DOC,original_execution_id:'4111'},binary:{data:{
  mimeType:'application/pdf',bytes:128999,id:'filesystem-v2:workflows/0uGscm0WUegvxa6V/executions/4111/binary_data/a',
  data:'filesystem-v2'}}},
 'Agent B Original Binary SHA256 (INACTIVE ONLY)':{json:{intake_number:NUMBER,intake_id:UUID,document_id:DOC,original_pdf_sha256:hash}},
 'Agent C Extract Original PDF Pages (INACTIVE)':{json:{numpages:pages.length,text:pages}},
 'Agent B UIIC Exact Product Insurer Router (READ ONLY)':{json:{intercepted:false}},
 'Agent C Verified Source Preview (INACTIVE)':{json:{layout:'iffco_cpm',sourceTextChecksPassed:true}}
};
function test(n=plain){
 const scope={$:name=>({first:()=>n[name]})};
 const items=runInNewContext('(function(){'+source+'\n})()',scope,{timeout:5000});
 return JSON.parse(JSON.stringify(items[0].json));
}
const v=test();
assert.equal(v.contract,'insureit-original-binary-evidence-v2');
assert.equal(v.verificationLevel,'N8N_BINARY_OBSERVED');
assert.equal(v.protectedSourceCertified,false);
assert.equal(v.autoBookAllowed,false);
assert.equal(v.parserId,'agent_c_iffco_cpm_native_pdf_v1');
assert.equal(v.parserRevision,null);
assert.equal(v.sourceFieldDigest,null);
assert.equal(v.extractionFingerprint,null);
assert.equal(v.originalByteLength,128999);
assert.equal(v.pageEvidence.length,pages.length);
for(let i=0;i<pages.length;i++)assert.equal(v.pageEvidence[i].textSha256,sha(pages[i]));
assert.equal(v.pageEvidence[0].characters,pages[0].length);
assert.equal(v.n8nExecutionId,null);
assert.equal(v.actualExecutionIdOrigin,'PERSISTED_EXECUTION_METADATA');
assert.throws(()=>test({...plain,'Agent B Original Binary SHA256 (INACTIVE ONLY)':{json:{...plain['Agent B Original Binary SHA256 (INACTIVE ONLY)'].json,document_id:UUID}}}),/native_binary_sha_or_identity_missing/);
assert.throws(()=>test({...plain,'Agent C Extract Original PDF Pages (INACTIVE)':{json:{text:['joined source'],numpages:2}}}),/real_original_pdf_page_boundaries_missing/);
assert.throws(()=>test({...plain,'Manual Only - No Production':{...plain['Manual Only - No Production'],json:{...plain['Manual Only - No Production'].json,intake_number:'PIR-261202-26A988'}}}),/outside_automation_scope/);
const flexi=test({...plain,'Manual Only - No Production':{...plain['Manual Only - No Production'],json:{...plain['Manual Only - No Production'].json,intake_number:'PIR-261202-9A7F7D'}},
 'Agent B Original Binary SHA256 (INACTIVE ONLY)':{json:{...plain['Agent B Original Binary SHA256 (INACTIVE ONLY)'].json,intake_number:'PIR-261202-9A7F7D'}},
 'Agent C Verified Source Preview (INACTIVE)':{json:{layout:'iffco_flexi',sourceTextChecksPassed:true}}});
assert.equal(flexi.parserId,'agent_c_iffco_flexi_native_pdf_v1');
console.log('PASS: exact n8n v2 code producer hashes UTF-8 source page text identically to Node crypto, refuses stale IDs, page fabrication and Marine, matches Agent D native parser IDs');
