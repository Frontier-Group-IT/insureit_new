import test from "node:test";
import assert from "node:assert/strict";
import {buildAgentCInactiveProtectedHandoff as make} from "../extensions/agent-c-inactive-protected-handoff.mjs";
const ids={
 "PIR-261202-41FF80":["iffco_cpm","agent_d_nonmotor_source_v1"],
 "PIR-261202-9A7F7D":["iffco_flexi","agent_d_nonmotor_source_v1"],
 "PIR-261202-D95E82":["sompo_car","agent_d_motor_canonical_preflight"],
 "PIR-261202-C18AE5":["oriental_class_d","agent_d_motor_canonical_preflight"]
};
const uuid="592bff34-6517-4510-9db3-69cc479728b4",document="dc6788e3-2381-455f-b8e2-b8c9bf3b85ff";
const sha="a".repeat(64);
const input=(intake,layout)=>({
 trigger:{intake_number:intake,intake_id:uuid,document_id:document},
 originalHash:{intake_number:intake,intake_id:uuid,document_id:document,original_pdf_sha256:sha},
 collector:{intakeNumber:intake,pages:["SYNTHETIC PAGE 1","SYNTHETIC PAGE 2"],
 sourceVerified:false,currentDocumentMatched:false},
 preview:{intakeNumber:intake,layout,pagesSupplied:2,pageLevelProvenanceAvailable:true,
 joinedTextSmokeOnly:false,sourceTextChecksPassed:true,premiumArithmeticMatches:true,
 sourceRiskMissingFields:[],sourceFieldEvidenceCount:23,sourceAccountingIssues:[],
 autoBookAllowed:false,canonicalBookingTestAllowed:false}
});
test("all four exact eligible layouts hand off to explicit canonical contracts, never generic unsupported",()=>{
 for(const [id,[layout,contract]] of Object.entries(ids)){
  const out=make(input(id,layout));
  assert.equal(out.ok,true,id);
  assert.equal(out.sourceShapeReady,true,id);
  assert.equal(out.canonicalContract,contract,id);
  assert.equal(out.sourcePageCount,2,id);
  assert.equal(out.currentProductionSourceVerified,false,id);
  assert.equal(out.protectedSourceCertified,false,id);
  assert.equal(out.authenticatedBookingAuthorized,false,id);
  assert.equal(out.autoBookAllowed,false,id);
  assert.ok(!JSON.stringify(out).includes("unsupported_layout"),id);
  assert.equal(Object.hasOwn(out,"rawPdfPages"),false);
 }
});
test("Sompo total-only GST and Oriental class master remain mandatory protected holds",()=>{
 const sompo=make(input("PIR-261202-D95E82","sompo_car"));
 assert.ok(sompo.pendingAuthorities.includes("sompo_total_gst_only_tax_head_accounting_requires_approval"));
 const oriental=make(input("PIR-261202-C18AE5","oriental_class_d"));
 assert.ok(oriental.pendingAuthorities.includes("oriental_class_d_product_vehicle_master_requires_authorized_mapping"));
});
test("Marine is transferred to operator, no retry or review reassignment",()=>{
 const out=make(input("PIR-261202-26A988","iffco_marine"));
 assert.equal(out.ok,false);
 assert.equal(out.reason,"marine_transferred_to_manual_operator");
 assert.equal(out.manualDisposition,"manual_transferred_do_not_retry_or_reassign");
 assert.equal(out.expiryKind,"voyage_event");
 assert.equal(out.endDate,null);
 assert.equal(out.autoBookAllowed,false);
});
test("wrong intake/document, mismatched layouts, fabricated source truth fail closed",()=>{
 const base=input("PIR-261202-41FF80","iffco_cpm");
 assert.equal(make({...base,originalHash:{...base.originalHash,document_id:"00000000-0000-4000-8000-000000000001"}}).ok,false);
 assert.equal(make({...base,preview:{...base.preview,layout:"sompo_car"}}).ok,false);
 assert.equal(make({...base,originalHash:{...base.originalHash,original_pdf_sha256:"not_sha"}}).ok,false);
 assert.equal(make({...base,collector:{...base.collector,pages:["merged text"],sourceVerified:true}}).ok,false);
 assert.equal(make({...base,preview:{...base.preview,pagesSupplied:4}}).ok,false);
 assert.equal(make(input("PIR-261202-000000","iffco_cpm")).ok,false);
});
test("source arithmetic failure cannot be represented as certified or bookable",()=>{
 const x=input("PIR-261202-9A7F7D","iffco_flexi");
 x.preview.premiumArithmeticMatches=false;
 const out=make(x);
 assert.equal(out.ok,true);
 assert.equal(out.sourceShapeReady,false);
 assert.ok(out.pendingAuthorities.includes("printed_financial_reconciliation_failure"));
 assert.equal(out.protectedSourceCertified,false);
 assert.equal(out.autoBookAllowed,false);
});
