import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {acceptGoDigitNewJcbExtraction} from "../lib/policy-digit-new-jcb-extraction.ts";
import {assessGoDigitNewJcbDirectConversion} from "../lib/policy-digit-new-jcb-direct-eligibility.ts";
import {certifiedDigitNewJcbProduct} from "../lib/policy-digit-new-jcb-package-handoff.mjs";

const ids={intake_id:"11111111-1111-4111-8111-111111111111",
 document_id:"22222222-2222-4222-8222-222222222222",
 request_id:"33333333-3333-4333-8333-333333333333"};
const provenance="digit_jcb_tp_equals_basic_no_paid_driver_line_and_pa_dash";
const checkNames=[
 "insurer_verified","policy_identity_verified","insured_name_verified",
 "policy_start_end_verified","issuance_date_evidenced",
 "vehicle_identification_verified","vehicle_make_model_verified",
 "vehicle_class_verified","vehicle_registration_printed","vehicle_idv_verified",
 "od_tp_components_printed","net_od_tp_reconciled",
 "gst_independently_evidenced","gross_net_tax_reconciled",
 "digit_layout","unregistered_new_printed","od_basic_ncb","tp_itemization",
];
const field=(key,value)=>({
 key,label:key,value,confidence:null,page:null,
 evidence:key==="vehicle_registration_number"||key==="vehicle_registration_status"
  ?"Digit PDF vehicle schedule: printed NEW registration"
  :key==="cpa_premium"?"Digit PDF PA cover for Owner-Driver (printed)"
  :"Native PDF policy schedule",
});
function source(mode="zero"){
 const zero=mode==="zero";
 return {
  contract_version:"1",parser_id:"go_digit_jcb_new_unregistered_native_pdf",
  parser_version:"non-tata-cv-v2",extraction_method:"native_pdf_text",
  intake_id:ids.intake_id,document_id:ids.document_id,request_id:ids.request_id,
  ok:true,validation_passed:true,review_required:true,auto_finalize_allowed:false,
  checks:Object.fromEntries(checkNames.map(k=>[k,true])),warnings:[],
  fields:[
   field("insurer_name","Go Digit General Insurance Limited"),
   field("policy_number","D123456789"),field("insured_name","TEST CUSTOMER"),
   field("policy_product","Digit Commercial Vehicle Insurance"),
   field("policy_start_date","2026-11-30"),field("policy_end_date","2027-11-29"),
   field("policy_issuance_date","2026-11-30"),
   field("third_party_start_date","2026-11-30"),
   field("third_party_end_date","2027-11-29"),
   field("vehicle_registration_number","NEW"),field("vehicle_registration_status","registration_pending"),
   field("vehicle_make","JCB"),field("vehicle_model","3 DX PLUS CEV V / BACKHOE LOADER"),
   field("vehicle_class","Commercial Vehicle - Miscellaneous Class D"),
   field("vehicle_fuel_type","Diesel"),field("vehicle_chassis_number","HAR3DXABCDEFG12345"),
   field("vehicle_engine_number","H12345678"),field("vehicle_manufacturing_year","2026"),
   field("vehicle_capacity","4765"),field("idv","2800000"),
   field("od_premium","15701.7"),field("tp_premium","7267"),
   field("cpa_premium",zero?"0":"500"),
  ],
  premium_components:{
   od:15701.7,tp:7267,net:22968.7,gst:4134.37,gross:27103.07,
   ownerDriverCpa:zero?0:500,
   basicThirdPartyLiability:zero?7267:6767,
   paidDriverLiability:zero?null:0,
   ...(zero?{tpZeroSurchargeBasis:provenance}:{}),
  },
 };
}
const verified=(p)=>acceptGoDigitNewJcbExtraction(p,ids);
const eligible=(v)=>assessGoDigitNewJcbDirectConversion({
 parserId:v.parserId,checksPassed:v.checksPassed,warnings:[],
 fields:v.fields,commercialPremium:v.premium,candidateCanonicalPremium:v.candidateCanonicalPremium,
});
test("printed NEW with explicit PA -- and TP=Basic TP is admitted with no fabricated paid-driver charge",()=>{
 const v=verified(source());
 assert.equal(v.checksPassed,18);
 assert.equal(v.premium.cpa,0);
 assert.equal(v.candidateCanonicalPremium.cpaOpted,"No");
 assert.equal(v.candidateCanonicalPremium.cpa,"0");
 assert.equal(v.candidateCanonicalPremium.tp,"7267");
 assert.deepEqual(eligible(v),{eligible:true,reason:""});
 assert.equal(certifiedDigitNewJcbProduct({
  parserId:v.parserId,checksPassed:v.checksPassed,warnings:[],
  fields:v.fields,mappedVehicleClass:"MISD",mappedProduct:"",
  registrationMode:"unregistered",eligibleBySource:true,
  commercialPremium:v.premium,candidateCanonicalPremium:v.candidateCanonicalPremium,
 }),"Package");
});
test("previous positive CPA + paid-driver numeric path remains identical",()=>{
 const v=verified(source("positive"));
 assert.equal(v.premium.cpa,500);
 assert.equal(v.candidateCanonicalPremium.cpaOpted,"Yes");
 assert.equal(v.candidateCanonicalPremium.tp,"6767");
 assert.equal(v.candidateCanonicalPremium.cpa,"500");
 assert.deepEqual(eligible(v),{eligible:true,reason:""});
});
test("source omission, fake zero charges, TP mismatch and other insurers remain blocked",()=>{
 const variants=[
   (p)=>{delete p.premium_components.tpZeroSurchargeBasis;},
   (p)=>{p.premium_components.tpZeroSurchargeBasis="unknown_source";},
   (p)=>{p.premium_components.ownerDriverCpa=500;},
   (p)=>{p.premium_components.basicThirdPartyLiability=7000;},
   (p)=>{p.premium_components.paidDriverLiability=0;},
   (p)=>{p.premium_components.tp=7000;},
   (p)=>{p.premium_components.gross=26000;},
   (p)=>{p.fields.find(f=>f.key==="cpa_premium").value="500";},
   (p)=>{p.parser_id="go_digit_cv_native_pdf";},
   (p)=>{p.fields.find(f=>f.key==="vehicle_registration_status").value="registered";},
   (p)=>{p.fields.find(f=>f.key==="policy_product").value="Third Party Liability Only";},
   (p)=>{p.checks.tp_itemization=false;},
   (p)=>{p.warnings=["Review required: tp_itemization"];},
 ];
 for(const mutate of variants){
   const p=source();mutate(p);
   assert.throws(()=>verified(p),/digit_jcb_/);
 }
});
test("the old 17/18 source response is identified as a TP review, not an n8n outage",()=>{
 const p=source();p.ok=false;p.validation_passed=false;p.checks.tp_itemization=false;
 p.warnings=["Review required: tp_itemization"];
 assert.throws(()=>verified(p),/digit_jcb_tp_itemization_review/);
 assert.throws(()=>verified({...p,intake_id:"bad"}),/digit_jcb_source_contract_invalid/);
});
test("the isolated native parser guards zero-surcharge only for the NEW JCB PDF",()=>{
 const js=readFileSync(new URL("../../../infra/n8n-local/parser-fixtures/go-digit-jcb-native-parser.js",import.meta.url),"utf8");
 assert.match(js,/zeroTpSurcharge=originalNewJcb&&!!tpPremiumBlock/);
 assert.match(js,/ownerCpaPrinted==='--'&&ownerCpa===0&&paidDriver===null/);
 assert.match(js,/tpBasic>0&&tp!==null&&approx\(tp,tpBasic\)/);
 assert.match(js,/!\/Legal Liability\|Paid.Driver\|Passenger Liability\|Employee Liability\|TP Surcharge\/i/);
 assert.match(js,/tp_itemization:tpItemizationValid/);
 assert.match(js,/tpZeroSurchargeBasis/);
 // Existing positive-CPA extraction retained, not reworked or routed elsewhere.
 assert.match(js,/paidDriver!==null&&approx\(tp,tpBasic\+ownerCpa\+paidDriver\)/);
 const ui=readFileSync(new URL("../lib/policy-intake-semi-auto-n8n.ts",import.meta.url),"utf8");
 assert.match(ui,/"digit_jcb_source_contract_invalid","digit_jcb_tp_itemization_review"/);
 assert.match(ui,/code==="digit_jcb_tp_itemization_review"/);
});
