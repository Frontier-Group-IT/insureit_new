/**
 * Agent C's inactive n8n → authenticated backend handoff.
 *
 * This is a source-evidence/request envelope, NEVER a certificate.
 * Only the protected backend may independently reread current Storage PDF
 * bytes, current intake document, queue fingerprint/revision, source signer,
 * customer, operator, insurer and product masters and invoke Agent D's
 * existing certify_and_finalize function. A pinned/manual execution cannot
 * provide that authority. No PII or raw pages in the returned envelope.
 */
const CASES=Object.freeze({
 "PIR-261202-41FF80":Object.freeze({layout:"iffco_cpm",contract:"agent_d_nonmotor_source_v1"}),
 "PIR-261202-9A7F7D":Object.freeze({layout:"iffco_flexi",contract:"agent_d_nonmotor_source_v1"}),
 "PIR-261202-D95E82":Object.freeze({layout:"sompo_car",contract:"agent_d_motor_canonical_preflight"}),
 "PIR-261202-C18AE5":Object.freeze({layout:"oriental_class_d",contract:"agent_d_motor_canonical_preflight"}),
 "PIR-261202-26A988":Object.freeze({layout:"iffco_marine",contract:"manual_transferred"})
});
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SHA=/^[0-9a-f]{64}$/i;
const no=(intake,reason)=>({
 ok:false,intakeNumber:intake??null,reason,
 sourceShapeReady:false,currentProductionSourceVerified:false,
 protectedSourceCertified:false,authenticatedBookingAuthorized:false,
 autoBookAllowed:false,noProductionWrites:true
});
export function buildAgentCInactiveProtectedHandoff({trigger,originalHash,collector,preview}={}){
 const id=trigger?.intake_number;
 if(!Object.hasOwn(CASES,id??""))return no(id,"case_not_assigned_to_agent_c");
 const info=CASES[id];
 if(id==="PIR-261202-26A988"){
  return {...no(id,"marine_transferred_to_manual_operator"),
   manualDisposition:"manual_transferred_do_not_retry_or_reassign",
   endDate:null,expiryKind:"voyage_event",
   canonicalContract:"none",manualOperatorActionRequired:false};
 }
 if(!UUID.test(trigger?.intake_id??"")||!UUID.test(trigger?.document_id??""))
  return no(id,"trusted_document_registry_must_be_resolved_by_backend");
 if(originalHash?.intake_number!==id||
    originalHash?.intake_id!==trigger.intake_id||
    originalHash?.document_id!==trigger.document_id||
    !SHA.test(originalHash?.original_pdf_sha256??""))
  return no(id,"inactive_original_pdf_binary_identity_or_sha_missing");
 if(collector?.intakeNumber!==id||
    !Array.isArray(collector.pages)||collector.pages.length<1||
    collector.pages.length>100||
    collector.pages.some(p=>typeof p!=="string"||!p.trim())||
    collector.sourceVerified===true||collector.currentDocumentMatched===true)
  return no(id,"original_individual_page_boundary_or_untrusted_claim_invalid");
 if(preview?.intakeNumber!==id||
    preview.layout!==info.layout||
    preview.pagesSupplied!==collector.pages.length||
    preview.pageLevelProvenanceAvailable!==true||
    preview.joinedTextSmokeOnly===true||
    preview.autoBookAllowed!==false||
    preview.canonicalBookingTestAllowed!==false)
  return no(id,"parser_or_page_evidence_contract_mismatch");
 const financeOk=preview.premiumArithmeticMatches===true;
 const complete=preview.sourceTextChecksPassed===true&&
  Array.isArray(preview.sourceRiskMissingFields)&&
  preview.sourceRiskMissingFields.length===0;
 const holds=[];
 if(!financeOk)holds.push("printed_financial_reconciliation_failure");
 if(!complete)holds.push("source_extraction_or_risk_fields_incomplete");
 if(id==="PIR-261202-D95E82")
  holds.push("sompo_total_gst_only_tax_head_accounting_requires_approval");
 if(id==="PIR-261202-C18AE5")
  holds.push("oriental_class_d_product_vehicle_master_requires_authorized_mapping");
 // An original binary computed locally inside n8n is not evidence that the
 // current protected Storage object's SHA has been independently compared.
 holds.push("current_storage_pdf_and_queue_fingerprint_unverified");
 holds.push("authenticated_customer_actor_partner_and_canonical_booking_unverified");
 return {
  ok:true,sourceShapeReady:financeOk&&complete,
  intakeNumber:id,layout:info.layout,canonicalContract:info.contract,
  sourceDocumentHint:{intakeId:trigger.intake_id,documentId:trigger.document_id},
  n8nOriginalSha256Hint:originalHash.original_pdf_sha256.toLowerCase(),
  sourcePageCount:collector.pages.length,
  sourceFieldEvidenceCount:Number.isInteger(preview.sourceFieldEvidenceCount)?
   preview.sourceFieldEvidenceCount:0,
  printedFinanceReconciled:financeOk,sourceRiskComplete:complete,
  sourceAccountingIssues:Array.isArray(preview.sourceAccountingIssues)?
    preview.sourceAccountingIssues.filter(x=>typeof x==="string"):[],
  independentSourceFingerprint:null,independentParserRevision:null,
  currentProductionSourceVerified:false,protectedSourceCertified:false,
  authenticatedBookingAuthorized:false,autoBookAllowed:false,
  pendingAuthorities:holds,noProductionWrites:true
 };
}
