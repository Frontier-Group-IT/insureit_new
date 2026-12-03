#!/usr/bin/env node
// Local, read-only source acquisition. Reuse B's pinned transport, do not
// invent an alternative attestation or start any workflow/booking.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
const B_HEAD='22460f592f04e6f92338b81e02a7bcb32f5efac2';
const CASES=new Set(['PIR-261202-41FF80','PIR-261202-9A7F7D','PIR-261202-D95E82','PIR-261202-C18AE5']);
const fail=code=>{throw Error(code)};
const sha=b=>createHash('sha256').update(b).digest('hex');
async function main(){
 const [intakeNumber,bCheckout]=process.argv.slice(2);
 if(!CASES.has(intakeNumber)||!bCheckout)fail('exact_intake_and_b_checkout_required');
 if(process.env.INSUREIT_AGENT_C_LOCAL_SOURCE_READ!=='read-only-explicit')fail('explicit_local_read_gate_missing');
 const key=process.env.INSUREIT_AGENT_B_SOURCE_READ_SERVICE_KEY;
 if(!key||key.length<32)fail('server_source_read_credential_missing');
 const root=resolve(bCheckout);
 if(execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim()!==B_HEAD)
  fail('agent_b_checkout_not_pinned');
 if(execFileSync('git',['-C',root,'status','--porcelain'],{encoding:'utf8'}).trim())fail('agent_b_checkout_dirty');
 const {readCurrentOriginalPdfFromProtectedStorage:read}=await import(pathToFileURL(resolve(root,'scripts/ai-intake-agent-b/protected-original-pdf-storage-reader.mjs')).href);
 const first=await read({intakeNumber,serviceKey:key});
 const second=await read({intakeNumber,serviceKey:key,expectedSha256:first.pdfSha256});
 if(first.documentId!==second.documentId||first.parserRevision!==second.parserRevision||
    first.fingerprint!==second.fingerprint||sha(first.originalPdfBytes)!==sha(second.originalPdfBytes)||
    sha(second.originalPdfBytes)!==second.pdfSha256)fail('independent_current_read_mismatch');
 const report={intakeNumber,documentId:second.documentId,parserRevision:second.parserRevision,
  existingQueueFingerprint:second.fingerprint,byteLength:second.pdfByteLength,
  originalPdfSha256:second.pdfSha256,independentTwoDownloadShaParity:true,
  n8nExecutionId:null,n8nBinaryShaMatched:false,protectedSourceCertified:false,bookingAuthorized:false};
 // Sompo's existing execution can be checked without another extraction.
 if(intakeNumber==='PIR-261202-D95E82'){
  const apiKey=process.env.INSUREIT_AGENT_B_READ_N8N_API_KEY;
  if(!apiKey||apiKey.length<20)fail('n8n_read_credential_missing');
  const resp=await fetch('https://n8n.nishant.uk/api/v1/executions/4165?includeData=true',{
   headers:{'X-N8N-API-KEY':apiKey},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});
  if(!resp.ok)fail('n8n_execution_read_failed');
  const e=await resp.json();
  if(String(e.id)!=='4165'||e.workflowId!=='Oum88IdV3q25yJwW'||e.mode!=='manual'||e.status!=='success')fail('n8n_execution_identity_invalid');
  const run=e.data?.resultData?.runData?.['Agent B Original Binary SHA256 (INACTIVE ONLY)'];
  const item=run?.[0]?.data?.main?.[0]?.[0]?.json;
  if(run?.length!==1||item?.intake_number!==intakeNumber||item?.document_id!==second.documentId||
   item?.original_pdf_sha256!==second.pdfSha256)fail('sompo_current_original_sha_or_document_mismatch');
  report.n8nExecutionId='4165';report.n8nBinaryShaMatched=true;
 }
 // Output only a private sanitized lineage summary. No PDF bytes, customer
 // text, object paths, credentials, or claims of D admission.
 console.log(JSON.stringify(report,null,2));
}
main().catch(e=>{const msg=String(e?.message??'');console.error('BLOCKED: '+(/^[A-Za-z0-9_]+$/.test(msg)?msg:'local_source_read_failed'));process.exitCode=2;});
