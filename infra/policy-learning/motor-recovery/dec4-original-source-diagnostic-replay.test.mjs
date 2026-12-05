import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../../../supabase/migrations/20261205004700_dec4_original_source_diagnostic_replay.sql',import.meta.url),'utf8');
test('five exact intake and original current-document pairs, no broad retry',()=>{
 const pairs=[
  ['PIR-261204-61D65B','8f6b933b-fda6-4676-86c5-cd3e28fa7388','fdacc909-09b2-4a93-b7cd-5d6f1d94ae09'],
  ['PIR-261204-E4B221','dcc0bac3-6223-4e44-8fc4-9390ef0aca84','7b308c4b-8ae4-43e0-9021-02319e2c7463'],
  ['PIR-261204-4E1BF7','82f69b20-e171-4288-980b-3527c080b347','31b2067f-746a-4665-8150-3f7041484d10'],
  ['PIR-261204-9B7577','04f927c6-d5ca-484a-8216-22c26e59d15f','eda6244e-8f42-4869-bf59-71be25201b1a'],
  ['PIR-261204-7683C5','dd93cfa0-f34c-4548-81db-2a96639f3089','6acb5076-7f1c-4df3-8155-2c86721e6411'],
 ];
 for(const pair of pairs)for(const value of pair)assert.ok(sql.includes(value),value);
 assert.equal((sql.match(/'PIR-261204-[A-Z0-9]{6}'/g)||[]).length,5);
});
test('only exactly source-stable old extraction failures can be refreshed',()=>{
 for(const token of [
   "i.status='processing' AND i.ocr_status='pending'",
   "i.final_policy_id IS NULL",
   "i.assigned_to_profile_id IS NULL",
   "i.matched_customer_id IS NULL",
   "i.processing_lane='automation'",
   "q.state='exception' AND q.last_error_code='n8n_review_required'",
   "q.exception_codes=ARRAY['extraction_failed']::text[]",
   "q.attempts=1",
   "q.parser_id IS NULL AND q.checks_passed=0",
   "q.extraction_fingerprint IS NULL",
   "q.lease_id IS NULL AND q.leased_until IS NULL",
   "d.is_current=true",
   "d.storage_bucket=i.storage_bucket AND d.storage_path=i.storage_path",
   "policy_intake_onboarding_drafts",
   "policy_documents pd WHERE pd.source_intake_id",
   "policy_intake_ai_auto_booking_attempts",
   "policy_intake_dec4_source_diagnostic_replays",
   "GET DIAGNOSTICS count_changed=ROW_COUNT",
   "dec4_original_source_replay_preflight_refused",
   "dec4_original_source_replay_compare_swap_refused",
 ])assert.ok(sql.includes(token),token);
});
test('this requeues original PDF extraction only, never books, modifies identity or bypasses duplicate validation',()=>{
 assert.equal((sql.match(/UPDATE public\./g)||[]).length,1);
 assert.match(sql,/UPDATE public\.policy_intake_ai_processing_queue q/);
 assert.doesNotMatch(sql,/UPDATE public\.policies\b/i);
 assert.doesNotMatch(sql,/UPDATE public\.policy_intake_requests\b/i);
 assert.doesNotMatch(sql,/INSERT INTO public\.policies\b/i);
 assert.doesNotMatch(sql,/DELETE FROM public\./i);
 assert.ok(sql.includes("ENABLE ROW LEVEL SECURITY"));
 assert.ok(sql.includes("REVOKE ALL"));
});
