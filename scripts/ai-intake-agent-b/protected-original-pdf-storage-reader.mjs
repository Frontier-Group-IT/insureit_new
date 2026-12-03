/**
 * Agent B: READ-ONLY, server-side current original PDF binary acquisition.
 *
 * Only run in an authorized isolated process with server-side service-role
 * credentials. Nothing writes to the database, storage, active n8n or disk.
 * Does not expose a public route or booking capability.
 *
 * This module returns PDF bytes in memory, an exact SHA-256 and matched current
 * document identity. Parser admission/actor rights/signature/trust/queue
 * fingerprint are separate protected gates; a null fingerprint is a HOLD.
 */
import {verifyOriginalPdfBytes} from './original-pdf-binary-replay-adapter.mjs';

const ORIGIN='https://ilzhsfqqjyppzzvfscmh.supabase.co';
const VALID_ID=/^PIR-\d{6}-[A-F0-9]{6}$/;
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const MAX_BYTES=30_000_000;
const SCOPED=new Set([
 'PIR-261202-EF9191','PIR-261202-0801B5','PIR-261202-BC71C0','PIR-261202-A76C08',
 'PIR-261202-265C52','PIR-261202-148AAF','PIR-261201-4A0A08',
 'PIR-261202-90CD57','PIR-261202-075015','PIR-261027-81042D',
 'PIR-261202-41FF80','PIR-261202-9A7F7D','PIR-261202-D95E82',
 'PIR-261202-C18AE5','PIR-261202-26A988'
]);
const fail=reason=>{throw Error('AGENT_B_PRIVATE_PDF_'+reason)};
function onlyOne(rows,code){
 if(!Array.isArray(rows)||rows.length!==1) fail(code);
 return rows[0];
}
function currentRecord(r,uuid){
 if(!r||r.intake_id!==uuid||r.is_current!==true||!UUID.test(r.id||'')||
    r.storage_bucket!=='policy-documents'||r.mime_type!=='application/pdf'||
    !Number.isSafeInteger(r.file_size)||r.file_size<1024||r.file_size>MAX_BYTES)
  fail('CURRENT_DOCUMENT_INVALID');
 const path=String(r.storage_path||'');
 const segments=path.split('/');
 if(segments.length<3||segments[0]!=='intakes'||segments[1]!==uuid||
   segments.slice(2).some(s=>!s||s==='.'||s==='..'||s.includes('\\')||
    !/^[A-Za-z0-9._ -]+$/.test(s)))
   fail('STORAGE_PATH_UNSAFE_OR_FOREIGN');
 return {...r,document_id:r.id};
}
function snapshotMatches(a,b){
 return a&&b&&a.document_id===b.document_id&&a.intake_id===b.intake_id&&
   a.storage_path===b.storage_path&&a.storage_bucket===b.storage_bucket&&
   a.file_size===b.file_size&&a.mime_type===b.mime_type&&b.is_current===true;
}
function queryUrl(table,filters,select){
 const u=new URL('/rest/v1/'+table,ORIGIN);
 u.searchParams.set('select',select);
 for(const [k,v] of Object.entries(filters)) u.searchParams.set(k,v);
 return u.href;
}
async function acquireJson(fetcher,url,headers){
 const res=await fetcher(url,{method:'GET',headers,redirect:'manual'});
 if(!res||res.status!==200)fail('REGISTRY_READ_DENIED_OR_UNAVAILABLE');
 if(res.headers?.get?.('content-type')&&!/application\/json/i.test(res.headers.get('content-type'))) fail('NON_JSON_REGISTRY_RESPONSE');
 const data=await res.json();
 if(!Array.isArray(data)) fail('REGISTRY_RESPONSE_INVALID');
 return data;
}
export async function readCurrentOriginalPdfFromProtectedStorage({
 intakeNumber,serviceKey,fetcher=fetch,expectedSha256=null
}){
 if(!VALID_ID.test(intakeNumber||'')||!SCOPED.has(intakeNumber))
  fail('INTAKE_OUTSIDE_EXACT_AGENT_SCOPES');
 if(typeof serviceKey!=='string'||serviceKey.length<32)
  fail('SERVER_CREDENTIAL_UNAVAILABLE');
 if(typeof fetcher!=='function')fail('FETCH_CAPABILITY_REQUIRED');
 const headers={apikey:serviceKey,Authorization:'Bearer '+serviceKey,'Cache-Control':'no-store'};
 const intakeUrl=queryUrl('policy_intake_requests',
   {intake_number:'eq.'+intakeNumber},
   'id,intake_number,status,final_policy_id');
 const req=onlyOne(await acquireJson(fetcher,intakeUrl,headers),'INTAKE_NOT_UNIQUE');
 if(!UUID.test(req.id||'')||req.intake_number!==intakeNumber||
    req.final_policy_id!==null)fail('INTAKE_INVALID_OR_ALREADY_BOOKED');
 const documentUrl=queryUrl('policy_intake_documents',
   {intake_id:'eq.'+req.id,is_current:'eq.true'},
   'id,intake_id,is_current,storage_bucket,storage_path,mime_type,file_size');
 const queueUrl=queryUrl('policy_intake_ai_processing_queue',
   {intake_id:'eq.'+req.id},
   'intake_id,document_id,parser_id,parser_revision,extraction_fingerprint,state');
 const before=currentRecord(onlyOne(await acquireJson(fetcher,documentUrl,headers),
   'CURRENT_DOCUMENT_NOT_UNIQUE'),req.id);
 const queued=onlyOne(await acquireJson(fetcher,queueUrl,headers),'QUEUE_NOT_UNIQUE');
 if(queued.intake_id!==req.id||queued.document_id!==before.document_id)
  fail('QUEUE_DOCUMENT_STALE');
 const objectPath=before.storage_path.split('/').map(encodeURIComponent).join('/');
 const url=ORIGIN+'/storage/v1/object/authenticated/'+encodeURIComponent(before.storage_bucket)+'/'+objectPath;
 const result=await fetcher(url,{
   method:'GET',headers:{...headers,Accept:'application/pdf'},
   redirect:'manual'
 });
 if(!result||result.status!==200)fail('PRIVATE_BINARY_DOWNLOAD_FAILED');
 if(result.headers?.get?.('content-type')&&
   !/application\/pdf|application\/octet-stream/i.test(result.headers.get('content-type')))
  fail('BINARY_CONTENT_TYPE_INVALID');
 const len=Number(result.headers?.get?.('content-length'));
 if(Number.isFinite(len)&&len>MAX_BYTES)fail('BINARY_OVERSIZED');
 const bytes=Buffer.from(await result.arrayBuffer());
 const after=currentRecord(onlyOne(await acquireJson(fetcher,documentUrl,headers),
   'DOCUMENT_CHANGED_AFTER_DOWNLOAD'),req.id);
 const qafter=onlyOne(await acquireJson(fetcher,queueUrl,headers),
   'QUEUE_CHANGED_AFTER_DOWNLOAD');
 const reqAfter=onlyOne(await acquireJson(fetcher,intakeUrl,headers),
   'INTAKE_CHANGED_AFTER_DOWNLOAD');
 if(!snapshotMatches(before,after)||qafter.document_id!==after.document_id||
   qafter.extraction_fingerprint!==queued.extraction_fingerprint||
   qafter.parser_revision!==queued.parser_revision||
   reqAfter.final_policy_id!==null)
  fail('SOURCE_CHANGED_DURING_DOWNLOAD');
 const proof=verifyOriginalPdfBytes({
   bytes,prior:before,after,queue:qafter,expectedSha256
 });
 return {
  intakeNumber,intakeId:req.id,documentId:before.document_id,
  parserRevision:queued.parser_revision||null,
  fingerprint:queued.extraction_fingerprint||null,
  pdfSha256:proof.sha256,pdfByteLength:proof.byteLength,
  originalPdfBytes:bytes,
  sourceDocumentIdentityChecked:true,
  // Important: source queue may currently be unsupported/processing.
  queueFingerprintPresent:!!queued.extraction_fingerprint,
  queueFingerprintVerified:false, // presence is NOT authenticated source certification
  pageLevelEvidenceVerified:false,authenticatedFinalizerAllowed:false,
  autoBookAllowed:false
 };
}
export function sanitizedProtectedReadSummary(r){
 return {intakeNumber:r.intakeNumber,documentIdMatched:!!r.sourceDocumentIdentityChecked,
 originalPdfBytesRead:r.pdfByteLength,sha256Computed:!!r.pdfSha256,
 queueFingerprintVerified:r.queueFingerprintVerified,
 pageLevelEvidenceVerified:r.pageLevelEvidenceVerified,
 autoBookAllowed:false};
}
