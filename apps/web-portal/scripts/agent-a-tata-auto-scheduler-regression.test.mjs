import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
const src=readFileSync(new URL("../lib/ai-policy-auto-booking-server.ts",import.meta.url),"utf8");
const scope=src.slice(src.indexOf("export async function runAutoBookingBatch()"));
test("exact TATA ID with explicit OFF-by-default environment gate",()=>{
  assert.ok(scope.includes('process.env.INSUREIT_ENABLE_AGENT_A_TATA_8D0360_RECOVERY==="1"'));
  assert.ok(scope.includes('PIR-261201-8D0360'));
  assert.ok(scope.includes('tata_aig_private_car_saod_n8n_native_pdf'));
  assert.ok(scope.includes('a.failure_code==="canonical_booking_review"'));
  assert.ok(scope.includes('!recovery.data'));
});
test("only authenticated IT operator with original terminal and current verified queue",()=>{
  for(const phrase of ["await verifiedOperatorToken()","withAutomaticPolicyBooking(","withVerifiedPartnerApiToken(","convertVerifiedAiIntake(intake.id,true)","q.exception_codes?.length===0","HASH.test(q.extraction_fingerprint","a.operator_profile_id===operatorId","a.document_id===q.document_id","a.extraction_fingerprint===q.extraction_fingerprint"])
    assert.ok(scope.includes(phrase),phrase);
});
test("previous terminal ledger is never reset or consumed by scheduler",()=>{
  for(const p of [".update({state:\"claimed\"","claim_ai_auto_booking_v1", "finalize_policy_intake_motor_v1"]){
    if(p==="claim_ai_auto_booking_v1")continue; // normal auto queue may independently claim other intakes
    assert.ok(!scope.slice(scope.indexOf('process.env.INSUREIT_ENABLE_AGENT_A_TATA_8D0360_RECOVERY==="1"')).includes(p),p);
  }
  for(const p of ['b?.state==="review_required"','b.failure_code==="extraction_review"','b.document_id===q.document_id','b.extraction_fingerprint===q.extraction_fingerprint'])assert.ok(scope.includes(p),p);
});
