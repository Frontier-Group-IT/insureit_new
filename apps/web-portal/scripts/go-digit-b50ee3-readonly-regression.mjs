import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const sql=readFileSync(new URL("../../../infra/sql/diagnose_go_digit_b50ee3_readonly.sql",import.meta.url),"utf8");
const uncommented=sql.replace(/--[^\n]*$/gm,"").toLowerCase();
for(const forbidden of [/\binsert\s+into\b/,/\bupdate\s+(?:public\.)?/,/\bdelete\s+from\b/,/\btruncate\b/,/\bdrop\s+/,/\bcreate\s+/,/\balter\s+/,/\bperform\b/,/\bcall\s+/,/\brpc\s*\(/])
  assert.equal(forbidden.test(uncommented),false,"Read-only audit must never mutate policy state");
for(const required of [
 "PIR-261210-B50EE3","policy_intake_ai_auto_booking_attempts",
 "policy_intake_ai_processing_queue","policy_intake_onboarding_drafts",
 "policy_intake_documents","policy_endorsement_numbers","policy_documents",
 "policy_intake_ai_reconciled_recovery_attempts","policy_intake_ai_auto_booking_recovery_attempts",
 "policy_intake_ai_canonical_recovery_attempts","policy_intake_ai_stranded_claim_recovery",
 "state='review_required'","booking_failure='extraction_review'",
 "parser_id='go_digit_jcb_new_unregistered_native_pdf'",
 "cardinality(s.exception_codes)=0","pd.id=s.document_id",
 "normalized_number","normalized_chassis","active_single_rm_source",
 "signed_pdf_bytes_still_require_authorized_reverification",
 "false AS authorize_policy_booking_from_this_report",
])assert.ok(sql.includes(required),"Missing strict preflight: "+required);
assert.equal((sql.match(/\bWITH\s+target\s+AS\b/g)||[]).length,1);
console.log("Go Digit B50EE3 preflight is read-only, exact-intake, signed-source fail-closed: PASS");