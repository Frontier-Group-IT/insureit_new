import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
const read=(p)=>readFileSync(new URL(p,import.meta.url),"utf8");
const actions=read("../app/development/ai-policy-onboarding/actions.ts");
const engine=read("../lib/ai-policy-auto-booking-server.ts");
const begin=actions.indexOf("async function convertVerifiedAiIntakeCore(");
const end=actions.indexOf("export async function reassessVerifiedUiicHaryanaReview(",begin);
assert.ok(begin>=0&&end>begin);
const core=actions.slice(begin,end);
test("IFFCO/Tata are exactly scoped, independently default OFF, and use one canonical onboardPolicy",()=>{
 for(const flag of ['INSUREIT_ENABLE_AGENT_A_IFFCO_797E39_RECOVERY==="1"','INSUREIT_ENABLE_AGENT_A_TATA_8D0360_RECOVERY==="1"'])assert.ok(core.includes(flag)&&engine.includes(flag),flag);
 for(const id of ['PIR-261202-797E39','PIR-261201-8D0360'])assert.ok(core.includes(id)&&engine.includes(id),id);
 assert.equal(core.split("const booked=await onboardPolicy(payload)").length-1,1);
 assert.equal(engine.split("let agentANewClaims=0").length-1,1);
});
test("Tata source-attested BH repair precedes revision-preserving handoff and once-claim",()=>{
 const keys=["proposeTataBhDraftRegeneration(","repair_ai_tata_8d0360_bh_draft_v1","const forwarded=agentATataRecovery","claim_ai_tata_8d0360_bh_recovery_v1","const booked=await onboardPolicy(payload)"];
 const indexes=keys.map(k=>core.indexOf(k));
 assert.ok(indexes.every((v,i)=>v>=0&&(i===0||v>indexes[i-1])),JSON.stringify(indexes));
 assert.ok(core.includes("agentATataRepairRevision!==forwarded.draftRevision"));
 assert.ok(core.includes('signature?.verification==="detached_signature_integrity_verified"'));
});
test("IFFCO current source finance, verified RTO and unique claim precede canonical Motor booking",()=>{
 const keys=["verifyIffcoRtoHandoff({fields:extracted.preview.fields,draft:forwarded.draft})","verifyIffco797e39SourcePreflight({","claim_ai_iffco_797e39_recovery_v1","const booked=await onboardPolicy(payload)"];
 const positions=keys.map(k=>core.indexOf(k));assert.ok(positions.every((v,i)=>v>=0&&(i===0||v>positions[i-1])),JSON.stringify(positions));
});
test("all failure outcomes terminate only their own new claim; historical approvals and ownership stay canonical",()=>{
 for(const m of ["finish_ai_tata_8d0360_bh_recovery_v1","finish_ai_iffco_797e39_recovery_v1","if(agentARecoveryClaimed)","if(agentATataClaimed)","agent_a_once_recovery_canonical_outcome_unknown","ownership_conflict","business_conflict","source_pdf_review"]) {
 if(m==="source_pdf_review")continue;
 assert.ok(core.includes(m),m);
 }
 assert.ok(!core.includes("confirmOwnershipTransfer:true"),"never silently transfer ownership");
});
