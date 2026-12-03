import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../app/development/ai-policy-onboarding/actions.ts",import.meta.url),"utf8");
const begin=source.indexOf("async function convertVerifiedAiIntakeCore(");
const end=source.indexOf("export async function reassessVerifiedUiicHaryanaReview(",begin);
assert.ok(begin>=0&&end>begin);
const core=source.slice(begin,end);
test("IFFCO exact terminal recovery only under disabled-by-default case flag",()=>{
 assert.ok(core.includes('INSUREIT_ENABLE_AGENT_A_IFFCO_797E39_RECOVERY==="1"'));
 assert.ok(core.includes('ownership.intake_number==="PIR-261202-797E39"'));
 assert.ok(core.includes("verifyIffcoRtoHandoff({fields:extracted.preview.fields,draft:forwarded.draft})"));
});
test("Certified current-PDF bytes and financial proof precede once-only claim, which precedes normal booking",()=>{
 const positions=["attestAgentACurrentPdf({","verifyIffco797e39SourcePreflight({","claim_ai_iffco_797e39_recovery_v1",'const booked=await onboardPolicy(payload)'].map(x=>core.indexOf(x));
 assert.ok(positions.every(x=>x>0),JSON.stringify(positions));
 assert.ok(positions.every((p,i)=>i===0||positions[i-1]<p));
});
test("Tied to authenticated IT actor, draft CAS, original customer/ownership and failure finalizer",()=>{
 for(const pattern of ["const agentAActor=await requireDevelopmentPolicyOperator(id)","forwarded.draftRevision","findPolicyOnboardingBusinessConflict","finish_ai_iffco_797e39_recovery_v1","canonical_outcome_unknown"]){
   if(pattern==="findPolicyOnboardingBusinessConflict")assert.ok(source.includes(pattern));else assert.ok(core.includes(pattern),pattern);
 }
});
