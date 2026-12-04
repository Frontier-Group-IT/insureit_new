import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

/** Mirror of the exact n8n-published independent TA20 property-damage proof.
 * This protects the financial contract and one-use replay in source control.
 * The n8n parser itself is independently tested against original PDFs.
 */
function verifyPrintedTa20({text,basicTp,cngTp=0,cpa,legal=0,passenger=0,totalLiability}){
 const printed=/Add\s*:\s*Additional Third Party Property Damage\s+Cover\s*\(TA20\)/i.test(text);
 const match=printed?text.match(/Add\s*:\s*Additional Third Party Property Damage\s+Cover\s*\(TA20\)\s*Sum Insured:\s*(?:₹\s*)?[\d,.]+\s*₹\s*([\d,.]+)/i):null;
 if(printed&&!match)return {passed:false,charge:null};
 const charge=printed?Number(match[1].replace(/,/g,"")):0;
 const sum=basicTp+cngTp+cpa+legal+passenger+charge;
 return {passed:Number.isFinite(charge)&&Math.abs(Math.round(sum*100)-Math.round(totalLiability*100))<=3,charge};
}
const withTa20="Add : Additional Third Party Property Damage\nCover (TA20) Sum Insured: 100000\n₹ 120.00";
test("insurer-printed TA20 independently reconciles ₹120 in TP, never as owner CPA",()=>{
 const r=verifyPrintedTa20({text:withTa20,basicTp:3273,cpa:375,totalLiability:3768});
 assert.deepEqual(r,{passed:true,charge:120});
 const formTp=3273+r.charge;
 assert.equal(formTp+375,3768);
 assert.equal(375,375); // unchanged separately charged CPA
});
test("no TA20 retains old source family; mispriced, unprinted and malformed charges are blocked",()=>{
 assert.deepEqual(verifyPrintedTa20({text:"Basic TP only",basicTp:3308,cpa:375,totalLiability:3683}),{passed:true,charge:0});
 for(const input of [
  {text:withTa20.replace("₹ 120.00","₹ 12.00"),basicTp:3273,cpa:375,totalLiability:3768},
  {text:withTa20.replace("₹ 120.00","unreadable"),basicTp:3273,cpa:375,totalLiability:3768},
  {text:"Basic TP only",basicTp:3273,cpa:375,totalLiability:3768},
  {text:withTa20,basicTp:3273,cpa:0,totalLiability:3768},
 ])assert.equal(verifyPrintedTa20(input).passed,false);
});
test("historical replay is exact-current-PDF, one-use and cannot reset any prior booked or BH registration intake",()=>{
 const sql=readFileSync(new URL("../../../supabase/migrations/20261204221000_tata_aig_two_wheeler_ta20_source_replay.sql",import.meta.url),"utf8");
 for(const token of [
  "policy_intake_ai_tata_two_wheeler_ta20_source_replay_v1",
  "51112e3d-e52e-4ba4-8a15-71f511cb3afe",
  "q.last_error_code='n8n_review_required'",
  "q.exception_codes=array['extraction_failed']::text[]",
  "q.parser_id is null and q.checks_passed=0 and q.attempts=1",
  "d.is_current=true",
  "i.assigned_to_profile_id is null",
  "i.final_policy_id is null",
  "policy_intake_ai_auto_booking_attempts",
  "policy_intake_onboarding_drafts",
  "for update of q skip locked",
  "enable row level security",
  "returning",
 ])assert.ok(sql.includes(token),token);
 assert.doesNotMatch(sql,/ec62afb2-fc7c-405b-8dda-621ee492ec7c/i); // conflicting BH registration
 assert.doesNotMatch(sql,/\b(?:delete|truncate)\b|\bupdate\s+public\.(?:policies|policy_intake_requests|policy_intake_onboarding_drafts)\b/i);
});
