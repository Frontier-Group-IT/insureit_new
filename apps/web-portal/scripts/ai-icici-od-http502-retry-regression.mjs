import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const sql=readFileSync(new URL("../../../supabase/migrations/20261203094500_icici_od_083dc5_http502_once_retry.sql",import.meta.url),"utf8");
const worker=readFileSync(new URL("../lib/ai-policy-auto-booking-server.ts",import.meta.url),"utf8");
for(const term of [
 "b38cda01b30c0c103aaa343aeca97791",
 "icici_od_http502_finalizer_drift",
 "policy_intake_ai_icici_od_http502_recovery",
 "intake_id uuid primary key",
 "PIR-261202-083DC5",
 "p_limit<>1",
 "current_user<>'service_role'",
 "s.failure_code='extraction_review' and s.policy_id is null",
 "s.state='review_required' and s.finished_at is not null",
 "q.state='verified' and cardinality(q.exception_codes)=0",
 "q.parser_id='icici_3005_od_n8n_native_pdf' and q.checks_passed=13",
 "d.is_current=true",
 "s.extraction_fingerprint=q.extraction_fingerprint",
 "peer_q.state='duplicate'",
 "peer_q.exception_codes @> array['duplicate_policy']::text[]",
 "not exists(select 1 from public.policies p where p.policy_no_normalized",
 "on conflict on constraint policy_intake_ai_icici_od_http502_recovery_pkey do nothing",
 "state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()",
 "r.state='claimed'",
 "grant execute on function public.claim_ai_auto_booking_icici_od_http502_retry_v1",
])assert.ok(sql.includes(term),"Missing immutable exact-intake retry gate: "+term);
for(const term of [
 'INSUREIT_ENABLE_ICICI_OD_083DC5_HTTP502_RETRY==="1"',
 'claim_ai_auto_booking_icici_od_http502_retry_v1',
 'finish_ai_auto_booking_icici_od_http502_retry_v1',
 'await processClaim(claim)',
])assert.ok(worker.includes(term),"Missing guarded worker: "+term);
assert.doesNotMatch(sql,/\b(?:delete|truncate)\s+from\s+public\.policy_intake_ai_/i);
console.log("083DC5 exact one-time HTTP502 recovery authorization and worker gating PASS");
