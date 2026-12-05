import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../../../supabase/migrations/20261205095000_uiic_fire_original_source_replay.sql',import.meta.url),'utf8');
test('Fire original-PDF replay is exact, immutable and one-use',()=>{
 for(const part of [
   '82f69b20-e171-4288-980b-3527c080b347',
   '31b2067f-746a-4665-8150-3f7041484d10',
   'PIR-261204-4E1BF7',
   "q.state='unsupported'",
   "q.last_error_code='n8n_layout_untrained_uiic_misc_special_package'",
   "q.exception_codes=ARRAY['unsupported_layout']::text[]",
   'd.is_current=true',
   'i.final_policy_id IS NULL',
   'i.matched_customer_id IS NULL',
   'q.lease_id IS NULL AND q.leased_until IS NULL',
   'policy_intake_ai_auto_booking_attempts',
   'policy_intake_onboarding_drafts',
   'policy_documents',
   'policy_intake_uiic_fire_source_replay_audit',
   "ENABLE ROW LEVEL SECURITY",
   'SECURITY INVOKER',
   'GRANT EXECUTE ON FUNCTION public.requeue_uiic_fire_original_source_v1() TO service_role'
 ]) assert.ok(sql.includes(part),part);
 assert.equal((sql.match(/UPDATE public\./g)||[]).length,1);
 assert.doesNotMatch(sql,/^\s*SELECT public\.requeue_uiic_fire_original_source_v1\(\)/m);
 assert.doesNotMatch(sql,/(INSERT INTO|UPDATE|DELETE FROM) public\.(?:policies|customers|vehicles)\b/i);
});
