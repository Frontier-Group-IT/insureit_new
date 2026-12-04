import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readCurrentOriginalPdfFromProtectedStorage as read,sanitizedProtectedReadSummary} from './protected-original-pdf-storage-reader.mjs';
const id='592bff34-6517-4510-9db3-69cc479728b4';
const doc='dc6788e3-2381-455f-b8e2-b8c9bf3b85ff';
const bytes=Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(2048,65)]);
const sha=createHash('sha256').update(bytes).digest('hex');
const intake={id,intake_number:'PIR-261202-D95E82',status:'processing',final_policy_id:null};
const document={id:doc,intake_id:id,is_current:true,storage_bucket:'policy-documents',storage_path:'intakes/'+id+'/policy.pdf',mime_type:'application/pdf',file_size:bytes.length};
const queue={intake_id:id,document_id:doc,parser_id:null,parser_revision:'candidate-v1',extraction_fingerprint:null,state:'unsupported'};
function mock({before=document,after=before,queueBefore=queue,queueAfter=queue,
   content=bytes,objectStatus=200,finalPolicyId=null}={}){
 let docs=0,queues=0;
 const calls=[];
 const fetcher=async (url,options)=>{
   calls.push({url,options});
   let data,ct='application/json',status=200;
   if(url.includes('/policy_intake_requests?')) data=[{...intake,final_policy_id:finalPolicyId}];
   else if(url.includes('/policy_intake_documents?'))data=[++docs===1?before:after];
   else if(url.includes('/policy_intake_ai_processing_queue?'))data=[++queues===1?queueBefore:queueAfter];
   else if(url.includes('/storage/v1/object/authenticated/')){
     ct='application/pdf';status=objectStatus;data=content;
   }else throw Error('unexpected URL');
   return {
    status,headers:{get:k=>k==='content-type'?ct:k==='content-length'&&Buffer.isBuffer(data)?String(data.length):null},
    json:async()=>data,arrayBuffer:async()=>data
   };
 };
 return {fetcher,calls};
}
const base={intakeNumber:'PIR-261202-D95E82',serviceKey:'s'.repeat(40)};
const m=mock();
const ok=await read({...base,fetcher:m.fetcher,expectedSha256:sha});
assert.equal(ok.pdfSha256,sha);
assert.equal(ok.originalPdfBytes.length,bytes.length);
assert.equal(ok.sourceDocumentIdentityChecked,true);
assert.equal(ok.queueFingerprintVerified,false);
assert.equal(ok.queueFingerprintPresent,false);
assert.equal(ok.autoBookAllowed,false);
// A populated queue fingerprint is NOT a separately verified byte attestation.
const withFingerprint=mock({queueBefore:{...queue,extraction_fingerprint:'source-marker'},queueAfter:{...queue,extraction_fingerprint:'source-marker'}});
const fingerprintOnly=await read({...base,fetcher:withFingerprint.fetcher,expectedSha256:sha});
assert.equal(fingerprintOnly.queueFingerprintPresent,true);
assert.equal(fingerprintOnly.queueFingerprintVerified,false);
assert.equal(m.calls.length,7);
assert.equal(m.calls.every(x=>x.options.method==='GET'&&x.options.redirect==='manual'),true);
assert.equal(m.calls.every(x=>x.options.headers.Authorization.startsWith('Bearer ')),true);
assert.equal(m.calls.filter(x=>x.url.includes('/storage/v1/object/authenticated/policy-documents/intakes/')).length,1);
assert.equal(JSON.stringify(sanitizedProtectedReadSummary(ok)).includes(sha),false);
async function refused(x,reason){
 await assert.rejects(()=>read({...base,fetcher:mock(x).fetcher,expectedSha256:sha}),new RegExp(reason));
}
await refused({after:{...document,id:'11111111-1111-4111-8111-111111111111'}},'SOURCE_CHANGED_DURING_DOWNLOAD');
await refused({queueBefore:{...queue,document_id:'11111111-1111-4111-8111-111111111111'}},'QUEUE_DOCUMENT_STALE');
await refused({queueAfter:{...queue,parser_revision:'changed'}},'SOURCE_CHANGED_DURING_DOWNLOAD');
await refused({content:Buffer.concat([Buffer.from('%PDF-1.7\n'),Buffer.alloc(2048,66)])},'ORIGINAL_SHA256_MISMATCH');
await refused({content:Buffer.alloc(bytes.length,88)},'INVALID_PDF_BYTES');
await refused({before:{...document,storage_path:'intakes/'+id+'/../foreign.pdf'}},'STORAGE_PATH_UNSAFE');
await refused({before:{...document,storage_bucket:'public'}},'CURRENT_DOCUMENT_INVALID');
await refused({objectStatus:404},'PRIVATE_BINARY_DOWNLOAD_FAILED');
await refused({finalPolicyId:'11111111-1111-4111-8111-111111111111'},'INTAKE_INVALID_OR_ALREADY_BOOKED');
await assert.rejects(()=>read({...base,intakeNumber:'PIR-999999-ABCDEF',fetcher:mock().fetcher}),/INTAKE_OUTSIDE_EXACT_AGENT_SCOPES/);
await assert.rejects(()=>read({...base,serviceKey:'short',fetcher:mock().fetcher}),/SERVER_CREDENTIAL_UNAVAILABLE/);
await assert.rejects(()=>read({...base,intakeNumber:'PIR-261202-26A988',fetcher:mock().fetcher}),/INTAKE_OUTSIDE_EXACT_AGENT_SCOPES/);
console.log('PASS: protected original PDF read-only authenticated fetch, current-doc queue double-check, exact bytes SHA and 11 fail-closed negative cases');
