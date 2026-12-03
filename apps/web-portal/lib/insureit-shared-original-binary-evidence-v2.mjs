import {createHash,timingSafeEqual} from 'node:crypto';

/**
 * INSUREIT Shared Original Binary Evidence v2 — Agent B source contract.
 *
 * Two independent trust levels:
 *   N8N_BINARY_OBSERVED: persisted manual/inactive n8n output. NEVER trusted
 *      as proof of CURRENT private Storage, identity or booking eligibility.
 *   SERVER_SOURCE_CERTIFIED: produced exclusively by a privileged,
 *      read-only server that independently downloads the CURRENT Storage PDF,
 *      resolves its CURRENT object id/ETag, current document/queue and parses
 *      exactly those PDF bytes with a separately versioned native parser.
 *
 * D's legacy "insureit-agent-d-original-pdf-v1" is explicitly NOT compatible:
 * the legacy node check never proved current Storage/object identity.
 */
export const SHARED_ORIGINAL_EVIDENCE_VERSION='insureit-original-binary-evidence-v2';
export const INACTIVE_ORIGINAL_WORKFLOW='Oum88IdV3q25yJwW';
export const SOURCE_NODE='Agent D Verified Original Binary Evidence';
const HASH=/^[0-9a-f]{64}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const INT=/^PIR-\d{6}-[A-F0-9]{6}$/;
const fail=(code)=>Object.assign(new Error('INSUREIT_SOURCE_V2_'+code),{code});
const requireIt=(ok,code)=>{if(!ok)throw fail(code);};
const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&HASH.test(a)&&HASH.test(b)&&timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));

/**
 * D-compatible canonicalization: sort object keys recursively; array order
 * unchanged; JSON.stringify({fields,premium,sourceRisk}). This is identical
 * to Agent D's agentDSourceFieldDigest, with no invented serialization salt.
 * Reject undefined/null field sets, unsafe/non-finite numbers and cycles.
 */
export function canonicalSourceFieldDigest({fields,premium,sourceRisk}){
 const top={fields,premium,sourceRisk};
 requireIt([fields,premium,sourceRisk].every(x=>x&&typeof x==='object'&&!Array.isArray(x)),'SOURCE_FIELDS_MISSING');
 const seen=new Set();
 const walk=(v,depth=0)=>{
  requireIt(depth<32,'SOURCE_STRUCTURE_TOO_DEEP');
  if(v===null)return null;
  if(typeof v==='string'){requireIt(v.length<200000,'SOURCE_STRING_OVERSIZE');return v;}
  if(typeof v==='boolean')return v;
  if(typeof v==='number'){requireIt(Number.isFinite(v)&&Number.isSafeInteger(v),'SOURCE_NUMBER_NOT_SAFE_INTEGER');return v;}
  requireIt(typeof v==='object','SOURCE_VALUE_NOT_JSON');
  requireIt(!seen.has(v),'SOURCE_STRUCTURE_CIRCULAR');
  seen.add(v);
  const out=Array.isArray(v)?v.map(i=>walk(i,depth+1)):
   Object.fromEntries(Object.keys(v).sort((a,b)=>a.localeCompare(b)).map(k=>[k,walk(v[k],depth+1)]));
  seen.delete(v);
  return out;
 };
 const encoded=JSON.stringify(walk(top));
 requireIt(encoded.length<1_000_000,'SOURCE_PAYLOAD_OVERSIZE');
 return createHash('sha256').update(encoded,'utf8').digest('hex');
}
const get=(x,name)=>x?.data?.resultData?.runData?.[name]?.[0]?.data?.main?.[0]?.[0]?.json;
const one=(r,name)=>{requireIt(r&&typeof r==='object',name+'_MISSING');return r;};
const only=async(query,code)=>{
 const r=await query;
 requireIt(!r?.error&&Array.isArray(r?.data)&&r.data.length===1,code);
 return r.data[0];
};
const validPage=(p,index)=>p&&p.page===index+1&&Number.isInteger(p.characters)&&p.characters>0&&HASH.test(p.textSha256||'');

/**
 * Validates an n8n-produced *observation*, not a certificate.
 * A persisted execution with spoofed JSON can never certify itself.
 */
