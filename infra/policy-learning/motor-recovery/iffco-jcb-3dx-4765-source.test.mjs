import test from "node:test";
import assert from "node:assert/strict";
import {enrichIffcoCertifiedMachineFamily} from "../../../apps/web-portal/lib/policy-iffco-machine-family.ts";
import {assessIffcoAutoOnboarding} from "../../../apps/web-portal/lib/policy-iffco-auto-eligibility.ts";

function original(){
 const values={
   insurer_name:"IFFCO-Tokio General Insurance Company Limited",policy_number:"1234567890001",
   insured_name:"TEST CUSTOMER",policy_product:"Commercial Vehicle Package",
   policy_issuance_date:"2026-11-18",policy_start_date:"2026-11-19",policy_end_date:"2027-11-18",
   third_party_start_date:"2026-11-19",third_party_end_date:"2027-11-18",
   vehicle_registration_status:"registered",vehicle_registration_number:"MP09AB1234",
   vehicle_class:"Commercial Vehicle - Miscellaneous Class D",vehicle_make:"JCB",
   vehicle_model:"JCB 3DX BACKHOE LOADER",vehicle_capacity:"4765",
   vehicle_manufacturing_year:"2024",vehicle_chassis_number:"TESTCHASSIS12345678",
   vehicle_engine_number:"TESTENGINE987654321",
   idv:"2500000",od_premium:"6708",tp_premium:"7697",cpa_premium:"325",
 };
 return Object.entries(values).map(([key,value])=>({
  key,label:key,value,confidence:null,page:1,
  evidence:key==="vehicle_capacity"
    ?"IFFCO PDF page 1: CC in insured vehicle row; not seating capacity"
    :"Native PDF policy schedule"
 }));
}
const premium={od:6708,tp:7697,net:14405,gst:2592.90,gross:16997.90};
function evidence(fields){return assessIffcoAutoOnboarding({
  parserId:"iffco_tokio_cv_native_pdf",checksPassed:18,warnings:[],
  fields,commercialPremium:premium,
});}
test("source-certified IFFCO 2024 JCB 3DX 4765cc enriches missing fuel and preserves PDF fields",()=>{
 const fields=original(),out=enrichIffcoCertifiedMachineFamily(fields,"iffco_tokio_cv_native_pdf");
 assert.equal(fields.some(f=>f.key==="vehicle_fuel_type"),false);
 assert.equal(out.length,fields.length+1);
 const fuel=out.find(f=>f.key==="vehicle_fuel_type");
 assert.deepEqual({value:fuel.value,page:fuel.page}, {value:"Diesel",page:null});
 assert.equal(fuel.evidence,"Manufacturer-model Diesel specification (JCB 3DX 4.8L Backhoe Loader); NOT PDF-printed");
 assert.deepEqual(out.filter(f=>f.key!=="vehicle_fuel_type"),fields);
 assert.deepEqual(evidence(out),{eligible:true,reason:""});
});
test("model, capacity, year, provenance, parser, conflicting explicit fuel and premium guards fail closed",()=>{
 const modifications=[
  a=>a.find(f=>f.key==="vehicle_model").value="JCB 3DX PLUS 2WD BACKHOE LOADER",
  a=>a.find(f=>f.key==="vehicle_model").value="JCB 4DX BACKHOE LOADER",
  a=>a.find(f=>f.key==="vehicle_make").value="MAHINDRA",
  a=>a.find(f=>f.key==="vehicle_capacity").value="4800",
  a=>a.find(f=>f.key==="vehicle_capacity").evidence="Salesperson guess",
  a=>a.find(f=>f.key==="vehicle_model").evidence="Free text not PDF",
  a=>a.find(f=>f.key==="vehicle_manufacturing_year").value="2026",
  a=>a.push({key:"vehicle_fuel_type",label:"vehicle_fuel_type",value:"Electric",confidence:null,page:1,evidence:"Native PDF policy schedule"}),
 ];
 for(const change of modifications){
  const source=original();change(source);
  const enriched=enrichIffcoCertifiedMachineFamily(source,"iffco_tokio_cv_native_pdf");
  assert.equal(enriched.some(f=>f.key==="vehicle_fuel_type"&&f.evidence.includes("3DX 4.8L")),false,String(change));
 }
 const fields=enrichIffcoCertifiedMachineFamily(original(),"iffco_tokio_cv_native_pdf");
 assert.deepEqual(enrichIffcoCertifiedMachineFamily(original(),"united_india_gcv_native_pdf"),original());
 assert.equal(evidence(fields.map(f=>f.key==="vehicle_registration_number"?{...f,value:"XX123"}:f)).eligible,false);
 assert.equal(evidence(fields.map(f=>f.key==="vehicle_capacity"?{...f,value:"4766"}:f)).eligible,false);
 assert.equal(evidence(fields.map(f=>f.key==="vehicle_fuel_type"?{...f,evidence:"PDF guessing"}:f)).eligible,false);
 assert.equal(assessIffcoAutoOnboarding({parserId:"iffco_tokio_cv_native_pdf",checksPassed:17,
  warnings:[],fields,commercialPremium:premium}).eligible,false);
 assert.equal(assessIffcoAutoOnboarding({parserId:"iffco_tokio_cv_native_pdf",checksPassed:18,
  warnings:[],fields,commercialPremium:{...premium,net:14000}}).eligible,false);
 assert.equal(evidence([...fields,fields[0]]).eligible,false);
});
test("historical replay cannot alter intake, policy or booking audit and requires exact old IFFCO state",()=>{
 const sql=readSql();
 for(const token of [
   "policy_intake_ai_iffco_3dx_fuel_replay_v1",
   "f1765f66-71f5-482e-aa27-2221af1bb7ba",
   "q.parser_id='iffco_tokio_cv_native_pdf'",
   "q.checks_passed=18",
   "q.exception_codes=array['missing_field']::text[]",
   "q.last_error_code is null",
   "d.is_current=true",
   "i.assigned_to_profile_id is null",
   "i.final_policy_id is null",
   "policy_intake_ai_auto_booking_attempts",
   "policy_intake_onboarding_drafts",
   "for update of q skip locked",
   "enable row level security",
   "returning",
 ])assert.ok(sql.includes(token),token);
 assert.doesNotMatch(sql,/\b(?:delete|truncate)\b|\bupdate\s+public\.(?:policies|policy_intake_requests|policy_intake_onboarding_drafts)\b/i);
});
function readSql(){
 const {readFileSync}=requireRead();
 return readFileSync(new URL("../../../supabase/migrations/20261204213000_iffco_3dx_fuel_source_replay.sql",import.meta.url),"utf8");
}
function requireRead(){return {readFileSync:fsRead}}
import {readFileSync as fsRead} from "node:fs";
