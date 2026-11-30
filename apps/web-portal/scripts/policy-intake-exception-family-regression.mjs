import assert from "node:assert/strict";
import test from "node:test";
import { validateN8nPolicyIntakeResponse } from "../lib/policy-intake-n8n-validation.ts";

const ids = {
  intakeId: "00000000-0000-4000-8000-000000000001",
  documentId: "00000000-0000-4000-8000-000000000002",
  requestId: "00000000-0000-4000-8000-000000000003",
};
const rejected = (changes = {}) => ({
  contract_version: "1",
  intake_id: ids.intakeId,
  document_id: ids.documentId,
  request_id: ids.requestId,
  ok: false,
  validation_passed: false,
  review_required: true,
  auto_finalize_allowed: false,
  extraction_method: "native_pdf_text",
  checks: {},
  fields: [],
  warnings: [],
  ...changes,
});

test("untrained insurer layouts remain explicit unsupported, never verified", () => {
  for (const parser_id of ["icici_policy_unrecognized_native_pdf", "non_tata_unrecognized_native_pdf"]) {
    assert.throws(
      () => validateN8nPolicyIntakeResponse(rejected({ parser_id }), ids),
      /n8n_untrained_layout/,
    );
  }
});

test("commercial parser cannot silently pass through ICICI validation", () => {
  for (const parser_id of ["go_digit_cv_native_pdf", "new_india_cv_native_pdf", "iffco_tokio_cv_native_pdf"]) {
    assert.throws(
      () => validateN8nPolicyIntakeResponse(rejected({ parser_id }), ids),
      /n8n_commercial_classifier_missed_layout/,
    );
  }
});

test("Shriram N.A. with placeholder check names fails strict source contract", () => {
  const checkNames = [
    "printed_issuance_date_verified", "original_issue_source_non_blank",
    ...Array.from({length: 16}, (_, i) => "independent_check_" + i),
  ];
  const checks = Object.fromEntries(checkNames.map(k => [k, ![
    "printed_issuance_date_verified", "original_issue_source_non_blank",
  ].includes(k)]));
  const response = rejected({
    parser_id: "shriram_private_car_package_review_native_pdf",
    parser_version: "source-review-1",
    error_code: "source_issuance_date_unverified",
    checks,
    fields: [
      { key: "insurer_name", value: "Shriram General Insurance Company Limited" },
      { key: "policy_product", value: "Private Car Package" },
    ],
  });
  assert.throws(() => validateN8nPolicyIntakeResponse(response, ids), /n8n_shriram_source_contract_invalid/);
  // No unverified issuance date may be introduced to clear this exception.
  const invented = structuredClone(response);
  invented.fields.push({key:"policy_issuance_date",value:"2026-11-25"});
  assert.throws(() => validateN8nPolicyIntakeResponse(invented, ids), /n8n_shriram_source_contract_invalid/);
});

test("even correct-looking insurer error response cannot cross intake/document identity", () => {
  const response = rejected({
    parser_id: "non_tata_unrecognized_native_pdf",
    document_id: "00000000-0000-4000-8000-000000000009",
  });
  assert.throws(() => validateN8nPolicyIntakeResponse(response, ids), /n8n_request_identity_mismatch/);
});

test("review-only flags cannot silently authorize auto-finalization", () => {
  const response = rejected({
    parser_id: "non_tata_unrecognized_native_pdf",
    auto_finalize_allowed: true,
  });
  assert.throws(() => validateN8nPolicyIntakeResponse(response, ids), /n8n_review_required/);
});

test("Shriram distinct printed issue and conflicting issue error codes remain review-only", () => {
  const fields = [
    { key: "insurer_name", value: "Shriram General Insurance Company Limited" },
    { key: "policy_product", value: "Private Car Package" },
  ];
  const checks = Object.fromEntries(Array.from({length:16},(_,i)=>["independent_check_"+i,true]));
  for (const [reason, code, issueExists] of [
    ["source_issuance_date_conflict","n8n_shriram_issuance_date_conflict",false],
    ["source_review_required","n8n_shriram_source_review_required",true],
  ]) {
    const response = rejected({
      parser_id:"shriram_private_car_package_review_native_pdf",
      parser_version:"source-review-1",
      error_code:reason,
      checks:{
        ...checks,
        printed_issuance_date_verified:issueExists,
        original_issue_source_non_blank:issueExists,
      },
      fields:issueExists?[...fields,{key:"policy_issuance_date",value:"2026-11-28"}]:fields,
      issuance_verified:issueExists,
      issue_source:issueExists?"printed_policy_issue_date":null,
    });
    assert.throws(()=>validateN8nPolicyIntakeResponse(response, ids),new RegExp(code));
    assert.throws(()=>validateN8nPolicyIntakeResponse({...response,auto_finalize_allowed:true},ids),/n8n_review_required/);
  }
});

test("Shriram error classification cannot bypass wrong identity or missing evidence",()=>{
  const response=rejected({
    parser_id:"shriram_private_car_package_review_native_pdf",
    parser_version:"source-review-1",error_code:"source_review_required",
    checks:Object.fromEntries(Array.from({length:18},(_,i)=>["key_"+i,true])),
    fields:[
      {key:"insurer_name",value:"Shriram General Insurance Company Limited"},
      {key:"policy_product",value:"Private Car Package"},
    ],
    issuance_verified:true,issue_source:"printed_policy_issue_date",
  });
  assert.throws(()=>validateN8nPolicyIntakeResponse(response,ids),/n8n_review_required/);
  assert.throws(()=>validateN8nPolicyIntakeResponse({...response,document_id:"00000000-0000-4000-8000-000000000099"},ids),/n8n_request_identity_mismatch/);
});
