import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
const server=readFileSync(new URL("../lib/ai-policy-auto-booking-server.ts",import.meta.url),"utf8");
const path=server.indexOf("export async function runAgentAExactTwoLocalStage()");
const stage=server.slice(path);
const route=readFileSync(new URL("../app/api/internal/ai-policy-onboarding/agent-a-stage-exact-book/route.ts",import.meta.url),"utf8");
const script=readFileSync(new URL("./agent-a-original-pdf-nonprod-e2e.mjs",import.meta.url),"utf8");
test("local source-backed booking uses one exact IFFCO+Tata route, never generic queue claims",()=>{
 assert.ok(path>0);
 assert.ok(stage.includes('PIR-261202-797E39')&&stage.includes('PIR-261201-8D0360'));
 assert.ok(!stage.includes('claim_ai_auto_booking_v1'));
 assert.ok(!stage.includes('runAutoBookingBatch('));
 assert.ok(route.includes("runAgentAExactTwoLocalStage()"));
 assert.ok(!route.includes("runAutoBookingBatch("));
 assert.ok(script.includes("agent-a-stage-exact-book"));
 assert.ok(!script.includes('new URL("/api/internal/ai-policy-onboarding/auto-book"'));
});
test("local exact route requires user auth + loopback origin + explicit enablement",()=>{
 for(const key of ["approvedAgentALocalStageOrigins","allowedBearer","AGENT_A_NONPROD_EXACT_EXECUTION","AGENT_A_NONPROD_SITE_WORKER_TOKEN"])
  assert.ok(route.includes(key),key);
 for(const key of ["verifiedOperatorToken","withVerifiedPartnerApiToken","requirePolicyIntakeReviewer","requirePolicyIntakeFinalizer","requirePolicyCreator","withAutomaticPolicyBooking"])
  assert.ok(stage.includes(key),key);
 assert.ok(route.includes('body!=="{}"'));
});
