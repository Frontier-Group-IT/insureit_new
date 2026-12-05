import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../../../supabase/migrations/20261205104000_uiic_fire_source_diagnostics_recheck.sql',import.meta.url),'utf8');
test('diagnostic recheck is inert and one-use, pins exact original PDF and prior replay',()=>{
 for(const required of [
  'PIR-261204-4E1BF7',
  '82f69b20-e171-4288-980b-3527c080b347',
  '31b2067f-746a-4665-8150-3f7041484d10',
  'policy_intake_uiic_fire_source_replay_audit old',
  'old.document_id=q.document_id',
  'policy_intake_uiic_fire_source_diagnostics_recheck_audit',
  'd.is_current=true',
  "q.state='unsupported'",
  "q.last_error_code='n8n_layout_untrained_uiic_misc_special_package'",
  "q.exception_codes=ARRAY['unsupported_layout']::text[]",
  'q.attempts=1 AND q.parser_id IS NULL AND q.checks_passed=0',
  'q.lease_id IS NULL AND q.leased_until IS NULL',
  'i.final_policy_id IS NULL',
  'i.matched_customer_id IS NULL',
  'policy_intake_onboarding_drafts',
  'policy_intake_ai_auto_booking_attempts',
  'ENABLE ROW LEVEL SECURITY','SECURITY INVOKER',
  'REVOKE ALL ON FUNCTION public.requeue_uiic_fire_original_source_diagnostics_v2()',
  'GRANT EXECUTE ON FUNCTION public.requeue_uiic_fire_original_source_diagnostics_v2() TO service_role'
 ])assert.ok(sql.includes(required),required);
 assert.equal((sql.match(/UPDATE public\./g)||[]).length,1);
 assert.doesNotMatch(sql,/^\s*SELECT public\.requeue_uiic_fire_original_source_diagnostics_v2\(\)/m);
 assert.doesNotMatch(sql,/(?:INSERT INTO|UPDATE|DELETE FROM) public\.(?:customers|policies|vehicles)\b/i);
});
