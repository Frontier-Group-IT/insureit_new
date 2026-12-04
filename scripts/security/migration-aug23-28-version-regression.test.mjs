import test from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";

const dir=new URL("../../supabase/migrations/", import.meta.url);
const mappings=[
  ["20260823190000_accounts_billing_receivables_foundation.sql","20260823133244_accounts_billing_receivables_foundation.sql"],
  ["20260823190000_commercial_control_v2.sql","20260823125646_commercial_control_v2.sql"],
  ["20260828113000_non_motor_reporting_compatibility.sql","20260828060445_non_motor_reporting_compatibility.sql"],
  ["20260828113000_partner_app_policy_scope.sql","20260828060808_partner_app_policy_scope.sql"],
];

test("Aug 23 and Aug 28 migrations align with recorded production timestamps",async()=>{
  const names=await readdir(dir);
  for(const [oldName,newName] of mappings){
    assert.ok(!names.includes(oldName),"Old duplicate still present: "+oldName);
    assert.ok(names.includes(newName),"Recorded production version absent: "+newName);
    const sql=await readFile(new URL(newName,dir),"utf8");
    assert.ok(sql.trim().length>100,"Expected complete migration body: "+newName);
  }
  const ids=mappings.map(([,filename])=>filename.split("_")[0]);
  assert.equal(new Set(ids).size,4);
  assert.ok(ids[1]<ids[0],"Production records commercial control before accounts foundation");
  assert.ok(ids[2]<ids[3],"Production records non-motor reporting before partner scope");
  const versionFiles=new Map();
  for(const filename of names.filter(x=>x.endsWith(".sql") && /^202608(23|28)/.test(x))){
    const version=filename.split("_")[0];
    const grouped=versionFiles.get(version)??[];
    grouped.push(filename);
    versionFiles.set(version,grouped);
  }
  const duplicate=[...versionFiles].filter(([,files])=>files.length>1);
  assert.deepEqual(duplicate,[],"Aug 23 and Aug 28 migration timestamps must be unique");
});
