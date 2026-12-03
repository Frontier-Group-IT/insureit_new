/**
 * Agent C — isolated source-evidence admission candidate.
 * NOT wired to the active n8n workflow, worker, or booking engine.
 * Inputs must originate from current-PDF extraction + an independently validated
 * document identity. No filename/queue label/previous OCR can establish evidence.
 */
export const CASES = Object.freeze({
  "PIR-261202-41FF80": "non_motor",
  "PIR-261202-9A7F7D": "non_motor",
  "PIR-261202-26A988": "non_motor",
  "PIR-261202-D95E82": "motor",
  "PIR-261202-C18AE5": "motor",
});
const present = (s) => typeof s === "string" && !!s.trim();
const date = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  !Number.isNaN(Date.parse(s + "T00:00:00Z")) &&
  new Date(s + "T00:00:00Z").toISOString().slice(0,10) === s;
const cents = (v) => typeof v === "number" && Number.isInteger(v) && v >= 0;
const fail = (reason, layout = null) => ({ eligible: false, route: "manual_review", layout, reason });

/**
 * Evidence is not accepted from old OCR, parsed filenames or database status.
 * sourceVerified means a separate verifier checked the CURRENT original PDF
 * byte identity, current document_id/fingerprint and cryptographic PDF provenance
 * according to the applicable insurer/date rule. This module cannot verify CMS.
 */
export function assessAgentCCandidate(intakeNumber, evidence) {
  const expected = CASES[intakeNumber];
  if (!expected) return fail("not_agent_c_intake");
  if (!evidence || !evidence.sourceVerified || !evidence.currentDocumentMatched ||
      !present(evidence.documentId) || !present(evidence.fingerprint))
    return fail("original_pdf_evidence_not_verified");
  if (evidence.businessLine !== expected) return fail("business_line_mismatch");
  const text = evidence.nativeText;
  if (!present(text)) return fail("current_pdf_text_missing");
  let layout = null;
  if (/THE ORIENTAL INSURANCE COMPANY LIMITED/i.test(text.slice(0,2500)) &&
      /MISCEL?LANEOUS CLASS D VEHICLES PACKAGE POLICY/i.test(text.slice(0,7000)) &&
      /MOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE/i.test(text.slice(0,10000)))
    layout = "oriental_misc_class_d_package";
  if (/THE ORIENTAL INSURANCE COMPANY LIMITED/i.test(text.slice(0,2500)) &&
      /ORIENTAL BHARAT SOOKSHMA UDYAM SURAKSHA/i.test(text.slice(0,7000)) &&
      /LOCATION OF THE RISK/i.test(text.slice(0,20000)))
    layout = "oriental_bharat_sookshma_property";
  if (!layout) return fail("new_layout_not_source_trained");
  if (layout === "oriental_misc_class_d_package" && expected !== "motor")
    return fail("motor_document_in_non_motor_intake", layout);
  if (layout === "oriental_bharat_sookshma_property" && expected !== "non_motor")
    return fail("non_motor_document_in_motor_intake", layout);
  const f = evidence.fields;
  if (!f || ![f.insurer, f.product, f.policyNumber, f.insuredName].every(present) ||
      !date(f.issuanceDate) || !date(f.startDate) || !date(f.endDate) ||
      f.endDate < f.startDate)
    return fail("source_verified_identity_or_dates_missing", layout);
  if (!/ORIENTAL/i.test(f.insurer)) return fail("insurer_mismatch", layout);
  if (layout === "oriental_misc_class_d_package" &&
      !/MISCEL?LANEOUS CLASS D/i.test(f.product))
    return fail("product_mismatch", layout);
  if (layout === "oriental_bharat_sookshma_property" &&
      !/BHARAT SOOKSHMA UDYAM SURAKSHA/i.test(f.product))
    return fail("product_mismatch", layout);
  const p = f.premium;
  if (!p || ![p.netPaise,p.taxPaise,p.grossPaise].every(cents) ||
      p.netPaise + p.taxPaise !== p.grossPaise)
    return fail("premium_components_not_reconciled", layout);
  if (!cents(f.sumInsuredPaise) || f.sumInsuredPaise === 0)
    return fail("sum_insured_not_verified", layout);
  if (layout === "oriental_misc_class_d_package" &&
      ![f.registrationOrChassis,f.engineNumber,f.vehicleClass].every(present))
    return fail("motor_vehicle_identity_missing", layout);
  if (layout === "oriental_bharat_sookshma_property" &&
      ![f.riskLocation,f.riskDescription].every(present))
    return fail("non_motor_risk_missing", layout);
  // This is readiness for an isolated candidate handoff only; NEVER booking.
  return {
    eligible: true, layout, route: expected === "motor"
      ? "proposed_motor_verified_handoff"
      : "proposed_non_motor_verified_handoff",
    reason: "requires_coordinator_canonical_integration",
    autoBookAllowed: false,
  };
}
