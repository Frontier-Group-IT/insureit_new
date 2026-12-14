import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";

const sql=readFileSync(new URL("../../../supabase/migrations/20261214190000_royal_sundaram_insured_name_second_stage_recovery.sql",import.meta.url),"utf8");
const worker=readFileSync(new URL("../lib/ai-policy-auto-booking-server.ts",import.meta.url),"utf8");
const insured=readFileSync(new URL("../lib/policy-n8n-onboarding-insured.ts",import.meta.url),"utf8");

test("second stage proves first recovery was terminated pre-commit and same original PDF",()=>{
 for(const fragment of [
 "26a1e6e6-a0f4-40d9-b968-b67f0240cf9c",
 "19c69b5a-2987-40d2-b563-f15634ae02ee",
 "03c90e7e100dc8f4ed68543afec2b1aec71d167854b64ad3de807f2ef59706af",
 "PIR-261213-C69B07",
 "prior.state='review_required' and prior.failure_code='insured_name_mismatch'",
 "prior.finished_at is not null and prior.policy_id is null",
 "prior.operator_profile_id=p_operator_profile_id",
 "original.state='review_required' and original.failure_code='commercial_identity_review'",
 "original.finished_at is not null and original.policy_id is null",
 "draft.revision=4",
 "draft.draft_payload->>'insuredName'='SUBHASH BABU'",
 "f->>'value'='Mrs PRIYANKA KAUSHIK'",
 "f->>'evidence'='Royal Sundaram original PDF: Insured Name'",
 "q.state='verified' and cardinality(q.exception_codes)=0",
 "q.parser_id='royal_sundaram_private_car_package_native_pdf'",
 "q.checks_passed=19",
 "for update of q skip locked",
 "not exists (select 1 from public.policy_documents p where p.source_intake_id=i.id)",
 "not exists (select 1 from public.policy_intake_ai_royal_sundaram_name_recovery_attempts",
 ]) assert.ok(sql.includes(fragment),"Missing claim evidence: "+fragment);
});
test("canonical finalizer requires freshly reverified PDF insured and revision after replace",()=>{
 for(const fragment of [
  "ccf8db2588101400ec1e7dd2effb15b6",
  "royal_sundaram_name_finalizer_drift",
  "r.operator_profile_id=v_actor and r.state='claimed'",
  "prior.operator_profile_id=v_actor",
  "draft.revision=p_expected_revision and draft.revision>=5",
  "draft.draft_payload->>'insuredName'='Mrs PRIYANKA KAUSHIK'",
  "original.policy_id is null",
  "not exists (select 1 from public.policy_documents pd where pd.source_intake_id=p_intake_id)"
 ])assert.ok(sql.includes(fragment),"Missing finalizer guard: "+fragment);
});
test("no old ledger updates and second claim is one-time, private and off by default",()=>{
 assert.match(sql,/create table public.policy_intake_ai_royal_sundaram_name_recovery_attempts/);
 assert.match(sql,/enable row level security/);
 assert.match(sql,/current_user <> 'service_role'/);
 assert.match(sql,/intake_id uuid primary key/);
 assert.match(sql,/on conflict do nothing/);
 assert.match(sql,/royal_sundaram_booking_not_canonically_confirmed/);
 assert.doesNotMatch(sql,/\b(?:delete|truncate|update)\s+(?:from\s+)?public\.policy_intake_ai_(?:auto_booking_attempts|royal_sundaram_recovery_attempts)\b/i);
 assert.doesNotMatch(sql,/security definer/i);
 assert.ok(worker.includes('process.env.INSUREIT_AI_ROYAL_SUNDARAM_NAME_RECOVERY_ENABLED==="true"'));
 assert.ok(worker.includes('admin.rpc("claim_ai_auto_booking_royal_sundaram_name_recovery_v1"'));
 assert.ok(worker.includes('claim.royalSundaramNameRecovery?"finish_ai_auto_booking_royal_sundaram_name_recovery_v1"'));
 assert.ok(insured.includes('royal_sundaram_private_car_package_native_pdf: "Royal Sundaram original PDF: Insured Name"'));
});

test("one-case review queue admission is drift-pinned and requires fresh source reparse",()=>{
 const correction=readFileSync(new URL("../../../supabase/migrations/20261214201000_royal_sundaram_name_review_queue_admission.sql",import.meta.url),"utf8");
 for(const field of ["490406aeff889846b58fa668be746ee2",
 "royal_sundaram_name_claim_drift",
 "q.state=''exception'' and q.exception_codes=ARRAY[''insured_name_mismatch'']::text[]",
 "q.last_error_code=''bulk_conversion_review_required''",
 "royal_sundaram_name_queue_anchor_ambiguous"])assert.ok(correction.includes(field));
 assert.doesNotMatch(correction,/\\b(?:update|delete|truncate)\\s+(?:from\\s+)?public\\.policy_intake_ai_/i);
 const reparse=worker.indexOf("if(claim.royalSundaramNameRecovery){");
 const convert=worker.indexOf("return claim.uiicHaryanaReview||claim.uiicHaryanaAuthRepair",reparse);
 assert.ok(reparse>=0&&convert>reparse);
 const body=worker.slice(reparse,convert);
 assert.ok(body.includes("await prepareVerifiedN8nIntakeHandoff("));
 assert.ok(body.includes("claim.intake_id,claim.document_id,claim.extraction_fingerprint"));
 assert.ok(body.includes("refreshed.draftRevision<5"));
 assert.ok(body.includes('refreshed.draft.insuredName!=="Mrs PRIYANKA KAUSHIK"'));
 assert.ok(body.includes('field:"Canonical Intake handoff"'));
});
