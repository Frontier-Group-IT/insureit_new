import {createHash,timingSafeEqual} from 'node:crypto';

/**
 * Read-only, server-owned original-PDF SHA parity for current private storage
 * against saved inactive n8n execution. No customer fields leave this module.
 * Dependencies are injected to keep production credentials out of tests.
 * NEVER accepts caller-provided PDF hash, document ID, parser or execution ID.
 */
const ALLOWED=Object.freeze({
 'PIR-261202-A76C08':{executionId:'4167',checks:23},
 'PIR-261202-EF9191':{executionId:'4166',checks:24},
 'PIR-261202-BC71C0':{executionId:'4168',checks:24},
 'PIR-261202-0801B5':{executionId:'4169',checks:24},
 'PIR-261202-D95E82':{executionId:'4170',checks:null},
});
export const AGENT_B_PRIOR_ORIGINAL_EXECUTIONS=ALLOWED;
const HEX=/^[0-9a-f]{64}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const deny=code=>({ok:false,code,autoBookAllowed:false});
const sameHex=(a,b)=>typeof a==='string'&&typeof b==='string'&&HEX.test(a)&&HEX.test(b)&&timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
const first=(x,n)=>x?.[n]?.[0]?.data?.main?.[0]?.[0]?.json;
const unique=async(q,code)=>{
 const r=await q;
 if(r?.error||!Array.isArray(r?.data)||r.data.length!==1)throw Error(code);
 return r.data[0];
};
const extractRun=(input)=>{
 const x=input?.data?.resultData?.runData ? input :
   input?.execution?.data?.resultData?.runData ? input.execution :
   input?.data?.data?.resultData?.runData ? input.data : input;
 return x?.data?.resultData?.runData;
};
export async function certifyCurrentOriginalAgainstN8n({intakeNumber,sourceDb,loadN8nExecution}){
 const spec=ALLOWED[intakeNumber];
 if(!spec)return deny('source_intake_not_allowlisted');
 if(!sourceDb||typeof loadN8nExecution!=='function')
   return deny('server_only_source_access_required');
 try{
  const intake=await unique(sourceDb.from('policy_intake_requests')
    .select('id,intake_number,final_policy_id,status').eq('intake_number',intakeNumber).limit(2),
    'current_intake_not_unique');
  if(!UUID.test(intake.id)||intake.intake_number!==intakeNumber||intake.final_policy_id)
    return deny('intake_identity_or_terminal_state_changed');
  const getDoc=()=>sourceDb.from('policy_intake_documents')
    .select('id,intake_id,is_current,storage_bucket,storage_path,mime_type,file_size')
    .eq('intake_id',intake.id).eq('is_current',true).limit(2);
  const getQueue=()=>sourceDb.from('policy_intake_ai_processing_queue')
    .select('intake_id,document_id,parser_id,parser_revision,extraction_fingerprint,state')
    .eq('intake_id',intake.id).limit(2);
  const [before,queue]=await Promise.all([
    unique(getDoc(),'current_source_document_not_unique'),
    unique(getQueue(),'source_queue_not_unique')
  ]);
  if(!UUID.test(before.id)||before.intake_id!==intake.id||
    before.storage_bucket!=='policy-documents'||
    before.mime_type!=='application/pdf'||before.is_current!==true||
    !Number.isSafeInteger(before.file_size)||before.file_size<1024||
    before.file_size>5_000_000||!before.storage_path||
    queue.document_id!==before.id||queue.intake_id!==intake.id)
     return deny('current_document_or_queue_identity_mismatch');
  if(!before.storage_path.startsWith('intakes/'+intake.id+'/')||
    before.storage_path.split('/').some(x=>x==='..'||x==='.'||x.includes('\\')))
     return deny('private_source_path_not_scoped');
  const fileApi=sourceDb.storage.from('policy-documents');
  if(typeof fileApi?.info!=='function')return deny('storage_object_metadata_api_unavailable');
  const beforeInfo=await fileApi.info(before.storage_path);
  const object=beforeInfo?.data;
  const eTag=object?.etag??object?.eTag;
  if(beforeInfo?.error||!UUID.test(object?.id||'')||
     !Number.isSafeInteger(object?.size)||object.size!==before.file_size||
     typeof eTag!=='string'||eTag.length<6)
     return deny('current_storage_object_identity_not_authoritative');
  const result=await fileApi.download(before.storage_path);
  if(result.error||!result.data)return deny('private_storage_source_download_denied');
  const bytes=Buffer.from(await result.data.arrayBuffer());
  if(bytes.length!==before.file_size||bytes.subarray(0,5).toString('ascii')!=='%PDF-')
    return deny('current_original_pdf_binary_invalid');
  const sha=createHash('sha256').update(bytes).digest('hex');
  const raw=await loadN8nExecution(spec.executionId);
  const runData=extractRun(raw);
  if(String(raw?.id??raw?.execution?.id??raw?.data?.id)!==spec.executionId||
    (raw?.workflowId??raw?.execution?.workflowId??raw?.data?.workflowId)!=='Oum88IdV3q25yJwW'||
    (raw?.status??raw?.execution?.status??raw?.data?.status)!=='success'||
    (raw?.mode??raw?.execution?.mode??raw?.data?.mode)!=='manual'||!runData)
    return deny('n8n_execution_identity_or_result_invalid');
  const origin=first(runData,'Manual Only - No Production');
  const resultHash=first(runData,'Agent B Original Binary SHA256 (INACTIVE ONLY)')?.original_pdf_sha256;
  const persisted=first(runData,'Agent D Verified Original Binary Evidence');
  if(!persisted||persisted.contract!=='insureit-original-binary-evidence-v2'||
     persisted.verificationLevel!=='N8N_BINARY_OBSERVED'||
     persisted.protectedSourceCertified!==false||persisted.autoBookAllowed!==false||
     persisted.inactiveWorkflowId!=='Oum88IdV3q25yJwW'||
     persisted.intakeNumber!==intakeNumber||persisted.documentId!==before.id||
     persisted.originalByteLength!==before.file_size||
     !sameHex(persisted.originalPdfSha256,sha))
     return deny('saved_n8n_v2_binary_observation_not_valid');
  const pages=first(runData,'Agent C Extract Original PDF Pages (INACTIVE)');
  if(origin?.intake_number!==intakeNumber||origin.intake_id!==intake.id||
    origin.document_id!==before.id||!sameHex(resultHash,sha))
    return deny('original_pdf_sha_or_document_mismatch');
  if(!Number.isInteger(pages?.numpages)||pages.numpages<1||
    !Array.isArray(pages.text)||pages.text.length!==pages.numpages||
    pages.text.some(s=>typeof s!=='string'||!s.trim()))
    return deny('independent_n8n_pdf_page_evidence_missing');
  if(spec.checks!==null){
   const check=first(runData,'Agent B Validate Re-extracted PDF (TEST ONLY)');
   if(check?.sourceChecksPassed!==true||check.checksPassed!==spec.checks||
      check.checksTotal!==spec.checks)
     return deny('original_insurer_source_checks_not_confirmed');
  }else{
   const check=first(runData,'Agent C Verified Source Preview (INACTIVE)');
   if(check?.sourceTextChecksPassed!==true||check.pagesSupplied!==pages.numpages||
      check.pageLevelProvenanceAvailable!==true||
      check.autoBookAllowed!==false)
     return deny('agent_c_source_evidence_unverified');
  }
  const [after,afterQueue,afterIntake,afterInfo]=await Promise.all([
   unique(getDoc(),'source_document_changed_during_read'),
   unique(getQueue(),'source_queue_changed_during_read'),
   unique(sourceDb.from('policy_intake_requests')
     .select('id,intake_number,final_policy_id,status').eq('intake_number',intakeNumber).limit(2),
     'source_intake_changed_during_read'),
   fileApi.info(before.storage_path)
  ]);
  if(after.id!==before.id||after.storage_bucket!==before.storage_bucket||
    after.storage_path!==before.storage_path||after.file_size!==before.file_size||
    afterQueue.document_id!==queue.document_id||
    afterQueue.parser_id!==queue.parser_id||
    afterQueue.parser_revision!==queue.parser_revision||
    afterQueue.extraction_fingerprint!==queue.extraction_fingerprint||
    afterIntake.id!==intake.id||afterIntake.final_policy_id||
    afterIntake.status!==intake.status||afterInfo?.error||
    afterInfo?.data?.id!==object.id||
    (afterInfo?.data?.etag??afterInfo?.data?.eTag)!==eTag||
    afterInfo?.data?.size!==object.size)
   return deny('current_original_document_revision_raced');
  const pageEvidence=pages.text.map((t,i)=>({
   page:i+1,chars:t.length,textSha256:createHash('sha256').update(t,'utf8').digest('hex')
  }));
  if(!Array.isArray(persisted.pageEvidence)||persisted.pageEvidence.length!==pageEvidence.length||
      !persisted.pageEvidence.every((p,i)=>p.page===i+1&&p.characters===pageEvidence[i].chars&&
       sameHex(p.textSha256,pageEvidence[i].textSha256)))
    return deny('saved_n8n_v2_individual_page_hash_mismatch');
  return {
   ok:true,code:'current_original_pdf_independently_matched',
   intakeNumber,documentId:before.id,originalPdfSha256:sha,
   originalExecutionId:spec.executionId,
   originalPdfBytes:bytes.length,parserId:queue.parser_id||null,
   parserRevision:queue.parser_revision||null,
   processingFingerprint:queue.extraction_fingerprint||null,
   pageEvidence,storageObjectIdentity:{id:object.id,etag:eTag,bucket:before.storage_bucket,
    path:before.storage_path,byteLength:bytes.length},
   independentCurrentStorageShaVerified:true,
   sourceAdmitted:false,autoBookAllowed:false
  };
 }catch{
  return deny('source_reader_or_n8n_execution_unavailable');
 }
}
