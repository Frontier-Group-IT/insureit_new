import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const js=readFileSync(new URL("./magma-private-car-native-published-node-20261204.js",import.meta.url),"utf8");
const parse=new Function("$input",js);

function sample(){
 return [
  "Magma General Insurance Limited",
  "PRIVATE CAR PACKAGE POLICY",
  "Vehicle Make/Model MARUTI / BALENO SIGMA 1.2",
  "RTO WAZIR PUR",
  "Vehicle Registration No. DL 8 CAV 9750",
  "Vehicle Registration Date 23/12/2018",
  "Engine No. SAMPLEENGINE123456",
  "Chassis No. SAMPLECHASSIS00000001",
  "INSURED MOTOR VEHICLE DETAILS AND PREMIUM COMPUTATION",
  "Schedule headers: Year of Manufacture, engine, model and vehicle dimensions",
  "2018 SAMPLEENGINE123456",
  "1197 5 0",
  "Selected insured vehicle schedule with model and identity evidence; the insurer policy is still subject to full premium reconciliation.".repeat(2),
  "IDV (INSURED'S DECLARED VALUE)",
  "OWN DAMAGE(A)",
 ].join("\n");
}
function result(text){
 const i={first:()=>({json:{text}}),all:()=>[{json:{text}}]};
 return parse(i)[0].json;
}
test("original printed 2018 DL8 Baleno Sigma 1197 yields canonical DL08 plate and separately certified petrol",()=>{
 const p=result(sample());
 assert.equal(p.checks.vehicle_registration_verified,true);
 assert.equal(p.checks.vehicle_fuel_source_verified,true);
 const field=k=>p.fields.find(f=>f.key===k);
 assert.equal(field("vehicle_registration_number")?.value,"DL08CAV9750");
 assert.equal(field("vehicle_registration_number")?.evidence,"Magma PDF printed Delhi DL 8 C-series Wazir Pur mark; zonal code normalized to DL08");
 assert.equal(field("vehicle_fuel_type")?.value,"Petrol");
 assert.equal(field("vehicle_fuel_type")?.evidence,"Manufacturer model-family: Maruti Baleno Sigma K12M Petrol 1197 cc (Delhi Transport ARAI 2016 approval); NOT PDF-printed fuel");
 assert.equal(field("vehicle_model")?.value,"BALENO SIGMA 1.2");
 assert.equal(field("vehicle_capacity")?.value,"1197");
});
test("wrong insurer, model, year, CC, printed RTO or plate fails original source gate",()=>{
 const cases=[
  s=>s.replace("Magma General Insurance Limited","Other Insurer"),
  s=>s.replace("BALENO SIGMA 1.2","BALENO DELTA 1.2"),
  s=>s.replace("\n2018 SAMPLEENGINE","\n2020 SAMPLEENGINE"),
  s=>s.replace("\n1197 5 0","\n1248 5 0"),
  s=>s.replace("RTO WAZIR PUR","RTO SOMEWHERE ELSE"),
  s=>s.replace("DL 8 CAV 9750","DL 9 CAV 9750"),
  s=>s.replace("Vehicle Registration Date 23/12/2018","Vehicle Registration Date 23/12/2019"),
 ];
 for(const modify of cases){
  const output=result(modify(sample()));
  assert.equal(output.checks.vehicle_fuel_source_verified,false,String(modify));
  assert.equal(output.fields.some(f=>f.key==="vehicle_fuel_type"&&f.evidence.includes("Baleno Sigma")),false);
 }
});
test("without original positive source, parser retains old accepted/held insurance checks",()=>{
 const p=result(sample().replace("BALENO SIGMA 1.2","CELERIO VXI").replace("1197 5 0","998 5 0"));
 assert.equal(p.checks.vehicle_fuel_source_verified,false);
 assert.equal(p.fields.some(f=>f.key==="vehicle_fuel_type"),false);
 const n=result(sample().replace("DL 8 CAV 9750","HR 30 U 3435"));
 assert.equal(n.checks.vehicle_fuel_source_verified,false);
 assert.equal(n.fields.some(f=>f.key==="vehicle_registration_number"&&f.value==="DL08CAV9750"),false);
});
test("historical source replay is exact, one-use and cannot reset policy or prior booking claims",()=>{
 const sql=readFileSync(new URL("../../../supabase/migrations/20261204233000_magma_baleno_2018_delhi_source_replay.sql",import.meta.url),"utf8");
 for(const token of [
  "policy_intake_ai_magma_baleno_delhi_source_replays_v1",
  "9fd48c36-213a-467e-8eb3-894ba45bc594",
  "q.state='exception'",
  "q.last_error_code='held_source_or_identity_unverified'",
  "q.exception_codes=array['extraction_failed']::text[]",
  "q.checks_passed=0 and q.attempts=1",
  "d.is_current=true",
  "i.assigned_to_profile_id is null",
  "policy_intake_ai_auto_booking_attempts",
  "policy_intake_onboarding_drafts",
  "for update of q skip locked",
  "enable row level security",
 ])assert.ok(sql.includes(token),token);
 assert.doesNotMatch(sql,/\b(?:delete|truncate)\b|\bupdate\s+public\.(?:policies|policy_intake_requests|policy_intake_onboarding_drafts)\b/i);
});
