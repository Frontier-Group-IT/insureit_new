import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const registry = JSON.parse(readFileSync(new URL('./assigned-intakes.json',import.meta.url)));
const rows = registry.records;
test('A/B/C exact scope is unique 8 + 10 + 5 = 23',()=>{
  assert.equal(rows.length,23);
  assert.equal(new Set(rows.map(x=>x.intake_id)).size,23);
  assert.deepEqual(Object.fromEntries(['A','B','C'].map(a=>[a,rows.filter(r=>r.owner===a).length])),{A:8,B:10,C:5});
  rows.forEach(r=>assert.match(r.intake_id,/^PIR-\d{6}-[0-9A-F]{6}$/));
});
test('No extraction-only evidence masquerades as committed booking',()=>{
  rows.forEach(r=>{
    assert.equal(r.real_database_booking_test,'not_run');
    assert.equal(r.canonical_payload_accepted,false);
    assert.equal(r.automatic_booking_authorized,false);
    assert.equal(r.production_release_approved,false);
    assert.equal(r.actual_production_disposition_verified,false);
  });
});
test('Adversarial disposition: duplicates, ownership and marine remain blocked',()=>{
  const byId = Object.fromEntries(rows.map(r=>[r.intake_id,r]));
  for(const id of ['PIR-261124-90C2DE','PIR-261121-C4AE25']){
    assert.equal(byId[id].blocker,'existing_policy');
    assert.equal(byId[id].human_review_or_reconciliation_required,true);
  }
  for(const id of ['PIR-261202-8E1C54','PIR-261127-863F68','PIR-261127-7222F7']){
    assert.equal(byId[id].blocker,'ownership_conflict');
    assert.equal(byId[id].human_review_or_reconciliation_required,true);
  }
  assert.equal(byId['PIR-261202-26A988'].blocker,'marine_manual_only');
  assert.equal(byId['PIR-261202-26A988'].human_review_or_reconciliation_required,true);
});
test('Distinct evidence states and terminal ledger safety remain explicit',()=>{
  const allowed = new Set(['not_run','passed','failed','blocked']);
  rows.forEach(r=>{
    assert.ok(allowed.has(r.real_database_booking_test));
    assert.equal(typeof r.extraction_complete,'boolean');
    assert.equal(typeof r.n8n_integration_complete,'boolean');
  });
  assert.equal(rows.find(r=>r.intake_id==='PIR-261201-8D0360').blocker,'stale_draft');
  assert.equal(rows.find(r=>r.intake_id==='PIR-261202-083DC5').blocker,'http502_recovery_gate');
});
