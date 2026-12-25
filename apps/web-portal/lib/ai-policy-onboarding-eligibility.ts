import type { PolicyIssuanceDateEvidence } from "./policy-issuance-signature-evidence.ts";
import { resolveManufacturingYearEvidence } from "./policy-registration-year-fallback.mjs";

/**
 * Pure, conservative exception vocabulary for future AI Policy Intake queue.
 * This DOES NOT book a policy or mark it canonically ready: eligibility for
 * conversion requires a separately validated, transaction-safe preflight.
 *
 * No customer identity, phone number, VIN or policy number is recorded in
 * the returned exception summaries.
 */
export type AiPolicyExceptionCode =
  | "unsupported_layout" | "document_missing" | "extraction_pending"
  | "extraction_failed" | "unverified_parser" | "duplicate_policy"
  | "reviewer_conflict" | "customer_identity" | "customer_ambiguous"
  | "customer_duplicate" | "customer_master_unverified" | "customer_creation_required"
  | "vehicle_ownership" | "insured_name_mismatch" | "missing_field" | "manufacturer_unmatched"
  | "financial_reconciliation" | "issuance_date_unverified" | "date_approval"
  | "bundled_validity" | "coverage_conflict" | "draft_conflict"
  | "preflight_pending" | "stale_document" | "booking_review_required"
  | "registration_pending_review";

export type AiResolutionRoute =
  | "reprocess" | "customer_decision" | "edit_draft"
  | "change_reviewer" | "vehicle_transfer" | "date_approval"
  | "coverage_review" | "inspect_duplicate" | "train_parser"
  | "canonical_preflight";

export type AiPolicyException = {
  code: AiPolicyExceptionCode;
  title: string;
  resolution: AiResolutionRoute;
  /** True means the item must be excluded from one-click and bulk conversion. */
  blocking: true;
};

export type AiPolicyEvidence = {
  policyType: string | null;
  intakeStatus: string;
  isDuplicate: boolean;
  hasCurrentDocument: boolean;
  documentStillCurrent: boolean;
  parserId: string | null;
  parserChecksPassed: number;
  extractionState: "pending" | "success" | "failed";
  extractionWarnings: readonly string[];
  fields: readonly { key: string; value: string }[];
  premiumReconciled: boolean;
  matchedManufacturer: boolean;
  /** Verified name and phone must match one single active customer master. */
  customerMatch: "unique_exact" | "none" | "multiple" | "name_conflict" | "unverified";
  /** Grouping by phone alone is never evidence that names match. */
  sharedPhoneHasDistinctNames: boolean;
  existingCustomerSameIdentity: boolean;
  reviewerAssignedToAnother: boolean;
  vehicleOwnerConflict: boolean;
  coverageConflict: boolean;
  savedDraftConflictsWithPdf: boolean;
  issuanceDateVerified: boolean;
  needsDateApproval: boolean;
  bundledPeriodsVerified: boolean;
  /** Only a transaction-compatible, read-only canonical preflight may set this. */
  canonicalPreflightPassed: boolean;
};

export type AiAssessment =
  | { state: "unsupported" | "needs_action" | "preflight_pending"; exceptions: AiPolicyException[] }
  | { state: "eligible"; exceptions: [] };

/**
 * Independent n8n bridge validation already checks all per-field/financial
 * evidence. This second-stage assessment must recognize the exact trained
 * parser and its full check count, without mistaking informational Tata AIG
 * review warnings for unreadable/unsupported PDFs.
 *
 * These are extraction checks, NOT policy-booking authorization.
 */
