import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 certifyMagmaHondaWaiverSource,MAGMA_HONDA_CPA_WAIVER_SOURCE,MAGMA_HONDA_FUEL_SOURCE
} from "../../../apps/web-portal/lib/policy-magma-honda-cpa-waiver-source.mjs";
import {assessHeldInsurerCandidate} from "../../../apps/web-portal/lib/policy-held-insurer-candidate-admission.ts";

const CHECKS=[
 "insurer_product_verified","policy_number_verified","insured_name_verified","issuance_date_printed",
 "policy_dates_verified","vehicle_registration_verified","vehicle_engine_chassis_verified",
 "manufacturer_model_printed","vehicle_year_printed","vehicle_capacity_printed",
 "vehicle_idv_printed","vehicle_fuel_source_verified","od_premium_reconciled",
 "tp_cpa_paid_driver_reconciled","net_premium_reconciled","tax_components_printed",
 "gross_premium_reconciled","package_not_tp_only"];
const ids={intake_id:"11111111-1111-4111-8111-111111111111",
 document_id:"22222222-2222-4222-8222-222222222222",
 request_id:"33333333-3333-4333-8333-333333333333"};
const vals={
 insurer_name:"Magma General Insurance Limited",policy_number:"1234567890123456",
 insured_name:"TEST INSURED",policy_product:"Private Car Package",
 policy_start_date:"2026-11-15",policy_end_date:"2027-11-14",
 policy_issuance_date:"2026-11-15",
 vehicle_registration_status:"registered",vehicle_registration_number:"HR30U3435",
 vehicle_make:"HONDA",vehicle_model:"AMAZE 1.2 S MT PETROL SPECIAL EDITION",
 vehicle_fuel_type:"Petrol",vehicle_manufacturing_year:"2021",vehicle_capacity:"1199",
 vehicle_chassis_number:"MA3EJKD1S00654321",vehicle_engine_number:"D13A8765432190",
 vehicle_class:"Private Car",idv:"500000",
 od_premium:"1000",tp_premium:"300",cpa_premium:"0",
};
const source=[
 "MAGMA GENERAL INSURANCE LIMITED",
 "PRIVATE CAR PACKAGE POLICY",
 "Vehicle Make/Model HONDA / AMAZE 1.2 S MT PETROL SPECIAL EDITION",
 "Engine No. D13A8765432190 Chassis No. MA3EJKD1S00654321",
 "Reason for not opting PA Cover of Owner Driver : 1) Own multiple vehicles and have opted for PA to Owner Driver cover in the another vehicle insurance policy",
 "Previous Policy Details. Insurer-issued Motor certificate schedule.",
 "Printed Premium, OD, third-party liability and all taxes.",
 "Original PDF source material with printed policy evidence.".repeat(4),
].join("\n");
function payload(){
 return {
   contract_version:"1",parser_id:"magma_private_car_package_native_pdf",
   parser_version:"source-candidate-1",extraction_method:"native_pdf_text",
   ...ids,ok:true,validation_passed:true,review_required:true,auto_finalize_allowed:false,
   checks:Object.fromEntries(CHECKS.map(k=>[k,true])),warnings:[],
   fields:Object.entries(vals).map(([key,value])=>({
     key,label:key,value,confidence:null,page:1,
     evidence:key==="vehicle_fuel_type"
       ?"Native PDF Vehicle Make/Model: HONDA AMAZE 1.2 S MT PETROL SPECIAL EDITION"
       :key==="policy_issuance_date"?"Magma PDF printed Date of Issue"
       :"Magma PDF labelled policy schedule"
   })),
   premium_components:{od:1000,tp:300,net:1300,gst:234,gross:1534,cpa:0,basicTp:250,paidDriver:50,basicOd:800,odAddons:300,ncb:100,taxRegime:"IGST",igst:234},
 };
}
test("exact printed Magma Honda existing-owner PA declaration certifies zero charged CPA only",()=>{
 const before=payload();
 const after=certifyMagmaHondaWaiverSource(before,source);
 assert.notEqual(after,before);
 assert.equal(before.fields.find(f=>f.key==="cpa_premium").evidence,"Magma PDF labelled policy schedule");
 assert.equal(after.fields.find(f=>f.key==="cpa_premium").evidence,MAGMA_HONDA_CPA_WAIVER_SOURCE);
 assert.equal(after.fields.find(f=>f.key==="vehicle_fuel_type").evidence,MAGMA_HONDA_FUEL_SOURCE);
 assert.deepEqual(after.premium_components,before.premium_components);
 assert.deepEqual(after.checks,before.checks);
 assert.equal(after.auto_finalize_allowed,false);
 const decision=assessHeldInsurerCandidate(after,ids);
 assert.equal(decision.accepted,true,decision.reason);
 assert.deepEqual(decision.canonicalPremium,{
  od:"700",tp:"300",addOnPremium:"300",cpa:"0",cpaOpted:"No"
 });
 assert.equal(assessHeldInsurerCandidate(before,ids).accepted,false);
});
test("other models, other insurers, changed source evidence, premium and phantom PA waiver fail closed",()=>{
 const changes=[
  p=>p.parser_id="national_private_car_liability_only_native_pdf",
  p=>p.fields.find(f=>f.key==="vehicle_model").value="AMAZE 1.2 V MT",
  p=>p.fields.find(f=>f.key==="vehicle_fuel_type").value="Diesel",
  p=>p.fields.find(f=>f.key==="vehicle_make").value="MARUTI",
  p=>p.fields.find(f=>f.key==="cpa_premium").value="375",
  p=>p.fields.find(f=>f.key==="cpa_premium").evidence="Unverified waiver",
  p=>p.premium_components.cpa=375,
  p=>p.premium_components.basicTp=300,
  p=>p.premium_components.gst=300,
  p=>p.checks.tax_components_printed=false,
  p=>p.warnings.push("review"),
  p=>p.ok=false,
  p=>p.auto_finalize_allowed=true,
 ];
 for(const change of changes){
   const p=payload();change(p);
   assert.equal(certifyMagmaHondaWaiverSource(p,source),p,String(change));
 }
 for(const bad of [
    source.replace("Own multiple vehicles and have opted for PA to Owner Driver cover in the another vehicle insurance policy","PA reason was not declared"),
    source.replace("MAGMA GENERAL INSURANCE LIMITED","UNRELATED INSURER"),
    source.replace("HONDA / AMAZE 1.2 S MT PETROL SPECIAL EDITION","OTHER CAR"),
    source.replace("MA3EJKD1S00654321","ALTERED1234567890"),
    source.replace("D13A8765432190","ALTEREDENGINE"),
 ]){
   const p=payload();assert.equal(certifyMagmaHondaWaiverSource(p,bad),p);
 }
});
test("this is a PDF-only source annotation plus mandatory canonical-review hold, no parser changes",()=>{
 const nontata=readFileSync(new URL("../../../apps/web-portal/lib/policy-nontata-commercial-n8n.ts",import.meta.url),"utf8");
 const worker=readFileSync(new URL("../../../apps/web-portal/lib/ai-policy-onboarding-queue-server.ts",import.meta.url),"utf8");
 const sql=readFileSync(new URL("../../../supabase/migrations/20261204194500_magma_honda_zero_cpa_source_rule_replay.sql",import.meta.url),"utf8");
 assert.ok(nontata.includes("certifyMagmaHondaWaiverSource(payload,original)"));
 assert.ok(worker.includes('magmaSourceWaiver&&!isDuplicate&&!codes.includes("booking_review_required")'));
 assert.ok(worker.includes('"magma_owner_driver_pa_waiver_review_required"'));
 assert.ok(sql.includes("magma_honda_zero_cpa_declared_v1"));
 assert.ok(sql.includes("held_magma_package_or_cpa_conflict"));
 assert.doesNotMatch(sql,/\bdelete\s+from\b|\btruncate\b|\bupdate\s+public\./i);
 const helper=readFileSync(new URL("../../../apps/web-portal/lib/policy-magma-honda-cpa-waiver-source.mjs",import.meta.url),"utf8");
 assert.doesNotMatch(helper,/\bfetch\s*\(|\.from\(|\brpc\s*\(|\bupdate\s+public\./i);
});
