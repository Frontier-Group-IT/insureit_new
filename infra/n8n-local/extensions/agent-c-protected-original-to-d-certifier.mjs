/**
 * Agent C protected original-PDF → Agent D's EXISTING atomic certification
 * argument contract. This module does not issue SQL or elevate an n8n preview
 * into authority. It is designed to run only inside an authenticated backend
 * after an independent CURRENT protected-Storage read.
 *
 * It rejects a merely uploaded PDF, copied OCR pages, unsigned queue claims,
 * old document revisions and parsed-source money mismatches.
 */
import {createHash} from "node:crypto";
import {mapAgentCToAgentDNonMotorEvidence} from "./agent-c-agent-d-nonmotor-evidence.mjs";
const EXACT=Object.freeze({
 "PIR-261202-41FF80":Object.freeze({product:"iffco_cpm",parser:"agent_c_iffco_cpm_native_pdf_v1"}),
 "PIR-261202-9A7F7D":Object.freeze({product:"iffco_flexi",parser:"agent_c_iffco_flexi_native_pdf_v1"})
});
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH=/^[a-f0-9]{64}$/;
const WORKFLOW="Oum88IdV3q25yJwW";
const sha=v=>createHash("sha256").update(v).digest("hex");
const deny=(intakeNumber,reason)=>({
 ok:false,intakeNumber,reason,protectedSourceCertified:false,
 queuePromoted:false,bookingAuthorized:false,autoBookAllowed:false
});
const samePageArray=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&
 a.length>0&&a.length<=100&&a.every((t,i)=>typeof t==="string"&&t.trim()&&
 typeof b[i]==="string"&&b[i].trim()&&sha(Buffer.from(t,"utf8"))===sha(Buffer.from(b[i],"utf8")));
/**
 * sourceRecord MUST be created by server-side protected Storage download and
 * an independent current-document re-read, NOT by n8n, a browser or fixture.
 *
 * protectedPageExtractor MUST independently extract pages from source bytes.
 * It can be async for pdfjs/Poppler bindings; no network/DB write occurs here.
 *
 * An accepted response is an unprivileged CERTIFICATION REQUEST, not authority
 * to call RPC. Authenticated backend resolves trusted operator/customer/master
 * and alone invokes D's existing atomic function upon separate approval.
 */
