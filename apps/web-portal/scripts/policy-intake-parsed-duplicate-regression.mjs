import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const sql=readFileSync(new URL("../../../supabase/migrations/20261203091000_ai_parsed_policy_number_duplicate_routing.sql",import.meta.url),"utf8");
const status=readFileSync(new URL("../lib/policy-intake-status-buckets.ts",import.meta.url),"utf8");
const aiStudio=readFileSync(new URL("../app/development/ai-policy-onboarding/page.tsx",import.meta.url),"utf8");
for(const t of [
 "ai_intake_normalized_policy_no_v1",
 "regexp_replace(upper(btrim(coalesce(raw_no,''))),'[^A-Z0-9]','','g')",
 "p_draft->>'policyNo'",
 "f->>'key'='policy_number'",
 "ai_intake_duplicate_on_verified_v1",
 "new.state<>'verified'",
 "pg_advisory_xact_lock",
 "public.policies p where p.policy_no_normalized=v_number",
 "(prior.created_at,prior.id)<(v_created,v_intake_id)",
 "new.state:='duplicate'",
 "new.exception_codes:=array['duplicate_policy']::text[]",
 "ai_intake_reconcile_parsed_duplicate_v1",
 "after insert or update of ocr_fields",
 "after insert or update of draft_payload",
 "where q.intake_id=i.id and q.state='verified'",
 "q.state='verified'",
 "PIR-261202-083DC5",
 "PIR-261202-C5CCC9",
 "duplicate_pair_identity_or_recovery_changed",
 "v_rows<>1",
 "icici_od_second_stage_claim_definition_drift",
 "peer_q.state='duplicate'",
 "peer_q.exception_codes @> array['duplicate_policy']::text[]",
 "(peer.created_at,peer.id)>(i.created_at,i.id)",
 "policy_intake_ai_icici_od_second_stage_attempts",
 "revoke all on function",
])assert.ok(sql.includes(t),"Missing duplicate safety: "+t);
assert.ok(status.includes('queue?.state === "duplicate"'));
assert.ok(status.includes('"duplicate_policy"'));
assert.ok(aiStudio.includes('view: "duplicate"'));
assert.doesNotMatch(sql,/\b(?:delete|truncate)\s+from\s+public\.policy_intake_/i);
assert.doesNotMatch(sql,/\bupdate\s+public\.policies/i);
console.log("Parsed-policy-number duplicate routing safety contract PASS");
