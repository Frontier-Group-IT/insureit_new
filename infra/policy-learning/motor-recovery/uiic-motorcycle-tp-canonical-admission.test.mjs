import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {assessProductVariantDirectConversion,mapVerifiedProductVariantPremium,PRODUCT_VARIANT_PARSERS} from "../../../apps/web-portal/lib/policy-product-variant-direct-eligibility.ts";

const parserId="united_india_motorcycle_tp_native_pdf";
const values={
 policy_number:"TEST-UIIC-TP-001",insurer_name:"United India Insurance Company Limited",
 insured_name:"Test Person",policy_product:"Third-Party Only",
 policy_issuance_date:"2026-12-01",policy_start_date:"2026-12-02",
 policy_end_date:"2027-12-01",third_party_end_date:"2027-12-01",
 vehicle_registration_number:"MP20AB1234",vehicle_registration_status:"registered",
 vehicle_class:"Two Wheeler",vehicle_make:"HONDA",vehicle_model:"ACTIVA 6G",
 vehicle_fuel_type:"Petrol",vehicle_capacity:"109",
 vehicle_manufacturing_year:"2023",vehicle_chassis_number:"TESTCHASSIS123456",
 vehicle_engine_number:"TESTENGINE123456",idv:"0",od_premium:"0",
 tp_premium:"714",cpa_premium:"0",
};
const source=()=>({
 parserId,checksPassed:17,warnings:[],
 fields:Object.entries(values).map(([key,value])=>({key,value,evidence:"Native PDF policy schedule"})),
 commercialPremium:{od:0,tp:714,net:714,gst:128.52,gross:842.52,
   cpa:0,cgst:64.26,sgst:64.26,taxRegime:"CGST_SGST"},
});
const check=x=>assessProductVariantDirectConversion(x);
function changed(f,value){const x=source();x.fields=x.fields.map(y=>y.key===f?{...y,value}:y);return x;}
test("admit only the 17-check original UIIC motorcycle liability-only source",()=>{
 assert.equal(PRODUCT_VARIANT_PARSERS.has(parserId),true);
 assert.deepEqual(check(source()),{eligible:true,reason:""});
 assert.deepEqual(mapVerifiedProductVariantPremium(source().commercialPremium,parserId),
   {od:"0",tp:"714",addOnPremium:"0",cpa:"0",cpaOpted:"No"});
});
test("reject missing evidence, conflicts, another issuer or changed coverage",()=>{
 for(const candidate of [
  {...source(),checksPassed:16},
  {...source(),warnings:["missing invoice"]},
  changed("insurer_name","SBI General Insurance Company Limited"),
  changed("policy_product","Bundled"),
  changed("vehicle_class","Private Car"),
  changed("vehicle_registration_status","registration_pending"),
  changed("third_party_end_date","2028-12-01"),
  changed("cpa_premium","375"),
  changed("od_premium","1"),
  changed("vehicle_fuel_type","Diesel"),
 ])assert.equal(check(candidate).eligible,false);
});
test("reject unbalanced taxes, owner-driver charge and gross",()=>{
 for(const change of [
  {cgst:60},{sgst:65},{cpa:375},{od:1},{tp:713},{gross:843},
  {taxRegime:"IGST"},
 ])assert.equal(check({...source(),commercialPremium:{...source().commercialPremium,...change}}).eligible,false);
});
test("queue retains the bundled hold and preserves other insurer parsers",()=>{
 const queue=readFileSync("apps/web-portal/lib/ai-policy-onboarding-queue-server.ts","utf8");
 const native=readFileSync("apps/web-portal/lib/policy-nontata-commercial-n8n.ts","utf8");
 assert.match(queue,/uiicMotorcycleTpAdmitted/);
 assert.match(queue,/&&verifiedParserEvidence&&!uiicMotorcycleTpAdmitted/);
 assert.match(queue,/"united_india_private_car_bundled_native_pdf"/);
 assert.match(native,/\.\.\.\(uiicTp\?\{cpa:0,cgst:p\.cgst as number,sgst:p\.sgst as number,taxRegime:p\.taxRegime as string\}/);
});
