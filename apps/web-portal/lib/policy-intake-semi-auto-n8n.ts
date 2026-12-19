import "server-only";
import type { PolicyIssuanceDateEvidence } from "@/lib/policy-issuance-signature-evidence";
import { acceptedTataAigIssuanceDate } from "@/lib/ai-policy-onboarding-eligibility";

import { createHash, randomUUID } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { createCurrentIntakePdfSignedSource } from "@/lib/policy-intake-n8n-signed-source";
import { requestN8nPolicyIntakeBySignedSource, type N8nOcrField, type N8nVerifiedPremiumBreakdown } from "@/lib/policy-intake-n8n-bridge";
import { loadPolicyIntakeDuplicateMatches } from "@/lib/policy-intake-duplicate";
import { tryReadNonTataCommercialSignedPolicy, type NonTataCommercialRead } from "@/lib/policy-nontata-commercial-n8n";
import type { N8nOcrBridgeResponse } from "@/lib/policy-intake-n8n-validation";

const BUCKET = "policy-documents";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ALLOWED_STATUSES = new Set(["processing", "ready_for_review", "in_review", "needs_attention"]);

type Intake = {
  id: string; intake_number: string; status: string; policy_type: string | null;
  ocr_status: string; ocr_fields: N8nOcrField[] | null; created_at: string;
  storage_bucket: string; storage_path: string; file_name: string; mime_type: string | null;
};
type Document = {
  id: string; storage_bucket: string; storage_path: string;
  file_name: string; mime_type: string | null;
};
type SourceSnapshot = { intake: Intake; document: Document };

export type SemiAutoN8nChangedField = {
  key: string; label: string; kind: "new" | "different";
  previousValue: string | null; extractedValue: string;
  evidence: string; page: number | null;
};
export type SemiAutoN8nPreview = {
  documentId: string;
  fingerprint: string;
  /** Legacy queue hash compatibility for IFFCO MP/NEW before internal reference retention. */
  legacyIffcoNewFingerprint?: string;
  /** Old queue hashes before certified compactor make/fuel enrichment. */
  legacyIffcoMachineFingerprint?: string;
  legacyIffcoMachineWithoutNewRefFingerprint?: string;
  /** Pre-enrichment 455-5N IFFCO queue hash, fuel missing in n8n output. */
  legacyIffcoLoaderFuelFingerprint?: string;
  legacyIffcoLoaderFuelWithoutNewRefFingerprint?: string;
  fields: N8nOcrField[];
  parserId: string;
  parserVersion: string;
  changedFieldCount: number;
  changedFields: SemiAutoN8nChangedField[];
  premium: N8nVerifiedPremiumBreakdown | null;
  /** Non-Tata only: verified printed OD/TP/net/GST/gross; not an ICICI component breakdown. */
  commercialPremium?: NonTataCommercialRead["premium"];
  /** Exact source-certified canonical split; included in the review hash. */
  candidateCanonicalPremium?: NonTataCommercialRead["candidateCanonicalPremium"];
  checksPassed: number;
  warnings: string[];
  canApply: boolean;
  issuanceEvidence?: PolicyIssuanceDateEvidence;
  /** Automatically accepted under Tata AIG signing/receipt business rule; not CMS certificate trust. */
  acceptedIssuanceDate?: string;
  savedDraftIssueDate?: { value:string; revision:number };
};
export type SemiAutoN8nResult =
  | { ok: true; preview: SemiAutoN8nPreview }
  | { ok: false; error: string; reason?: "untrained_or_unverified" | "unavailable"; diagnosticCode?: string };
export type SemiAutoN8nApplyResult = { ok: boolean; error?: string };

/**
 * Only the AI Policy Onboarding workbench switches to n8n-first review.
 * The upstream Operations/Partner upload pipelines retain their own rollout
 * flags; enabling this does not rewrite, book, or auto-extract other Intakes.
 */
export function isN8nWorkbenchPrimary(): boolean {
  return process.env.INSUREIT_N8N_WORKBENCH_PRIMARY === "true"
    && process.env.INSUREIT_N8N_OCR_MODE === "shadow";
}

