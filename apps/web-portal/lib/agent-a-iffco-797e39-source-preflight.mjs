import {createHash} from "node:crypto";
/**
 * Source-byte, identity, finance and draft preflight for exact IFFCO case.
 * Not a booking authorization. The caller must supply a server-certified
 * current-PDF extraction and verified insurer/master mapping.
 * Reviewed RTO helper in separate PR #5460 is required at conversion.
 */
const SHA=/^[a-f0-9]{64}$/;
const norm=v=>String(v??"").toUpperCase().replace(/[^A-Z0-9]/g,"");
const paisa=v=>{
 const m=String(v??"").trim().match(/^([0-9]+)(?:\.([0-9]{1,2}))?$/);
 return m ? Number(m[1])*100+Number((m[2]||"").padEnd(2,"0")) : NaN;
};
export function verifyIffco797e39SourcePreflight({intakeNumber,currentDocId,queuedDocId,
  queueFingerprint,previewFingerprint,pdfBytes,pdfSha256,
  parserId,checksPassed,warnings,fields,insurerMappedId,draft,expectedDraftRevision,
  currentDraftRevision}) {
 const fail=reason=>({ok:false,reason});
 if(intakeNumber!=="PIR-261202-797E39"||!currentDocId||currentDocId!==queuedDocId||
   !SHA.test(queueFingerprint||"")||queueFingerprint!==previewFingerprint)
   return fail("iffco_current_document_fingerprint");
 if(!(pdfBytes instanceof Uint8Array)||!pdfBytes.length||
   !SHA.test(pdfSha256||"")||createHash("sha256").update(pdfBytes).digest("hex")!==pdfSha256)
   return fail("iffco_current_pdf_bytes_changed");
 if(parserId!=="iffco_tokio_cv_native_pdf"||checksPassed!==18||
    !Array.isArray(warnings)||warnings.length||!Array.isArray(fields))
   return fail("iffco_source_not_verified");
 if(!draft||!Number.isInteger(expectedDraftRevision)||
    expectedDraftRevision<1||currentDraftRevision!==expectedDraftRevision)
   return fail("iffco_stale_draft_revision");
 const byKey=new Map();
 for(const item of fields){
   if(!item||typeof item.key!=="string"||typeof item.value!=="string"||byKey.has(item.key))
     return fail("iffco_duplicate_or_invalid_source_field");
   byKey.set(item.key,item.value.trim());
 }
 const src=k=>byKey.get(k)??"";
 if(!src("insurer_name").toUpperCase().includes("IFFCO")||
   !insurerMappedId||draft.insurerId!==insurerMappedId)
   return fail("iffco_insurer_master_mismatch");
 if(norm(src("policy_number"))!==norm(draft.policyNo)||
   src("insured_name").replace(/\s+/g," ").toUpperCase()!==String(draft.insuredName??"").trim().replace(/\s+/g," ").toUpperCase())
   return fail("iffco_policy_or_insured_identity_mismatch");
 if(!/package/i.test(src("policy_product"))||draft.policyProduct!=="Package"||
   !/miscellaneous.*class\s*d/i.test(src("vehicle_class"))||draft.vehicleClass!=="MISD")
   return fail("iffco_product_or_vehicle_class_mismatch");
 if(src("vehicle_registration_status")!=="registration_pending"||
   draft.registrationMode!=="unregistered"||String(draft.registrationNo??"").trim()||
   byKey.has("vehicle_rto_name")||String(draft.rtoName??"").trim()||
   /IFFCO_(PROVISIONAL_RTO_FROM_INSURED_ADDRESS|REGISTERED_RTO_FROM_PLATE):/.test(String(draft.remarks??"")))
   return fail("iffco_unsourced_rto_or_registration");
 if(!String(draft.remarks??"").includes("IFFCO_FUEL_FROM_JCB_MODEL:"))
   return fail("iffco_fuel_source_provenance_missing");
 for(const [source,dest] of [["vehicle_chassis_number","chassisNo"],["vehicle_engine_number","engineNo"]]){
   if(!src(source)||norm(src(source))!==norm(draft[dest]))return fail("iffco_vehicle_identifier_mismatch");
 }
 if(!src("vehicle_make")||!src("vehicle_model")||norm(src("vehicle_make"))!==norm(draft.make)||norm(src("vehicle_model"))!==norm(draft.model))\n   return fail("iffco_vehicle_make_model_mismatch");\n if(String(draft.manufacturingYear)!==src("vehicle_manufacturing_year")||
   String(draft.capacity)!==src("vehicle_capacity")||
   src("vehicle_fuel_type").toUpperCase()!==String(draft.fuelType??"").toUpperCase()||
   src("vehicle_rto_state")!==String(draft.rtoState??""))
   return fail("iffco_vehicle_data_mismatch");
 for(const [source,dest] of [["policy_issuance_date","issuanceDate"],["policy_start_date","validFrom"],
  ["policy_end_date","validUpto"],["third_party_end_date","tpValidUpto"]]){
   if(!src(source)||src(source)!==draft[dest])return fail("iffco_date_mismatch");
 }
 const od=paisa(src("od_premium")),tp=paisa(src("tp_premium")),
       cpa=paisa(src("cpa_premium")),idv=paisa(src("idv"));
 if(![od,tp,cpa,idv].every(Number.isSafeInteger)||tp<cpa||
   od!==paisa(draft.od)||tp-cpa!==paisa(draft.tp)||
   cpa!==paisa(draft.cpa)||idv!==paisa(draft.idv))
   return fail("iffco_verified_premium_mismatch");
 return {ok:true,reason:"",sourceSha256:pdfSha256,documentId:currentDocId,
   fingerprint:queueFingerprint,draftRevision:expectedDraftRevision};
}