export async function prepareAgentCOriginalNonMotorDProof({
 intakeNumber,sourceRecord,n8nRun,protectedPageExtractor,todayISO
}={}){
 const rule=EXACT[intakeNumber];
 if(!rule)return deny(intakeNumber,"nonmotor_layout_not_in_exact_scope");
 const s=sourceRecord??{},n=n8nRun??{},doc=s.document??{},queue=s.queue??{},intake=s.intake??{};
 if(!Buffer.isBuffer(s.currentProtectedPdfBytes)||s.currentProtectedPdfBytes.length<1024||
    !s.currentProtectedPdfBytes.subarray(0,1024).includes(Buffer.from("%PDF-"))||
    !s.currentProtectedPdfBytes.subarray(-4096).includes(Buffer.from("%%EOF"))||
    typeof protectedPageExtractor!=="function")
  return deny(intakeNumber,"current_storage_original_binary_or_independent_page_extractor_missing");
 if(intake.intake_number!==intakeNumber||!UUID.test(intake.id??"")||
    intake.policy_type!=="non_motor"||intake.processing_lane!=="automation"||
    intake.final_policy_id!=null||intake.assigned_to_profile_id!=null||
    !["processing","ready_for_review","in_review","needs_attention"].includes(intake.status))
  return deny(intakeNumber,"current_intake_not_admissible");
 if(!UUID.test(doc.id??"")||doc.intake_id!==intake.id||
    doc.is_current!==true||doc.storage_bucket!=="policy-documents"||
    doc.storage_bucket!==intake.storage_bucket||
    doc.storage_path!==intake.storage_path||
    doc.mime_type!=="application/pdf"||doc.file_size!==s.currentProtectedPdfBytes.length)
  return deny(intakeNumber,"current_document_registry_or_binary_mismatch");
 // An untouched legacy unsupported row has no parser revision by design.
 // A trusted v2 binary+page attestor supplies the FIRST exact versioned
 // revision. A pre-existing verified queue MUST preserve its saved revision.
 const revision=queue.state==="unsupported"&&queue.parser_revision==null
   ?"agent_c_original_binary_v2":queue.parser_revision;
 if(queue.intake_id!==intake.id||queue.document_id!==doc.id||
    !["unsupported","verified"].includes(queue.state)||
    !/^[a-zA-Z0-9_.-]{5,80}$/.test(revision??""))
  return deny(intakeNumber,"queue_document_or_revision_mismatch");
 if(queue.state==="unsupported"&&
    (queue.parser_id!=null||queue.extraction_fingerprint!=null||
     queue.lease_id!=null||queue.leased_until!=null||
     (queue.exception_codes??[]).some(x=>!["unsupported_layout","n8n_untrained_layout"].includes(x))))
  return deny(intakeNumber,"unsupported_queue_not_safe_to_promote");
 const hash=sha(s.currentProtectedPdfBytes);
 if(s.independentOriginalPdfSha256!==hash||
    !HASH.test(hash)||n.originalPdfSha256!==hash)
  return deny(intakeNumber,"current_protected_storage_sha_does_not_match_n8n_original");
 if(n.workflowId!==WORKFLOW||n.intakeNumber!==intakeNumber||
    n.documentId!==doc.id||n.parserId!==rule.parser||
    n.parserRevision!==revision||
    !/^[1-9]\d{0,14}$/.test(String(n.executionId??""))||
    n.workflowInactive!==true)
  return deny(intakeNumber,"original_inactive_n8n_source_identity_not_verified");
 if(!Array.isArray(n.pages)||!Array.isArray(n.pageTextSha256)||
    n.pages.length!==n.pageTextSha256.length||
    n.pages.some((p,i)=>!HASH.test(n.pageTextSha256[i])||
       typeof p!=="string"||sha(Buffer.from(p,"utf8"))!==n.pageTextSha256[i]))
  return deny(intakeNumber,"individual_original_pdf_page_hash_missing_or_invalid");
 let independentPages;
 try{independentPages=await protectedPageExtractor(s.currentProtectedPdfBytes);}
 catch{return deny(intakeNumber,"independent_current_source_page_extraction_failed");}
 if(!samePageArray(n.pages,independentPages))
  return deny(intakeNumber,"independent_current_source_page_text_not_equal_to_n8n");
 const mapped=mapAgentCToAgentDNonMotorEvidence(intakeNumber,n.pages,{todayISO});
 if(!mapped.ok||!mapped.moneySourceReconciled||
    mapped.agentDSqlCompatibilityHolds?.length)
  return deny(intakeNumber,"original_pdf_source_not_agent_d_compatible");
 const candidate=mapped.sourceEvidenceCandidate;
 const sourceEvidence=candidate.source_evidence??{};
 if(Object.values(sourceEvidence).some(v=>v!==null&&
    typeof v==="object"&&Number.isInteger(v.page)&&
    (v.page<1||v.page>n.pages.length)))
  return deny(intakeNumber,"source_field_page_outside_original_pdf");
 if(!Number.isSafeInteger(candidate.net_paise)||!Number.isSafeInteger(candidate.igst_paise)||
    !Number.isSafeInteger(candidate.rounding_paise)||
    candidate.net_paise+candidate.igst_paise+candidate.rounding_paise!==candidate.gross_paise)
  return deny(intakeNumber,"printed_policy_financials_do_not_reconcile");
 const fingerprint=sha(Buffer.from([
  "insureit-agent-c-original-v1",intake.id,doc.id,hash,
  rule.parser,revision,...n.pageTextSha256
 ].join("|"),"utf8"));
 if(queue.state==="verified"&&
    (queue.extraction_fingerprint!==fingerprint||queue.parser_id!==rule.parser||
     (queue.exception_codes??[]).length!==0))
  return deny(intakeNumber,"verified_queue_fingerprint_mismatch");
 const proof={
  contract:"insureit-agent-d-original-pdf-v1",
  workflowId:WORKFLOW,executionId:String(n.executionId),
  documentId:doc.id,originalPdfSha256:hash,
  extractionFingerprint:fingerprint,parserId:rule.parser,
  parserRevision:revision,
  pageTextSha256:[...n.pageTextSha256],
  pagesCount:n.pages.length
 };
 // One-to-one with D function signature. These args are INCOMPLETE by
 // design: only the protected backend can resolve privileged identities.
 const rpc={
  p_intake_id:intake.id,p_document_id:doc.id,
  p_fingerprint:fingerprint,p_pdf_sha256:hash,
  p_parser_id:rule.parser,p_parser_revision:revision,
  p_operator_id:null,p_customer_id:null,p_insurer_id:null,
  p_policy_number:candidate.policy_number,
  p_product_key:rule.product,p_insured_name:candidate.insured_name,
  p_issuance_date:candidate.issuance_date,
  p_issuance_provenance:"verified_printed_issue_date",
  p_start_date:candidate.start_date,p_end_date:candidate.end_date,
  p_sum_insured_paise:candidate.sum_insured_paise,
  p_net_paise:candidate.net_paise,p_igst_paise:candidate.igst_paise,
  p_rounding_paise:candidate.rounding_paise,p_gross_paise:candidate.gross_paise,
  p_risk:candidate.risk,
  p_source_evidence:{...sourceEvidence,agentDOriginalN8nProof:proof}
 };
 return {
  ok:true,intakeNumber,sourcePageCount:n.pages.length,
  sourceFieldCount:mapped.evidenceFieldKeys.length,
  verifiedStorageAndN8nByteShaParity:true,
  independentCurrentPageParity:true,
  printedFinancialReconciliation:true,
  dFunction:"certify_and_finalize_agent_d_nonmotor_v1",
  pendingProtectedIdentityFields:["p_operator_id","p_customer_id","p_insurer_id"],
  // Request must be used ONLY inside independently authenticated server
  // after separate permission, RLS/identity/duplicate/ownership and master
  // checks. D independently verifies all trusted registry and queue rows.
  privateRpcRequest:rpc,protectedSourceCertified:false,
  queuePromoted:false,bookingAuthorized:false,autoBookAllowed:false
 };
}
export function sanitizedAgentCDProofReport(r){
 if(!r?.ok)return r;
 return {
  ok:true,intakeNumber:r.intakeNumber,
  sourcePageCount:r.sourcePageCount,sourceFieldCount:r.sourceFieldCount,
  verifiedStorageAndN8nByteShaParity:r.verifiedStorageAndN8nByteShaParity,
  independentCurrentPageParity:r.independentCurrentPageParity,
  printedFinancialReconciliation:r.printedFinancialReconciliation,
  dFunction:r.dFunction,pendingProtectedIdentityFields:r.pendingProtectedIdentityFields,
  protectedSourceCertified:false,queuePromoted:false,
  bookingAuthorized:false,autoBookAllowed:false
 };
}