export function semiAutoN8nEnabledForIntake(intakeId: string): boolean {
  const mode = process.env.INSUREIT_N8N_OCR_MODE;
  if (mode !== "shadow" && mode !== "prefer" && mode !== "required") return false;
  if (!UUID.test(intakeId)) return false;
  if (isN8nWorkbenchPrimary()) return true;
  // Deliberate read-only workbench scope: every open Motor Intake may be
  // previewed in shadow mode. The parser must still verify the actual PDF.
  // This does not enable authoritative OCR or any failed-OCR apply action.
  if (mode === "shadow" && process.env.INSUREIT_N8N_OCR_PREVIEW_ALL_MOTOR === "true") return true;
  if (mode === "required" && process.env.INSUREIT_N8N_OCR_ALL_MOTOR === "true") return true;
  const allowlist = (process.env.INSUREIT_N8N_OCR_ALLOWED_INTAKE_IDS ?? "")
    .split(",").map(value => value.trim()).filter(UUID.test.bind(UUID));
  return allowlist.includes(intakeId);
}

export function semiAutoN8nApplyEnabled(): boolean {
  return process.env.INSUREIT_N8N_OCR_MODE === "prefer"
    && process.env.INSUREIT_N8N_OCR_ALLOW_REVIEW_APPLY === "true";
}

async function currentSnapshot(id: string): Promise<SourceSnapshot | null> {
  const admin = createSupabaseAdminClient();
  const [record, copy] = await Promise.all([
    admin.from("policy_intake_requests")
      .select("id,intake_number,status,policy_type,ocr_status,ocr_fields,created_at,storage_bucket,storage_path,file_name,mime_type")
      .eq("id", id).maybeSingle<Intake>(),
    admin.from("policy_intake_documents")
      .select("id,storage_bucket,storage_path,file_name,mime_type")
      .eq("intake_id", id).eq("is_current", true).maybeSingle<Document>(),
  ]);
  if (record.error || copy.error || !record.data || !copy.data) return null;
  const intake = record.data, document = copy.data;
  if ((intake.policy_type !== null
      && !["motor", "non_motor", "life", "health"].includes(intake.policy_type))
      || !ALLOWED_STATUSES.has(intake.status)
      || intake.storage_bucket !== BUCKET || document.storage_bucket !== BUCKET
      || !intake.storage_path || intake.storage_path !== document.storage_path
      || document.mime_type !== "application/pdf" || intake.mime_type !== "application/pdf") {
    return null;
  }
  return { intake, document };
}

function fingerprint(
  id: string, documentId: string, fields: N8nOcrField[], warnings: string[],
  premium: N8nVerifiedPremiumBreakdown | null,
  issuanceEvidence?: PolicyIssuanceDateEvidence, acceptedIssuanceDate?:string|null,
  commercialPremium?: NonTataCommercialRead["premium"],
  candidateCanonicalPremium?: NonTataCommercialRead["candidateCanonicalPremium"],
): string {
  // Bind the review token to the exact signed-PDF hash, even if metadata
  // changes without altering the 18 extracted insurance fields.
  return createHash("sha256")
    .update(JSON.stringify({ intakeId: id, documentId, fields, warnings, premium,
      issuanceEvidence:issuanceEvidence?{
        documentSha256:issuanceEvidence.documentSha256,
        proposedDate:issuanceEvidence.proposedDate,
      }:null,
      acceptedIssuanceDate:acceptedIssuanceDate??null, commercialPremium:commercialPremium??null,
       candidateCanonicalPremium:candidateCanonicalPremium??null }))
    .digest("hex");
}

