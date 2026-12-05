import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../../../supabase/migrations/20261205004800_uiic_dec4_address_endorsement_source_recheck.sql',import.meta.url),'utf8');
test('exact original intake and current PDF only, with independent prior diagnostic replay audit',()=>{
 for(const id of [
  'dd93cfa0-f34c-4548-81db-2a96639f3089',
  '6acb5076-7f1c-4df3-8155-2c86721e6411',
  'PIR-261204-7683C5','policy_intake_dec4_source_diagnostic_replays',
  'uiic_address_endorsement_original_classification',
  "q.state='exception' AND q.last_error_code='n8n_review_required'",
  "q.exception_codes=ARRAY['extraction_failed']::text[]",
  'q.lease_id IS NULL AND q.leased_until IS NULL',
  'q.attempts=1 AND q.parser_id IS NULL AND q.checks_passed=0',
  'q.extraction_fingerprint IS NULL',
  'd.is_current=true','d.storage_bucket=i.storage_bucket AND d.storage_path=i.storage_path',
  'policy_intake_onboarding_drafts','policy_intake_ai_auto_booking_attempts',
  'policy_documents pd WHERE pd.source_intake_id',
  'ENABLE ROW LEVEL SECURITY','REVOKE ALL',
  'prior_state text NOT NULL',"CHECK(prior_state='exception')",
  'uiic_address_endorsement_source_recheck_preflight_refused',
  'uiic_address_endorsement_compare_swap_refused'
 ])assert.ok(sql.includes(id),id);
 assert.equal((sql.match(/UPDATE public\./g)||[]).length,1);
 assert.ok(sql.includes('UPDATE public.policy_intake_ai_processing_queue q'));
 assert.doesNotMatch(sql,/UPDATE public\.policies/i);
 assert.doesNotMatch(sql,/INSERT INTO public\.policies/i);
 assert.doesNotMatch(sql,/DELETE FROM public\./i);
});
