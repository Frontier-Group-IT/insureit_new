import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const dir = new URL("../../supabase/migrations/", import.meta.url);
const mappings = [
  ["202608190001_customer_creation_origin.sql","20260819052010_customer_creation_origin.sql"],
  ["202608190002_backfill_policy_onboarded_customer_origin.sql","20260819054230_backfill_policy_onboarded_customer_origin.sql"],
  ["202608190003_fix_customer_created_actor.sql","20260819061013_fix_customer_created_actor.sql"],
  ["202608190004_customer_activity_action_channel.sql","20260819063306_customer_activity_action_channel.sql"],
  ["202608190004_customer_activity_chronology.sql","20260819063951_customer_activity_chronology.sql"],
  ["202608190005_customer_activity_creation_bootstrap.sql","20260819072053_customer_activity_creation_bootstrap.sql"],
];

const files = await readdir(dir);
for (const [oldName, newName] of mappings) {
  assert.ok(!files.includes(oldName), "Old migration timestamp still present: " + oldName);
  assert.ok(files.includes(newName), "Production-matched migration missing: " + newName);
  const sql = await readFile(new URL(newName, dir), "utf8");
  assert.ok(sql.trim().length > 200, "Expected complete original migration body: " + newName);
}
const ids = mappings.map(([,name])=>name.split("_")[0]);
assert.equal(new Set(ids).size, ids.length, "Aligned versions must be distinct");
for(let i=1;i<ids.length;i++) assert.ok(ids[i]>ids[i-1], "Production migration order changed");
const first = files.filter(f=>/^20260819\d*_/.test(f)&&f.endsWith(".sql"));
const used = new Map();
for (const name of first) {
  const version=name.split("_")[0];
  const seen=used.get(version)??[];
  seen.push(name);
  used.set(version,seen);
}
assert.deepEqual([...used.entries()].filter(([,names])=>names.length>1),[],
  "August 19 migration replay still contains a duplicate version number");
console.log("August 19 production-history version alignment contract passed; SQL bodies are reviewed separately in PR diff.");