export async function previewSemiAutoN8nExtraction(
  id: string,
): Promise<SemiAutoN8nResult> {
  if (!semiAutoN8nEnabledForIntake(id)) {
    return { ok: false, error: "n8n processing is not enabled for this Intake." };
  }
  const snapshot = await currentSnapshot(id);
  if (!snapshot) return { ok: false, error: "The current Intake PDF is unavailable, changed or not eligible for extraction." };
  // The portal validates the current version and grants a short-lived link,
  // but never downloads or forwards the PDF bytes to n8n. n8n fetches it.
  const admin = createSupabaseAdminClient();
  let extraction: Omit<N8nOcrBridgeResponse, "premium"> & { premium: N8nVerifiedPremiumBreakdown | null };
  let commercialPremium: NonTataCommercialRead["premium"] | undefined;
  let candidateCanonicalPremium: NonTataCommercialRead["candidateCanonicalPremium"];
  try {
    const source = await createCurrentIntakePdfSignedSource(
      id, snapshot.document.id, snapshot.document.storage_path,
    );
    const requestId = randomUUID();
    const commercial = await tryReadNonTataCommercialSignedPolicy({
      intakeId: id, documentId: source.documentId, requestId, signedUrl: source.signedUrl,
    });
    if (commercial) {
      commercialPremium = commercial.premium;
      candidateCanonicalPremium = commercial.candidateCanonicalPremium;
      // Never fabricate an ICICI basic-OD/CPA breakdown for commercial policies.
      extraction = {
        ok: true, fields: commercial.fields, warnings: commercial.warnings,
        parserId: commercial.parserId, parserVersion: commercial.parserVersion,
        checksPassed: commercial.checksPassed, premium: null,
      };
    } else {
      extraction = await requestN8nPolicyIntakeBySignedSource({
        intakeId: id, documentId: source.documentId,
        requestId, signedUrl: source.signedUrl,
      });
    }
  } catch (error) {
    // A failed n8n validation is not a reason to invoke legacy Google OCR.
    // Report the unsupported/unverified layout without leaking PDF text,
    // signed URLs, customer data or raw remote errors.
    const code = error instanceof Error ? error.message : "";
    // A policy whose parser ran but failed a strict response check is not
    // necessarily a new/untrained insurer. Surface only the safe validation
    // code (never raw PDF text, signed URLs, headers, or n8n responses).
    const parserValidationCodes=new Set([
      "n8n_untrained_layout",
      "n8n_layout_untrained_liberty_two_wheeler_tp",
      "n8n_layout_untrained_oriental_two_wheeler_package",
      "n8n_layout_untrained_oriental_misc_class_d_package",
      "n8n_layout_untrained_sompo_private_car_package",
      "n8n_layout_untrained_uiic_motorcycle_liability",
      "n8n_layout_untrained_uiic_private_car_bundled",
      "n8n_layout_untrained_uiic_misc_special_package",
      "n8n_uiic_misc_fire_source_verified_preflight_required",
      "held_uiic_replacement_endorsement_requires_review",
      "held_uiic_endorsement_requires_review",
      "held_iffco_commercial_vehicle_endorsement_requires_review",
      "n8n_layout_untrained_oriental_bharat_sookshma_udyam_suraksha",
      // Tata AIG source/contract failures are validation holds, not HTTP outages.
      // Keep them out of automatic transport retries and surface their exact
      // allowlisted diagnostic without exposing source PDF data.
      "n8n_tata_aig_amount_invalid","n8n_tata_aig_receipt_date_invalid",
      "n8n_tata_aig_printed_issue_invalid","n8n_tata_aig_vehicle_or_policy_invalid",
      "n8n_tata_aig_registration_invalid","n8n_tata_aig_saod_liability_invalid",
      "n8n_tata_aig_cpa_period_invalid","n8n_tata_aig_warning_invalid",
      "n8n_review_required","n8n_shriram_issuance_not_verified","n8n_uiic_printed_zero_cubic_capacity_review","n8n_financial_validation_failed",
      // Insurer printed conflicting V-series models: deterministic source hold,
      // never retry as an unavailable n8n webhook.
      "n8n_nia_intra_source_model_variant_conflict",
      "n8n_nontata_verification_failed","n8n_nontata_financial_reconciliation_failed",
      "n8n_nontata_check_set_invalid","n8n_nontata_premium_components_invalid",
      "n8n_wrong_policy_product","n8n_required_field_missing",
      "n8n_premium_breakdown_missing","n8n_premium_reconciliation_failed",
      "n8n_coverage_dates_invalid","n8n_od_reference_missing",
      "n8n_fields_invalid","n8n_field_shape_invalid",
      "n8n_issuance_date_invalid",
      // Strict, locally generated new-insurer source-admission diagnostics.
      // A genuine 17/18 Oriental signing-date hold is NOT a webhook outage.
      "held_source_or_identity_unverified","held_exact_check_set_invalid",
      "held_required_source_field_missing","held_printed_premium_mismatch",
      "held_magma_package_or_cpa_conflict","held_magma_od_addons_ncb_unreconciled",
      "held_oriental_issuance_not_verified","held_oriental_saod_not_new_tp",
      "held_oriental_gccv_component_invalid",
      // Exact portal-owned new-product validation failures are source reviews,
      // not n8n transport outages. Keep the diagnostic machine-readable.
      "n8n_extension_uiic_bundled_source_invalid",
      "n8n_extension_uiic_tp_source_invalid",
      "n8n_extension_uiic_bundled_financial_split_invalid",
      "n8n_extension_uiic_tp_tax_or_cpa_invalid",
      "n8n_extension_identity_or_vehicle_invalid",
      "n8n_extension_invalid_date","n8n_extension_invalid_coverage",
      "n8n_extension_financial_reconciliation_failed",
      "n8n_extension_contract_invalid","n8n_extension_premium_shape_invalid",
      "n8n_extension_duplicate_field","n8n_extension_required_field_missing",
      "n8n_extension_check_set_invalid",
      "n8n_extension_field_shape_invalid",
      "n8n_nontata_identity_or_contract_invalid",
      // Exact Go Digit JCB verification failures are parser reviews, never
      // a missing/unavailable n8n webhook.
      "digit_jcb_source_contract_invalid","digit_jcb_tp_itemization_review",
      "digit_jcb_source_checks_invalid","digit_jcb_field_invalid",
      "digit_jcb_fields_ambiguous","digit_jcb_required_field_missing",
      "digit_jcb_unregistered_identity_invalid","digit_jcb_registration_ambiguous",
      "digit_jcb_dates_unverified","digit_jcb_premiums_missing",
      "digit_jcb_cpa_or_vehicle_source_unverified",
      "digit_jcb_tp_cpa_itemization_invalid","digit_jcb_printed_premium_mismatch",

    ]);
    // The two strictly validated Tata AIG third-party products return
    // n8n_tp_* errors for a parser CONTRACT mismatch. These are not a
    // webhook outage. Surface only the small, locally-owned error set.
    const tataTpContractCodes=new Set([
      "n8n_tp_contract_invalid","n8n_tp_checks_invalid","n8n_tp_warning_invalid",
      "n8n_tp_fields_invalid","n8n_tp_field_invalid","n8n_tp_required_field_missing",
      "n8n_tp_policy_or_vehicle_invalid","n8n_tp_registration_invalid",
      "n8n_tp_coverage_invalid","n8n_tp_cpa_period_invalid","n8n_tp_premium_shape_invalid",
      "n8n_tp_premium_invalid","n8n_tp_receipt_date_invalid",
      "n8n_tp_premium_reconciliation_failed",
    ]);
    if(parserValidationCodes.has(code)
      || tataTpContractCodes.has(code)
      || code==="n8n_request_identity_mismatch"
      || /^n8n_failed_checks__(?:[a-z0-9_]{1,65})(?:__[a-z0-9_]{1,65})*$/.test(code)
      || code==="n8n_commercial_classifier_missed_layout") {
      console.error("[ai-policy] rejected n8n validation",{code});
      return { ok: false, reason: "untrained_or_unverified",
        diagnosticCode:code,
        error:code==="n8n_untrained_layout"
          ? "A new insurer or policy-product layout has no trained parser. The intake has been grouped for parser training; repeated retries of this PDF will not change the result."
          : code==="n8n_layout_untrained_liberty_two_wheeler_tp"
          ? "Liberty General Two-Wheeler Liability Only policy detected. The Liberty TP/CPA parser is not trained; do not route to ICICI or retry the same version."
          : code==="n8n_layout_untrained_sompo_private_car_package"
          ? "SOMPO General Insurance Motor Private Car Package policy identified from the issuing insurer and its printed product schedule. A dedicated SOMPO original-PDF parser is not yet certified; do not misroute the current policy to ICICI or to the historical insurer mentioned elsewhere in the PDF."
          : code==="n8n_layout_untrained_oriental_two_wheeler_package"
          ? "Oriental Motorised Two-Wheeler Package policy detected. The commercial GCCV parser is the wrong product family; this requires a dedicated two-wheeler OD/TP/CPA parser."
          : code==="n8n_layout_untrained_uiic_motorcycle_liability"
          ? "United India Motorcycle/Scooter Liability Only is not a GCV policy. Train the source-certified two-wheeler third-party/CPA parser before auto onboarding."
          : code==="n8n_layout_untrained_uiic_private_car_bundled"
          ? "United India Private Car 1-year Own Damage plus 3-year Liability bundle needs its dedicated OD/TP coverage parser; the GCV rules are not applicable."
          : code==="n8n_uiic_misc_fire_source_verified_preflight_required"
          ? "United India Fire Brigade original policy passed all 19 independent source checks, but canonical customer identity, duplicate, ownership and booking preflight are still required. This is not an ordinary GCV or a completed booking. Do not force-save or retry without the authorized admission path."
          : code==="n8n_layout_untrained_uiic_misc_special_package"
          ? "United India Miscellaneous and Special Type of Vehicles Package is a different motor product from GCV. A dedicated verified vehicle, own-damage, third-party, owner-driver PA and tax parser is required before automatic onboarding."
          : code==="held_uiic_replacement_endorsement_requires_review"
          ? "United India vehicle-replacement endorsement detected. Validate the existing policy, old/new vehicle ownership, and current certificate before any canonical booking; do not create a second fresh policy."
          : code==="held_uiic_endorsement_requires_review"
          ? "United India endorsement schedule detected before the original certificate. This is an amendment to an existing policy, not a second policy to auto-book. Reconcile the original policy, amended fields and effective date."
          : code==="held_iffco_commercial_vehicle_endorsement_requires_review"
          ? "IFFCO Tokio Commercial Vehicle endorsement detected. Match the amendment with the existing canonical policy, insured vehicle and ownership before any update; do not book a second standalone policy."
          : code==="n8n_uiic_printed_zero_cubic_capacity_review"
          ? "United India GCV policy prints 0cc for engine capacity. This is a source-verification exception, not an n8n outage. Obtain the insurer-corrected certificate or other accepted insurer evidence; do not substitute GVW or auto-book."
          : code==="digit_jcb_tp_itemization_review"
          ? "Go Digit NEW JCB PDF was read successfully, but its third-party premium breakup did not satisfy the source evidence checks (tp_itemization). Confirm the printed basic TP, owner-driver PA and paid-driver charge rows; no policy was booked."
          : code.startsWith("digit_jcb_")
          ? "Go Digit NEW JCB PDF was read, but its source verification rejected the policy ("+code+"). This is not an n8n connectivity failure; no policy was booked."
          : code==="n8n_shriram_issuance_not_verified"
          ? "Shriram PDF does not establish an independently verified issuance date. Obtain the signed original or insurer-issued date confirmation before automatic booking; do not substitute policy start date."
          : code.startsWith("n8n_failed_checks__")
          ? "n8n rejected the PDF. Failed checks: "+code.slice("n8n_failed_checks__".length).split("__").join(", ")+". No booking or OCR replacement occurred."
          : code==="n8n_nia_intra_source_model_variant_conflict"
          ? "The original New India PDF prints a different model than its variant. Request an insurer-corrected policy or trusted RC identification; automatic booking is paused without retry."
          : code==="n8n_commercial_classifier_missed_layout"
            ? "The n8n commercial parser responded, but the website did not recognize its commercial layout before applying ICICI validation. Check the commercial PDF classifier."
            : "The n8n parser response failed strict verification ("+code+"). Review the parser evidence; no OCR replacement or booking occurred." };
    }
    // Only known, safe error codes are exposed. Never show signed URLs,
    // response bodies or private PDF content in an operator-facing error.
    const problem =
      ["n8n_current_pdf_not_eligible", "n8n_current_document_unavailable",
       "n8n_pdf_reference_invalid", "n8n_pdf_download_authorization_failed",
       "n8n_signed_pdf_origin_invalid", "n8n_signed_source_invalid"].includes(code)
        ? "The current private PDF reference or signed access could not be validated. Check the linked document in Policy Intake."
      : ["n8n_bridge_not_configured", "n8n_webhook_url_not_allowed"].includes(code)
        ? "The portal's n8n bridge configuration is unavailable or invalid. Contact the portal administrator."
      : code === "n8n_bridge_http_failure_401" || code === "n8n_bridge_http_failure_403"
        ? "n8n rejected the portal webhook credentials (HTTP " + code.slice(-3) + "). The n8n Header Auth credential and portal connection must be reconciled by an administrator."
      : code === "n8n_bridge_http_failure_404" || code === "n8n_bridge_http_failure_405"
        ? "n8n did not recognize the configured production webhook (HTTP " + code.slice(-3) + "). Verify the workflow is active and the POST webhook path is published."
      : code === "n8n_bridge_http_failure_429"
        ? "n8n is rate-limiting incoming requests (HTTP 429). Stop bulk conversion and verify n8n capacity before explicitly retrying."
      : ["n8n_bridge_http_failure_500","n8n_bridge_http_failure_502",
         "n8n_bridge_http_failure_503","n8n_bridge_http_failure_504"].includes(code)
        ? "The n8n service or workflow failed (HTTP " + code.slice(-3) + "). Stop bulk conversion and inspect workflow health before retrying."
      : code.startsWith("n8n_bridge_http_failure_")
        ? "The n8n webhook returned HTTP " + code.slice(-3) + ". Stop the batch and inspect the production n8n connection before retrying."
      : code === "n8n_bridge_http_failure"
        ? "The n8n webhook returned an unsuccessful response. Check workflow availability before retrying."
      : code === "n8n_issuance_date_invalid"
        ? "The n8n response contained an invalid policy issuance date. Review the parser's printed-date extraction."
      : code === "AbortError" || (error instanceof Error && error.name === "AbortError")
        ? "The n8n PDF processing request timed out. The saved OCR is still available below."
        : "n8n could not complete the current PDF re-extraction or response validation. Check the n8n workflow logs.";
    console.error("[ai-policy] n8n re-extraction failed", {code: code.slice(0,80) || "unknown"});
    // Preserve only exact known transport codes for the Motor queue's
    // allowlisted diagnostic. A generic n8n_unavailable conceals 530 origin
    // errors and makes a healthy workflow look like a parser failure.
    const bridgeCode=/^n8n_(?:bridge_http_failure_(?:401|403|404|405|408|429|500|502|503|504|530)|nontata_http_530)$/.test(code)
      ? code : undefined;
    return { ok: false, reason: "unavailable",
      diagnosticCode:bridgeCode,
      error: problem + " No old OCR fallback, Intake update or booking was performed." };
  }
  // The only currently validated n8n parser is for Motor ICICI 3005.
  // A mismatched, explicitly Non-Motor/Life/Health Intake must never be
  // represented as a verified business-line extraction, even if its PDF
  // coincidentally contains similar identifiers.
  if (snapshot.intake.policy_type !== null && snapshot.intake.policy_type !== "motor") {
    return { ok: false, reason: "untrained_or_unverified",
      error: "This Intake belongs to an untrained policy category. n8n has retrieved the private PDF, but a policy-type-specific parser is required before its fields can be accepted. No Google OCR fallback or booking was performed." };
  }
  const current = await currentSnapshot(id);
  if (!current || current.document.id !== snapshot.document.id
      || current.intake.storage_path !== snapshot.intake.storage_path
      || current.intake.status !== snapshot.intake.status
      || current.intake.ocr_status !== snapshot.intake.ocr_status
      || JSON.stringify(current.intake.ocr_fields ?? []) !== JSON.stringify(snapshot.intake.ocr_fields ?? [])) {
    return { ok: false, error: "The Intake, OCR output or its current document changed during extraction. Refresh and retry." };
  }
  const existing = new Map((snapshot.intake.ocr_fields ?? []).map(field => [field.key, field.value]));
  // The previous UI reported only a number. Return the exact differences,
  // including the old value, to the *same authorized* reviewer for comparison.
  // This does not persist either extraction or modify canonical OCR fields.
  const changedFields: SemiAutoN8nChangedField[] = extraction.fields.flatMap(field => {
    const previous = existing.get(field.key);
    if (previous === field.value) return [];
    return [{
      key: field.key, label: field.label,
      kind: previous === undefined ? "new" as const : "different" as const,
      previousValue: previous ?? null, extractedValue: field.value,
      evidence: field.evidence, page: field.page,
    }];
  });
  const changedFieldCount = changedFields.length;
  const acceptedIssuanceDate=acceptedTataAigIssuanceDate({
    parserId:extraction.parserId,checksPassed:extraction.checksPassed,
    warnings:extraction.warnings,fields:extraction.fields,
    issuanceEvidence:extraction.issuanceEvidence,
  });
  // An accepted date should not keep the old "date unverified" informational
  // warning in the operator-facing preview. Keep all unrelated review notes.
  const visibleWarnings=acceptedIssuanceDate
    ? extraction.warnings.filter(warning=>warning!=="tata_aig_issuance_date_unverified"
       && warning!=="tata_aig_signature_date_not_in_native_text")
    : extraction.warnings;
  let canApply = !commercialPremium && current.intake.policy_type === "motor"
    && !isN8nWorkbenchPrimary()
    && extraction.warnings.length === 0 && semiAutoN8nApplyEnabled()
    && current.intake.status === "processing"
    && current.intake.ocr_status === "failed"
    && (current.intake.ocr_fields ?? []).length === 0;
  if (canApply) {
    const savedDraft = await admin.from("policy_intake_onboarding_drafts")
      .select("intake_id").eq("intake_id", id).limit(1);
    canApply = !savedDraft.error && (savedDraft.data?.length ?? 0) === 0;
  }
  // Existing manual issue dates must be displayed, not silently overwritten.
  const {data:reviewDraft}=await admin.from("policy_intake_onboarding_drafts")
    .select("draft_payload,revision").eq("intake_id",id)
    .maybeSingle<{draft_payload:{issuanceDate?:string}|null;revision:number}>();
  return { ok: true, preview: {
    documentId: current.document.id,
    fingerprint: fingerprint(id, current.document.id, extraction.fields, visibleWarnings,
      extraction.premium, extraction.issuanceEvidence,acceptedIssuanceDate,
       commercialPremium,candidateCanonicalPremium),
    // Older versions filtered the MP/NEW internal reference from the
    // signed-output fields before hashing. Match old queue fingerprints only
    // for the exact same current document and verified IFFCO new-vehicle
    // layout; do NOT omit this source evidence from the new fingerprint.
    ...(extraction.parserId==="iffco_tokio_cv_native_pdf"
      &&extraction.fields.some(field=>field.key==="vehicle_registration_status"
        &&field.value==="registration_pending")
      &&extraction.fields.some(field=>field.key==="vehicle_registration_number"
        &&/^MP\/NEW\/\d{3,6}$/i.test(field.value))
      ?{legacyIffcoNewFingerprint:fingerprint(id,current.document.id,
          extraction.fields.filter(field=>field.key!=="vehicle_registration_number"),
          visibleWarnings,extraction.premium,extraction.issuanceEvidence,
          acceptedIssuanceDate,commercialPremium)}
      :{}),
    // Compatibility for pre-enrichment IFFCO VMT 117 LC NDD queue rows.
    // The original parser emitted Make=VMT and no fuel; derive only hashes
    // for this exact certified model-family and re-validate current PDF
    // before any policy registration. Do not update the queue/draft here.
    ...(extraction.parserId==="iffco_tokio_cv_native_pdf"
      &&extraction.fields.some(field=>field.key==="vehicle_model"
        &&/^VMT?\s*117\s+LC\s+NDD\s+COMPACTOR$/i.test(field.value))
      &&extraction.fields.some(field=>field.key==="vehicle_make"
        &&field.value==="JCB"
        &&field.evidence.startsWith("Manufacturer-model JCB VM117 NDD specification"))
      ?(()=>{
        const oldFields=extraction.fields
          .filter(field=>field.key!=="vehicle_fuel_type")
          .map(field=>field.key==="vehicle_make"
            ?{...field,value:"VMT",evidence:"Native PDF policy schedule"}:field);
        return {
          legacyIffcoMachineFingerprint:fingerprint(id,current.document.id,
            oldFields,visibleWarnings,extraction.premium,extraction.issuanceEvidence,
            acceptedIssuanceDate,commercialPremium),
          legacyIffcoMachineWithoutNewRefFingerprint:fingerprint(id,current.document.id,
            oldFields.filter(field=>field.key!=="vehicle_registration_number"),
            visibleWarnings,extraction.premium,extraction.issuanceEvidence,
            acceptedIssuanceDate,commercialPremium),
        };
      })():{}),
    // Prior IFFCO 455-5N loader PDFs were stored with no fuel field.
    // Accept only a matched *current* PDF and exact certified model to
    // reverify an old booking-review hold without requiring a new queue job.
    ...(extraction.parserId==="iffco_tokio_cv_native_pdf"
      &&extraction.fields.some(field=>field.key==="vehicle_model"
        &&/^JCB\s+455[- ]5N\s+(?:WHEEL\s+)?LOADER$/i.test(field.value))
      &&extraction.fields.some(field=>field.key==="vehicle_make"&&field.value==="JCB")
      &&extraction.fields.some(field=>field.key==="vehicle_fuel_type"
        &&field.value==="Diesel"
        &&field.evidence.startsWith("Manufacturer-model Diesel specification (JCB 455-5N wheel loader)"))
      ?(()=>{
        const oldFields=extraction.fields.filter(field=>field.key!=="vehicle_fuel_type");
        return{
          legacyIffcoLoaderFuelFingerprint:fingerprint(id,current.document.id,
            oldFields,visibleWarnings,extraction.premium,extraction.issuanceEvidence,
            acceptedIssuanceDate,commercialPremium),
          legacyIffcoLoaderFuelWithoutNewRefFingerprint:fingerprint(id,current.document.id,
            oldFields.filter(field=>field.key!=="vehicle_registration_number"),
            visibleWarnings,extraction.premium,extraction.issuanceEvidence,
            acceptedIssuanceDate,commercialPremium),
        };
      })():{}),
    fields: extraction.fields,
    parserId: extraction.parserId,
    parserVersion: extraction.parserVersion,
    changedFieldCount,
    changedFields,
    premium: extraction.premium,
    ...(commercialPremium ? {commercialPremium} : {}),
    ...(candidateCanonicalPremium?{candidateCanonicalPremium}:{}),
    checksPassed: extraction.checksPassed,
    warnings: visibleWarnings,
    ...(extraction.issuanceEvidence?{issuanceEvidence:extraction.issuanceEvidence}:{}),
    ...(acceptedIssuanceDate?{acceptedIssuanceDate}:{}),
    ...(reviewDraft && typeof reviewDraft.draft_payload?.issuanceDate==="string"
      ? {savedDraftIssueDate:{value:reviewDraft.draft_payload.issuanceDate,revision:reviewDraft.revision}}:{}),
    canApply,
  } };
}

