import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const sql=readFileSync("supabase/migrations/20261205003000_uiic_lpk909_exact_source_replay.sql","utf8");
test("source requeue is exactly one earlier original plus one distinct later duplicate",()=>{
 for(const s of [
  "PIR-261204-37BCA2","PIR-261204-8E819D",
  "43c8ded8-6f79-4f4d-a496-b1b0d908987b",
  "d6a3d2e4-58ed-4664-9e6a-1b18ee5d6693",
  "23fc727d-cc0f-4ce1-8e10-2aa346fda0f2",
  "70c4ecd5-9e52-40dd-b896-8455e7fa2b1e",
  "2230003126P113797727",
  "4432","4433","f60d9e41-eaeb-47db-9563-9e07bb57a504",
  "source_pdf_same_policy_and_chassis",
  "original_exception_codes",
  "original_failure_code",
  "original_parser_revision",
  "original_attempts"
 ]) assert.ok(sql.includes(s),s);
 assert.match(sql,/earlier.created_at >= later.created_at/);
 assert.match(sql,/i\.intake_number='PIR-261204-37BCA2'/);
 assert.match(sql,/i\.intake_number='PIR-261204-8E819D'/);
});
test("no booking or source mutation; only one extractor attempt is returned to pending",()=>{
 assert.match(sql,/WHERE q\.intake_id=earlier\.id AND q\.document_id=earlier\.document_id/);
 assert.match(sql,/WHERE q\.intake_id=later\.id AND q\.document_id=later\.document_id/);
 assert.match(sql,/state='pending'/);
 assert.match(sql,/state='duplicate',exception_codes=ARRAY\['duplicate_policy'\]/);
 assert.match(sql,/matched_intake_id\)\s+VALUES \(later\.id,later\.document_id/);
 assert.match(sql,/policy_no_normalized='2230003126P113797727'/);
 assert.match(sql,/original_booking_attempts|policy_intake_ai_auto_booking_attempts/);
 assert.match(sql,/policy_documents pd/);
 assert.match(sql,/policy_intake_onboarding_drafts d/);
 assert.match(sql,/FOR UPDATE OF i,q/);
 assert.match(sql,/GET DIAGNOSTICS changed=ROW_COUNT/);
 assert.match(sql,/RAISE EXCEPTION 'uiic_lpk909_first_replay_write_refused'/);
 assert.doesNotMatch(sql,/\bDELETE FROM\b|\bTRUNCATE\b|UPDATE public\.policies\b|UPDATE public\.policy_intake_requests\b/i);
});
test("original queue failure is durably audited and kept private",()=>{
 assert.match(sql,/CREATE TABLE public\.policy_intake_ai_uiic_lpk909_source_replay_audit/);
 assert.match(sql,/ENABLE ROW LEVEL SECURITY/);
 assert.match(sql,/REVOKE ALL ON public\.policy_intake_ai_uiic_lpk909_source_replay_audit FROM PUBLIC,anon,authenticated/);
 assert.match(sql,/GRANT SELECT ON public\.policy_intake_ai_uiic_lpk909_source_replay_audit TO service_role/);
 assert.match(sql,/policy_intake_ai_duplicate_match_evidence/);
});
