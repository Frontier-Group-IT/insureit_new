import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
const dir=new URL("../../supabase/migrations/", import.meta.url);

test("partner claim-source migration version matches existing production history",async()=>{
  const all=await readdir(dir);
  const former="20260919103000_partner_claim_source_classification.sql";
  const restored="20260919051359_partner_claim_source_classification.sql";
  const separate="20260919103000_fix_external_claim_takeover_snapshot_trigger.sql";
  assert.ok(!all.includes(former),"Duplicate claim-source migration version remains");
  assert.ok(all.includes(restored),"Production-recorded claim-source version missing");
  assert.ok(all.includes(separate),"External-claim takeover migration must be preserved");
  const content=await readFile(new URL(restored,dir),"utf8");
  assert.match(content,/create function public\.partner_app_list_claims\s*\(/i);
  assert.ok(restored<separate,"Restore production migration ordering");
  const versions=new Map();
  for(const filename of all.filter(x=>x.startsWith("20260919")&&x.endsWith(".sql"))){
    const version=filename.split("_")[0];
    versions.set(version,(versions.get(version)??0)+1);
  }
  assert.ok([...versions.values()].every(count=>count===1),"September 19 version collision remains");
});
