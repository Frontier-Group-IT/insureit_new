import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const filename = new URL("../supabase/migrations/20261204084444_vapt_policy_intake_search_path_hardening.sql", import.meta.url);
const sql = readFileSync(filename, "utf8");
const normalized = sql.replace(/--[^\n]*/g, "").replace(/\s+/g, " ").trim();

assert.match(normalized, /to_regprocedure\('public\.policy_intake_search_text\(public\.policy_intake_requests\)'\)/i);
assert.match(normalized, /ALTER FUNCTION public\.policy_intake_search_text\(public\.policy_intake_requests\) SET search_path TO pg_catalog;/i);
const alterations = normalized.match(/\bALTER FUNCTION\b/gi) ?? [];
assert.equal(alterations.length, 1, "Migration must alter exactly one function");
assert.doesNotMatch(normalized, /\b(CREATE POLICY|DROP POLICY|GRANT|REVOKE|INSERT INTO|UPDATE\s+public\.|DELETE FROM|DROP FUNCTION)\b/i);
console.log("VAPT intake search_path migration contract passed.");
