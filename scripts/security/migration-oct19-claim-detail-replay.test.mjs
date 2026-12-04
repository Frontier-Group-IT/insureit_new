import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
const dir=new URL("../../supabase/migrations/",import.meta.url);

test("October 19 claim-detail migration has production identity and valid SQL terminators",async()=>{
  const files=await readdir(dir);
  const oldName="20261019173000_partner_claim_detail_internal_policy_precedence.sql";
  const restored="20261019125612_partner_claim_detail_internal_policy_precedence.sql";
  assert.ok(!files.includes(oldName),"Unrecorded historical timestamp should be retired");
  assert.ok(files.includes(restored),"Production-recorded migration version is required");
  const sql=await readFile(new URL(restored,dir),"utf8");
  assert.match(sql,/^begin;\s*create or replace function public\.partner_app_claim_detail\(/im);
  assert.match(sql,/as \$function\$/i);
  assert.match(sql,/\bend;\s*\$function\$;\s*commit;\s*$/i,
    "CREATE FUNCTION dollar string must close with a semicolon before COMMIT");
  assert.match(sql,/public\.partner_app_claim_in_scope\(p_claim_id\)/i,
    "Keep existing claim-scoped authorization check");
  assert.match(sql,/coalesce\(p\.policy_no,\s*ep\.policy_no\)/i,
    "Keep internal policy precedence");
  assert.ok(restored<"20261019170000_claims_head_organization_claim_updates.sql",
    "Production-recorded claim detail migration precedes claims-head changes");
});