export const ICICI_N8N_IDS = new Set([
  "icici_3005_n8n_native_pdf", "icici_3005_od_n8n_native_pdf",
]);
export const TATA_AIG_PRIVATE_CAR_N8N_IDS = new Set([
  "tata_aig_private_car_saod_n8n_native_pdf",
  "tata_aig_private_car_package_n8n_native_pdf",
  "tata_aig_private_car_bundled_n8n_native_pdf",
  "tata_aig_private_car_liability_only_n8n_native_pdf",
  "tata_aig_private_car_three_year_tp_n8n_native_pdf",
]);
export const TATA_AIG_TWO_WHEELER_N8N_ID = "tata_aig_two_wheeler_bundled_n8n_native_pdf";
const TATA_INFORMATIONAL_WARNINGS = new Set([
  "tata_aig_issuance_date_unverified",
  "tata_aig_human_review_required",
  "tata_aig_printed_net_rounding",
  "tata_aig_signature_date_not_in_native_text",
  "tata_aig_issuance_date_requires_verified_pdf_signature",
  "tata_aig_receipt_date_as_issuance",
]);
export const NON_TATA_COMMERCIAL_N8N_IDS = new Set([
  "new_india_cv_native_pdf", "iffco_tokio_cv_native_pdf", "go_digit_cv_native_pdf",
  "united_india_gcv_native_pdf", "united_india_gcv_punjab_split_gst_native_pdf", "united_india_gcv_haryana_mahindra_split_gst_native_pdf", "united_india_private_car_package_native_pdf", "oriental_gccv_native_pdf", "oriental_pccv_native_pdf",
  "zurich_kotak_private_car_tp_native_pdf", "go_digit_two_wheeler_od_native_pdf",
  "united_india_tractor_tp_native_pdf",
  "hdfc_ergo_two_wheeler_tp_native_pdf", "sbi_general_private_car_package_native_pdf",
  "liberty_two_wheeler_tp_native_pdf",
  // Explicitly source-admitted held-insurer candidates. Their actual website
  // response, date and CPA contracts remain stricter than this ID allowlist.
  "magma_private_car_package_native_pdf",
  "national_private_car_liability_only_native_pdf",
  "national_gcv_package_native_pdf",
  "go_digit_jcb_new_unregistered_native_pdf",
  "oriental_private_car_standalone_od_native_pdf",
  "oriental_gccv_package_native_pdf",
]);
export type TrainedN8nParserFamily = "icici" | "tata_private_car" | "tata_two_wheeler" | "commercial";
export function trainedN8nParserProfile(parserId: string | null): {
  checks: 13 | 16 | 17 | 18 | 19 | 20; family: TrainedN8nParserFamily;
} | null {
  if (!parserId) return null;
  if (ICICI_N8N_IDS.has(parserId)) return { checks:13, family:"icici" };
  if (parserId === "tata_aig_private_car_liability_only_n8n_native_pdf"
    || parserId === "tata_aig_private_car_three_year_tp_n8n_native_pdf")
    return { checks:16, family:"tata_private_car" };
  if (TATA_AIG_PRIVATE_CAR_N8N_IDS.has(parserId)) return { checks:18, family:"tata_private_car" };
  if (parserId===TATA_AIG_TWO_WHEELER_N8N_ID) return { checks:18, family:"tata_two_wheeler" };
  // Approved United India Motor source CANDIDATES. The original n8n checks
  // are complete, but canonical booking remains independently review-gated.
  // Deliberately do NOT add these IDs to NON_TATA_COMMERCIAL_N8N_IDS:
  // that set fingerprints the extraction registry and would reset historical
  // queues and terminal booking attempts when its hash changes.
  // 19 independently verified CURRENT native-PDF checks, including exact
  // Fire Brigade body and rounded IGST. No registry fingerprint changes.
  // Policy booking still requires separate customer, vehicle and date preflight.
  if (parserId==="united_india_misc_fire_brigade_native_source_v1")
    return {checks:19,family:"commercial"};
  if (parserId==="united_india_pcv_package_native_pdf") return {checks:18,family:"commercial"};
  if (parserId==="united_india_motorcycle_tp_native_pdf") return {checks:17,family:"commercial"};
  if (parserId==="united_india_private_car_bundled_native_pdf") return {checks:18,family:"commercial"};
  if (parserId==="sbi_general_private_car_package_native_pdf") return {checks:20,family:"commercial"};
  // Separate 19-check admission; do not change global registry fingerprint.
  if (parserId==="royal_sundaram_private_car_package_native_pdf") return {checks:19,family:"commercial"};
  if (parserId==="hdfc_ergo_two_wheeler_tp_native_pdf") return {checks:18,family:"commercial"};
  if (parserId==="zurich_kotak_private_car_tp_native_pdf") return {checks:16,family:"commercial"};
  if (parserId==="go_digit_two_wheeler_od_native_pdf"
    || parserId==="united_india_tractor_tp_native_pdf") return {checks:18,family:"commercial"};
  if (parserId==="new_india_cv_native_pdf") return { checks:16, family:"commercial" };
  if (parserId==="oriental_pccv_native_pdf") return { checks:20, family:"commercial" };
  if (parserId==="oriental_gccv_native_pdf") return { checks:17, family:"commercial" };
  if (NON_TATA_COMMERCIAL_N8N_IDS.has(parserId)) return { checks:18, family:"commercial" };
  return null;
}
export function hasVerifiedN8nParserEvidence(
  parserId: string | null, checksPassed: number, warnings: readonly string[],
): boolean {
  const profile=trainedN8nParserProfile(parserId);
  return Boolean(profile && checksPassed===profile.checks
    && (profile.family==="icici" || profile.family==="commercial" ? warnings.length===0
      : warnings.every(warning=>TATA_INFORMATIONAL_WARNINGS.has(warning))));
}

