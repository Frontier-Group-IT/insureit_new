import assert from "node:assert/strict";
import test from "node:test";
import { certifyUiicHaryanaVariant } from "../lib/policy-uiic-haryana-variant.mjs";

const native="Native PDF policy schedule";
const keys=[
"insurer_verified","policy_identity_verified","insured_name_verified",
"policy_start_end_verified","issuance_date_evidenced","vehicle_identification_verified",
"vehicle_make_model_verified","vehicle_class_verified","vehicle_registration_printed",
"vehicle_idv_verified","od_tp_components_printed","net_od_tp_reconciled",
"gst_independently_evidenced","gross_net_tax_reconciled","uiic_layout",
"split_cgst_sgst_components_printed","stamp_accounting_disclosed","stamp_charge_reconciled"];
const ids={intake_id:"00000000-0000-4000-8000-000000000001",
 document_id:"00000000-0000-4000-8000-000000000002",
 request_id:"00000000-0000-4000-8000-000000000003"};
const generic="united_india_gcv_native_pdf";
const specialized="united_india_gcv_haryana_mahindra_split_gst_native_pdf";
const field=(key,value,evidence=native)=>({key,label:key,value:String(value),confidence:null,page:null,evidence});
const valid=()=>({
  ...ids,contract_version:"1",parser_id:specialized,parser_version:"non-tata-cv-v2",
  extraction_method:"native_pdf_text",ok:true,validation_passed:true,
  review_required:true,auto_finalize_allowed:false,warnings:[],
  checks:Object.fromEntries(keys.map(k=>[k,true])),
  fields:[
    field("insurer_name","United India Insurance Company Limited"),
    field("policy_product","Goods Carrying Vehicle Package"),
    field("policy_number","2230003126P123456789"),
    field("insured_name","Synthetic Source Name"),
    field("policy_issuance_date","2026-11-26"),
    field("vehicle_class","Goods Carrying Vehicle"),
    field("vehicle_registration_status","registered"),
    field("vehicle_fuel_type","Diesel"),
    field("vehicle_manufacturing_year","2024"),
    field("vehicle_capacity","2523"),
    field("vehicle_chassis_number","MA1ABCDEFGHIJKLMN"),
    field("vehicle_engine_number","TUR1234567"),
    field("vehicle_model","BOL MAXX PUP CITY 1.3 LXD"),
    field("vehicle_make","Mahindra","UIIC PDF MAHINDRA & MAHINDRA LIMITED canonical manufacturer"),
    field("vehicle_registration_number","HR38AB1234"),
    field("vehicle_rto_name","FARIDABAD","UIIC PDF vehicle Registration Authority: HR38 FARIDABAD INDIA"),
    field("vehicle_rto_state","Haryana","UIIC PDF current HR registered plate prefix"),
    field("od_premium","1000"),
    field("tp_premium","2000"),
    field("idv","500000"),
    field("cpa_premium","250","UIIC PDF Compulsory PA for Owner Driver: 250.00 included in Gross TP(B)"),
  ],
  premium_components:{od:1000,tp:2000,net:3000,
   gst:240,gross:3240,cgstOthers:100,sgstOthers:100,cgstBasicTp:20,
   sgstBasicTp:20,stampDuty:1,taxRegime:"CGST_SGST"},
});
const result=x=>certifyUiicHaryanaVariant(generic,x,ids);
const mutate=(cb)=>{const p=valid();cb(p);return p;};
test("allows only the exact trained Haryana source profile",()=>{
  assert.equal(result(valid()),specialized);
  assert.equal(certifyUiicHaryanaVariant(null,valid(),ids),null);
  assert.equal(certifyUiicHaryanaVariant("united_india_gcv_punjab_split_gst_native_pdf",valid(),ids),
    "united_india_gcv_punjab_split_gst_native_pdf");
});
test("immutable request identities, contract and source flags cannot be bypassed",()=>{
  for(const p of [
    mutate(p=>p.request_id="00000000-0000-4000-8000-000000000099"),
    mutate(p=>p.document_id="00000000-0000-4000-8000-000000000099"),
    mutate(p=>p.intake_id="00000000-0000-4000-8000-000000000099"),
    mutate(p=>p.parser_id=generic),
    mutate(p=>p.auto_finalize_allowed=true),
    mutate(p=>p.warnings=["Review required: missing_source"]),
    mutate(p=>p.checks.vehicle_identification_verified=false),
    mutate(p=>{delete p.checks.insurer_verified;p.checks.fake_check=true}),
  ])assert.equal(result(p),generic);
});
test("rejects altered OEM, model, registration source, missing engine and CPA",()=>{
  for(const p of [
    mutate(p=>p.fields.find(f=>f.key==="vehicle_make").evidence="Guessed from motor name"),
    mutate(p=>p.fields.find(f=>f.key==="vehicle_model").value="UNRELATED MODEL"),
    mutate(p=>p.fields.find(f=>f.key==="vehicle_registration_number").value="DL38AB1234"),
    mutate(p=>p.fields.find(f=>f.key==="vehicle_rto_name").evidence="Unknown source"),
    mutate(p=>p.fields.find(f=>f.key==="vehicle_chassis_number").value="MISSING"),
    mutate(p=>p.fields.find(f=>f.key==="vehicle_engine_number").value="MISSING"),
    mutate(p=>p.fields.find(f=>f.key==="cpa_premium").evidence="Estimated"),
    mutate(p=>p.fields.push(field("vehicle_model","DUPLICATE"))),
  ])assert.equal(result(p),generic);
});
test("split tax, OD/TP, gross and policy numbers must reconcile",()=>{
 for(const p of [
  mutate(p=>p.premium_components.gross++),
  mutate(p=>p.premium_components.sgstOthers++),
  mutate(p=>p.premium_components.net++),
  mutate(p=>p.premium_components.taxRegime="IGST"),
  mutate(p=>p.fields.find(f=>f.key==="od_premium").value="9999"),
  mutate(p=>p.fields.find(f=>f.key==="policy_number").value="INVALID"),
 ])assert.equal(result(p),generic);
});
