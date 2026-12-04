import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const dir = new URL("../../supabase/migrations/", import.meta.url);
const previous = readFileSync(new URL("202607290007_sync_partner_register.sql", dir), "utf8");
const candidate = readFileSync(new URL("202607290009_fix_partner_register_iib_status.sql", dir), "utf8");
const followup = readFileSync(new URL("202607290010_reuse_existing_intermediary_for_partner.sql", dir), "utf8");

assert.match(previous, /create or replace function public\.sync_partner_intermediary\(p_application_id uuid\)\s*returns void/i,
  "The replay fix must be tested against the original void-returning function");
const drop = /\bdrop function if exists public\.sync_partner_intermediary\(uuid\);/i.exec(candidate);
const create = /create or replace function public\.sync_partner_intermediary\(p_application_id uuid\)\s*returns uuid/i.exec(candidate);
assert.ok(drop && create, "Migration must explicitly replace the old function and create its new signature");
assert.ok(drop.index < create.index, "DROP must happen before changed-return-type CREATE");
assert.match(candidate, /^begin;\s*--/i, "Migration must remain transactional");
assert.match(candidate, /commit;\s*$/i, "Migration must commit after replacing the function");
assert.doesNotMatch(candidate, /\bdrop function\b[^;]*\bcascade\b/i,
  "Do not use CASCADE to hide dependencies");
assert.match(candidate, /revoke all on function public\.sync_partner_intermediary\(uuid\) from public;/i,
  "Executable function must retain the restrictive grant");
assert.match(candidate, /grant execute on function public\.sync_partner_intermediary\(uuid\) to service_role;/i,
  "Retain required backend service execution");
assert.match(followup, /create or replace function public\.sync_partner_intermediary\(p_application_id uuid\)\s*returns uuid/i,
  "Next migration must expect the newly created function return type");

console.log("Historical partner sync return-type replay safety contract passed.");
