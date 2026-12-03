import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {test} from "node:test";
import {verifyIffco797e39SourcePreflight as verify} from "../lib/agent-a-iffco-797e39-source-preflight.mjs";
const bytes=new TextEncoder().encode("%PDF-1.4\nSYNTHETIC ONLY");
const sha=createHash("sha256").update(bytes).digest("hex");
const F=(key,value)=>({key,value});
const fields=[
 F("insurer_name","IFFCO TOKIO"),F("policy_number","SYNTH-POL-101"),
 F("insured_name","Synthetic Insured"),F("policy_product","Commercial Vehicle Package"),
 F("vehicle_class","Commercial Vehicle - Miscellaneous Class D"),
 F("vehicle_registration_status","registration_pending"),
 F("vehicle_make","JCB"),F("vehicle_model","3DX"),\n F("vehicle_chassis_number","SYNTHCHASSIS123"),F("vehicle_engine_number","SYNTHENGINE123"),
 F("vehicle_manufacturing_year","2025"),F("vehicle_capacity","3800"),F("vehicle_fuel_type","DIESEL"),
 F("vehicle_rto_state","MP"),F("policy_issuance_date","2026-12-01"),
 F("policy_start_date","2026-12-01"),F("policy_end_date","2027-11-30"),
 F("third_party_end_date","2027-11-30"),F("od_premium","4845"),F("tp_premium","7697"),
 F("cpa_premium","330"),F("idv","550000"),
];
const draft={
 insurerId:"synthetic-insurer-id",policyNo:"SYNTH-POL-101",insuredName:"Synthetic Insured",
 policyProduct:"Package",vehicleClass:"MISD",registrationMode:"unregistered",registrationNo:"",
 rtoName:"",remarks:"IFFCO_FUEL_FROM_JCB_MODEL: source certified",
 make:"JCB",model:"3DX",chassisNo:"SYNTHCHASSIS123",engineNo:"SYNTHENGINE123",manufacturingYear:"2025",capacity:"3800",
 fuelType:"Diesel",rtoState:"MP",issuanceDate:"2026-12-01",validFrom:"2026-12-01",
 validUpto:"2027-11-30",tpValidUpto:"2027-11-30",od:"4845",tp:"7367",cpa:"330",idv:"550000"
};
const base=()=>({
 intakeNumber:"PIR-261202-797E39",currentDocId:"synthetic-doc",queuedDocId:"synthetic-doc",
 queueFingerprint:"a".repeat(64),previewFingerprint:"a".repeat(64),
 pdfBytes:bytes,pdfSha256:sha,parserId:"iffco_tokio_cv_native_pdf",
 checksPassed:18,warnings:[],fields,insurerMappedId:"synthetic-insurer-id",
 draft,expectedDraftRevision:1,currentDraftRevision:1,
});
test("verified source and CPA-separated TP positive",()=>{
  const r=verify(base());assert.equal(r.ok,true,JSON.stringify(r));assert.equal(r.sourceSha256,sha);
});
for(const [label,change,reason] of [
 ["PDF mutation",{pdfBytes:new TextEncoder().encode("tampered")}, "iffco_current_pdf_bytes_changed"],
 ["different document",{currentDocId:"other"}, "iffco_current_document_fingerprint"],
 ["source fingerprint drift",{previewFingerprint:"b".repeat(64)}, "iffco_current_document_fingerprint"],
 ["stale revision",{currentDraftRevision:2}, "iffco_stale_draft_revision"],
 ["unverified source",{checksPassed:17}, "iffco_source_not_verified"],
 ["wrong insurer mapping",{insurerMappedId:"another"}, "iffco_insurer_master_mismatch"],
 ["invented RTO",{draft:{...draft,rtoName:"Indore"}}, "iffco_unsourced_rto_or_registration"],
 ["fabricated remark",{draft:{...draft,remarks:draft.remarks+" IFFCO_PROVISIONAL_RTO_FROM_INSURED_ADDRESS: Indore"}}, "iffco_unsourced_rto_or_registration"],
 ["mismatched owner",{draft:{...draft,insuredName:"Another Insured"}}, "iffco_policy_or_insured_identity_mismatch"],
 ["vehicle mismatch",{draft:{...draft,chassisNo:"BADCHASSIS"}}, "iffco_vehicle_identifier_mismatch"],
 ["money conflict",{draft:{...draft,tp:"7700"}}, "iffco_verified_premium_mismatch"],
 ["date drift",{draft:{...draft,issuanceDate:"2026-12-03"}}, "iffco_date_mismatch"],
 ["duplicated OCR evidence",{fields:[...fields,F("cpa_premium","500")]}, "iffco_duplicate_or_invalid_source_field"],
]) test(label,()=>{const result=verify({...base(),...change});assert.deepEqual(result,{ok:false,reason});});
