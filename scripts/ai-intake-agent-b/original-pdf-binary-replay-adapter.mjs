/**
 * Agent B — reusable nonproduction original-PDF binary replay bridge.
 * No Supabase/network/booking effects here. Callers MUST fetch the *current*
 * private PDF registry metadata using their existing authenticated server
 * capability, and the n8n execution data from the connected local n8n service.
 * This helper validates the immutable saved binary reference and returns
 * a pinData payload ONLY for the existing INACTIVE test workflow.
 * Do not serialize returned pinData into PRs, logs or messages.
 */
import {createHash} from 'node:crypto';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ID=/^PIR-\d{6}-[A-F0-9]{6}$/;
const ACTIVE='0uGscm0WUegvxa6V';
const INACTIVE='Oum88IdV3q25yJwW';
const PREFIX='filesystem-v2:workflows/'+ACTIVE+'/executions/';
const hex64=/^[a-f0-9]{64}$/i;
const refuse=message=>{throw new Error('AGENT_B_BINARY_REPLAY_'+message)};
const ensure=(condition,reason)=>{if(!condition)refuse(reason)};
export const NONPRODUCTION_TARGET=INACTIVE;

/**
 * Current registry + queue should be a read-only snapshot from a protected
 * backend; no client/user supplied document identifiers accepted as authority.
 */
export function buildOriginalPdfPin({intakeNumber,current,queue,originalExecution,runData}) {
  ensure(ID.test(intakeNumber||''),'INVALID_INTAKE_NUMBER');
  ensure(current && UUID.test(current.intake_id||'') &&
    UUID.test(current.document_id||''),'INVALID_CURRENT_IDENTITY');
  ensure(current.is_current===true && current.storage_bucket==='policy-documents' &&
    current.mime_type==='application/pdf' &&
    Number.isSafeInteger(current.file_size) && current.file_size>1024 &&
    current.file_size<=30_000_000, 'CURRENT_PDF_UNVERIFIED');
  ensure(queue?.intake_id===current.intake_id &&
    queue?.document_id===current.document_id,'STALE_QUEUE_DOCUMENT');
  ensure(String(originalExecution||'').match(/^[1-9]\d{0,8}$/),'INVALID_SOURCE_EXECUTION');
  ensure(runData && typeof runData==='object','NO_SOURCE_EXECUTION_DATA');
  const validated=runData['Validate Policy Intake Request']?.[0]?.data?.main?.[0]?.[0];
  ensure(validated?.json?.intake_id===current.intake_id &&
     validated.json.document_id===current.document_id,
     'SOURCE_EXECUTION_DOCUMENT_MISMATCH');

  // The authentic PDF binary may originate from signed URL download or
  // multipart upload, but must have been saved by the original active run.
  const download=runData['Download Current Private PDF']?.[0]?.data?.main?.[0]?.[0];
  const webhook=runData['Secure Policy Intake PDF Webhook']?.[0]?.data?.main?.[0]?.[0];
  const b=download?.binary?.data||webhook?.binary?.data;
  ensure(b && b.mimeType==='application/pdf' && typeof b.id==='string',
    'ORIGINAL_BINARY_NOT_RETAINED');
  const match=new RegExp('^'+PREFIX+String(originalExecution)+'/binary_data/([a-f0-9-]{36})$','i');
  const m=b.id.match(match);
  ensure(m && UUID.test(m[1]),'BINARY_REF_NOT_SAME_ORIGINAL_EXECUTION');
  ensure(String(b.data||'')==='filesystem-v2','INVALID_BINARY_STORAGE_MODE');

  // n8n's displayed "300 kB" is rounded; exact byte parity must be
  // established from a protected binary read, not display metadata alone.
  const nominal=String(b.fileSize||'').match(/^([\d.]+)\s*(B|kB|MB)$/i);
  if(nominal){
    const size=Number(nominal[1])*({b:1,kb:1000,mb:1000000}[nominal[2].toLowerCase()]);
    ensure(Math.abs(size-current.file_size)<=Math.max(1024,size*.015),
      'BINARY_FILESIZE_VS_CURRENT_MISMATCH');
  }
  const binary={
    id:b.id,data:'filesystem-v2',mimeType:'application/pdf',
    fileName:b.fileName||'original.pdf',fileExtension:'pdf',
    ...(b.fileSize?{fileSize:b.fileSize}:{})
  };
  return {
    workflowId:INACTIVE,
    pinData:{'Manual Only - No Production':[{
      json:{
        intake_id:current.intake_id,
        document_id:current.document_id,
        original_execution_id:String(originalExecution),
        source_mode:'saved_original_binary',
      },
      binary:{data:binary},
    }]},
    evidence:{
      intakeNumber,documentId:current.document_id,
      sourceExecutionId:String(originalExecution),originalBinaryRetained:true,
      exactSha256Verified:false,individualPageEvidenceVerified:false,
      bookingAuthorized:false,
    }
  };
}

