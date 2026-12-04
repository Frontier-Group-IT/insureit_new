import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
  trainedN8nParserProfile,hasVerifiedN8nParserEvidence
} from "../../../apps/web-portal/lib/ai-policy-onboarding-eligibility.ts";
import {verifiedPolicyManufacturerBrand} from "../../../apps/web-portal/lib/policy-trained-make-alias.mjs";

const source=readFileSync(new URL("../../../apps/web-portal/lib/ai-policy-onboarding-eligibility.ts",import.meta.url),"utf8");
const worker=readFileSync(new URL("../../../apps/web-portal/lib/ai-policy-onboarding-queue-server.ts",import.meta.url),"utf8");
const sql=readFileSync(new URL("../../../supabase/migrations/20261204191000_uiic_source_candidate_review_reconciliation.sql",import.meta.url),"utf8");

test("exact new UIIC profiles are verified sources, not modified n8n parser registry",()=>{
  assert.deepEqual(trainedN8nParserProfile("united_india_motorcycle_tp_native_pdf"),{checks:17,family:"commercial"});
  assert.deepEqual(trainedN8nParserProfile("united_india_private_car_bundled_native_pdf"),{checks:18,family:"commercial"});
  assert.equal(hasVerifiedN8nParserEvidence("united_india_motorcycle_tp_native_pdf",17,[]),true);
  assert.equal(hasVerifiedN8nParserEvidence("united_india_private_car_bundled_native_pdf",18,[]),true);
  assert.equal(hasVerifiedN8nParserEvidence("united_india_motorcycle_tp_native_pdf",18,[]),false);
  assert.equal(hasVerifiedN8nParserEvidence("united_india_private_car_bundled_native_pdf",17,[]),false);
  assert.equal(hasVerifiedN8nParserEvidence("united_india_motorcycle_tp_native_pdf",17,["Review required"]),false);
  const fingerprintSet=source.split("export const NON_TATA_COMMERCIAL_N8N_IDS = new Set([")[1]?.split("]);")[0]??"";
  assert.ok(fingerprintSet.includes("new_india_cv_native_pdf"));
  assert.doesNotMatch(fingerprintSet,/united_india_motorcycle_tp_native_pdf|united_india_private_car_bundled_native_pdf/);
});

test("existing trained insurer aliases remain isolated; exact UIIC 17-check source variants map to active marque",()=>{
  const base={parserId:"united_india_motorcycle_tp_native_pdf",checksPassed:17,warnings:[]};
  for(const [make,model,expected] of [
    ["HERO MOTOCORP LTD","HF DELUXE","HERO"],
    ["BAJAJ AUTO LTD","DISCOVER","BAJAJ"],
    ["BAJAJ AUTO LTD","PLATINA","BAJAJ"],
  ])assert.equal(verifiedPolicyManufacturerBrand({...base,make,model}),expected);
  for(const mutation of [
    {parserId:"united_india_gcv_native_pdf"},
    {checksPassed:16},
    {warnings:["unchecked"]},
    {make:"UNKNOWN",model:"HF DELUXE"},
    {make:"BAJAJ AUTO LTD",model:"OTHER"},
  ])assert.equal(verifiedPolicyManufacturerBrand({...base,make:"HERO MOTOCORP LTD",model:"HF DELUXE",...mutation}),null);
  assert.equal(verifiedPolicyManufacturerBrand({
    parserId:"united_india_gcv_native_pdf",checksPassed:18,warnings:[],make:"TATA MOTORS",model:"VALID GCV"
  }),"TATA");
});

test("UIIC verified source cannot enter automatic booking without dedicated canonical admission",()=>{
  const anchor='const uiicSourceOnlyCandidate=[';
  assert.ok(worker.includes(anchor));
  assert.ok(worker.includes('"united_india_motorcycle_tp_native_pdf"'));
  assert.ok(worker.includes('"united_india_private_car_bundled_native_pdf"'));
  assert.ok(worker.includes('uiicSourceOnlyCandidate&&!isDuplicate&&!codes.includes("booking_review_required")'));
  assert.ok(worker.includes('codes.push("booking_review_required")'));
  assert.ok(worker.includes('"uiic_canonical_product_admission_pending"'));
  assert.ok(worker.indexOf(anchor)<worker.indexOf("const state:AiQueueState"));
  assert.ok(worker.includes('const state:AiQueueState=isDuplicate?"duplicate"'));
});

test("historical source acknowledgements preserve exact PDF and 17/18 checks; write only review state",()=>{
  for(const guard of [
    "create table public.policy_intake_ai_uiic_source_candidate_review_acks",
    "enable row level security",
    "revoke all on public.policy_intake_ai_uiic_source_candidate_review_acks from public, anon, authenticated",
    "d.is_current=true",
    "i.assigned_to_profile_id is null",
    "i.final_policy_id is null",
    "i.ocr_status in ('pending','failed')",
    "q.state='unsupported'",
    "q.extraction_fingerprint ~ '^[0-9a-f]{64}$'",
    "q.parser_id='united_india_motorcycle_tp_native_pdf' and q.checks_passed=17",
    "q.parser_id='united_india_private_car_bundled_native_pdf' and q.checks_passed=18",
    "policy_intake_onboarding_drafts dr",
    "policy_intake_ai_auto_booking_attempts b",
    "policy_intake_ai_rulepack_replays r",
    "q.lease_id is null",
    "for update of q skip locked",
    "set state='exception',exception_codes=array['booking_review_required']::text[]",
  ])assert.ok(sql.includes(guard),guard);
  assert.doesNotMatch(sql,/\b(?:delete|truncate)\b|\bupdate\s+public\.(?:policy_intake_requests|policies|policy_intake_onboarding_drafts|policy_documents)\b/i);
  assert.doesNotMatch(sql,/set state='verified'/i);
  assert.doesNotMatch(sql,/PIR-\d+/);
});
