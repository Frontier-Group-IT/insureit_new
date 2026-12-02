import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const sql=readFileSync(new URL("../native-learning-private-schema.draft.sql",import.meta.url),"utf8");
const names=[
 "review_authorizations","rule_families","rule_versions","evidence_cases","rule_case_links",
 "regression_runs","review_decisions","activation_events","shadow_aggregates"
];
assert.match(sql,/REVIEW-ONLY SCHEMA DRAFT/);
assert.equal(sql.includes("supabase/migrations"),true,"draft must warn it is not migration");
assert.match(sql,/create schema if not exists policy_learning_private;/i);
assert.match(sql,/begin;[\s\S]*commit;/i);
for(const name of names) {
 assert.match(sql,new RegExp("create table if not exists policy_learning_private\\."+name+"\\s*\\(","i"),name);
 assert.match(sql,new RegExp("alter table policy_learning_private\\."+name+" enable row level security;","i"),name);
 assert.match(sql,new RegExp("alter table policy_learning_private\\."+name+" force row level security;","i"),name);
}
assert.match(sql,/revoke all on schema policy_learning_private from public, anon, authenticated, service_role;/i);
assert.match(sql,/revoke all on all tables in schema policy_learning_private from public, anon, authenticated, service_role;/i);
assert.match(sql,/revoke all on all sequences in schema policy_learning_private from public, anon, authenticated, service_role;/i);
assert.match(sql,/unique\s*\(\s*family_id\s*,\s*version\s*\)/i);
assert.match(sql,/unique\s*\(\s*family_id\s*,\s*content_sha256\s*\)/i);
assert.match(sql,/unique\s*\(\s*document_sha256\s*,\s*document_revision\s*,\s*native_parser_id\s*,\s*native_parser_version\s*\)/i);
assert.match(sql,/case_kind in \('positive','negative','blind_holdout'\)/i);
assert.match(sql,/reviewed_by uuid not null/i);
assert.match(sql,/raise exception 'native_learning_reviewer_not_authorized'/i);
assert.match(sql,/raise exception 'cross_insurer_or_product_evidence'/i);
assert.match(sql,/ec\.insurer_code <> expected_insurer_code/i);
assert.match(sql,/ec\.product_code <> expected_product_code/i);
assert.match(sql,/a\.active = true and a\.revoked_at is null/i);
assert.match(sql,/create function policy_learning_private\.reject_record_mutation\(\)/i);
assert.match(sql,/create function policy_learning_private\.enforce_review_approval\(\)/i);
assert.match(sql,/create function policy_learning_private\.enforce_approved_activation\(\)/i);
assert.match(sql,/security invoker/ig);
assert.equal((sql.replace(/--[^\n]*/g,"").match(/security invoker/gi)??[]).length,3);
assert.match(sql,/raise exception 'proposer_cannot_review'/i);
assert.match(sql,/raise exception 'candidate_content_hash_mismatch'/i);
assert.match(sql,/raise exception 'insufficient_distinct_source_pdf_evidence'/i);
assert.match(sql,/raise exception 'contradictory_positive_negative_pdf_evidence'/i);
assert.match(sql,/raise exception 'cannot_activate_unapproved_rule'/i);
assert.match(sql,/raise exception 'regression_case_coverage_invalid'/i);
assert.match(sql,/passed_case_keys jsonb not null/i);
assert.match(sql,/blind_holdout/i);
assert.match(sql,/create unique index policy_learning_only_one_approved_review/i);
assert.match(sql,/revoke all on all functions in schema policy_learning_private\s+from public, anon, authenticated, service_role;/i);
for(const name of ["rule_versions","evidence_cases","rule_case_links","regression_runs","review_decisions","activation_events"]) {
 assert.match(sql,new RegExp("before update or delete on policy_learning_private\\."+name,"i"));
}
assert.match(sql,/before insert on policy_learning_private\.review_decisions/i);
assert.match(sql,/before insert on policy_learning_private\.activation_events/i);
assert.match(sql,/source_identity_verified boolean not null check \(source_identity_verified\)/i);
assert.match(sql,/field_evidence_verified boolean not null check \(field_evidence_verified\)/i);
const executable=sql.replace(/--[^\n]*/g,"");
for(const unsafe of [
 /\bcreate policy\b/i,/\bgrant\s+/i,/\bsecurity definer\b/i,/\binsert\s+into\b/i,
 /\bupdate\s+policy_learning_private\b/i,/\bdelete\s+from\b/i,
 /\bdrop\s+schema\b/i,/\bdrop\s+table\b/i,/\bcreate\s+view\b/i,

]) assert.equal(unsafe.test(executable),false,unsafe.toString());
assert.equal(/(?:policy_number|insured_name|vehicle_registration|chassis_number|engine_number|customer_phone)\s+text/i.test(executable),false);
assert.equal(names.length,9);
console.log("private native-learning registry draft denial and table contracts: PASS");