/**
 * Explicit operator-confirmed action. Never trusts client-supplied OCR fields,
 * re-extracts against the current private copy and compares the reviewed hash.
 * Only failed, empty-OCR processing Intakes are recoverable by this first pilot.
 * Existing drafts, completed policies and review assignments are never changed.
 */
export async function applySemiAutoN8nExtraction(
  id: string, expectedDocumentId: string, expectedFingerprint: string,
): Promise<SemiAutoN8nApplyResult> {
  if (!semiAutoN8nEnabledForIntake(id) || !semiAutoN8nApplyEnabled()
      || !UUID.test(expectedDocumentId) || !/^[0-9a-f]{64}$/i.test(expectedFingerprint)) {
    return { ok: false, error: "n8n application is not enabled or the preview has expired." };
  }
  const snapshot = await currentSnapshot(id);
  if (!snapshot || snapshot.document.id !== expectedDocumentId
      || snapshot.intake.policy_type !== "motor"
      || snapshot.intake.status !== "processing" || snapshot.intake.ocr_status !== "failed"
      || (snapshot.intake.ocr_fields ?? []).length > 0) {
    return { ok: false, error: "Only a failed, unchanged Motor OCR Intake with no existing extracted fields can be recovered here." };
  }
  const admin = createSupabaseAdminClient();
  const savedDraft = await admin.from("policy_intake_onboarding_drafts")
    .select("intake_id").eq("intake_id", id).limit(1);
  if (savedDraft.error || (savedDraft.data?.length ?? 0) > 0) {
    return { ok: false, error: "An onboarding draft already exists or could not be verified. Open and correct it through the canonical Policy Intake workflow." };
  }
  const parsed = await previewSemiAutoN8nExtraction(id);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  if (parsed.preview.warnings.length > 0) {
    return { ok: false, error: "n8n reported extraction warnings. Verify and correct this policy through the existing onboarding workflow." };
  }
  if (parsed.preview.documentId !== expectedDocumentId
      || parsed.preview.fingerprint !== expectedFingerprint || !parsed.preview.canApply) {
    return { ok: false, error: "The recovered PDF fields changed after preview. Recheck them before applying." };
  }

  // This shared register duplicate check also catches earlier Intake entries.
  // Fail closed instead of adding a new actionable duplicate.
  const duplicate = await loadPolicyIntakeDuplicateMatches(admin, [{
    id, intake_number: snapshot.intake.intake_number, status: snapshot.intake.status,
    created_at: snapshot.intake.created_at, ocr_fields: parsed.preview.fields,
  }]);
  if (!duplicate.ok || duplicate.matches.has(id)) {
    return { ok: false, error: "This policy is a duplicate or duplicate verification is unavailable. Resolve it in Policy Intake." };
  }

  const finalSource = await currentSnapshot(id);
  if (!finalSource || finalSource.document.id !== expectedDocumentId
      || finalSource.intake.storage_path !== snapshot.intake.storage_path
      || finalSource.intake.status !== "processing" || finalSource.intake.ocr_status !== "failed"
      || (finalSource.intake.ocr_fields ?? []).length > 0) {
    return { ok: false, error: "The source document or Intake changed. No recovered fields were saved." };
  }

  // Handoff/draft creation may race with the remote PDF extraction. Never
  // replace OCR under a draft created after the initial preflight.
  const lastDraft = await admin.from("policy_intake_onboarding_drafts")
    .select("intake_id").eq("intake_id", id).limit(1);
  if (lastDraft.error || (lastDraft.data?.length ?? 0) > 0) {
    return { ok: false, error: "An onboarding draft was created while extraction was running. Open and correct the existing draft instead." };
  }

  const { data, error } = await admin.from("policy_intake_requests")
    .update({
      status: "ready_for_review", ocr_status: "completed",
      ocr_fields: parsed.preview.fields,
      ocr_parser_id: parsed.preview.parserId,
      ocr_parser_version: parsed.preview.parserVersion,
      ocr_warnings: parsed.preview.warnings,
      attention_reason: null,
    })
    .eq("id", id).eq("status", "processing").eq("ocr_status", "failed")
    .eq("storage_bucket", BUCKET).eq("storage_path", finalSource.document.storage_path)
    .select("id").maybeSingle<{ id: string }>();
  if (error || !data) return { ok: false, error: "The Intake changed before the validated fields could be saved. Refresh the page." };
  return { ok: true };
}
