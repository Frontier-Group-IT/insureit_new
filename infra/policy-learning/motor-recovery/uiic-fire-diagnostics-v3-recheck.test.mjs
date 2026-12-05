import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync(new URL('../../../supabase/migrations/20261205105500_uiic_fire_diagnostics_v3_recheck.sql',import.meta.url),'utf8');
test('third diagnostic replay is inert, source-pinned and requires second replay audit',()=>{
 for(const text of [
  'PIR-261204-4E1BF7','82f69b20-e171-4288-980b-3527c080b347',
  '31b2067f-746a-4665-8150-3f7041484d10',
  'policy_intake_uiic_fire_source_diagnostics_recheck_audit old',
  'old.document_id=q.document_id','policy_intake_uiic_fire_source_diagnostics_v3_audit',
  "q.state='unsupported'","q.last_error_code='n8n_layout_untrained_uiic_misc_special_package'",
  'q.attempts=1','q.lease_id IS NULL','d.is_current=true',
  'policy_intake_ai_auto_booking_attempts','policy_intake_onboarding_drafts',
  'ENABLE ROW LEVEL SECURITY','SECURITY INVOKER',
  'requeue_uiic_fire_original_source_diagnostics_v3',
 ])assert.ok(sql.includes(text),text);
 assert.equal((sql.match(/UPDATE public\./g)||[]).length,1);
 assert.doesNotMatch(sql,/^\s*SELECT public\.requeue_uiic_fire_original_source_diagnostics_v3\(\)/m);
 assert.doesNotMatch(sql,/(?:UPDATE|INSERT INTO|DELETE FROM) public\.(?:policies|customers|vehicles)\b/i);
});