export function verifyInactiveBinaryObservation({execution,intakeNumber,documentId}){
 requireIt(INT.test(intakeNumber||'')&&UUID.test(documentId||''),'ORIGINAL_IDENTITY_INVALID');
 const x=one(execution,'SAVED_EXECUTION');
 requireIt(String(x.id)===String(x.id).trim()&&/^[1-9]\d{0,15}$/.test(String(x.id))&&
   x.workflowId===INACTIVE_ORIGINAL_WORKFLOW&&x.status==='success'&&x.mode==='manual','EXECUTION_IDENTITY_INVALID');
 const obs=one(get(x,SOURCE_NODE),'V2_OBSERVATION');
 requireIt(obs.contract===SHARED_ORIGINAL_EVIDENCE_VERSION&&
   obs.verificationLevel==='N8N_BINARY_OBSERVED'&&obs.protectedSourceCertified===false&&
   obs.autoBookAllowed===false&&obs.intakeNumber===intakeNumber&&obs.documentId===documentId&&
   obs.inactiveWorkflowId===x.workflowId&&
   obs.n8nExecutionId===null&&obs.actualExecutionIdOrigin==='PERSISTED_EXECUTION_METADATA'&&
   HASH.test(obs.originalPdfSha256||''),'OBSERVATION_CONTRACT_INVALID');
 const trigger=one(get(x,'Manual Only - No Production'),'ORIGINAL_TRIGGER');
 const native=one(get(x,'Agent B Original Binary SHA256 (INACTIVE ONLY)'),'NATIVE_BINARY_HASH');
 const pages=one(get(x,'Agent C Extract Original PDF Pages (INACTIVE)'),'ORIGINAL_PAGES');
 requireIt(trigger.intake_number===intakeNumber&&trigger.document_id===documentId&&
   trigger.intake_id===obs.intakeId&&native.original_pdf_sha256===obs.originalPdfSha256,
   'EXECUTION_BINARY_DOCUMENT_CONFLICT');
 requireIt(Array.isArray(pages.text)&&Number.isInteger(pages.numpages)&&pages.numpages>0&&
   pages.numpages===pages.text.length&&
   obs.extractedPageCount===pages.numpages&&
   Array.isArray(obs.pageEvidence)&&obs.pageEvidence.length===pages.numpages,'PAGE_BOUNDARIES_INVALID');
 for(let i=0;i<pages.text.length;i++){
  const page=pages.text[i];const proof=obs.pageEvidence[i];
  requireIt(typeof page==='string'&&page.trim().length>0&&validPage(proof,i)&&
   proof.characters===page.length&&same(proof.textSha256,createHash('sha256').update(page,'utf8').digest('hex')),
   'PAGE_EVIDENCE_DIGEST_MISMATCH');
 }
 return {intakeNumber,documentId,intakeId:obs.intakeId,
  executionId:String(x.id),workflowId:x.workflowId,
  sha256:obs.originalPdfSha256,byteLength:obs.originalByteLength,
  pageEvidence:obs.pageEvidence,parserId:obs.parserId||null,
  parserRevision:obs.parserRevision||null,
  sourceFieldDigest:obs.sourceFieldDigest||null,
  extractionFingerprint:obs.extractionFingerprint||null,
  observation:obs};
}
/**
 * Second trust root: current private Storage, object metadata, parser,
 * queue and persisted n8n execution MUST agree. No writes or retries.
 * All callbacks are provided by the authenticated backend, NOT the client.
 */
