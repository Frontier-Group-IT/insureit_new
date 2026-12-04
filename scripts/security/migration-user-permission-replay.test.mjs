import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const filename = new URL("../../supabase/migrations/20260924185500_varun_vehicle_transfer_permission.sql", import.meta.url);

test("specific employee vehicle override preserves restricted production behavior", async()=>{
  const sql=await readFile(filename,"utf8");
  assert.match(sql,/insert into public\.employee_permission_overrides\s*\(/i);
  assert.match(sql,/on conflict \(profile_id, capability\)\s*do update/i);
  assert.match(sql,/capability\s*=\s*'view_vehicles'/i);
  assert.match(sql,/scope_type\s*=\s*'organization'/i);
  assert.match(sql,/raise exception 'Varun Sabharwal vehicle permission override was not created.'/i);
  assert.doesNotMatch(sql,/\bGRANT\s+ALL\s+ON\b/i);
});

test("clean empty database bypasses only the data-dependent assertion",async()=>{
  const sql=await readFile(filename,"utf8");
  assert.match(sql,/if exists\s*\(\s*select 1 from public\.profiles\s*\)\s*and not exists\s*\(\s*select 1\s*from public\.employee_permission_overrides epo/i);
  assert.match(sql,/where lower\(coalesce\(p\.email,\s*''\)\)\s*=\s*'varun\.sabharwal@insureit\.in'/i);
  assert.match(sql,/and epo\.access_level in \('edit', 'approve'\)/i);
  assert.match(sql,/and epo\.scope_type\s*=\s*'organization'/i);
  assert.match(sql,/and \(epo\.expires_at is null or epo\.expires_at > now\(\)\)/i);
});


test("PL/pgSQL anonymous block delimiters remain valid",async()=>{
  const sql=await readFile(filename,"utf8");
  assert.match(sql,/\bdo \$\$\s*begin/i,"Expected DO $$ opening delimiter");
  assert.match(sql,/\bend\s*\$\$;/i,"Expected matching END $$ terminator");
  assert.doesNotMatch(sql,/\bdo \$(?!\$)/i,"Single dollar is not valid PL/pgSQL quoting");
});