/**
 * Tata AIG date precedence:
 * 1. An explicitly printed Policy Issue Date on the CURRENT PDF is final.
 * 2. When absent, retain the already certified exact-document signature
 *    timestamp fallback. Receipt/coverage start/metadata alone never qualify.
 * Date-approval OTP and final canonical booking remain separate gates.
 */
export function acceptedTataAigIssuanceDate(input: {
  parserId:string; checksPassed:number; warnings:readonly string[];
  fields:readonly {key:string;value:string}[];
  issuanceEvidence?:PolicyIssuanceDateEvidence;
}):string|null {
  const profile=trainedN8nParserProfile(input.parserId);
  if(!profile || (profile.family!=="tata_private_car"&&profile.family!=="tata_two_wheeler")
    || !hasVerifiedN8nParserEvidence(input.parserId,input.checksPassed,input.warnings))
    return null;
  const day=(value:string)=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
    const parsed=new Date(value+"T00:00:00Z");
    return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0,10)===value;
  };
  const parts=new Intl.DateTimeFormat("en-GB",{
    timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit",
  }).formatToParts(new Date());
  const indiaPart=(type:string)=>parts.find(p=>p.type===type)?.value??"";
  const indiaToday=`${indiaPart("year")}-${indiaPart("month")}-${indiaPart("day")}`;
  const fields=new Map(input.fields.map(f=>[f.key,f.value.trim()]));
  const expiry=fields.get("policy_end_date")??"";
  if(!day(expiry))return null;
  const acceptable=(date:string)=>day(date)&&date<=indiaToday&&date<=expiry;
  const printed=fields.get("policy_issuance_date")??"";
  // Printed policy issue date outranks a different receipt or signature date.
  // The source-labelled field was independently validated at the n8n bridge.
  if(printed)return acceptable(printed)?printed:null;
  const evidence=input.issuanceEvidence;
  if(!evidence || evidence.verification!=="detached_signature_integrity_verified"
    || evidence.source!=="embedded_pdf_signature_timestamp"
    || evidence.requiresReviewerConfirmation!==false
    || !/^[a-f0-9]{64}$/.test(evidence.documentSha256)
    || evidence.proposedDate!==evidence.receiptDate
    || !acceptable(evidence.proposedDate))return null;
  return evidence.proposedDate;
}

const requiredFields = [
  "insured_name", "policy_number", "insurer_name", "vehicle_class",
  "vehicle_make", "vehicle_model", "vehicle_fuel_type",
  "vehicle_manufacturing_year", "vehicle_chassis_number", "vehicle_engine_number",
  "policy_product", "policy_start_date", "policy_end_date",
  "third_party_end_date", "idv", "od_premium", "tp_premium",
  "vehicle_motor_power_kw",
] as const;

