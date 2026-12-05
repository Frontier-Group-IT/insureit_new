import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const sql=readFileSync('supabase/migrations/20261205004300_uiic_uk14_claim_returning_ambiguity_fix.sql','utf8');
test('exact pinned UK14 function only; qualify insert-returning, retain original booking and duplicate protection',()=>{
 for(const guard of ['9a67175bc178ee64d8e8bb6401c31939','claim_ai_auto_booking_uiic_uk14_lpk_v1','uk14_claim_function_drift','AS recovery','RETURNING recovery.intake_id,recovery.document_id,recovery.extraction_fingerprint','EXECUTE revised'])assert.ok(sql.includes(guard),guard);
 assert.ok(!/UPDATE\s+public\.policy_intake_ai_auto_booking_attempts/i.test(sql));
 assert.ok(!/UPDATE\s+public\.policy_intake_ai_processing_queue/i.test(sql));
 assert.ok(!/DELETE\s+FROM/i.test(sql));
});
