import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {
  buildOriginalPdfPin,buildPrivateBytesInactiveReplayPin,verifyOriginalPdfBytes,
  evidenceFromOriginalPdfPages,NONPRODUCTION_TARGET
} from './original-pdf-binary-replay-adapter.mjs';

const uid='592bff34-6517-4510-9db3-69cc479728b4';
const doc='dc6788e3-2381-455f-b8e2-b8c9bf3b85ff';
const b={id:'filesystem-v2:workflows/0uGscm0WUegvxa6V/executions/3863/binary_data/f9ec4a71-8d65-4d5f-b1b8-63c61c3dc80f',
 data:'filesystem-v2',mimeType:'application/pdf',fileName:'private-source.pdf',fileSize:'300 kB'};
const current={intake_id:uid,document_id:doc,is_current:true,
 storage_bucket:'policy-documents',storage_path:'intakes/'+uid+'/source.pdf',
 mime_type:'application/pdf',file_size:299522};
const queue={intake_id:uid,document_id:doc};
const original={ 'Validate Policy Intake Request':[{data:{main:[[{json:{intake_id:uid,document_id:doc}}]]}}],
 'Download Current Private PDF':[{data:{main:[[{binary:{data:b}}]]}}]};
const req={intakeNumber:'PIR-261202-D95E82',current,queue,originalExecution:'3863',runData:original};
const got=buildOriginalPdfPin(req);
assert.equal(got.workflowId,NONPRODUCTION_TARGET);
assert.equal(got.pinData['Manual Only - No Production'][0].binary.data.id,b.id);
assert.equal(got.evidence.exactSha256Verified,false);
assert.equal(got.evidence.bookingAuthorized,false);
assert.throws(()=>buildOriginalPdfPin({...req,queue:{...queue,document_id:'11111111-1111-4111-8111-111111111111'}}),/STALE_QUEUE_DOCUMENT/);
assert.throws(()=>buildOriginalPdfPin({...req,runData:{...original,
 'Validate Policy Intake Request':[{data:{main:[[{json:{intake_id:uid,document_id:'11111111-1111-4111-8111-111111111111'}}]]}}]}}),/SOURCE_EXECUTION_DOCUMENT_MISMATCH/);
assert.throws(()=>buildOriginalPdfPin({...req,runData:{...original,
 'Download Current Private PDF':[{data:{main:[[{binary:{data:{...b,id:b.id.replace('/3863/','/3862/')}}}]]}}]}}),/BINARY_REF_NOT_SAME_ORIGINAL_EXECUTION/);
assert.throws(()=>buildOriginalPdfPin({...req,runData:{...original,
 'Download Current Private PDF':[{data:{main:[[{binary:{data:{...b,mimeType:'text/plain'}}}]]}}]}}),/ORIGINAL_BINARY_NOT_RETAINED/);
assert.throws(()=>buildOriginalPdfPin({...req,runData:{...original,
 'Download Current Private PDF':[{data:{main:[[{json:{}}]]}}]}}),/ORIGINAL_BINARY_NOT_RETAINED/);
assert.throws(()=>buildOriginalPdfPin({...req,current:{...current,is_current:false}}),/CURRENT_PDF_UNVERIFIED/);
assert.throws(()=>buildOriginalPdfPin({...req,current:{...current,file_size:145}}),/CURRENT_PDF_UNVERIFIED/);
const bytes=Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(2000,65)]);
const meta={...current,file_size:bytes.length};
const sha=createHash('sha256').update(bytes).digest('hex');
const proof=verifyOriginalPdfBytes({bytes,prior:meta,after:meta,queue,expectedSha256:sha});
assert.equal(proof.sha256,sha);
assert.equal(proof.byteLength,bytes.length);
const secureSource={
 intakeNumber:'PIR-261202-D95E82',intakeId:uid,documentId:doc,
 sourceDocumentIdentityChecked:true,autoBookAllowed:false,
 originalPdfBytes:bytes,pdfByteLength:bytes.length,pdfSha256:sha,
 parserRevision:'test_revision'
};
const privatelyPinned=buildPrivateBytesInactiveReplayPin(secureSource);
assert.equal(privatelyPinned.workflowId,NONPRODUCTION_TARGET);
assert.equal(privatelyPinned.pinData['Manual Only - No Production'][0].binary.data.mimeType,'application/pdf');
assert.deepEqual(Buffer.from(privatelyPinned.pinData['Manual Only - No Production'][0].binary.data.data,'base64'),bytes);
assert.equal(privatelyPinned.evidence.bookingAuthorized,false);
assert.throws(()=>buildPrivateBytesInactiveReplayPin({...secureSource,pdfSha256:'a'.repeat(64)}),/PRIVATE_BYTES_SHA_OR_LENGTH_MISMATCH/);
assert.throws(()=>buildPrivateBytesInactiveReplayPin({...secureSource,sourceDocumentIdentityChecked:false}),/UNCERTIFIED_PRIVATE_BINARY_INPUT/);
assert.throws(()=>buildPrivateBytesInactiveReplayPin({...secureSource,autoBookAllowed:true}),/UNCERTIFIED_PRIVATE_BINARY_INPUT/);

assert.throws(()=>verifyOriginalPdfBytes({bytes,prior:meta,after:{...meta,document_id:'11111111-1111-4111-8111-111111111111'},queue}),/DOCUMENT_CHANGED_DURING_FETCH/);
assert.throws(()=>verifyOriginalPdfBytes({bytes:Buffer.alloc(2009,88),prior:meta,after:meta,queue}),/INVALID_PDF_BYTES/);
assert.throws(()=>verifyOriginalPdfBytes({bytes,prior:meta,after:meta,queue,expectedSha256:'a'.repeat(64)}),/ORIGINAL_SHA256_MISMATCH/);
const pageProof=evidenceFromOriginalPdfPages({sha256:sha,pageRecords:[{page:2,text:'Second original page'},{page:1,text:'First original page'}]});
assert.equal(pageProof.pageCount,2);
assert.deepEqual(pageProof.pages.map(x=>x.page),[1,2]);
assert.equal(pageProof.pages.every(x=>/^[a-f0-9]{64}$/.test(x.textSha256)),true);
assert.throws(()=>evidenceFromOriginalPdfPages({sha256:sha,pageRecords:[{page:1,text:'A'},{page:3,text:'C'}]}),/NONCONTIGUOUS_OR_EMPTY_PAGE/);
console.log('PASS: exact original binary metadata pinned only to inactive n8n, current-document guards, SHA256 private bytes verification, and page-indexed evidence');
