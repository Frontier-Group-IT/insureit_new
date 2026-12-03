import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../app/development/ai-policy-onboarding/actions.ts",import.meta.url),"utf8");
const begin=source.indexOf("async function convertVerifiedAiIntakeCore(");
const end=source.indexOf("export async function reassessVerifiedUiicHaryanaReview(",begin);
assert.ok(begin>=0&&end>begin);
const core=source.slice(begin,end);
test("Tata exact case, default OFF and signature-proved original PDF only",()=>{
 assert.ok(core.includes('INSUREIT_ENABLE_AGENT_A_TATA_8D0360_RECOVERY==="1"'));
 assert.ok(core.includes('ownership.intake_number==="PIR-261201-8D0360"'));
 for(const f of ["attestAgentACurrentPdf({","signature?.verification","proposeTataBhDraftRegeneration(","repair_ai_tata_8d0360_bh_draft_v1"])assert.ok(core.includes(f),f);
});
test("BH draft CAS happens before verified non-overwriting handoff and final claim",()=>{
 const positions=["repair_ai_tata_8d0360_bh_draft_v1","const forwarded=agentATataRecovery","claim_ai_tata_8d0360_bh_recovery_v1","const booked=await onboardPolicy(payload)"].map(x=>core.indexOf(x));
 assert.ok(positions.every(x=>x>0),JSON.stringify(positions));
 assert.ok(positions.every((p,i)=>i===0||positions[i-1]<p));
 assert.ok(core.includes("agentATataRecovery\n    ?await prepareVerifiedN8nIntakeHandoff"));
 assert.ok(core.includes("extracted.preview.fingerprint,true,false,undefined,undefined,true"));
 assert.ok(core.includes("agentATataRepairRevision!==forwarded.draftRevision"));
});
test("Original terminal claim never reset; failure-only separate finisher",()=>{
 assert.ok(core.includes("finish_ai_tata_8d0360_bh_recovery_v1"));
 assert.ok(core.includes("canonical_outcome_unknown"));
 assert.ok(!core.includes("update({state:'claimed'"));
});
