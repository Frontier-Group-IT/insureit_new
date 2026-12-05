import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../../../supabase/migrations/20261205083800_uiic_endorsement_response_formatter_recheck.sql',import.meta.url),'utf8');
test('formatter recovery is a guarded, inert, one-use recheck',()=>{
 for(const value of [
  'PIR-261204-7683C5','dd93cfa0-f34c-4548-81db-2a96639f3089',
  '6acb5076-7f1c-4df3-8155-2c86721e6411',
  'policy_intake_uiic_endorsement_bridge_recheck_audit',
  'policy_intake_uiic_endorsement_response_recheck_audit',
  "q.state='unsupported'","q.last_error_code='n8n_untrained_layout'",
  "q.exception_codes=ARRAY['unsupported_layout']::text[]",
  '06b5ce57-d752-49f2-937a-38ab06f5107f',
  'NOT EXISTS (SELECT 1 FROM public.policy_documents',
  'NOT EXISTS (SELECT 1 FROM public.policy_intake_onboarding_drafts',
  'NOT EXISTS (SELECT 1 FROM public.policy_intake_ai_auto_booking_attempts',
  "d.is_current=true",
  'q.attempts=1 AND q.lease_id IS NULL AND q.leased_until IS NULL',
  'ENABLE ROW LEVEL SECURITY','REVOKE ALL','service_role',
  'CREATE FUNCTION public.requeue_uiic_misc_address_endorsement_v2()'
 ])assert.ok(sql.includes(value),value);
 assert.equal((sql.match(/UPDATE public\./g)||[]).length,1);
 assert.doesNotMatch(sql,/^\s*SELECT public\.requeue_uiic_misc_address_endorsement_v2\(\)/m);
 assert.doesNotMatch(sql,/INSERT INTO public\.policies\b|UPDATE public\.policies\b|DELETE FROM public\./i);
});
