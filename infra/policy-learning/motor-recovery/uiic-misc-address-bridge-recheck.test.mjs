import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const sql=readFileSync(new URL("../../../supabase/migrations/20261205004900_uiic_misc_address_endorsement_bridge_recheck.sql",import.meta.url),"utf8");
test("n8n bridge migration only installs a service-guarded one-use replay, never executes it",()=>{
 for(const v of [
  "dd93cfa0-f34c-4548-81db-2a96639f3089",
  "6acb5076-7f1c-4df3-8155-2c86721e6411",
  "PIR-261204-7683C5",
  "policy_intake_dec4_source_diagnostic_replays",
  "policy_intake_uiic_address_endorsement_recheck_audit",
  "n8n_review_required",
  "q.state='exception'",
  "q.attempts=1 AND q.lease_id IS NULL AND q.leased_until IS NULL",
  "q.extraction_fingerprint IS NULL",
  "d.is_current=true",
  "policy_intake_onboarding_drafts",
  "policy_intake_ai_auto_booking_attempts",
  "policy_documents pd WHERE pd.source_intake_id",
  "ENABLE ROW LEVEL SECURITY","REVOKE ALL",
  "current_user NOT IN ('postgres','service_role')",
  "uiic_address_bridge_recheck_source_preflight_refused",
  "uiic_address_bridge_recheck_compare_swap_refused",
  "dbf02cd6-0f49-4fac-8efe-274d5b27e365"
 ])assert.ok(sql.includes(v),v);
 assert.ok(sql.includes("CREATE FUNCTION public.requeue_uiic_misc_address_endorsement_v1()"));
 assert.equal((sql.match(/UPDATE public\./g)||[]).length,1);
 assert.doesNotMatch(sql,/^\s*SELECT public\.requeue_uiic_misc_address_endorsement_v1/m);
 assert.doesNotMatch(sql,/^\s*DO \$\$/m);
 assert.doesNotMatch(sql,/INSERT INTO public\.policies\b/i);
 assert.doesNotMatch(sql,/UPDATE public\.policies\b/i);
 assert.doesNotMatch(sql,/DELETE FROM public\./i);
});
