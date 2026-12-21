import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {mapVerifiedN8nMotorPremium} from "../../../apps/web-portal/lib/policy-n8n-onboarding-premium.ts";

const validator=readFileSync(new URL("../../../apps/web-portal/lib/policy-intake-n8n-validation.ts",import.meta.url),"utf8");
function tataTw(){
 return {
  basicOd:952.45,odAddons:[{name:"Test add-on",amount:1390.15}],totalOd:2342.6,
  basicTp:3273,cpa:375,liability:3768,net:6110.6,
  exactIgst:1100,tax:1100,gross:7211,
  tataAig:{
    product:"Bundled",postNcbOd:952.45,addonSubtotal:1390.15,
    cngKitOd:0,cngKitTp:0,paidDriverLiability:0,passengerPa:0,
    additionalTpPropertyDamage:120,
    roadsideAssistance:0,printedNet:6111,ncbDiscount:0,
  },
 };
}
test("TA20 120 rupees is included exactly once in third-party, not owner CPA or OD",()=>{
 const p=tataTw();
 const result=mapVerifiedN8nMotorPremium(p);
 assert.deepEqual(result,{od:"952.45",addOnPremium:"1390.15",tp:"3393",cpa:"375",cpaOpted:"Yes"});
 assert.equal(Number(result.od)+Number(result.addOnPremium)+Number(result.tp)+Number(result.cpa),6110.6);
 assert.equal(Number(result.tp)+Number(result.cpa),3768);
});
test("missing, altered, duplicated or negative TA20 amounts are rejected",()=>{
 const mutation=[
  p=>delete p.tataAig.additionalTpPropertyDamage,
  p=>p.tataAig.additionalTpPropertyDamage=0,
  p=>p.tataAig.additionalTpPropertyDamage=12,
  p=>p.tataAig.additionalTpPropertyDamage=240,
  p=>p.tataAig.additionalTpPropertyDamage=-120,
  p=>p.cpa=495,
 ];
 for(const change of mutation){
   const p=tataTw();change(p);
   assert.throws(()=>mapVerifiedN8nMotorPremium(p),/n8n_motor_premium_handoff_unreconciled/);
 }
});
test("existing Tata AIG bundled no-TA20 premium remains exactly as before",()=>{
 const p=tataTw();
 Object.assign(p,{
   basicOd:1040.44,totalOd:2450.86,basicTp:3308,cpa:375,liability:3683,net:6133.86,
 });
 Object.assign(p.tataAig,{postNcbOd:1040.44,addonSubtotal:1410.42,additionalTpPropertyDamage:0,printedNet:6134});
 assert.deepEqual(mapVerifiedN8nMotorPremium(p),{od:"1040.44",addOnPremium:"1410.42",tp:"3308",cpa:"375",cpaOpted:"Yes"});
});
test("validator requires independent paid-TA20 source amount in liability and handoff, preserving all old checks",()=>{
 for(const token of [
  "additionalTpPropertyDamage = amount(money.additional_tp_property_damage ?? 0)",
  "const projectedTp = basicTp + cngKitTp + paidDriver + passengerPa + additionalTpPropertyDamage",
  "basicTp + cngKitTp + cpa + paidDriver + passengerPa + additionalTpPropertyDamage + additionalOwnerDriverPa, liability",
  "additionalTpPropertyDamage > 0 || additionalOwnerDriverPa > 0) && (!twoWheeler || product !== \"Bundled\")",
  "passengerPa, additionalTpPropertyDamage, additionalOwnerDriverPa, roadsideAssistance:roadside",
 ])assert.ok(validator.includes(token),token);
 for(const existing of [
  "n8n_coverage_dates_invalid",
  "n8n_tata_aig_registration_invalid",
  "n8n_premium_reconciliation_failed",
  "n8n_tata_aig_saod_liability_invalid",
  "n8n_tata_aig_cpa_period_invalid",
 ])assert.ok(validator.includes(existing),existing);
});
const sql=readFileSync(new URL("../../../supabase/migrations/20261204230000_tata_aig_ta20_canonical_validation_replay.sql",import.meta.url),"utf8");
test("one-use same-PDF replay starts only from the exact validation failure and never reopens booking audits",()=>{
 for(const guard of [
   "policy_intake_ai_tata_ta20_canonical_replay_v1",
   "51112e3d-e52e-4ba4-8a15-71f511cb3afe",
   "q.last_error_code='n8n_premium_reconciliation_failed'",
   "q.state='exception'",
   "q.exception_codes=array['extraction_failed']::text[]",
   "d.is_current=true",
   "i.assigned_to_profile_id is null",
   "policy_intake_ai_auto_booking_attempts",
   "policy_intake_ai_tata_two_wheeler_ta20_source_replay_v1",
   "for update of q skip locked",
   "enable row level security"
 ])assert.ok(sql.includes(guard),guard);
 assert.doesNotMatch(sql,/ec62afb2-fc7c-405b-8dda-621ee492ec7c/);
 assert.doesNotMatch(sql,/\b(?:delete|truncate)\b|\bupdate\s+public\.(?:policies|policy_intake_requests|policy_intake_onboarding_drafts)\b/i);
});