export function assessAiPolicyIntake(input: AiPolicyEvidence): AiAssessment {
  const exceptions: AiPolicyException[] = [];
  const add = (code: AiPolicyExceptionCode, title: string, resolution: AiResolutionRoute) => {
    if (!exceptions.some(item => item.code === code)) {
      exceptions.push({ code, title, resolution, blocking: true });
    }
  };
  const parser=trainedN8nParserProfile(input.parserId);
  if (input.policyType !== "motor" || !parser) {
    add("unsupported_layout", "Parser not trained for this policy", "train_parser");
  }
  if (!input.hasCurrentDocument) add("document_missing", "Current policy PDF missing", "edit_draft");
  if (!input.documentStillCurrent) add("stale_document", "Policy copy changed since extraction", "reprocess");
  if (input.extractionState === "pending") add("extraction_pending", "Awaiting n8n extraction", "reprocess");
  if (input.extractionState === "failed") add("extraction_failed", "n8n could not verify this policy", "reprocess");
  if (input.extractionState === "success" &&
      !hasVerifiedN8nParserEvidence(input.parserId,input.parserChecksPassed,input.extractionWarnings)) {
    add("unverified_parser", "Policy validation or premium evidence incomplete", "edit_draft");
  }
  if (input.isDuplicate) add("duplicate_policy", "Possible duplicate policy or Intake", "inspect_duplicate");
  if (input.reviewerAssignedToAnother) add("reviewer_conflict", "Assigned to another reviewer", "change_reviewer");

  if (input.extractionState === "success") {
    const fields = new Map(input.fields.map(field => [field.key, field.value.trim()]));
    // The old kW-only requirement is valid for ICICI 3005 and electric
    // two-wheelers, but not for petrol/diesel Tata AIG private cars.
    const saod = (parser?.family==="tata_private_car"
      && fields.get("policy_product")?.toLowerCase()==="stand-alone own damage")
      // Oriental SAOD is a new OD policy, never a new TP issue. Its verified
      // product-specific parser deliberately emits no new TP dates.
      || (input.parserId==="oriental_private_car_standalone_od_native_pdf"
        && fields.get("policy_product")==="Standalone Own Damage - Private Car");
    const thirdPartyOnly = parser?.family==="tata_private_car"
      && fields.get("policy_product")?.toLowerCase()==="third-party only";
    const required: string[]=[...requiredFields].filter(key =>
      // Standalone Own Damage does not issue new TP cover. Existing TP dates
      // may be printed as reference, but cannot be mandatory for OD extraction.
      !(saod && key==="third_party_end_date")
      && !(thirdPartyOnly && key==="idv")
      && (key!=="vehicle_motor_power_kw" || (parser?.family!=="tata_private_car" && parser?.family!=="commercial")));
    if (parser?.family==="tata_private_car" || parser?.family==="tata_two_wheeler" || parser?.family==="commercial") {
      required.push("vehicle_capacity","vehicle_registration_status");
      if (fields.get("vehicle_registration_status")?.toLowerCase()==="registered") {
        required.push("vehicle_registration_number");
      }
    }
    // Manufacturing year may use a separately printed registration year
    // under the approved operational fallback. This does NOT weaken any
    // financial verification or infer a manufacture month/day.
    const yearEvidence=resolveManufacturingYearEvidence(input.fields);
    if (required.some(key => key==="vehicle_manufacturing_year"
      ? !fields.get(key) && !yearEvidence.year : !fields.get(key))) {
      add("missing_field", "Mandatory extracted fields are missing", "edit_draft");
    }
    // RTO city and state are OPTIONAL for registered and unregistered vehicles.
    // "NEW"/registration_pending is a valid source status, not a missing RTO
    // geography error. Mandatory chassis/engine, identity, dates, premiums,
    // duplicate and canonical ownership checks continue to run independently.
    if (!input.matchedManufacturer) add("manufacturer_unmatched", "Vehicle make not matched to master", "edit_draft");
    if (!input.premiumReconciled) add("financial_reconciliation", "Premium components do not reconcile", "edit_draft");
  }
  if (!input.issuanceDateVerified) add("issuance_date_unverified", "Policy issuance date requires verification", "edit_draft");
  if (input.needsDateApproval) add("date_approval", "Date approval is required", "date_approval");
  if (!input.bundledPeriodsVerified) add("bundled_validity", "TP/CPA expiry periods require verification", "edit_draft");

  if (input.customerMatch === "multiple") add("customer_ambiguous", "Multiple matching customer records", "customer_decision");
  // Same mobile with a DIFFERENT PDF-verified insured name is not an
  // exception. Canonical Policy Onboarding already supports creating a
  // separate customer with that name and the existing mobile number.
  // Reusing an unrelated master record is never inferred from the phone.
  // Multiple EXACT matching customer records still need disambiguation.
  if (input.customerMatch === "unverified") add("customer_master_unverified", "Customer master identity not yet checked", "customer_decision");
  // A verified insured with no exact master match is an ordinary
  // create-new-customer path, not a parser or booking exception.
  if (input.customerMatch === "none" && input.existingCustomerSameIdentity) {
    add("customer_duplicate", "Existing same-identity customer needs confirmation", "customer_decision");
  }
  if (input.vehicleOwnerConflict) add("vehicle_ownership", "Vehicle belongs to another customer", "vehicle_transfer");
  if (input.coverageConflict) add("coverage_conflict", "Existing policy dates or coverage conflict", "coverage_review");
  if (input.savedDraftConflictsWithPdf) add("draft_conflict", "Saved manual value differs from current verified PDF", "edit_draft");
  // Processing/Ready for Review are normal Intake lifecycle states.
  // The canonical booking transaction must claim in_review and verify
  // reviewer permissions immediately before committing. Extraction is not
  // blocked merely because that transition has not happened yet.

  if (exceptions.length) return {
    state: exceptions.some(e => e.code === "unsupported_layout") ? "unsupported" : "needs_action",
    exceptions,
  };
  if (!input.canonicalPreflightPassed) {
    add("preflight_pending", "Canonical customer, vehicle and policy preflight pending", "canonical_preflight");
    return { state: "preflight_pending", exceptions };
  }
  return { state: "eligible", exceptions: [] };
}
