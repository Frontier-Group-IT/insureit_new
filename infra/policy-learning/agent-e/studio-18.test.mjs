import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const snapshot=JSON.parse(readFileSync(new URL('./processing-18.live-snapshot.json',import.meta.url)));
const workspace=readFileSync(new URL('../../../apps/web-portal/components/development/semi-auto-policy-workspace.tsx',import.meta.url),'utf8');
const page=readFileSync(new URL('../../../apps/web-portal/app/development/ai-policy-onboarding/page.tsx',import.meta.url),'utf8');
const queue=readFileSync(new URL('../../../apps/web-portal/lib/ai-policy-onboarding-queue-server.ts',import.meta.url),'utf8');
test('Studio refreshes server-side selection on visible/focus and every 60s, not optimistic booking',()=>{
 assert.match(workspace,/window\.setInterval\(onFocus,60_000\)/);
 assert.match(workspace,/document\.visibilityState\s*===\s*"visible"/);
 assert.match(workspace,/window\.addEventListener\("focus",onFocus\)/);
 assert.match(workspace,/router\.refresh\(\)/);
 assert.match(page,/effectivePolicyIntakeBucket\(/);
 assert.match(page,/ai_exceptions:\s*policyIntakeBucket/);
 assert.match(page,/ai_booking_failure_code:bookingAttemptByIntake/);
});
test('18 live queue codes are passed to Studio without turning n8n parsing into booking eligibility',()=>{
 assert.equal(snapshot.records.length,18);
 assert.match(workspace,/bookingLedgerLabel\(row\)/);
 assert.match(workspace,/visibleReviewCodes\(row\)/);
 assert.match(workspace,/unsupported_layout:"Parser not trained"/);
 assert.match(workspace,/extraction_failed:"n8n extraction failed"/);
 assert.match(queue,/last_error_code/);
 assert.match(queue,/r\\.last_error_code==="held_source_or_identity_unverified"/);
 assert.match(workspace,/held_source_or_identity_unverified:"Source or vehicle identity unverified"/);
 assert.match(workspace,/The current Magma policy is held because required original-document vehicle fuel or identity evidence is not independently verified/);
 assert.match(queue,/diagnostic_code:/);
 assert.match(workspace,/ai_diagnostic_code/);
 for(const r of snapshot.records){
   assert.equal(r.studio_exact_root_cause_proven,false);
   if(r.queue_state==='exception' && r.exception_codes.includes('extraction_failed')){
     assert.equal(r.production_booked,false);
     assert.equal(r.full_path_booking_verified,false);
   }
 }
});
test('Studio diagnostic allowlist drops non-n8n original error even while intake remains visibly held',()=>{
 const held=snapshot.records.find(r=>r.intake_number==='PIR-261202-075015');
 assert.equal(held.queue_last_error_code,'held_source_or_identity_unverified');
 assert.equal(held.studio_diagnostic_code_allowed,false);
 assert.equal(held.exception_codes[0],'extraction_failed');
 // This is a concrete UI fidelity deficit; test must never call it exact.
 assert.equal(held.studio_exact_root_cause_proven,false);
});
test('Only source-authenticated, unique policy, not queue green, qualifies for booking',()=>{
 for(const r of snapshot.records){
   if(r.queue_state==='verified')assert.equal(r.full_path_booking_verified,false);
   if(r.disposition==='existing_policy_amendment'||r.disposition==='marine_manual')assert.equal(r.correctly_held,true);
 }
});
