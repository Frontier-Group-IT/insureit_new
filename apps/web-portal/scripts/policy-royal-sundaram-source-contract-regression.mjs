import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import test from "node:test";
import {assessProductVariantDirectConversion, mapVerifiedProductVariantPremium}
  from "../lib/policy-product-variant-direct-eligibility.ts";
import {verifiedPolicyManufacturerBrand} from "../lib/policy-trained-make-alias.mjs";

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const source=readFileSync(path.join(ROOT,"lib/policy-nontata-commercial-n8n.ts"),"utf8");
const profile=readFileSync(path.join(ROOT,"lib/ai-policy-onboarding-eligibility.ts"),"utf8");
const router=readFileSync(path.join(ROOT,"lib/policy-intake-n8n-layout-eligibility.ts"),"utf8");
const parser="royal_sundaram_private_car_package_native_pdf";
const f=(key,value)=>({key,value:String(value),evidence:"Synthetic Royal Sundaram source fixture"});
const fields=[
 f("policy_number","VPC0000000000123"),f("insurer_name","Royal Sundaram General Insurance Co. Limited"),
 f("insured_name","Mrs TEST CUSTOMER"),f("policy_product","Package"),
 f("policy_issuance_date","2026-12-12"),f("policy_start_date","2026-12-21"),
 f("policy_end_date","2027-12-20"),f("third_party_start_date","2026-12-21"),
 f("third_party_end_date","2027-12-20"),f("vehicle_registration_number","HR51AB1234"),
 f("vehicle_registration_status","registered"),f("vehicle_class","Private Car"),
 f("vehicle_make","HONDA MOTORS LTD."),f("vehicle_model","CITY 5TH GEN V BSVI"),
 f("vehicle_manufacturing_year","2020"),f("vehicle_fuel_type","Petrol"),
 f("vehicle_capacity","1498"),f("vehicle_chassis_number","TESTCHASSIS123456"),
 f("vehicle_engine_number","TESTENGINE123"),f("idv",650000),
 f("od_premium",6584),f("tp_premium",3526),f("cpa_premium",315),
];
const commercialPremium={
 od:6584,tp:3526,cpa:315,net:10425,gst:1876.5,gross:12301.5,
 addOn:5458,odBasic:2047,ncbPercent:45,ncbDiscount:921.15,odBasicAfterNcb:1126,
};
const fixture=(patch={})=>({parserId:parser,checksPassed:19,warnings:[],
 fields,commercialPremium,...patch});
test("strict 19-check source contract exists without changing registry hash",()=>{
 assert.match(source,/royal_sundaram_private_car_package_native_pdf:\[/);
 assert.match(profile,/parserId==="royal_sundaram_private_car_package_native_pdf"\) return \{checks:19/);
 assert.match(router,/Car Shield Private Car Package Policy/);
 const registry=profile.split("export const NON_TATA_COMMERCIAL_N8N_IDS")[1].split("export type TrainedN8nParserFamily")[0];
 assert.doesNotMatch(registry,/royal_sundaram_private_car_package_native_pdf/);
});
test("valid source yields exact separate canonical OD, TP, add-ons and CPA",()=>{
 const decision=assessProductVariantDirectConversion(fixture());
 assert.deepEqual(decision,{eligible:true,reason:""});
 assert.deepEqual(mapVerifiedProductVariantPremium(commercialPremium,parser),{
   od:"1126",tp:"3526",addOnPremium:"5458",cpa:"315",cpaOpted:"Yes",
 });
});
test("blocked if checks incomplete, missing CPA, duplicate field, or false policy identity",()=>{
 assert.equal(assessProductVariantDirectConversion(fixture({checksPassed:18})).eligible,false);
 assert.equal(assessProductVariantDirectConversion(fixture({warnings:["review required"]})).eligible,false);
 assert.equal(assessProductVariantDirectConversion(fixture({fields:[...fields,fields[0]]})).eligible,false);
 assert.equal(assessProductVariantDirectConversion(fixture({fields:fields.map(x=>x.key==="insurer_name"?{...x,value:"OTHER INSURER"}:x)})).eligible,false);
 assert.equal(assessProductVariantDirectConversion(fixture({commercialPremium:{...commercialPremium,cpa:0}})).eligible,false);
 assert.equal(assessProductVariantDirectConversion(fixture({commercialPremium:{...commercialPremium,gross:14301.5}})).eligible,false);
 assert.throws(()=>mapVerifiedProductVariantPremium({...commercialPremium,cpa:0},parser));
});
test("never confuse future coverage with issuance",()=>{
 assert.equal(assessProductVariantDirectConversion(fixture({fields:fields.map(x=>
  x.key==="policy_issuance_date"?{...x,value:"2026-12-21"}:x)})).eligible,true);
 assert.equal(assessProductVariantDirectConversion(fixture({fields:fields.map(x=>
  x.key==="policy_issuance_date"?{...x,value:"not verified"}:x)})).eligible,false);
});

test("legal Honda Motors Ltd. source maps only the 19-check Royal City family",()=>{
 const original={parserId:parser,checksPassed:19,warnings:[],
  make:"HONDA MOTORS LTD.",model:"CITY 5TH GEN V BSVI"};
 assert.equal(verifiedPolicyManufacturerBrand(original),"Honda");
 assert.equal(verifiedPolicyManufacturerBrand({...original,checksPassed:18}),null);
 assert.equal(verifiedPolicyManufacturerBrand({...original,model:"UNKNOWN VEHICLE"}),null);
 assert.equal(verifiedPolicyManufacturerBrand({...original,warnings:["source conflict"]}),null);
 assert.equal(verifiedPolicyManufacturerBrand({...original,parserId:"another_insurer"}),null);
});

test("verified handoff uses CPA-aware source equation for Royal Sundaram",()=>{
 const handoff=readFileSync(path.join(ROOT,"app/policy-intakes/handoff-actions.ts"),"utf8");
 const scope=handoff.slice(handoff.indexOf("const commercialChecksOk="),handoff.indexOf("const acceptableCommercialWarning="));
 assert.match(scope,/royal_sundaram_private_car_package_native_pdf/);
 const eligibleParsers=/\["sbi_general_private_car_package_native_pdf","liberty_two_wheeler_tp_native_pdf","royal_sundaram_private_car_package_native_pdf"\]/;
 assert.match(scope,eligibleParsers);
 // Printed OD + TP excludes separately charged CPA. This must NOT trigger
 // the fallback OD + TP = Net gate in verified reparse.
 assert.equal(commercialPremium.od+commercialPremium.tp,10110);
 assert.equal(commercialPremium.od+commercialPremium.tp+commercialPremium.cpa,commercialPremium.net);
 assert.equal(assessProductVariantDirectConversion(fixture()).eligible,true);
});
