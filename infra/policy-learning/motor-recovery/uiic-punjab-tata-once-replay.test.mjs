import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../../../supabase/migrations/20261205004400_uiic_pb_tata_signa_once_source_replay.sql',import.meta.url),'utf8');
test('one-use replay guards the exact original signed PDF, queue and published versions',()=>{
 for(const anchor of [
  '73eaf092-888f-4004-b964-5a3dacbc036d',
  'ec7217ee-6e2a-4581-a792-8f969ee17509',
  'PIR-261205-0D9A8D','2009003126P113722520',
  '9408f54079cce840504c733d708430b9be2f4bc2',
  '96346353-4f1e-4c20-aa69-9dc116dbf976',
  'n8n_failed_checks__vehicle_identification_verified',
  'bridge-v1-insured-product-4e6f99a5d074',
  "target.exception_codes<>ARRAY['extraction_failed']::text[]",
  "target.queue_state<>'exception'",
  "target.attempts<>1",
  "target.is_current IS DISTINCT FROM true",
  'target.document_bucket IS DISTINCT FROM target.intake_bucket',
  'target.document_path IS DISTINCT FROM target.intake_path',
  'policy_intake_ai_duplicate_match_evidence',
  'policy_intake_ai_auto_booking_attempts',
  'policy_intake_onboarding_drafts',
  'source_drift_replay_refused',
  'exact_replay_compare_and_swap_failed',
  'ENABLE ROW LEVEL SECURITY',
  'REVOKE ALL',
  'FOR UPDATE OF i,q',
  'END;\n$replay$;',
 ])assert.ok(sql.includes(anchor),anchor);
});
test('this is source re-evaluation only, not a booking write, draft reset or unsafe bulk retry',()=>{
 assert.equal((sql.match(/UPDATE public\./g)||[]).length,1);
 assert.match(sql,/UPDATE public\.policy_intake_ai_processing_queue q/);
 assert.doesNotMatch(sql,/UPDATE public\.policy_intake_requests/);
 assert.doesNotMatch(sql,/UPDATE public\.policy_intake_ai_auto_booking_attempts/);
 assert.doesNotMatch(sql,/DELETE\s+FROM\s+public\./i);
 assert.doesNotMatch(sql,/INSERT INTO public\.policies/);
 assert.doesNotMatch(sql,/INSERT INTO public\.policy_intake_onboarding_drafts/);
 assert.ok(sql.indexOf('GET DIAGNOSTICS changed=ROW_COUNT')>sql.indexOf('UPDATE public.policy_intake_ai_processing_queue'));
});
test('same-PDF already-verified and already-booked results cannot be reset on a later deploy',()=>{
 assert.ok(sql.includes("target.queue_state IN ('verified','duplicate') THEN RETURN;"));
 assert.ok(sql.includes("target.final_policy_id IS NOT NULL"));
 assert.ok(sql.includes("target.intake_status='completed'"));
 assert.ok(sql.includes("intake_id uuid PRIMARY KEY"));
});
