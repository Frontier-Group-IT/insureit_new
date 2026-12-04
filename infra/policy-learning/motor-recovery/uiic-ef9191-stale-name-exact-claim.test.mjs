import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const sql=readFileSync("supabase/migrations/20261204235900_uiic_ef9191_one_case_name_handoff_recovery.sql","utf8");
const source=readFileSync("apps/web-portal/lib/ai-policy-auto-booking-server.ts","utf8");
const name=readFileSync("apps/web-portal/lib/policy-n8n-onboarding-insured.ts","utf8");
test("one current source-certified UIIC mismatch only; preserve terminal original attempts",()=>{
 assert.ok(sql.includes("7e874e1e-37da-4cf1-9cb4-85bfd44e48e9"));
 for(const id of ["f9d7d07c-68a3-4919-b87f-b9d9a24907ee","d5b59319-d5c7-4fd9-b129-610d50234af6"])
  assert.ok(!sql.includes(id),id);
 for(const guard of ["uiic_ef9191_claim_function_drift","3a89858584d753fa96bd0a3f661821e4",
    "draft.revision=2","insured_name_mismatch","i.matched_customer_id IS NULL",
    "q.exception_codes=ARRAY['booking_review_required']::text[]",
    "UIIC original insured name","draft.draft_payload->>'insuredName'","i.ocr_fields"])
  assert.ok(sql.includes(guard),guard);
 assert.ok(!/\bDELETE\b|\bTRUNCATE\b|UPDATE public\.policy_intake_ai_auto_booking_attempts/i.test(sql));
});
test("separately guard name, mobile master identity and current policy/vehicle collision",()=>{
 for(const guard of ["public.customers","c.phone","c.company_name","c.contact_name",
   "public.policies","p.policy_no","public.vehicles","v.chassis_no","v.vehicle_no",
   "v.engine_no","source","count(*)","original PDF"])
  assert.ok(sql.includes(guard),guard);
});
test("unchanged worker uses one-use claim, current source read, canonical booking",()=>{
 assert.match(source,/claim_ai_auto_booking_uiic_motorcycle_tp_class_recovery_v1/);
 assert.match(source,/finish_ai_auto_booking_uiic_motorcycle_tp_class_recovery_v1/);
 assert.match(source,/convertVerifiedAiIntake\(claim\.intake_id,true\)/);
 assert.match(name,/united_india_motorcycle_tp_native_pdf: "UIIC original insured name"/);
});
