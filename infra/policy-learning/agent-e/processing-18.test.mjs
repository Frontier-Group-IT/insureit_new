import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const s=JSON.parse(readFileSync(new URL('./processing-18.live-snapshot.json',import.meta.url)));
const previous=JSON.parse(readFileSync(new URL('./assigned-intakes.json',import.meta.url)));
const known=new Map(previous.records.map(x=>[x.intake_id,x]));
const ids=new Set(['265C52','8E1C54','A76C08','EF9191','0801B5','BC71C0','41FF80','9A7F7D','26A988','797E39','148AAF','083DC5','D95E82','90CD57','075015','C18AE5','8D0360','4A0A08'].map(x=>x));
const pick=s.records.map(x=>x.intake_number.slice(-6));
test('Exactly 18 current live unassigned Processing-screen candidates, no fake completion',()=>{
 assert.equal(s.count,18);assert.equal(s.records.length,18);
 assert.equal(new Set(pick).size,18);
 assert.deepEqual(new Set(pick),ids);
 for(const x of s.records){
  assert(known.has(x.intake_number));
  assert.equal(x.assigned,false);
  assert.equal(x.finalized,false);
  assert.equal(x.production_booked,false);
  assert.equal(x.full_path_booking_verified,false);
  assert.equal(x.source_current_pdf_bytes_verified,false);
  assert.equal(x.actor_authenticated_for_full_booking,false);
  assert.equal(x.current_document_exists,true);
  assert.equal(x.current_queue_document_matched,true);
 }
});
test('Processing-screen evidence states stay distinct from authentic onboarding',()=>{
 const states=s.records.reduce((m,x)=>(m[x.queue_state]=(m[x.queue_state]??0)+1,m),{});
 assert.deepEqual(states,{exception:9,verified:4,unsupported:5});
 for(const x of s.records){
  if(x.queue_state==='unsupported'){
   assert.equal(x.has_fingerprint,false);
   assert.equal(x.parser_id,null);
   assert(x.exception_codes.includes('unsupported_layout'));
  }
  if(x.queue_state==='verified'){
   assert.equal(x.has_fingerprint,true);
   assert.equal(x.exception_codes.length,0);
  }
  assert.notEqual(x.disposition,'existing_policy_reconciliation');
  assert.notEqual(x.disposition,'manual_ownership_review'===x.disposition&&x.canonical_fixture_booking_verified?'auto':x.disposition);
 }
});
test('CPM/Flexi original PDFs are present but fail protected verified-source preconditions',()=>{
 for(const code of ['41FF80','9A7F7D']){
  const x=s.records.find(r=>r.intake_number.endsWith(code));
  assert(x);
  assert.equal(x.queue_state,'unsupported');
  assert.equal(x.parser_id,null);
  assert.equal(x.has_fingerprint,false);
  assert.equal(x.full_path_booking_verified,false);
  assert.equal(x.canonical_contract_financial_verified,true);
 }
});
test('Mandatory non-new-policy cases stay held, and verified ownership conflict cannot auto-transfer',()=>{
 const find=code=>s.records.find(x=>x.intake_number.endsWith(code));
 for(const code of ['265C52','148AAF'])assert.equal(find(code).disposition,'existing_policy_amendment');
 assert.equal(find('26A988').disposition,'marine_manual');
 assert.equal(find('8E1C54').disposition,'manual_ownership_review');
 for(const code of ['90CD57','075015','4A0A08'])assert.equal(find(code).correctly_held,true);
});
test('Source financial/term discrepancies cannot be upgraded to complete bookings',()=>{
 for(const code of ['A76C08','EF9191','0801B5','BC71C0']){
  const x=known.get(s.records.find(r=>r.intake_number.endsWith(code)).intake_number);
  assert.equal(x.canonical_real_sql_source_money_test.status,'failed');
  assert.equal(x.complete_original_pdf_to_booking_proven,false);
 }
});
