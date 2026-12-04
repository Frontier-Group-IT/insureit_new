import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";

const dir=new URL("../../supabase/migrations/",import.meta.url);
const current="20261105120737_self_managed_claim_operations_stage_parity.sql";
const obsolete="20261105170000_self_managed_claim_operations_stage_parity.sql";

test("November 05 replay uses production-recorded version and existing function signatures",async()=>{
  const names=await readdir(dir);
  assert.ok(names.includes(current),"Missing production-recorded migration version");
  assert.ok(!names.includes(obsolete),"Unrecorded migration timestamp must not be replayed");
  const sql=await readFile(new URL(current,dir),"utf8");
  assert.match(sql,/FOREACH fn IN ARRAY ARRAY\[[\s\S]*advance_initial_documents_verified[\s\S]*complete_spot_survey[\s\S]*\]\s*LOOP/i);
  assert.match(sql,/p\.pronargs\s*=\s*CASE\s+WHEN fn IN \('advance_initial_documents_verified', 'complete_spot_survey'\) THEN 2\s+ELSE 0\s+END/i);
  assert.match(sql,/RAISE EXCEPTION 'Unexpected trigger function definition: %', fn/i,
    "Missing signatures must continue to fail closed");
  assert.match(sql,/position\(original_lookup IN body\) = 0/i,
    "Drift checks must remain intact");
  assert.match(sql,/position\(old_guard IN body\) = 0/i,
    "Authorization guard must still be checked");
  assert.match(sql,/v_operations_actor/i);
  assert.match(sql,/EXECUTE body;/i);
  assert.doesNotMatch(sql,/\b(DROP POLICY|DISABLE ROW LEVEL SECURITY|GRANT ALL)\b/i);
});
