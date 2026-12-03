import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {verifyBinaryEvidence} from './verify-original-binary.mjs';
const sha=v=>createHash('sha256').update(v).digest('hex');
const pdf=Buffer.concat([Buffer.from('%PDF-1.4\n'),Buffer.alloc(1040,32)]);
const page='SOURCE ONLY TEST PAGE, NOT AN ACTUAL PRIVATE POLICY';
const meta={intakeNumber:'PIR-261202-9A7F7D',currentDocumentId:'11111111-1111-4111-8111-111111111111',
 currentStorageBucket:'policy-documents',currentStoragePath:'synthetic/never-production.pdf',
 currentFileSize:pdf.length,independentOriginalSha256:sha(pdf),queueParserId:'private-test-parser',
 queueParserRevision:'private-revision-1',queueFingerprint:sha('private synthetic extraction'),clockDateISO:'2026-12-03'};
const n8n={inactive:true,executionId:'9001',executionSucceeded:true,originalBinaryInputVerified:true,
 documentId:meta.currentDocumentId,storageBucket:meta.currentStorageBucket,storagePath:meta.currentStoragePath,
 parserId:meta.queueParserId,parserRevision:meta.queueParserRevision,fingerprint:meta.queueFingerprint,
 originalBinarySha256:sha(pdf),pages:[{pageNumber:1,textSha256:sha(page)}]};
const field={product_key:'iffco_flexi',issuance_date:'2026-11-20',sum_insured_paise:78470000,
 net_paise:81649,igst_paise:14697,rounding_paise:-46,gross_paise:96300,
 insured_name:'Synthetic Test Insured',policy_number:'SYNTHETIC',source_evidence:{fixture:true}};
const adapter=()=>({ok:true,autoBookAllowed:false,agentDSqlCompatibilityHolds:[],sourceEvidenceCandidate:field});
const go=(o={})=>verifyBinaryEvidence({pdf:o.pdf??pdf,metadata:o.meta??meta,n8n:o.n8n??n8n,pages:o.pages??[page],adapter:o.adapter??adapter});
test('strict source contract consistency cannot imply full authenticated booking',()=>{
 const v=go();assert.equal(v.source_financial_parity_verified,true);
 assert.equal(v.productionAuthenticatedApplicationVerified,false);
 assert.equal(v.canonicalPolicyBooked,false);
});
test('changed original binary, document and parser revision all fail closed',()=>{
 assert.throws(()=>go({pdf:Buffer.concat([pdf,Buffer.from('TAMPER')])}),/mismatch/);
 assert.throws(()=>go({meta:{...meta,currentDocumentId:'22222222-2222-4222-8222-222222222222'}}),/mismatch/);
 assert.throws(()=>go({meta:{...meta,queueParserRevision:'unexpected'}}),/mismatch/);
 assert.throws(()=>go({meta:{...meta,queueFingerprint:sha('different')}}),/mismatch/);
});
test('inactive execution and individual page provenance cannot be forged by incomplete flags',()=>{
 assert.throws(()=>go({n8n:{...n8n,executionId:null}}),/inactive_n8n_execution_not_attested/);
 assert.throws(()=>go({n8n:{...n8n,inactive:false}}),/inactive_n8n_execution_not_attested/);
 assert.throws(()=>go({n8n:{...n8n,originalBinarySha256:sha('different')}}),/mismatch/);
 assert.throws(()=>go({n8n:{...n8n,pages:[{pageNumber:1,textSha256:sha('different')} ]}}),/mismatch/);
});
test('signed rounding cannot be removed, no guessed policy eligibility',()=>{
 assert.throws(()=>go({adapter:()=>({ok:true,agentDSqlCompatibilityHolds:[],autoBookAllowed:false,
 sourceEvidenceCandidate:{...field,rounding_paise:0}})}),/mismatch/);
 assert.throws(()=>go({adapter:()=>({...adapter(),autoBookAllowed:true})}),/source_parser_finance_or_policy_conflict/);
});
test('manual Marine and wrong original PDF family cannot enter nonmotor auto certification',()=>{
 assert.throws(()=>go({meta:{...meta,intakeNumber:'PIR-261202-26A988'}}),/intake_not_in_binary_gate_scope/);
});