/**
 * For a *genuine protected bytes fetch*, verify original identity/size/hash.
 * Caller must read the private PDF using server-side authorization, and
 * requery the document+queue after the fetch (TOCTOU prevention).
 */
export function verifyOriginalPdfBytes({bytes,prior,after,queue,expectedSha256}){
  ensure(Buffer.isBuffer(bytes),'BINARY_BYTES_REQUIRED');
  ensure(prior?.document_id && prior.document_id===after?.document_id &&
    prior.intake_id===after.intake_id && after.is_current===true &&
    prior.storage_bucket===after.storage_bucket &&
    prior.storage_path===after.storage_path &&
    prior.file_size===bytes.length && after.file_size===bytes.length &&
    queue?.document_id===after.document_id,'DOCUMENT_CHANGED_DURING_FETCH');
  ensure(bytes.length>=1024 && bytes.subarray(0,5).toString('ascii')==='%PDF-',
    'INVALID_PDF_BYTES');
  const sha256=createHash('sha256').update(bytes).digest('hex');
  if(expectedSha256!=null){
    ensure(hex64.test(expectedSha256) && sha256===expectedSha256.toLowerCase(),
      'ORIGINAL_SHA256_MISMATCH');
  }
  return {documentId:after.document_id,sha256,byteLength:bytes.length,originalPdfBytesVerified:true};
}

/**
 * Do not claim page-level proof from a concatenated page string.
 * Accept only independently extracted per-page objects with numeric pages.
 * Keep source text private; emit only page-indexed content digests.
 */
export function evidenceFromOriginalPdfPages({pageRecords,sha256}){
  ensure(hex64.test(sha256||'') && Array.isArray(pageRecords) &&
    pageRecords.length>0 && pageRecords.length<=500,'PAGE_EVIDENCE_UNAVAILABLE');
  const sorted=[...pageRecords].sort((a,b)=>a.page-b.page);
  ensure(sorted.every((p,i)=>p.page===i+1 && typeof p.text==='string' &&
    p.text.trim().length>0),'NONCONTIGUOUS_OR_EMPTY_PAGE');
  return {
    originalPdfSha256:sha256,
    pageCount:sorted.length,
    pages:sorted.map(p=>({
      page:p.page,
      textSha256:createHash('sha256').update(p.text,'utf8').digest('hex'),
      characters:p.text.length,
    })),
    sourceEvidenceIsPageIndexed:true,
    bookingAuthorized:false
  };
}


/**
 * Convert the verified private Storage bytes returned by the protected reader
 * into a single manual *inactive* n8n test-workflow binary pin.
 * Exact SHA is rechecked before converting; no browser URL, active webhook,
 * customer identity or policy-write information is accepted/emitted.
 *
 * A connector must carry pinData PRIVATELY. Do not print or commit it.
 * For very large PDFs the connector's request size may impose a lower limit.
 */
export function buildPrivateBytesInactiveReplayPin(source){
 ensure(source&&ID.test(source.intakeNumber||'') &&
   UUID.test(source.intakeId||'')&&UUID.test(source.documentId||'') &&
   source.sourceDocumentIdentityChecked===true &&
   source.autoBookAllowed===false &&
   Buffer.isBuffer(source.originalPdfBytes)&&
   source.originalPdfBytes.length>=1024 &&
   source.originalPdfBytes.length<=5_000_000 &&
   hex64.test(source.pdfSha256||''),'UNCERTIFIED_PRIVATE_BINARY_INPUT');
 const actual=createHash('sha256').update(source.originalPdfBytes).digest('hex');
 ensure(actual===source.pdfSha256.toLowerCase() &&
   source.pdfByteLength===source.originalPdfBytes.length,
   'PRIVATE_BYTES_SHA_OR_LENGTH_MISMATCH');
 ensure(source.originalPdfBytes.subarray(0,5).toString('ascii')==='%PDF-',
   'PRIVATE_BYTES_NOT_PDF');
 return {
  workflowId:INACTIVE,
  pinData:{
   'Manual Only - No Production':[{
    json:{
      intake_number:source.intakeNumber,
      intake_id:source.intakeId,document_id:source.documentId,
      parser_revision:source.parserRevision||null,
      source_mode:'verified_private_storage_bytes_in_memory',
      sourceVerified:false,autoBookAllowed:false
    },
    binary:{
      data:{
        mimeType:'application/pdf',
        fileName:'private-original.pdf',
        fileExtension:'pdf',
        data:source.originalPdfBytes.toString('base64')
      }
    }
   }]
  },
  evidence:{
    documentId:source.documentId,sha256:actual,bytes:source.originalPdfBytes.length,
    sourceIdentityChecked:true,
    queueFingerprintVerified:false, // never promote presence into attestation
    protectedCanonicalAuthorization:false,bookingAuthorized:false
  }
 };
}
