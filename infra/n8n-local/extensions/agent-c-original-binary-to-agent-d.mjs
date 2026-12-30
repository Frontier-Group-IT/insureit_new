/**
 * Agent C: executable original-PDF binary → source page extractor →
 * original five-layout source parser → D-certified-source CONTRACT preview.
 *
 * This module does not mutate n8n, Storage, a DB, or policy booking. It never
 * promotes a local PDF file hash or caller-supplied source IDs into protected
 * server verification. The only legal protected writer remains Agent D.
 */
import {extractAgentCOriginalPdfBinary,sanitizedAgentCBinaryReport} from "./agent-c-original-pdf-binary.mjs";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {parseAgentCCanonicalSourcePages} from "./agent-c-five-layout-native-source.mjs";
import {mapAgentCToAgentDNonMotorEvidence} from "./agent-c-agent-d-nonmotor-evidence.mjs";
import {mapAgentCToAgentDMotorPreflight} from "./agent-c-agent-d-motor-preflight.mjs";
const MOTOR=new Set(["PIR-261202-D95E82","PIR-261202-C18AE5"]);
const NON_MOTOR=new Set(["PIR-261202-41FF80","PIR-261202-9A7F7D"]);
const MARINE="PIR-261202-26A988";
const fail=(reason,intakeNumber)=>({
 ok:false,intakeNumber,reason,authenticatedOriginalPdfVerified:false,
 protectedSourceCertified:false,canonicalBookingAllowed:false,
 autoBookAllowed:false
});
/**
 * Binary, metadata and side-effect-free commandRunner are the only inputs.
 * Return a *private* candidate, to be kept within a protected test process;
 * never serialize privateCandidate to public n8n logs or PR comments.
 */
export function prepareAgentCOriginalBinaryForD(input,options={}){
 const bin=extractAgentCOriginalPdfBinary(input,options);
 if(!bin.ok)return fail(bin.reason,input?.intakeNumber??null);
 const {metadata,pages}=bin,id=metadata.intakeNumber;
 const parsed=parseAgentCCanonicalSourcePages(pages);
 if(!parsed.ok||parsed.layout!==metadata.layout)
  return {...fail("binary_page_text_source_parser_mismatch",id),
   localOriginalBinarySummary:sanitizedAgentCBinaryReport(bin),
   parserReason:parsed.reason??"layout_mismatch"};
 if((parsed.extractionIssues??[]).some(x=>/mismatch|conflict/.test(x)))
  return {...fail("binary_source_money_or_field_conflict",id),
   localOriginalBinarySummary:sanitizedAgentCBinaryReport(bin)};
 const adapter=NON_MOTOR.has(id)
  ?mapAgentCToAgentDNonMotorEvidence(id,pages,options):
   MOTOR.has(id)?mapAgentCToAgentDMotorPreflight(id,pages):null;
 if(adapter&&!adapter.ok)
  return {...fail("binary_to_agent_d_source_contract_mismatch",id),
   localOriginalBinarySummary:sanitizedAgentCBinaryReport(bin),
   sourceIssues:adapter.sourceFieldMissing??[]};
 const manual=id===MARINE;
 return {
  ok:true,intakeNumber:id,layout:metadata.layout,
  originalSourceFormat:"application/pdf",parserExport:"parseAgentCCanonicalSourcePages",
  localOriginalBinarySummary:sanitizedAgentCBinaryReport(bin),
  localPageEvidenceCount:metadata.pageEvidence.length,
  sourceFieldEvidenceCount:Object.keys(parsed.sourceEvidence??{}).length+
   Object.keys(parsed.baselineFieldEvidence??{}).length,
  premiumReconciled:[
   parsed.premium.netPaise,parsed.premium.taxPaise,
   parsed.premium.stampPaise,parsed.premium.roundingPaise,
   parsed.premium.grossPaise
  ].every(Number.isSafeInteger)&&
   parsed.premium.netPaise+parsed.premium.taxPaise+
   parsed.premium.stampPaise+parsed.premium.roundingPaise===
   parsed.premium.grossPaise,
  privateCandidate:manual?{
   manualReason:"marine_voyage_event_requires_authorized_manual_review",
   expiry:{kind:"voyage_event",endDate:null},
   autoBookingFinalizerAllowed:false,
   reviewerAssignmentId:null,reviewerVerified:false,
   originalDocumentId:metadata.documentId,
   originalPdfSha256:metadata.pdfSha256,
   queueFingerprint:metadata.queueFingerprint,
   parserId:metadata.parserId,parserRevision:metadata.parserRevision
  }:adapter,
  // This is a test extraction, not an authenticated n8n execution.
  n8nExecutionId:null,originalCurrentStorageObjectCompared:false,
  protectedSourceCertified:false,authenticatedOriginalPdfVerified:false,
  canonicalBookingAllowed:false,autoBookAllowed:false,
  requiredExternalProof:[
   "trusted_current_storage_pdf_binary_sha256_and_document_id",
   "source_signature_trust_or_authorized_insurer_rule",
   "queue_verified_parser_id_revision_and_fingerprint",
   "actual_inactive_n8n_execution_id_with_source_page_evidence",
   ...(manual?["authorized_reviewer_assignment_and_manual_disposition"]:
    ["protected_backend_customer_partner_product_and_actor_master_validation",
     "agent_d_certification_and_atomic_canonical_booking_disposable_pg_proof"])
  ],
  marineDisposition:manual?"manual_review_only":"requires_protected_canonical_authorization"
 };
}
export function sanitizedAgentCOriginalDIntegrationReport(r){
 if(!r?.ok)return r;
 return {
  ok:true,intakeNumber:r.intakeNumber,layout:r.layout,
  localOriginalBinarySummary:r.localOriginalBinarySummary,
  sourceFieldEvidenceCount:r.sourceFieldEvidenceCount,
  premiumReconciled:r.premiumReconciled,
  manualReviewOnly:r.marineDisposition==="manual_review_only",
  originalCurrentStorageObjectCompared:false,
  n8nExecutionId:null,protectedSourceCertified:false,
  authenticatedOriginalPdfVerified:false,canonicalBookingAllowed:false,
  autoBookAllowed:false,requiredExternalProof:r.requiredExternalProof
 };
}

/**
 * Concrete offline/inactive runner:
 * node infra/n8n-local/extensions/agent-c-original-binary-to-agent-d.mjs
 *   --intake PIR-... --pdf /protected/original.pdf --today 2026-12-03
 * Prints a REDACTED summary only; never claims a real n8n execution ID.
 */
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const arg=(key)=>{const n=process.argv.indexOf(key);return n>=0?process.argv[n+1]:null;};
 const intakeNumber=arg("--intake"),path=arg("--pdf"),todayISO=arg("--today");
 if(!intakeNumber||!path){
  process.stderr.write("Usage: node agent-c-original-binary-to-agent-d.mjs --intake PIR-... --pdf /private/original.pdf [--today YYYY-MM-DD]\n");
  process.exitCode=2;
 }else{
  try{
   const x=prepareAgentCOriginalBinaryForD({
    intakeNumber,pdfBytes:readFileSync(path)
   },todayISO?{todayISO}:{});
   process.stdout.write(JSON.stringify(sanitizedAgentCOriginalDIntegrationReport(x))+"\n");
   if(!x.ok)process.exitCode=1;
  }catch(error){
   process.stderr.write("Original source integration failed closed\n");
   process.exitCode=1;
  }
 }
}