export async function certifySharedCurrentOriginalV2({
 intakeNumber,serverDb,storageObjectIdentity,loadSavedN8nExecution,
 parseCurrentOriginalBytes
}){
 try{
  requireIt(INT.test(intakeNumber||'')&&intakeNumber!=='PIR-261202-26A988','INTAKE_NOT_AUTOMATION_SCOPE');
  requireIt(serverDb&&typeof storageObjectIdentity==='function'&&
   typeof loadSavedN8nExecution==='function'&&typeof parseCurrentOriginalBytes==='function',
   'SERVER_TRUST_ROOTS_UNAVAILABLE');
  const req=await only(serverDb.from('policy_intake_requests')
   .select('id,intake_number,status,final_policy_id').eq('intake_number',intakeNumber).limit(2),
   'INTAKE_NOT_UNIQUE');
  requireIt(UUID.test(req.id||'')&&req.intake_number===intakeNumber&&req.final_policy_id===null,'INTAKE_ALREADY_FINISHED');
  const fetchDoc=()=>only(serverDb.from('policy_intake_documents')
   .select('id,intake_id,is_current,storage_bucket,storage_path,mime_type,file_size')
   .eq('intake_id',req.id).eq('is_current',true).limit(2),'CURRENT_DOCUMENT_NOT_UNIQUE');
  const fetchQueue=()=>only(serverDb.from('policy_intake_ai_processing_queue')
   .select('intake_id,document_id,parser_id,parser_revision,extraction_fingerprint,state')
   .eq('intake_id',req.id).limit(2),'QUEUE_NOT_UNIQUE');
  const [d,q,o]=await Promise.all([fetchDoc(),fetchQueue(),storageObjectIdentity(intakeNumber)]);
  requireIt(UUID.test(d.id||'')&&d.intake_id===req.id&&d.is_current===true&&
   d.storage_bucket==='policy-documents'&&d.storage_path?.startsWith('intakes/'+req.id+'/')&&
   !d.storage_path.split('/').some(x=>!x||x==='.'||x==='..'||x.includes('\\'))&&
   d.mime_type==='application/pdf'&&Number.isSafeInteger(d.file_size)&&d.file_size>=1024&&d.file_size<30_000_000&&
   q.document_id===d.id&&q.intake_id===req.id,'CURRENT_DOCUMENT_NOT_IN_QUEUE');
  requireIt(UUID.test(o?.id||'')&&o.bucket===d.storage_bucket&&o.path===d.storage_path&&
   Number.isSafeInteger(o.size)&&o.size===d.file_size&&typeof o.etag==='string'&&o.etag.length>5,
   'STORAGE_OBJECT_IDENTITY_NOT_AUTHORITATIVE');
  const download=await serverDb.storage.from(d.storage_bucket).download(d.storage_path);
  requireIt(!download.error&&download.data,'CURRENT_PRIVATE_BYTES_UNAVAILABLE');
  const bytes=Buffer.from(await download.data.arrayBuffer());
  requireIt(bytes.length===d.file_size&&bytes.subarray(0,5).toString('ascii')==='%PDF-','PDF_CONTENT_REPLACED_OR_INVALID');
  const currentSha=createHash('sha256').update(bytes).digest('hex');
  const [execution,parsed]=await Promise.all([
   loadSavedN8nExecution(intakeNumber),parseCurrentOriginalBytes({
    bytes,intakeNumber,documentId:d.id,parserId:q.parser_id,parserRevision:q.parser_revision
   })
  ]);
  const native=verifyInactiveBinaryObservation({execution,intakeNumber,documentId:d.id});
  requireIt(same(currentSha,native.sha256)&&native.byteLength===bytes.length,
   'CURRENT_STORAGE_SHA_DIFFERS_FROM_N8N');
  requireIt(parsed?.sourceTextChecksPassed===true&&parsed?.intakeNumber===intakeNumber&&
   parsed?.documentId===d.id&&parsed?.parserId&&parsed?.parserRevision&&
   parsed?.fields&&parsed?.premium&&parsed?.sourceRisk&&
   Array.isArray(parsed.pageEvidence)&&parsed.pageEvidence.length===native.pageEvidence.length,
   'CURRENT_PDF_SOURCE_PARSER_UNVERIFIED');
  const digest=canonicalSourceFieldDigest(parsed);
  requireIt(native.sourceFieldDigest===null||same(digest,native.sourceFieldDigest),
   'SOURCE_FIELDS_NOT_EQUAL_TO_N8N_OBSERVATION');
  for(let i=0;i<parsed.pageEvidence.length;i++)
   requireIt(parsed.pageEvidence[i].page===native.pageEvidence[i].page&&
    same(parsed.pageEvidence[i].textSha256,native.pageEvidence[i].textSha256),
    'INDEPENDENT_PAGE_TEXT_DIFFERENCE');
  const [d2,q2,o2,req2]=await Promise.all([fetchDoc(),fetchQueue(),storageObjectIdentity(intakeNumber),
   only(serverDb.from('policy_intake_requests').select('id,intake_number,status,final_policy_id')
    .eq('intake_number',intakeNumber).limit(2),'INTAKE_REPLACED_AFTER_READ')]);
  requireIt(d2.id===d.id&&d2.storage_path===d.storage_path&&d2.file_size===d.file_size&&
   q2.document_id===q.document_id&&q2.parser_revision===q.parser_revision&&
   q2.parser_id===q.parser_id&&q2.extraction_fingerprint===q.extraction_fingerprint&&
   o2.id===o.id&&o2.etag===o.etag&&o2.size===o.size&&
   req2.id===req.id&&req2.final_policy_id===null&&req2.status===req.status,
   'SOURCE_CHANGED_DURING_CERTIFICATION');
  const admitted=q2.state==='verified'&&q2.parser_id===parsed.parserId&&
   q2.parser_revision===parsed.parserRevision&&HASH.test(q2.extraction_fingerprint||'')&&
   same(q2.extraction_fingerprint,parsed.extractionFingerprint);
  return {
   ok:true,contract:SHARED_ORIGINAL_EVIDENCE_VERSION,
   verificationLevel:'SERVER_SOURCE_CERTIFIED',
   intakeNumber,intakeId:req.id,documentId:d.id,
   originalPdfSha256:currentSha,storageObject:{id:o.id,bucket:o.bucket,path:o.path,
    etag:o.etag,byteLength:bytes.length},
   inactiveWorkflowId:native.workflowId,n8nExecutionId:native.executionId,
   extractedPageCount:native.pageEvidence.length,pageEvidence:native.pageEvidence,
   parserId:parsed.parserId,parserRevision:parsed.parserRevision,
   sourceFieldDigest:digest,extractionFingerprint:parsed.extractionFingerprint||null,
   sourceAdmitted:admitted,
   autoBookAllowed:false, // authorized booker additionally checks actor, policy, ledger
   independentlyVerifiedCurrentStorage:true
  };
 }catch(e){return {ok:false,contract:SHARED_ORIGINAL_EVIDENCE_VERSION,
  code:e?.code||'SHARED_SOURCE_CERTIFICATION_FAILED',
  verificationLevel:'REJECTED',autoBookAllowed:false};}
}
