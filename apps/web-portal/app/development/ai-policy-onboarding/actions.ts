"use server";

import { checkAiBookingReprocessHold } from "@/lib/ai-intake-reprocess-ledger-guard";
import { preparePolicyIntakeHandoff, prepareVerifiedN8nIntakeHandoff, type PolicyIntakeDraft } from "@/app/policy-intakes/handoff-actions";
import { onboardPolicy, type PolicyOnboardingPayload } from "@/app/policies/policy-onboarding-actions";
import { inspectCanonicalPolicyPayloadFields } from "@/lib/policy-onboarding-engine";
import { findPolicyOnboardingBusinessConflict } from "@/app/policies/policy-onboarding-conflicts";
import { classifyCanonicalBookingReview } from "@/lib/policy-canonical-booking-reason.mjs";
import { requirePolicyCreator } from "@/lib/policy-access-server";
import { loadPospMispAssociates } from "@/lib/posp-misp-associates";
import { requireCapability } from "@/lib/master-data-server";
import { requirePolicyIntakeFinalizer, requirePolicyIntakeReviewer } from "@/lib/policy-intake-server";
import { loadPolicyIntakeDuplicateMatches, type PolicyIntakeDuplicateCandidate } from "@/lib/policy-intake-duplicate";
import { buildPolicyOcrOnboardingUpdate, normalizeVerifiedMotorPowerKw } from "@/lib/policy-ocr-onboarding-apply";
import { policyDateDecision } from "@/lib/policy-date-rule";
import { assessGoDigitNewJcbDirectConversion } from "@/lib/policy-digit-new-jcb-direct-eligibility";
import { mapVerifiedGoDigitCommercialPremium, mapVerifiedIffcoCommercialPremium, mapVerifiedNiaCommercialPremium, mapVerifiedUiicGcvCommercialPremium, mapVerifiedN8nMotorPremium, verifiedCpaSelectionMatches } from "@/lib/policy-n8n-onboarding-premium";
import { assessProductVariantDirectConversion, mapVerifiedProductVariantPremium, PRODUCT_VARIANT_PARSERS } from "@/lib/policy-product-variant-direct-eligibility";
import { assessIffcoAutoOnboarding } from "@/lib/policy-iffco-auto-eligibility";
import {verifyIffcoRtoHandoff} from "@/lib/policy-iffco-handoff-rto-evidence.mjs";
import {verifyIffco797e39SourcePreflight} from "@/lib/agent-a-iffco-797e39-source-preflight.mjs";
import {attestAgentACurrentPdf} from "@/lib/agent-a-current-pdf-attestation";
import {proposeTataBhDraftRegeneration} from "@/lib/agent-a-tata-bh-draft-regeneration";
import { assessNiaNamedAuthorityUnregisteredConversion, assessStandardCommercialDirectConversion, assessUiicGcvDirectConversion, assessUiicPrivateCarDirectConversion } from "@/lib/policy-commercial-direct-eligibility";
import { resolveManufacturingYearEvidence } from "@/lib/policy-n8n-onboarding-enrichment";
import { checkSemiAutoReadiness, type SemiAutoIssue } from "@/lib/policy-intake-semi-auto";
import { isN8nWorkbenchPrimary, previewSemiAutoN8nExtraction, applySemiAutoN8nExtraction, type SemiAutoN8nResult } from "@/lib/policy-intake-semi-auto-n8n";
export type { SemiAutoN8nResult } from "@/lib/policy-intake-semi-auto-n8n";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import type { PolicyIntakeOcrField } from "@/lib/policy-intake-ocr-service";
import { revalidatePath } from "next/cache";
import { recordDailyWorkflowActivity } from "@/lib/daily-workflow-audit";
import { aiQueueEnabled } from "@/lib/ai-policy-onboarding-queue-server";
import { hasVerifiedN8nParserEvidence } from "@/lib/ai-policy-onboarding-eligibility";
import { redirect } from "next/navigation";

type Intake = {
  id: string; intake_number: string; status: string; policy_type: string | null;
  ocr_status: string; ocr_fields: PolicyIntakeOcrField[] | null; ocr_warnings: string[] | null;
  storage_bucket: string | null; storage_path: string | null;
  customer_mobile: string; lead_source_type: "posp" | "misp" | "partner";
  lead_source_code: string | null; lead_source_name: string;
  assigned_to_profile_id: string | null; created_at: string;
};
type Source = { id: string; intermediary_code: string | null; associate_employee_id: string | null; application_id: string | null };
type DraftRow = { draft_payload: PolicyIntakeDraft; revision: number };
type FieldResult = { ok: true; intake: Intake; draft: PolicyIntakeDraft; revision: number; issues: SemiAutoIssue[] } | { ok: false; issues: SemiAutoIssue[] };
export type SemiAutoActionResult = {
  ok: boolean; ready: boolean; issues: SemiAutoIssue[];
  policyCode?: string; policyId?: string; editUrl?: string;
  assignmentConflict?: { reviewerName: string };
};

function issue(field: string, message: string, section: SemiAutoIssue["section"] = "Intake"): SemiAutoIssue {
  return { section, field, message };
}
async function requireDevelopmentPolicyOperator(id?: string) {
  const profile = await requireCapability("manage_system", "approve");
  if (profile.role !== "it_super_user" && profile.role !== "super_admin") redirect("/access-denied");
  if (id) {
    await requirePolicyIntakeReviewer(id);
    await requirePolicyIntakeFinalizer(id);
  }
  return profile;
}

async function resolveRmName(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  code: string,
  type: "posp" | "misp" | "partner",
): Promise<{ ok: true; rmName: string } | { ok: false; message: string }> {
  if (!code) return { ok: false, message: "Intake has no intermediary code." };
  const result = await admin.from("intermediaries")
    .select("id,intermediary_code,associate_employee_id,application_id")
    .eq("intermediary_code", code).eq("intermediary_type", type)
    .eq("account_status", "active").limit(2).returns<Source[]>();
  if (result.error || !result.data || result.data.length !== 1) {
    return { ok: false, message: "Lead Source cannot be resolved to one active intermediary record. Correct the source in Policy Onboarding." };
  }
  const source = result.data[0];
  let employeeId = source.associate_employee_id;
  if (!employeeId && source.application_id) {
    const app = await admin.from("intermediary_onboarding_applications")
      .select("partner_record_id").eq("id", source.application_id)
      .maybeSingle<{ partner_record_id: string | null }>();
    if (app.error) return { ok: false, message: "Partner master could not be checked for RM assignment." };
    if (app.data?.partner_record_id) {
      const assignment = await admin.from("posp_misp_onboarding_profiles")
        .select("associate_employee_id").eq("partner_record_id", app.data.partner_record_id)
        .not("associate_employee_id", "is", null).order("created_at", { ascending: false }).limit(1)
        .maybeSingle<{ associate_employee_id: string | null }>();
      if (assignment.error) return { ok: false, message: "Partner associate assignment could not be checked." };
      employeeId = assignment.data?.associate_employee_id ?? null;
    }
  }
  if (!employeeId) return { ok: false, message: "Lead Source has no assigned Sales RM. Confirm the assignment in the intermediary master." };
  try {
    const employees = await loadPospMispAssociates(admin);
    const employee = employees.find(item => item.id === employeeId);
    if (!employee?.full_name?.trim()) return { ok: false, message: "Assigned RM is not present in the active Sales employee source." };
    return { ok: true, rmName: employee.full_name.trim() };
  } catch {
    return { ok: false, message: "Assigned RM master data is unavailable. Try again or use normal onboarding." };
  }
}

async function draftPreview(
  admin: ReturnType<typeof createSupabaseAdminClient>,
  intake: Intake,
): Promise<{ draft: PolicyIntakeDraft; revision: number }> {
  const stored = await admin.from("policy_intake_onboarding_drafts")
    .select("draft_payload,revision").eq("intake_id", intake.id).maybeSingle<DraftRow>();
  if (stored.error) throw new Error("The saved Intake draft cannot be read.");
  if (stored.data?.draft_payload) return { draft: stored.data.draft_payload, revision: stored.data.revision };
  const [makers, brands, insurers] = await Promise.all([
    admin.from("vehicle_manufacturers").select("id").eq("is_active", true),
    admin.from("vehicle_manufacturer_brands").select("manufacturer_id,brand_name").eq("is_active", true),
    admin.from("insurance_companies").select("id,name").eq("is_active", true),
  ]);
  if (makers.error || brands.error || insurers.error) throw new Error("Vehicle manufacturer or insurer master data could not be loaded.");
  const makerIds = new Set((makers.data ?? []).map(item => item.id));
  const manufacturerNames = (brands.data ?? []).filter(item => makerIds.has(item.manufacturer_id)).map(item => item.brand_name);
  const parsed = buildPolicyOcrOnboardingUpdate({
    mode: "create", registrationMode: "registered",
    current: { registrationNo: "", vehicleClass: "", make: "", model: "", fuelType: "", manufacturingYear: "", capacity: "", chassisNo: "", engineNo: "", rtoState: "", rtoName: "", policyProduct: "", idv: "", od: "", tp: "", cpa: "", policyNo: "", insurerId: "", validFrom: "", validUpto: "" },
    fields: (intake.ocr_fields ?? []).map(item => ({ key: item.key, label: item.label || item.key, value: item.value })),
    manufacturers: manufacturerNames,
    insurers: (insurers.data ?? []).map(item => ({ value: item.id, label: item.name })),
    rcVerified: false,
  });
  const d = parsed.next;
  return {
    revision: 0,
    draft: {
      registrationMode: parsed.registrationMode,
      issuanceDate: "", rmName: "",
      intermediaryType: intake.lead_source_type === "posp" ? "POSP" : intake.lead_source_type === "misp" ? "MISP" : "SIBL / Partner",
      leadSource: intake.lead_source_name, intermediaryCode: intake.lead_source_code ?? "", businessLine: "Motor",
      registrationNo: d.registrationNo, insuredName: d.insuredName ?? "", phoneNo: intake.customer_mobile,
      vehicleClass: d.vehicleClass, make: d.make, model: d.model, fuelType: d.fuelType,
      capacity: d.capacity, manufacturingYear: d.manufacturingYear, chassisNo: d.chassisNo,
      engineNo: d.engineNo, rtoState: d.rtoState, rtoName: d.rtoName,
      policyProduct: d.policyProduct, idv: d.idv, od: d.od, tp: d.tp,
      cpaOpted: "No", cpa: d.cpa, policyNo: d.policyNo, insurerId: d.insurerId,
      validFrom: d.validFrom, validUpto: d.validUpto,
      payoutBasis: "NET", projectedOdPercent: "", projectedTpPercent: "", insurerScheme: "",
      payinBillNo: "", payinBilledAmount: "", payinBillDate: "", payinStatus: "Unbilled",
      retention: "", payoutOdPercent: "", payoutTpPercent: "", flatPayoutAmount: "",
      payoutStatus: "Pending", payoutDate: "", payoutVoucherNo: "", remarks: "Policy Intake " + intake.id,
    },
  };
}

async function inspectIntake(id: string): Promise<FieldResult> {
  const profile = await requireDevelopmentPolicyOperator(id);
  if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(id)) return { ok: false, issues: [issue("Intake ID", "Invalid Intake identifier.")] };
  const admin = createSupabaseAdminClient();
  const result = await admin.from("policy_intake_requests")
    .select("id,intake_number,status,policy_type,ocr_status,ocr_fields,ocr_warnings,storage_bucket,storage_path,customer_mobile,lead_source_type,lead_source_code,lead_source_name,assigned_to_profile_id,created_at")
    .eq("id", id).maybeSingle<Intake>();
  if (result.error || !result.data) return { ok: false, issues: [issue("Intake", "The Intake cannot be loaded or is no longer accessible.")] };
  const intake = result.data;
  const issues: SemiAutoIssue[] = [];
  if (intake.assigned_to_profile_id && intake.assigned_to_profile_id !== profile.id) {
    issues.push(issue("Reviewer assignment", "This Intake is assigned to another Operations reviewer. Reassign it through the standard Intake workflow before using semi-auto onboarding."));
  }
  const copy = await admin.from("policy_intake_documents").select("id,storage_bucket,storage_path")
    .eq("intake_id", id).eq("is_current", true).maybeSingle<{ id: string; storage_bucket: string; storage_path: string }>();
  if (copy.error) issues.push(issue("Policy copy", "The current policy document could not be verified."));
  const hasCurrentCopy = Boolean(copy.data?.storage_path && copy.data.storage_bucket
    && copy.data.storage_path === intake.storage_path && copy.data.storage_bucket === intake.storage_bucket);

  const duplicates = await loadPolicyIntakeDuplicateMatches(admin, [intake]);
  if (!duplicates.ok) issues.push(issue("Duplicate protection", duplicates.error));
  else {
    const match = duplicates.matches.get(id);
    if (match?.kind === "registered_policy") issues.push(issue("Duplicate policy", "Policy Number already belongs to an existing registered policy (" + (match.policyCode || match.policyNumber) + ")."));
    if (match?.kind === "earlier_intake") issues.push(issue("Duplicate Intake", "The same Policy Number was submitted earlier as Intake " + match.intakeNumber + ". Resolve the duplicate in Policy Intake."));
  }
  let saved: Awaited<ReturnType<typeof draftPreview>>;
  try {
    saved = await draftPreview(admin, intake);
  } catch (error) {
    return { ok: false, issues: [issue("Reference data", error instanceof Error ? error.message : "Onboarding reference data is unavailable.")] };
  }
  const draft = { ...saved.draft };
  const source = await resolveRmName(admin, intake.lead_source_code ?? "", intake.lead_source_type);
  if (!source.ok) issues.push(issue("Assigned RM", source.message, "Source"));
  else draft.rmName = source.rmName;
  issues.push(...checkSemiAutoReadiness({
    status: intake.status, policyType: intake.policy_type, ocrStatus: intake.ocr_status,
    hasCurrentCopy, ocrFields: intake.ocr_fields ?? [], draft,
    draftRevision: saved.revision, dateDecision: policyDateDecision(draft.issuanceDate),
  }));
  return { ok: true, intake, draft, revision: saved.revision, issues };
}

export async function checkSemiAutoIntake(id: string): Promise<SemiAutoActionResult> {
  if (isN8nWorkbenchPrimary()) {
    await requireDevelopmentPolicyOperator(id);
    return { ok: false, ready: false, issues: [issue("n8n processing",
      "This AI workbench uses n8n as its only extraction engine. Run the n8n processor; legacy OCR cannot authorize booking here.")] };
  }
  const inspected = await inspectIntake(id);
  return { ok: inspected.ok, ready: inspected.ok && inspected.issues.length === 0, issues: inspected.issues };
}

function payloadFromDraft(d: PolicyIntakeDraft, id: string, revision: number, matchedCustomerId: string | null): PolicyOnboardingPayload {
  const cpm = d.vehicleClass === "CPM";
  return {
    customer: { name: d.insuredName, phone: d.phoneNo, type: "individual", source: d.leadSource, country: "India" },
    vehicle: {
      registrationMode: d.registrationMode, registrationNumber: d.registrationMode === "registered" ? d.registrationNo : "",
      classCode: d.vehicleClass, make: d.make, model: d.model, fuelType: d.fuelType,
      manufacturingYear: d.manufacturingYear, capacity: d.capacity,
      engineCapacity: ["PCP", "TWP", "MISD"].includes(d.vehicleClass) ? d.capacity : "",
      seatingCapacity: d.vehicleClass === "PCV" ? d.capacity : "",
      grossWeight: ["GCV", "CPM"].includes(d.vehicleClass) ? d.capacity : "",
      chassisNumber: d.chassisNo, engineNumber: d.engineNo, rtoState: d.rtoState, rtoName: d.rtoName,
      registrationStatus: d.registrationMode === "unregistered" ? "registration_pending" : "",
    },
    policy: {
      issuanceDate: d.issuanceDate, rmName: d.rmName, intermediaryType: d.intermediaryType,
      leadSource: d.leadSource, intermediaryCode: d.intermediaryCode, businessLine: "Motor",
      policyType: d.policyProduct, policyNumber: d.policyNo, insuranceCompanyId: d.insurerId,
      idv: d.idv, validFrom: d.validFrom, validUpto: d.validUpto,
      odValidUpto:d.validUpto,tpValidUpto:d.tpValidUpto||"",cpaValidUpto:d.cpaValidUpto||d.tpValidUpto||"",
      remarks: d.remarks,
    },
    premium: { od: d.od, tp: cpm ? "0" : d.tp,
      addOnPremium:d.addOnPremium||"0",cpa: cpm ? "0" : d.cpa,
      cpaOpted: !cpm && d.cpaOpted === "Yes" },
    // In this first iteration no unapproved commission or payout rate is manufactured.
    payin: { basis: "NET", odPercent: "0", tpPercent: "0", scheme: "0", provided: false },
    billing: { billNumber: "", billedAmount: "0", billDate: "", status: "Unbilled" },
    payout: { retention: "0", odPercent: "0", tpPercent: "0", flatAmount: "0", status: "Pending", date: "", voucherNumber: "", provided: false },
    authbridge: { applied: false },
    resolution: matchedCustomerId ? { selectedCustomerId: matchedCustomerId } : {},
    sourceIntakeId: id, draftRevision: revision,
  };
}

/**
 * READ ONLY canonical booking diagnostics for an authorized IT operator.
 * This action does not rerun an irreversible auto-booking ledger, renew a
 * signed source URL, overwrite a draft, create a customer or book a policy.
 * It checks the same canonical input validator used for actual onboarding.
 * A green result is NOT booking eligibility: source/current-PDF, ownership,
 * active policy history and intermediary decisions still require the live
 * canonical transaction.
 */
export async function diagnoseAiCanonicalBooking(id: string): Promise<SemiAutoActionResult> {
  await requireDevelopmentPolicyOperator(id);
  const issues: SemiAutoIssue[] = [];
  const admin = createSupabaseAdminClient();
  const [intakeResult, queueResult, draftResult, ledgerResult] = await Promise.all([
    admin.from("policy_intake_requests")
      .select("id,processing_lane,policy_type,final_policy_id,lead_source_code,lead_source_type,status,storage_bucket,storage_path,customer_mobile")
      .eq("id", id).maybeSingle<{
        id: string; processing_lane: string; policy_type: string | null;
        final_policy_id: string | null; lead_source_code: string | null;
        lead_source_type: "posp" | "misp" | "partner";
        status: string; storage_bucket: string | null; storage_path: string | null;
        customer_mobile: string;
      }>(),
    admin.from("policy_intake_ai_processing_queue")
      .select("state,parser_id,checks_passed,document_id,extraction_fingerprint,exception_codes,last_error_code")
      .eq("intake_id", id).maybeSingle<{
        state: string; parser_id: string | null; checks_passed: number;
        document_id: string | null; extraction_fingerprint: string | null;
        exception_codes: string[] | null; last_error_code: string | null;
      }>(),
    admin.from("policy_intake_onboarding_drafts")
      .select("draft_payload,revision").eq("intake_id", id)
      .maybeSingle<DraftRow>(),
    admin.from("policy_intake_ai_auto_booking_attempts")
      .select("state,failure_code,document_id,extraction_fingerprint")
      .eq("intake_id", id).maybeSingle<{
        state: string; failure_code: string | null;
        document_id: string | null; extraction_fingerprint: string | null;
      }>(),
  ]);
  if(intakeResult.error||queueResult.error||draftResult.error||ledgerResult.error)
    return {ok:false,ready:false,issues:[issue("Diagnostics","The private Intake state could not be read. No changes were made.")]};
  const intake=intakeResult.data, queue=queueResult.data, draft=draftResult.data;
  if(!intake||intake.processing_lane!=="automation"||intake.final_policy_id)
    return {ok:false,ready:false,issues:[issue("Processing queue","This Intake is not an open, automation-owned policy.")]};
  if(intake.policy_type!=="motor"){
    return {ok:true,ready:false,issues:[issue("Parser coverage",
      "This non-motor Intake requires an independently verified non-motor insurer/product parser and canonical policy flow. The motor booking validator does not apply.")]};
  }
  if(!queue||!queue.parser_id||!queue.document_id||!queue.extraction_fingerprint
    ||!hasVerifiedN8nParserEvidence(queue.parser_id,queue.checks_passed,[])){
    issues.push(issue("Source PDF","No complete source-verified n8n parser result is stored for this Intake."));
  }
  if(queue?.state==="duplicate"||(queue?.exception_codes??[]).includes("duplicate_policy"))
    issues.push(issue("Duplicate policy","Duplicate-source review is required; do not create another policy."));
  if(queue?.state==="unsupported")
    issues.push(issue("Parser coverage","This policy layout has not passed insurer-specific native extraction."));
  const ledger=ledgerResult.data;
  if(ledger?.state==="uncertain"||ledger?.state==="claimed")
    issues.push(issue("Booking status","The previous transaction outcome is unresolved. Confirm the Policy Register before any retry."));
  else if(ledger?.state==="review_required")
    issues.push(issue("Booking status","The immutable automatic booking attempt was held for review; reparse alone cannot retry it."));
  if(ledger?.document_id&&queue?.document_id&&ledger.document_id!==queue.document_id)
    issues.push(issue("Document revision","The booking attempt refers to a different PDF document. Source must be revalidated."));
  if(ledger?.extraction_fingerprint&&queue?.extraction_fingerprint
    &&ledger.extraction_fingerprint!==queue.extraction_fingerprint)
    issues.push(issue("Extraction revision","The booking attempt and current parser fingerprint differ. A controlled recovery assessment is required."));
  // Read the current PDF metadata, not the PDF itself. The identity of the
  // queue document must match the current stored document and its intake copy.
  // This is a diagnostic comparison, not source certification or a booking
  // authorization. Never regenerate a signed URL in this read-only path.
  const {data:currentPdf,error:pdfError}=await admin.from("policy_intake_documents")
    .select("id,storage_bucket,storage_path")
    .eq("intake_id",id).eq("is_current",true)
    .maybeSingle<{id:string;storage_bucket:string|null;storage_path:string|null}>();
  if(pdfError||!currentPdf||!currentPdf.storage_path||!currentPdf.storage_bucket){
    issues.push(issue("Current PDF","A single current policy PDF could not be verified from the Intake documents."));
  }else{
    if(queue?.document_id!==currentPdf.id)
      issues.push(issue("Source document","The parser queue is tied to a different PDF. Reverify the current source before booking."));
    if(intake.storage_path!==currentPdf.storage_path
      ||intake.storage_bucket!==currentPdf.storage_bucket)
      issues.push(issue("Policy copy","Current document and Intake policy-copy references disagree."));
  }
  if(intake.status!=="in_review")
    issues.push(issue("Review state","The canonical booking engine accepts only Intakes in review."));
  if(!draft||!draft.draft_payload||!Number.isSafeInteger(draft.revision)||draft.revision<1){
    issues.push(issue("Canonical draft","No valid saved onboarding draft is available."));
  }else{
    const payload=payloadFromDraft(draft.draft_payload,id,draft.revision,null);
    const validation=inspectCanonicalPolicyPayloadFields(payload);
    if(validation.fieldValidationMessage)
      issues.push(issue(validation.dateReviewRequired?"Date approval":"Canonical field validation",
        validation.fieldValidationMessage));
    if(!draft.draft_payload.policyNo?.trim())
      issues.push(issue("Policy number","Saved draft lacks a policy number."));
    if(!draft.draft_payload.rmName?.trim()){
      const rm=await resolveRmName(admin,intake.lead_source_code??"",intake.lead_source_type);
      if(!rm.ok) issues.push(issue("Assigned RM",rm.message,"Source"));
      else issues.push(issue("Saved RM","The active intermediary source resolves an assigned RM but the saved draft is empty. Check the current-source handoff before booking.","Source"));
    }
    // This is the exact existing, read-only canonical coverage/vehicle/
    // manufacturer conflict assessor. It does NOT call onboardPolicy, claim
    // an automatic-booking ledger or write a customer. Only its safe category
    // is shown: conflict objects may contain personal policy information.
    if(validation.valid && queue?.state==="verified"){
      try{
        const conflict=await findPolicyOnboardingBusinessConflict({payload});
        if(conflict){
          const labels:Record<string,string>={
            manufacturer_unknown:"The vehicle manufacturer is not recognized by the active master.",
            vehicle_identity_conflict:"Existing vehicle registration, chassis or engine identity conflicts with the saved draft.",
            policy_duplicate:"A policy with this policy identity is already registered.",
            coverage_overlap:"Existing policy coverage overlaps this policy period.",
            active_policy_notice:"A different active policy requires a separate coverage decision.",
            expired_policy_history:"Previous policy history requires a separate review decision.",
            coverage_gap:"A coverage gap requires a separate review decision.",
          };
          issues.push(issue("Canonical business conflict",labels[conflict.type]??"Policy identity or coverage requires review."));
        }else{
          issues.push(issue("Business preflight",
            "No conflict was returned by the current manufacturer, vehicle, policy identity or coverage assessor. This does not certify the final database transaction."));
        }
      }catch{
        issues.push(issue("Business preflight",
          "The current vehicle and policy-history checks could not be completed. No changes were made."));
      }
    }
    // Safe customer identity visibility: the mobile number alone is never a
    // customer identity. Read all matches with bounded paging and compare
    // BOTH normalized insured name and the exact ten-digit mobile. Return
    // counts/category only; never expose other customers' names or IDs.
    const insured=draft.draft_payload.insuredName?.normalize("NFKC").trim()
      .replace(/\s+/g," ").toUpperCase()??"";
    const mobile=draft.draft_payload.phoneNo?.replace(/\D/g,"").slice(-10)??"";
    if(insured&&/^[6-9]\d{9}$/.test(mobile)&&queue?.state==="verified"){
      let complete=false,failed=false;
      let inspected=0,exact=0;
      const PAGE=200,LIMIT=2000;
      for(let offset=0;offset<LIMIT;offset+=PAGE){
        const page=await admin.from("customers")
          .select("phone,contact_name,company_name").ilike("phone","%"+mobile)
          .order("id",{ascending:true}).range(offset,offset+PAGE-1)
          .returns<Array<{phone:string;contact_name:string;company_name:string|null}>>();
        if(page.error){failed=true;break;}
        const rows=page.data??[];
        inspected+=rows.length;
        for(const item of rows){
          if(item.phone.replace(/\D/g,"").slice(-10)!==mobile)continue;
          const norm=(s:string)=>s.normalize("NFKC").trim().replace(/\s+/g," ").toUpperCase();
          if([item.contact_name,item.company_name].some(x=>norm(x??"")===insured))exact++;
        }
        if(rows.length<PAGE){complete=true;break;}
      }
      if(failed||!complete)
        issues.push(issue("Customer lookup","The bounded customer master lookup was incomplete. Do not infer a new customer."));
      else if(exact>1)
        issues.push(issue("Customer identity","Multiple customers have the same exact insured name and mobile number; require a unique identity decision."));
      else if(exact===1)
        issues.push(issue("Customer identity","One existing customer matches both the insured name and mobile; canonical transaction must still independently verify it."));
      else
        issues.push(issue("Customer identity","No exact insured-name-and-mobile customer exists. Other records sharing this mobile must never be selected by phone alone."));
    }
  }
  if(issues.length===0)
    issues.push(issue("Canonical transaction",
      "Saved draft field/date checks passed. Customer matching, vehicle ownership, policy history, duplicate checks and live current-PDF verification still need the existing canonical preflight. No booking was attempted."));
  return {ok:true,ready:false,issues};
}

/**
 * Explicit one-step conversion for a verified n8n Intake. The browser sends
 * only the Intake ID and a confirmation boolean. The server re-extracts the
 * signed current PDF, compares it with the durable queue fingerprint, claims
 * the canonical draft and runs the SAME policy/customer/vehicle transaction
 * as standard onboarding. No browser-submitted OCR, customer ID or date.
 */
// Persist every failed/uncertain bulk conversion as review-required. A client
// refresh or another bulk batch must not automatically retry the same Intake.
// Only verified queue rows are held, retaining the validated fingerprint and
// source fields for manual inspection. Explicit operator reprocessing remains
// available through the existing authorized recovery action.
async function holdFailedAiConversion(id:string,issues:readonly SemiAutoIssue[]=[]):Promise<void>{
  const admin=createSupabaseAdminClient();
  const now=new Date().toISOString();
  // Keep the exact canonical review reason instead of collapsing safe,
  // already-source-verified cases to a generic conversion error. The queue
  // never stores raw personal data or insurer/PDF text.
  const fields=new Set(issues.map(item=>item.field));
  const activeOverlap=fields.has("Existing active policy")||fields.has("Policy history");
  const insuredMismatch=fields.has("Insured name");
  const ownershipConflict=fields.has("Vehicle ownership");
  const customerIdentity=fields.has("Customer identity");
  const exactCanonical=issues.map(item=>classifyCanonicalBookingReview(item)).find(Boolean);
  const reviewCode=activeOverlap?"coverage_conflict"
    :ownershipConflict?"vehicle_ownership"
    :insuredMismatch?"insured_name_mismatch"
    :customerIdentity?"customer_identity"
    :fields.has("Date approval")?"date_approval"
    :fields.has("Policy issuance date")?"issuance_date_unverified"
    :fields.has("PDF reconciliation")||fields.has("Owner-driver CPA")?"draft_conflict"
    :fields.has("Vehicle capacity")||fields.has("Vehicle identity")?"missing_field"
    :fields.has("Source only")?"source_only_extraction"
    :fields.has("Source PDF")||fields.has("Extraction")?"unverified_parser"
    :exactCanonical??"booking_review_required";
  // A certified NIA review hold is not a parsing failure. Preserve a real
  // vehicle-history conflict rather than overwriting it with the generic
  // bulk booking review code. Keep all other insurer holds unchanged.
  let update=admin.from("policy_intake_ai_processing_queue")
    .update({state:"exception",
      exception_codes:[reviewCode],
      last_error_code:activeOverlap?"existing_active_policy_overlap":"bulk_conversion_review_required",
      updated_at:now})
    .eq("intake_id",id);
  // Never overwrite an existing source/queue exception merely because an
  // operator clicked Convert before the intake reached onboarding. Repair a
  // historical generic hold only if its immutable source parser/fingerprint
  // and exact current document are already present.
  update=activeOverlap
    ?update.eq("parser_id","new_india_cv_native_pdf")
      .in("state",["verified","exception"])
    :update.in("state",["verified","exception"])
      .not("parser_id","is",null)
      .not("extraction_fingerprint","is",null)
      .or("state.eq.verified,and(state.eq.exception,last_error_code.eq.bulk_conversion_review_required)");
  if(issues.length===0 || (reviewCode==="unverified_parser"&&issues.some(item=>item.field==="Extraction"||item.field==="Source PDF"))) {
    // Keep the underlying extraction diagnostic and retry budget unchanged.
    return;
  }
  const {error}=await update;
  if(error)console.error("[ai-policy] booking review hold failed",{code:error.code||"unknown"});
}

// Temporary, explicitly approved legacy recovery cohort. This is NOT an insurer
// parser exemption: each record must still match its exact validated parser,
// queue fingerprint, current signed PDF, and every canonical booking guard.
// Other manual-lane Intakes retain their existing prohibition.
export async function convertVerifiedAiIntake(id:string,confirmed:boolean):Promise<SemiAutoActionResult>{
  await requireDevelopmentPolicyOperator(id);
  // Invalid or unconfirmed requests do not mutate the queue.
  if(confirmed!==true)return{ok:false,ready:false,issues:[issue("Confirmation","Explicit policy registration confirmation is required.")]};
  try{
    const result=await convertVerifiedAiIntakeCore(id,confirmed);
    if(!result.ok){
      // A failed best-effort diagnostic persistence must never turn an
      // already classified pre-booking rejection into "unknown outcome".
      // Preserve the original deterministic source/identity reason.
      try { await holdFailedAiConversion(id,result.issues); }
      catch { console.error("[ai-policy] classified booking hold could not be persisted"); }
    }
    return result;
  }catch(error){
    // Preserve the exact error class for server-side diagnosis without
    // logging customer data, request payloads, PDF text or credentials.
    const code=error instanceof Error && error.message==="n8n_motor_premium_handoff_unreconciled"
      ?"n8n_motor_premium_handoff_unreconciled":"unexpected_conversion_exception";
    console.error("[ai-policy] canonical conversion aborted",{code});
    await holdFailedAiConversion(id);
    return{ok:false,ready:false,issues:[issue("Booking status",
      "The result could not be confirmed. Review Policy Register and this Intake before explicitly retrying; automatic re-queue is blocked.")]};
  }
}

async function convertVerifiedAiIntakeCore(id:string,confirmed:boolean):Promise<SemiAutoActionResult>{
  const agentAActor=await requireDevelopmentPolicyOperator(id);
  const fail=(field:string,message:string)=>({ok:false,ready:false,issues:[issue(field,message)]});
  if(!aiQueueEnabled()||!isN8nWorkbenchPrimary())return fail("Automation","Verified n8n onboarding is disabled.");
  if(confirmed!==true)return fail("Confirmation","Confirm this policy's registration before continuing.");
  const admin=createSupabaseAdminClient();
  const {data:ownership,error:ownershipError}=await admin.from("policy_intake_requests")
    .select("processing_lane,final_policy_id,intake_number").eq("id",id)
    .maybeSingle<{processing_lane:string;final_policy_id:string|null;intake_number:string}>();
  if(ownershipError||ownership?.processing_lane!=="automation"||ownership.final_policy_id)
    return fail("Processing queue","Only an unbooked AI-owned Intake can be converted in AI Policy Studio.");
  const {data:queued,error:queueError}=await admin.from("policy_intake_ai_processing_queue")
    .select("state,document_id,extraction_fingerprint,exception_codes,parser_id,checks_passed,last_error_code")
    .eq("intake_id",id)
    .maybeSingle<{state:string;document_id:string;extraction_fingerprint:string|null;exception_codes:string[];parser_id:string|null;checks_passed:number;last_error_code:string|null}>();
  // An explicit single-intake Convert can re-evaluate an earlier review hold
  // without first forcing Reprocess/Reparse. Only the *trained* IFFCO MP/NEW
  // layout may retry registration_pending_review, and every retry re-checks
  // the live PDF, fingerprint and insurer-specific evidence before booking.
  const heldReview=queued?.state==="exception"
    &&queued.parser_id!==null
    &&hasVerifiedN8nParserEvidence(queued.parser_id,queued.checks_passed,[])
    &&queued.exception_codes.length===1
    &&(queued.exception_codes[0]==="booking_review_required"
      ||(["oriental_private_car_standalone_od_native_pdf",
           "oriental_gccv_package_native_pdf"].includes(queued.parser_id)
         &&queued.exception_codes[0]==="insured_name_mismatch")
      ||(queued.parser_id==="iffco_tokio_cv_native_pdf"
         &&queued.exception_codes[0]==="registration_pending_review"));
  // Prior UIIC extraction_failed rows stored no fingerprint or parser result.
  // Only an explicitly confirmed one-intake action can recover those original
  // errors, after freshly rereading the exact queued document and passing the
  // new source-labelled GCV product, CPA and authority assessor.
  // Only an explicitly confirmed single-intake action may revisit an old
  // Tata n8n_review_required failure. It must first re-read the CURRENT PDF,
  // certify the exact trained 18-check parser, and verify issuance evidence.
  // No background/bulk requeue or automatic booking is permitted.
  const tataFailedSource=queued?.state==="exception"
    &&queued.parser_id===null&&queued.checks_passed===0
    &&queued.exception_codes.length===1&&queued.exception_codes[0]==="extraction_failed"
    &&queued.last_error_code==="n8n_review_required";
  // Source-only recovery for the five formerly unsupported layouts.
  // Exact unchanged current document and full source verification are required.
  const heldFailedSource=process.env.INSUREIT_ENABLE_HELD_INSURER_CANDIDATES==="1"
    &&queued?.state==="exception"&&queued.parser_id===null
    &&queued.checks_passed===0&&queued.exception_codes.length===1
    &&queued.exception_codes[0]==="extraction_failed"
    &&(queued.last_error_code==="n8n_review_required"
      ||/^n8n_failed_checks__/.test(queued.last_error_code??""));
  const uiicFailedSource=queued?.state==="exception"
    &&queued.parser_id===null&&queued.checks_passed===0
    &&queued.exception_codes.length===1&&queued.exception_codes[0]==="extraction_failed"
    &&(/^n8n_(?:failed_checks_|nontata_verification_failed$)/.test(queued.last_error_code??"")
      ||queued.last_error_code==="n8n_review_required");
  if(queueError||!queued||(!heldReview&&!uiicFailedSource&&!tataFailedSource&&!heldFailedSource
      &&(queued.state!=="verified"||queued.exception_codes.length>0))
      ||(!queued.extraction_fingerprint&&!uiicFailedSource&&!tataFailedSource&&!heldFailedSource))
    return fail("Extraction","The current Intake has other extraction or booking exceptions requiring review.");
  const extracted=await previewSemiAutoN8nExtraction(id);
  if(!extracted.ok)return fail("Extraction",extracted.error);
  const heldParserIds=new Set([
    "magma_private_car_package_native_pdf",
    "national_private_car_liability_only_native_pdf",
    "oriental_private_car_standalone_od_native_pdf",
    "oriental_gccv_package_native_pdf",
  ]);
  const reverifiedHeldExtraction=Boolean(heldFailedSource
    &&extracted.preview.documentId===queued.document_id
    &&heldParserIds.has(extracted.preview.parserId)
    &&extracted.preview.checksPassed===18
    &&extracted.preview.warnings.length===0
    &&extracted.preview.candidateCanonicalPremium
    &&extracted.preview.commercialPremium);
  const reverifiedUiicExtraction=uiicFailedSource
    &&extracted.preview.documentId===queued.document_id
    &&(assessUiicPrivateCarDirectConversion({
      parserId:extracted.preview.parserId,checksPassed:extracted.preview.checksPassed,
      warnings:extracted.preview.warnings,fields:extracted.preview.fields,
      commercialPremium:extracted.preview.commercialPremium,
    }).eligible||assessUiicGcvDirectConversion({
      parserId:extracted.preview.parserId,checksPassed:extracted.preview.checksPassed,
      warnings:extracted.preview.warnings,fields:extracted.preview.fields,
      commercialPremium:extracted.preview.commercialPremium,
    }).eligible);
  const tata18Parsers=new Set([
    "tata_aig_private_car_saod_n8n_native_pdf",
    "tata_aig_private_car_package_n8n_native_pdf",
    "tata_aig_private_car_bundled_n8n_native_pdf",
    "tata_aig_two_wheeler_bundled_n8n_native_pdf",
  ]);
  const freshPrintedIssue=extracted.preview.fields.find(f=>f.key==="policy_issuance_date")?.value??"";
  const printedIssueAccepted=Boolean(freshPrintedIssue
    &&extracted.preview.acceptedIssuanceDate===freshPrintedIssue
    &&policyDateDecision(freshPrintedIssue)!=="invalid"
    &&policyDateDecision(freshPrintedIssue)!=="future");
  const reverifiedTataFailedSource=Boolean(tataFailedSource
    &&extracted.preview.documentId===queued.document_id
    &&tata18Parsers.has(extracted.preview.parserId)
    &&hasVerifiedN8nParserEvidence(extracted.preview.parserId,
      extracted.preview.checksPassed,extracted.preview.warnings)
    &&printedIssueAccepted&&extracted.preview.premium);
  // A newly trained printed-date extractor necessarily changes the old
  // fingerprint. Accept this *narrow* legacy upgrade only if every previously
  // stored OCR key/value matches the freshly read PDF exactly and only the
  // new, source-certified issuance key is added.
  let reverifiedTataPrintedDateHold=false;
  if(heldReview && tata18Parsers.has(queued.parser_id??"")
    &&queued.last_error_code==="bulk_conversion_review_required"
    &&extracted.preview.documentId===queued.document_id
    &&extracted.preview.parserId===queued.parser_id
    &&printedIssueAccepted){
    const {data:old,error:oldError}=await admin.from("policy_intake_requests")
      .select("ocr_fields,final_policy_id").eq("id",id)
      .maybeSingle<{ocr_fields:{key:string;value:string}[]|null;final_policy_id:string|null}>();
    const previous=old?.ocr_fields??[];
    const fresh=new Map(extracted.preview.fields.map(field=>[field.key,field.value]));
    reverifiedTataPrintedDateHold=!oldError&&!old?.final_policy_id
      &&previous.length>0
      &&new Set(previous.map(field=>field.key)).size===previous.length
      &&previous.every(field=>field.key!=="policy_issuance_date"
        &&fresh.get(field.key)===field.value)
      &&fresh.size===previous.length+1;
  }
  // Backward-compatible once for old IFFCO MP/NEW queue rows. The old
  // fingerprint excluded the printed *internal* registration reference.
  // Re-verified live source fields and document ID remain authoritative.
  const sameReviewedFingerprint=extracted.preview.fingerprint===queued.extraction_fingerprint
    ||(queued.parser_id==="iffco_tokio_cv_native_pdf"
      &&(extracted.preview.legacyIffcoNewFingerprint===queued.extraction_fingerprint
        ||extracted.preview.legacyIffcoMachineFingerprint===queued.extraction_fingerprint
        ||extracted.preview.legacyIffcoMachineWithoutNewRefFingerprint===queued.extraction_fingerprint
        ||extracted.preview.legacyIffcoLoaderFuelFingerprint===queued.extraction_fingerprint
        ||extracted.preview.legacyIffcoLoaderFuelWithoutNewRefFingerprint===queued.extraction_fingerprint));
  // A specifically held legacy NIA prefix-only policy had no CPA field in
  // the old extraction fingerprint. An explicit one-policy confirmation may
  // upgrade that hold ONLY after re-reading the same current document and
  // passing the new source-labelled authority, CPA and mixed-GST evidence.
  // All unrelated stale PDFs, old holds and insurer variants still require
  // exact fingerprint identity. Never bulk-retry this legacy hold.
  const reverifiedNiaLegacyHold=heldReview
    &&queued.parser_id==="new_india_cv_native_pdf"
    &&queued.last_error_code==="missing_verified_vehicle_registration_number"
    &&extracted.preview.documentId===queued.document_id
    &&assessNiaNamedAuthorityUnregisteredConversion({
      parserId:extracted.preview.parserId,checksPassed:extracted.preview.checksPassed,
      warnings:extracted.preview.warnings,fields:extracted.preview.fields,
      commercialPremium:extracted.preview.commercialPremium,
    }).eligible;
  // The earlier UIIC GCV parser extracted the correct RTO but stamped it
  // with generic "Native PDF policy schedule" evidence. After fixing the
  // labelled Registration Authority source, the evidence-only fingerprint
  // changes. A one-policy Verify & Convert may upgrade precisely that hold,
  // but ONLY if the existing OCR's entire key/value set matches the freshly
  // verified PDF; no PDF fact, document, parser or policy identity may change.
  let reverifiedUiicRtoEvidenceHold=false;
  if(heldReview && queued.parser_id==="united_india_gcv_native_pdf"
    && queued.last_error_code==="rto_authority_not_verified"
    &&extracted.preview.documentId===queued.document_id
    &&extracted.preview.parserId===queued.parser_id
    &&assessStandardCommercialDirectConversion({
      parserId:extracted.preview.parserId,checksPassed:extracted.preview.checksPassed,
      warnings:extracted.preview.warnings,fields:extracted.preview.fields,
      commercialPremium:extracted.preview.commercialPremium,
    }).eligible){
    const {data:currentIntake,error:readError}=await admin.from("policy_intake_requests")
      .select("ocr_fields,final_policy_id").eq("id",id).maybeSingle<{
        ocr_fields:{key:string;value:string;evidence?:string|null}[]|null;final_policy_id:string|null;
      }>();
    const oldFields=currentIntake?.ocr_fields??[];
    const freshFields=extracted.preview.fields;
    const values=(fs:readonly {key:string;value:string}[])=>fs
      .map(f=>[f.key,f.value.trim()] as const)
      .sort((a,b)=>a[0].localeCompare(b[0]));
    const oldValues=values(oldFields),freshValues=values(freshFields);
    const rtoOld=oldFields.find(f=>f.key==="vehicle_rto_name");
    const rtoFresh=freshFields.find(f=>f.key==="vehicle_rto_name");
    reverifiedUiicRtoEvidenceHold=!readError&&!currentIntake?.final_policy_id
      &&oldFields.length>0&&oldFields.length===freshFields.length
      &&new Set(oldFields.map(f=>f.key)).size===oldFields.length
      &&new Set(freshFields.map(f=>f.key)).size===freshFields.length
      &&JSON.stringify(oldValues)===JSON.stringify(freshValues)
      &&rtoOld?.evidence==="Native PDF policy schedule"
      &&typeof rtoFresh?.evidence==="string"
      &&/\bRegistration Authority\b/i.test(rtoFresh.evidence)
      &&/\bRTO\b/i.test(rtoFresh.evidence);
  }
  // One original Chandigarh UIIC hold was saved before current-vehicle RTO
  // enrichment and canonical Tata Motors make normalization. It is recoverable
  // only when every other persisted PDF field matches the CURRENT document
  // exactly, the newly sourced city is CHANDIGARH, and the official source
  // profile independently passes all 18 checks. No older generic exception
  // or arbitrary RTO/make substitution can enter this narrow path.
  let reverifiedUiicChandigarhLegacyHold=false;
  if(heldReview&&queued.parser_id==="united_india_gcv_native_pdf"
    &&queued.last_error_code==="bulk_conversion_review_required"
    &&extracted.preview.documentId===queued.document_id
    &&extracted.preview.parserId===queued.parser_id
    &&extracted.preview.checksPassed===18
    &&extracted.preview.warnings.length===0
    &&assessUiicGcvDirectConversion({
      parserId:extracted.preview.parserId,checksPassed:extracted.preview.checksPassed,
      warnings:extracted.preview.warnings,fields:extracted.preview.fields,
      commercialPremium:extracted.preview.commercialPremium,
    }).eligible){
    const freshFields=extracted.preview.fields;
    const fresh=new Map(freshFields.map(f=>[f.key,f]));
    const name=fresh.get("vehicle_rto_name");
    const make=fresh.get("vehicle_make");
    const model=fresh.get("vehicle_model");
    const plate=fresh.get("vehicle_registration_number");
    if(fresh.size===freshFields.length
      &&name?.value==="CHANDIGARH"
      &&name.evidence==="UIIC PDF vehicle Registration Authority: CHANDIGARH UT (RLA AND STA) INDIA"
      &&make?.value==="Tata Motors"
      &&model?.value==="SIGNA 4832.TK BSVI 10X4 HD 29BX"
      &&/^CH\d{2}[A-Z]{1,3}\d{3,4}$/.test(plate?.value||"")){
      const {data:old,error:oldError}=await admin.from("policy_intake_requests")
        .select("ocr_fields,final_policy_id").eq("id",id)
        .maybeSingle<{ocr_fields:{key:string;value:string}[]|null;final_policy_id:string|null}>();
      const previous=old?.ocr_fields??[];
      const previousMap=new Map(previous.map(f=>[f.key,f.value.trim()]));
      reverifiedUiicChandigarhLegacyHold=!oldError&&!old?.final_policy_id
        &&previous.length>=20&&previousMap.size===previous.length
        &&freshFields.length===previous.length+1
        &&!previousMap.has("vehicle_rto_name")
        &&!previousMap.has("vehicle_rto_state")
        &&previousMap.get("vehicle_make")==="Tata"
        &&previous.every(f=>f.key==="vehicle_make"
          ?make.value==="Tata Motors"
          :fresh.get(f.key)?.value?.trim()===f.value.trim())
        &&freshFields.every(f=>previousMap.has(f.key)||f.key==="vehicle_rto_name");
    }
  }
  if(extracted.preview.documentId!==queued.document_id||
     (!(sameReviewedFingerprint||reverifiedNiaLegacyHold||reverifiedUiicRtoEvidenceHold||reverifiedUiicExtraction||reverifiedTataFailedSource||reverifiedTataPrintedDateHold) && !reverifiedHeldExtraction && !reverifiedUiicChandigarhLegacyHold)||
     (heldReview&&extracted.preview.parserId!==queued.parser_id)||
     !hasVerifiedN8nParserEvidence(extracted.preview.parserId,
       extracted.preview.checksPassed,extracted.preview.warnings))
    return fail("Source PDF","The current PDF, fingerprint or strict insurer verification is invalid. Recheck this Intake before booking.");

  const pdfField=(key:string)=>extracted.preview.fields.find(f=>f.key===key)?.value?.trim()??"";
  const manufacturingEvidence=resolveManufacturingYearEvidence(extracted.preview.fields);
  // A passed arithmetic/PDF check does not establish vehicle motor power.
  // Verify the separate CC/KW field before auto-taking over reviewer ownership.
  const isOdElectricTwoWheeler=extracted.preview.parserId==="icici_3005_od_n8n_native_pdf"
    && /^(TWP|TWO\s*-?\s*WHEELER)$/i.test(pdfField("vehicle_class"))
    && pdfField("vehicle_fuel_type").toLowerCase()==="electric";
  const verifiedKw=isOdElectricTwoWheeler
    ? normalizeVerifiedMotorPowerKw(pdfField("vehicle_motor_power_kw")):"";
  if(isOdElectricTwoWheeler&&!verifiedKw)
    return fail("Vehicle capacity","The current verified PDF extraction has no usable Motor CC/KW value. Review the PDF/parser; seating capacity or model number cannot be substituted.");

  // Tata responses intentionally omit a native-text issue date. The signing
  // proposal is accepted only by the PDF integrity/receipt cross-check in
  // previewSemiAutoN8nExtraction; never substitute receipt or cover start.
  const issuanceDate=pdfField("policy_issuance_date")
    ||extracted.preview.acceptedIssuanceDate||"";
  const decision=policyDateDecision(issuanceDate);
  if(decision==="invalid"||decision==="future")
    return fail("Policy issuance date","The original PDF does not contain a valid separately verified Policy Issued On date. Correct it through canonical onboarding; today's date is not substituted.");
  if(decision==="otp_required")
    return fail("Date approval","The verified original policy issue date requires the existing email OTP approval. This cannot be bypassed automatically.");

  // Validate the original PDF premium and its OD/NCB deduction before a
  // handoff can claim the Intake or create a canonical draft.
  let verifiedMoney:ReturnType<typeof mapVerifiedN8nMotorPremium>;
  // Issued-policy record import. The National GCV PDF is only eligible
  // when the original invoice separately certifies both tax bases, all
  // printed amounts and the <=5 paisa net rounding. An unpriced PA cover
  // cannot be interpreted as waived; CPA=0 denotes charged premium only.
  if(extracted.preview.parserId==="national_gcv_package_native_pdf"
    &&!extracted.preview.candidateCanonicalPremium)
    return fail("National record evidence","The original National GCV tax invoice did not independently reconcile the OD, paid driver, basic TP, GST and payable. Retain for review.");
  const digitNewCertified=assessGoDigitNewJcbDirectConversion({
    parserId:extracted.preview.parserId,checksPassed:extracted.preview.checksPassed,
    warnings:extracted.preview.warnings,fields:extracted.preview.fields,
    commercialPremium:extracted.preview.commercialPremium,
    candidateCanonicalPremium:extracted.preview.candidateCanonicalPremium,
  });
  if(extracted.preview.parserId==="go_digit_jcb_new_unregistered_native_pdf"
     &&!digitNewCertified.eligible)
    return fail("Go Digit NEW JCB evidence","Current PDF CPA/vehicle source is not certified: "+digitNewCertified.reason);
  const commercial=extracted.preview.commercialPremium;
  const iffco=extracted.preview.parserId==="iffco_tokio_cv_native_pdf";
  const nia=extracted.preview.parserId==="new_india_cv_native_pdf";
  const uiic=["united_india_gcv_native_pdf","united_india_gcv_punjab_split_gst_native_pdf","united_india_gcv_haryana_mahindra_split_gst_native_pdf"].includes(extracted.preview.parserId);
  const uiicPrivateCar=extracted.preview.parserId==="united_india_private_car_package_native_pdf";
  const productVariant=PRODUCT_VARIANT_PARSERS.has(extracted.preview.parserId);
  const heldCandidate=process.env.INSUREIT_ENABLE_HELD_INSURER_CANDIDATES==="1"
    &&heldParserIds.has(extracted.preview.parserId)
    &&Boolean(extracted.preview.candidateCanonicalPremium);
  if (commercial) {
    if(digitNewCertified.eligible){
      verifiedMoney=extracted.preview.candidateCanonicalPremium!;
    }else if(extracted.preview.parserId==="national_gcv_package_native_pdf"
      &&extracted.preview.candidateCanonicalPremium){
      verifiedMoney=extracted.preview.candidateCanonicalPremium;
    }else if(heldCandidate){
      // Exact PDF source, 18-check response, CPA and OD addon split already
      // verified in the independent held-insurer adapter.
      verifiedMoney=extracted.preview.candidateCanonicalPremium!;
    }else
    if(iffco){
      const assessment=assessIffcoAutoOnboarding({
        parserId:extracted.preview.parserId,
        checksPassed:extracted.preview.checksPassed,
        warnings:extracted.preview.warnings,
        fields:extracted.preview.fields,
        commercialPremium:commercial,
      });
      if(!assessment.eligible)
        return fail("IFFCO evidence","This IFFCO layout is not yet eligible for confirmed booking: "+assessment.reason);
      // IFFCO Net(B) includes separately printed CPA. Exact source-verified
      // amounts are split before canonical payload reconciliation.
      const cpaFields=extracted.preview.fields.filter(f=>f.key==="cpa_premium");
      if(cpaFields.length!==1)return fail("IFFCO CPA","Original PDF has ambiguous owner-driver CPA evidence.");
      try {verifiedMoney=mapVerifiedIffcoCommercialPremium(commercial,Number(cpaFields[0].value));}
      catch {return fail("IFFCO premium","IFFCO OD, TP, CPA, net, GST or gross differs from the original PDF.");}
    }else if(nia){
      const assessment=assessNiaNamedAuthorityUnregisteredConversion({
        parserId:extracted.preview.parserId,checksPassed:extracted.preview.checksPassed,
        warnings:extracted.preview.warnings,fields:extracted.preview.fields,
        commercialPremium:commercial,
      });
      if(!assessment.eligible)
        return fail("New India evidence","The current NIA PDF is not certified for direct booking: "+assessment.reason);
      const cpaFields=extracted.preview.fields.filter(f=>f.key==="cpa_premium");
      if(cpaFields.length!==1)
        return fail("New India CPA","Owner-driver CPA must be independently printed and verified.");
      try{verifiedMoney=mapVerifiedNiaCommercialPremium(commercial,Number(cpaFields[0].value));}
      catch{return fail("New India premium","Printed basic TP, CPA, paid-driver LL, mixed GST, net or gross is inconsistent.");}
    }else if(uiicPrivateCar){
      const assessment=assessUiicPrivateCarDirectConversion({
        parserId:extracted.preview.parserId,checksPassed:extracted.preview.checksPassed,
        warnings:extracted.preview.warnings,fields:extracted.preview.fields,
        commercialPremium:commercial,
      });
      if(!assessment.eligible)return fail("United India Private Car evidence",
        "The source-certified Private Car policy requires review: "+assessment.reason);
      try{verifiedMoney=mapVerifiedGoDigitCommercialPremium(commercial);}
      catch{return fail("United India Private Car premium","The printed OD after NCB, TP, tax or gross differs from the source.");}
    }else if(uiic){
      const assessment=assessUiicGcvDirectConversion({
        parserId:extracted.preview.parserId,checksPassed:extracted.preview.checksPassed,
        warnings:extracted.preview.warnings,fields:extracted.preview.fields,
        commercialPremium:commercial,
      });
      if(!assessment.eligible)return fail("United India GCV evidence",
        "The original UIIC vehicle schedule is not source-verified: "+assessment.reason);
      const uiicCpa=extracted.preview.fields.filter(f=>f.key==="cpa_premium");
      if(uiicCpa.length!==1)return fail("United India GCV CPA","Ambiguous or absent printed owner-driver CPA evidence.");
      try{verifiedMoney=mapVerifiedUiicGcvCommercialPremium(commercial,Number(uiicCpa[0].value));}
      catch{return fail("United India GCV premium","Printed CPA, OD/TP, mixed GST or gross does not reconcile.");}
    }else if(productVariant){
      const assessment=assessProductVariantDirectConversion({
        parserId:extracted.preview.parserId,checksPassed:extracted.preview.checksPassed,
        warnings:extracted.preview.warnings,fields:extracted.preview.fields,
        commercialPremium:commercial,
      });
      if(!assessment.eligible)return fail("Product variant evidence",
        "The current PDF requires a trained product-variant preflight: "+assessment.reason);
      try{verifiedMoney=mapVerifiedProductVariantPremium(commercial,extracted.preview.parserId);}
      catch{return fail("Product variant premium","The current PDF OD, TP, tax or gross is inconsistent.");}
    }else if(extracted.preview.parserId==="go_digit_cv_native_pdf"){
      // Existing working Go Digit premium/registration mapping is preserved.
      if (extracted.preview.checksPassed!==18 || extracted.preview.warnings.length)
        return fail("Premium","The Go Digit parser evidence is incomplete.");
    // Under the configured operational rule, a missing manufacturing year
    // may use the policy's separately printed registration year. This is a
    // labelled fallback, never a claim about manufacturer evidence or a
    // fabricated manufacturing date. All premium checks stay exact.
    for (const key of ["insured_name","policy_product","vehicle_manufacturing_year",
      "vehicle_capacity","vehicle_class"]) {
      if (!pdfField(key) && !(key==="vehicle_manufacturing_year" && manufacturingEvidence.year))
        return fail("Missing verified PDF field",
          key==="vehicle_manufacturing_year"
            ?"Neither manufacturing year nor usable registration-year fallback was extracted from the current PDF."
            :"The current Go Digit PDF does not independently verify "+key+". Review the original PDF or verified RC before booking.");
    }
    if (pdfField("policy_product")!=="Digit Commercial Vehicle Insurance")
      return fail("Policy product","The commercial product is not the verified combined Go Digit motor policy.");
    try {verifiedMoney=mapVerifiedGoDigitCommercialPremium(commercial);}
      catch {return fail("Premium","Printed OD, TP, net, GST and gross do not reconcile with the canonical form.");}
    }else{
      const assessment=assessStandardCommercialDirectConversion({
        parserId:extracted.preview.parserId,checksPassed:extracted.preview.checksPassed,
        warnings:extracted.preview.warnings,fields:extracted.preview.fields,
        commercialPremium:commercial,
      });
      if(!assessment.eligible)return fail("Commercial evidence",
        "This policy needs evidence review: "+assessment.reason);
      // Only source-verified zero-CPA layouts qualify for this standard
      // commercial split. Positive CPA requires a certified insurer mapper.
      try {verifiedMoney=mapVerifiedGoDigitCommercialPremium(commercial);}
      catch{return fail("Commercial premium","Printed OD, TP, net, GST and gross could not be reconciled.");}
    }
  } else {
    if (!extracted.preview.premium)
      return fail("Premium","A verified premium breakdown is missing.");
    try{verifiedMoney=mapVerifiedN8nMotorPremium(extracted.preview.premium);}
    catch{return fail("Premium","The independently verified premium, OD/NCB, or Tata liability allocation cannot be reconciled with canonical onboarding. Review the policy manually.");}
  }

  // An automatic onboarding draft is derived data, NOT a competing
  // authority. Every explicit Verify & Convert re-reads the current PDF and
  // replaces the old parser-generated draft under revision CAS, even when
  // a stale draft contains nonempty OCR values. Never use fill-empty-only
  // reconciliation as an identity or premium source of truth.
  // The existing current-document, duplicate, vehicle, customer, signature
  // and booking preflight checks still run after rebuilding this draft.
  // Tata exact one-off BH source repair: current original PDF and signing proof
  // must be verified before CAS. Use existing corrected mapper, never forge a
  // Bharat plate or overwrite the accepted issuance date.
  const agentATataRecovery=process.env.INSUREIT_ENABLE_AGENT_A_TATA_8D0360_RECOVERY==="1"
    &&ownership.intake_number==="PIR-261201-8D0360";
  let agentATataSha:string|null=null;
  let agentATataRepairRevision:number|null=null;
  if(agentATataRecovery){
    const docId=queued?.document_id;
    if(!docId)return fail("Tata recovery","Verified original document is unavailable.");
    const [intakeRecord,currentCopy,existingDraft]=await Promise.all([
      admin.from("policy_intake_requests").select("id,storage_bucket,storage_path")
        .eq("id",id).maybeSingle<{id:string;storage_bucket:string;storage_path:string}>(),
      admin.from("policy_intake_documents")
        .select("id,intake_id,is_current,storage_bucket,storage_path,file_size,mime_type")
        .eq("id",docId).eq("intake_id",id).eq("is_current",true)
        .maybeSingle<{id:string;intake_id:string;is_current:boolean;storage_bucket:string;storage_path:string;file_size:number;mime_type:string|null}>(),
      admin.from("policy_intake_onboarding_drafts").select("revision,draft_payload")
        .eq("intake_id",id)
        .maybeSingle<{revision:number;draft_payload:PolicyIntakeDraft}>(),
    ]);
    if(intakeRecord.error||currentCopy.error||existingDraft.error
      ||!intakeRecord.data||!currentCopy.data||!existingDraft.data)
      return fail("Tata recovery","The source or stale draft cannot be verified.");
    const proof=await attestAgentACurrentPdf({
      intake:intakeRecord.data,document:currentCopy.data,
      queue:{document_id:docId,extraction_fingerprint:queued?.extraction_fingerprint??""},
      preview:{documentId:extracted.preview.documentId,
        fingerprint:extracted.preview.fingerprint},
      download:async(bucket,path)=>{
        const out=await admin.storage.from(bucket).download(path);
        if(out.error||!out.data)throw Error("private_tata_pdf_unavailable");
        return new Uint8Array(await out.data.arrayBuffer());
      },
    });
    if(!proof.ok)
      return fail("Tata recovery","Current PDF bytes changed: "+proof.reason);
    const signature=extracted.preview.issuanceEvidence;
    const mapped=proposeTataBhDraftRegeneration(existingDraft.data.draft_payload,{
      intakeNumber:"PIR-261201-8D0360",
      currentDocumentId:currentCopy.data.id,queuedDocumentId:docId,
      currentFingerprint:extracted.preview.fingerprint,
      queuedFingerprint:queued?.extraction_fingerprint??"",
      expectedSha256:proof.sha256,originalPdfBytes:proof.pdfBytes,
      signedIssuanceVerified:signature?.verification==="detached_signature_integrity_verified"
        &&signature.proposedDate===issuanceDate,
      verifiedIssuanceDate:issuanceDate,parserId:extracted.preview.parserId,
      checksPassed:extracted.preview.checksPassed,
      warnings:extracted.preview.warnings,fields:extracted.preview.fields,
    });
    if(!mapped.ok)
      return fail("Tata recovery","The source-preserving BH regeneration was rejected: "+mapped.reason);
    const repaired=await admin.rpc("repair_ai_tata_8d0360_bh_draft_v1",{
      p_actor:agentAActor.id,p_doc:docId,
      p_fp:extracted.preview.fingerprint,p_sha:proof.sha256,
      p_revision:existingDraft.data.revision,
    });
    if(repaired.error||!Number.isInteger(repaired.data)
      ||repaired.data!==existingDraft.data.revision+1)
      return fail("Tata recovery","The one-time Bharat draft repair CAS was denied.");
    agentATataSha=proof.sha256;
    agentATataRepairRevision=repaired.data as number;
  }
  // Never re-overwrite the newly CAS-repaired BH draft: this verified handoff
  // returns its existing, unchanged revision and re-reads the current PDF.
  const forwarded=agentATataRecovery
    ?await prepareVerifiedN8nIntakeHandoff(id,queued.document_id,
      extracted.preview.fingerprint,true,false,undefined,undefined,false)
    :await prepareVerifiedN8nIntakeHandoff(id,queued.document_id,
      extracted.preview.fingerprint,true,false,undefined,undefined,true);
  if(agentATataRecovery&&agentATataRepairRevision!==null
     &&forwarded.ok&&forwarded.draftRevision!==agentATataRepairRevision)
    return fail("Tata recovery","The repaired draft revision changed during verified handoff.");
  if(!forwarded.ok)return fail("Canonical Intake handoff",forwarded.error);
  if(forwarded.draft.issuanceDate!==issuanceDate)
    return fail("Saved issuance date","The saved draft's issue date differs from the verified current PDF. Review it before booking; no existing manual value was overwritten.");
  if(forwarded.draftRevision<1)return fail("Draft revision","Canonical revision is unavailable.");
  // Canonical class/product must follow the verified insurer and vehicle layout.
  const variantParser=extracted.preview.parserId;
  const expectedCommercialClass=productVariant
    ?["zurich_kotak_private_car_tp_native_pdf","sbi_general_private_car_package_native_pdf"].includes(variantParser)?"PCP"
      :["go_digit_two_wheeler_od_native_pdf","hdfc_ergo_two_wheeler_tp_native_pdf","liberty_two_wheeler_tp_native_pdf"].includes(variantParser)?"TWP"
      :"MISD"
    :heldCandidate
      ?pdfField("vehicle_class")==="Private Car"?"PCP"
        :pdfField("vehicle_class")==="Goods Carrying Vehicle"?"GCV":""
      :uiicPrivateCar?"PCP":/Goods Carrying/i.test(pdfField("vehicle_class"))?"GCV":"MISD";
  const expectedCommercialProduct=productVariant
    ?variantParser==="go_digit_two_wheeler_od_native_pdf"?"SAOD"
      :variantParser==="sbi_general_private_car_package_native_pdf"?"Package"
      :"Third Party"
    :heldCandidate
      ?variantParser==="national_private_car_liability_only_native_pdf"?"Third Party"
        :variantParser==="oriental_private_car_standalone_od_native_pdf"?"SAOD":"Package"
      :"Package";
  if(commercial && (forwarded.draft.policyProduct!==expectedCommercialProduct
    || forwarded.draft.vehicleClass!==expectedCommercialClass
    || forwarded.draft.manufacturingYear!==manufacturingEvidence.year
    || forwarded.draft.capacity!==pdfField("vehicle_capacity")
    || (pdfField("vehicle_rto_name") && forwarded.draft.rtoName!==pdfField("vehicle_rto_name"))
    || (pdfField("vehicle_rto_state") && forwarded.draft.rtoState!==pdfField("vehicle_rto_state"))
    || (iffco && (forwarded.draft.registrationMode
           !==(pdfField("vehicle_registration_status")==="registration_pending"?"unregistered":"registered")
      ||(pdfField("vehicle_registration_status")==="registration_pending"
        ?!!forwarded.draft.registrationNo
        :forwarded.draft.registrationNo.replace(/[ -]/g,"").toUpperCase()
            !==pdfField("vehicle_registration_number").replace(/[ -]/g,"").toUpperCase())
      ||forwarded.draft.fuelType!==pdfField("vehicle_fuel_type")
      ||!verifyIffcoRtoHandoff({fields:extracted.preview.fields,draft:forwarded.draft}).ok
      ||!forwarded.draft.remarks.includes("IFFCO_FUEL_FROM_JCB_MODEL:")))))
    return fail("Verified commercial fields","The saved commercial identity, class, year, CC, any independently printed RTO value, fuel, registration status, source notes or Package selection differs from the verified PDF.");
  if(isOdElectricTwoWheeler
      && (forwarded.draft.vehicleClass!=="TWP"
        ||forwarded.draft.fuelType!=="Electric"
        ||forwarded.draft.capacity!==verifiedKw))
    return fail("Vehicle capacity","The saved class, fuel or motor capacity conflicts with the verified PDF CC/KW. Review the existing onboarding draft; automatic conversion will not overwrite it.");
  const normalizedIdentity=(value:string)=>value.normalize("NFKC").trim().replace(/\s+/g," ").toUpperCase();
  if(!pdfField("insured_name")||
     normalizedIdentity(pdfField("insured_name"))!==normalizedIdentity(forwarded.draft.insuredName)){
    return fail("Insured name","The current verified PDF did not produce a matching insured name in the freshly regenerated draft. Review the insurer-specific name mapping; no booking occurred.");
  }
  // The booking payload uses cpaOpted to determine whether CPA is charged.
  // An older saved draft can say "No" even when the verified PDF charges CPA:
  // matching only the numeric CPA field would silently understate the policy.
  // Never auto-opt-in or override an operator's saved selection.
  if(!verifiedCpaSelectionMatches(forwarded.draft.cpaOpted,Number(verifiedMoney.cpa)))
    return fail("Owner-driver CPA",
      "The verified PDF CPA premium and the saved CPA opt-in differ. Open Policy Onboarding and explicitly review both CPA amount and CPA selection before booking.");
  const sameMoney=(a:string,b:string)=>Number.isFinite(Number(a||"0"))
    && Number.isFinite(Number(b||"0")) && Math.round(Number(a||"0")*100)===Math.round(Number(b||"0")*100);
  if(!sameMoney(forwarded.draft.od,verifiedMoney.od)
    ||!sameMoney(forwarded.draft.addOnPremium??"0",verifiedMoney.addOnPremium)
    ||!sameMoney(forwarded.draft.tp,verifiedMoney.tp)
    ||!sameMoney(forwarded.draft.cpa,verifiedMoney.cpa)
    ||forwarded.draft.validFrom!==pdfField("policy_start_date")
    ||forwarded.draft.validUpto!==pdfField("policy_end_date")
    ||forwarded.draft.tpValidUpto!==pdfField("third_party_end_date")
    ||forwarded.draft.policyNo.replace(/[^A-Z0-9]/gi,"").toUpperCase()
      !==pdfField("policy_number").replace(/[^A-Z0-9]/gi,"").toUpperCase()){
    return fail("PDF reconciliation","Saved validity, policy number or premium differs from the current n8n-verified PDF. Review it before booking.");
  }

  // Only the certified New India GCV path: a correct PDF can still refer
  // to a chassis with an active, overlapping policy. Detect this read-only
  // before customer creation or any policy transaction; never auto-transfer
  // vehicle ownership or silently supersede another issued policy.
  if(nia){
    const chassis=pdfField("vehicle_chassis_number");
    if(!chassis)return fail("Vehicle identity","The current PDF does not verify a chassis number.");
    const {data:linkedVehicles,error:vehicleError}=await admin.from("vehicles")
      .select("id").eq("chassis_no",chassis).limit(2);
    if(vehicleError)return fail("Vehicle history","Existing vehicle ownership could not be checked. No policy was registered.");
    if((linkedVehicles??[]).length>1)
      return fail("Vehicle identity","Multiple vehicle masters share this chassis. Review and merge the identity before registering another policy.");
    const vehicleId=linkedVehicles?.[0]?.id;
    if(vehicleId){
      const {data:existing,error:historyError}=await admin.from("policies")
        .select("id,start_date,end_date,policy_no")
        .eq("vehicle_id",vehicleId).eq("status","active")
        .lte("start_date",pdfField("policy_end_date"))
        .gte("end_date",pdfField("policy_start_date"))
        .order("start_date",{ascending:false}).limit(2);
      if(historyError)return fail("Vehicle history","Existing policy coverage could not be checked. No policy was registered.");
      if(existing?.length){
        const first=existing[0];
        const ref=String(first.policy_no??"").replace(/[^A-Za-z0-9]/g,"");
        const suffix=ref.slice(-4);
        return fail("Existing active policy",
          "This chassis already has an active policy"+(suffix?" ending "+suffix:"")
          +" valid from "+first.start_date+" to "+first.end_date
          +", overlapping the New India PDF period. Review that policy in Policy Register and resolve the coverage/ownership decision before converting this Intake. No new policy was registered.");
      }
    }
  }

  // Use the same verified insured name and phone as normal onboarding.
  // One exact unique matching customer -> use it; no exact matching master
  // -> create a separate customer, EVEN if other names share the phone.
  // More than one exact match remains ambiguous and cannot be silently linked.
  const insured=forwarded.draft.insuredName.trim();
  const phone=forwarded.draft.phoneNo.replace(/\D/g,"").slice(-10);
  if(!insured||!/^\d{10}$/.test(phone))
    return fail("Customer identity","Insured name or mobile is missing from the verified Intake.");
  // A shared dealership/branch mobile can belong to many distinct insureds.
  // Read every bounded page and match BOTH exact normalized name and phone.
  // Never infer a customer from mobile alone or arbitrarily reject at 51.
  type Master = {id:string;phone:string;contact_name:string;company_name:string|null};
  const masters:Master[]=[];
  let customerLookupFailed=false;
  const PAGE=200, MAX_MATCHES=2000;
  for(let offset=0;offset<MAX_MATCHES;offset+=PAGE){
    const page=await admin.from("customers")
      .select("id,phone,contact_name,company_name").ilike("phone","%"+phone)
      .order("id",{ascending:true}).range(offset,offset+PAGE-1)
      .returns<Master[]>();
    if(page.error){customerLookupFailed=true;break;}
    masters.push(...(page.data??[]));
    if((page.data??[]).length<PAGE)break;
  }
  // Hitting the cap is an ambiguous identity lookup, never permission to
  // create a duplicate exact-identity customer.
  if(customerLookupFailed||masters.length>=MAX_MATCHES)
    return fail("Customer identity","Complete customer master lookup is unavailable or exceeds the review limit. No customer was created.");
  const norm=(v:string)=>v.normalize("NFKC").trim().replace(/\s+/g," ").toUpperCase();
  const exactMatches=masters.filter(c=>c.phone.replace(/\D/g,"").slice(-10)===phone
    && [c.company_name,c.contact_name].some(v=>norm(v??"")===norm(insured)));
  if(exactMatches.length>1)
    return fail("Customer identity","Multiple exact insured customer records exist. Select the correct customer in standard onboarding.");
  const payload=payloadFromDraft(forwarded.draft,id,forwarded.draftRevision,
    exactMatches[0]?.id??null);
  payload.resolution=exactMatches.length===1
    ?{selectedCustomerId:exactMatches[0].id}
    :{createNewCustomer:true};

  // The canonical engine independently validates active/overlapping policies,
  // actual vehicle ownership, intermediary scope, date OTP, Intake revision
  // and duplicate booking. Never set replacement/coverage approval shortcuts.
  // Exact-case recovery executes only under a separately approved OFF-by-default
  // feature gate. FIRST finish the source-derived draft revision, THEN claim it:
  // claiming before prepareVerifiedN8nIntakeHandoff would produce a stale CAS.
  // The independently reviewed PR #5460 RTO guard is still required.
  let agentARecoveryClaimed=false;
  if(process.env.INSUREIT_ENABLE_AGENT_A_IFFCO_797E39_RECOVERY==="1"
    &&ownership.intake_number==="PIR-261202-797E39"){
    const docId=queued?.document_id;
    if(!docId)return fail("IFFCO recovery","The verified source document was not available.");
    const [original,currentCopy,insurerMaster]=await Promise.all([
      admin.from("policy_intake_requests")
        .select("id,storage_bucket,storage_path").eq("id",id)
        .maybeSingle<{id:string;storage_bucket:string;storage_path:string}>(),
      admin.from("policy_intake_documents")
        .select("id,intake_id,is_current,storage_bucket,storage_path,file_size,mime_type")
        .eq("id",docId).eq("intake_id",id).eq("is_current",true)
        .maybeSingle<{id:string;intake_id:string;is_current:boolean;storage_bucket:string;storage_path:string;file_size:number;mime_type:string|null}>(),
      admin.from("insurance_companies").select("id,name")
        .eq("id",forwarded.draft.insurerId).eq("is_active",true)
        .maybeSingle<{id:string;name:string}>(),
    ]);
    if(original.error||currentCopy.error||insurerMaster.error||
      !original.data||!currentCopy.data||!insurerMaster.data||
      !/iffco[\s-]*tokio/i.test(insurerMaster.data.name))
      return fail("IFFCO recovery","Current source PDF or insurer master is unverified.");
    const pdfProof=await attestAgentACurrentPdf({
      intake:original.data,document:currentCopy.data,
      queue:{document_id:docId,extraction_fingerprint:queued?.extraction_fingerprint??""},
      preview:{documentId:extracted.preview.documentId,
        fingerprint:extracted.preview.fingerprint},
      download:async(bucket,path)=>{
        const out=await admin.storage.from(bucket).download(path);
        if(out.error||!out.data)throw Error("source_private_pdf_download_failed");
        return new Uint8Array(await out.data.arrayBuffer());
      },
    });
    if(!pdfProof.ok)
      return fail("IFFCO recovery","Current PDF bytes do not match verified source: "+pdfProof.reason);
    const source=verifyIffco797e39SourcePreflight({
      intakeNumber:ownership.intake_number,currentDocId:currentCopy.data.id,
      queuedDocId:docId,queueFingerprint:queued?.extraction_fingerprint??"",
      previewFingerprint:extracted.preview.fingerprint,pdfBytes:pdfProof.pdfBytes,
      pdfSha256:pdfProof.sha256,parserId:extracted.preview.parserId,
      checksPassed:extracted.preview.checksPassed,warnings:extracted.preview.warnings,
      fields:extracted.preview.fields,insurerMappedId:insurerMaster.data.id,
      draft:forwarded.draft,expectedDraftRevision:forwarded.draftRevision,
      currentDraftRevision:forwarded.draftRevision,
    });
    if(!source.ok)
      return fail("IFFCO recovery","Source identity or financial preflight rejected: "+source.reason);
    const claim=await admin.rpc("claim_ai_iffco_797e39_recovery_v1",{
      p_operator:agentAActor.id,p_document:docId,
      p_fingerprint:source.fingerprint,p_source_sha256:source.sourceSha256,
      p_revision:forwarded.draftRevision,
    });
    if(claim.error||claim.data!==id)
      return fail("IFFCO recovery","The exact-once recovery claim was denied. Review the original terminal attempt; do not replay.");
    agentARecoveryClaimed=true;
  }
  // The lower canonical engine is unchanged. A successful finalizer books
  // and closes the IFFCO ledger atomically; failures end the *new* claim only.
  const finishAgentA=async(state:"review_required"|"uncertain",failureCode:string)=>{
    if(!agentARecoveryClaimed||!queued?.document_id)return false;
    const out=await admin.rpc("finish_ai_iffco_797e39_recovery_v1",{
      p_intake:id,p_actor:agentAActor.id,p_document:queued.document_id,
      p_fingerprint:extracted.preview.fingerprint,
      p_state:state,p_failure_code:failureCode,
    });
    return !out.error&&out.data===true;
  };
  // Claim only AFTER the repair and source-confirmed handoff have finished.
  // A new Tata BH claim does not reset, replay or alter the old terminal attempt.
  let agentATataClaimed=false;
  if(agentATataRecovery){
    if(!queued?.document_id||!agentATataSha
       ||agentATataRepairRevision!==forwarded.draftRevision)
      return fail("Tata recovery","The repaired draft or source proof changed.");
    const recovery=await admin.rpc("claim_ai_tata_8d0360_bh_recovery_v1",{
      p_actor:agentAActor.id,p_doc:queued.document_id,
      p_fp:extracted.preview.fingerprint,p_sha:agentATataSha,
      p_revision:forwarded.draftRevision,
    });
    if(recovery.error||recovery.data!==id)
      return fail("Tata recovery","The independent once-only booking claim was denied. Do not replay the original terminal attempt.");
    agentATataClaimed=true;
  }
  const finishAgentATata=async(state:"review_required"|"uncertain",failureCode:string)=>{
    if(!agentATataClaimed||!queued?.document_id)return false;
    const out=await admin.rpc("finish_ai_tata_8d0360_bh_recovery_v1",{
      p_intake:id,p_actor:agentAActor.id,p_document:queued.document_id,
      p_fingerprint:extracted.preview.fingerprint,
      p_state:state,p_failure_code:failureCode,
    });
    return !out.error&&out.data===true;
  };
  // Both recovery claims are mutually exclusive by exact intake number.
  // The ordinary canonical motor engine is called ONCE, never in parallel.
  const booked=await onboardPolicy(payload).catch(async()=>{
    if(agentARecoveryClaimed)
      await finishAgentA("uncertain","canonical_outcome_unknown");
    if(agentATataClaimed)
      await finishAgentATata("uncertain","canonical_outcome_unknown");
    throw Error("agent_a_once_recovery_canonical_outcome_unknown");
  });
  if((agentARecoveryClaimed||agentATataClaimed)&&!booked.ok){
    const deterministic=["validation","permission","customer_match","ownership_conflict","business_conflict"]
      .includes(booked.kind);
    const status=deterministic?"review_required":"uncertain";
    const reason=deterministic?"canonical_booking_review":"canonical_outcome_unknown";
    const finished=agentARecoveryClaimed
      ?await finishAgentA(status,reason)
      :await finishAgentATata(status,reason);
    if(!finished)
      return fail("Booking status","The new recovery claim could not be safely finalized; reconcile the Policy Register before any repeat.");
  }
  if(booked.ok){
    revalidatePath("/development/ai-policy-onboarding");
    revalidatePath("/policy-intakes");
    return{ok:true,ready:true,issues:[],policyId:booked.policyId,policyCode:booked.policyCode};
  }
  if(booked.kind==="customer_match")return fail("Customer identity",
    "A verified exact-name customer match now exists or multiple candidates need selection. No duplicate customer was created.");
  if(booked.kind==="ownership_conflict")return fail("Vehicle ownership",
    "An existing vehicle belongs to a different customer. Use the audited Transfer Vehicle workflow.");
  if(booked.kind==="business_conflict")return fail("Policy history",
    "The canonical coverage or policy-history check requires review; no booking was performed.");
  return fail("Canonical booking",booked.error);
}

export async function reassessVerifiedUiicHaryanaReview(
  id:string,confirmed:boolean,
):Promise<SemiAutoActionResult>{
  await requireDevelopmentPolicyOperator(id);
  const reject=(message:string):SemiAutoActionResult=>({
    ok:false,ready:false,issues:[issue("Booking reconciliation",message)],
  });
  if(confirmed!==true)return reject("Confirm the single reviewed United India policy before reassessment.");
  const admin=createSupabaseAdminClient();
  const {data:intake,error:intakeError}=await admin.from("policy_intake_requests")
    .select("id,intake_number,created_at,ocr_fields,status,policy_type,final_policy_id").eq("id",id)
    .maybeSingle<PolicyIntakeDuplicateCandidate & {policy_type:string|null;final_policy_id:string|null}>();
  if(intakeError||!intake||intake.policy_type!=="motor"||intake.final_policy_id
      ||!["processing","ready_for_review","in_review","needs_attention"].includes(intake.status))
    return reject("Only an open, unbooked motor Intake can be reassessed.");
  const [queueResult,ledgerResult,documentResult,linkedResult]=await Promise.all([
    admin.from("policy_intake_ai_processing_queue")
      .select("state,parser_id,checks_passed,exception_codes,document_id,extraction_fingerprint")
      .eq("intake_id",id).maybeSingle(),
    admin.from("policy_intake_ai_auto_booking_attempts")
      .select("state,failure_code,document_id,extraction_fingerprint,policy_id")
      .eq("intake_id",id).maybeSingle(),
    admin.from("policy_intake_documents").select("id")
      .eq("intake_id",id).eq("is_current",true).maybeSingle(),
    admin.from("policy_documents").select("policy_id").eq("source_intake_id",id).limit(1),
  ]);
  if(queueResult.error||ledgerResult.error||documentResult.error||linkedResult.error)
    return reject("Intake, ledger, or policy-document safety checks are unavailable.");
  const q=queueResult.data,l=ledgerResult.data,doc=documentResult.data;
  if(!q||!l||!doc||linkedResult.data?.length
    ||q.state!=="verified"
    ||q.parser_id!=="united_india_gcv_haryana_mahindra_split_gst_native_pdf"
    ||q.checks_passed!==18||!Array.isArray(q.exception_codes)||q.exception_codes.length!==0
    ||l.state!=="review_required"||l.failure_code!=="commercial_evidence_review"
    ||l.policy_id||!q.extraction_fingerprint
    ||q.document_id!==doc.id||l.document_id!==doc.id
    ||l.extraction_fingerprint!==q.extraction_fingerprint)
    return reject("Only the unchanged 18-check Haryana PDF and its exact prior review hold can be reassessed. Claimed, uncertain or booked ledgers remain blocked.");
  const duplicates=await loadPolicyIntakeDuplicateMatches(admin,[intake]);
  if(!duplicates.ok||duplicates.matches.has(id))
    return reject("Duplicate policy safety check failed or found an existing policy.");
  // This action does not change ledger state or issue a separate booking.
  // The existing action re-downloads the current PDF, checks source evidence,
  // resolves customer and vehicle identity and uses canonical booking.
  return convertVerifiedAiIntake(id,true);
}

export async function bookSemiAutoIntake(id: string, confirmed: boolean): Promise<SemiAutoActionResult> {
  await requireDevelopmentPolicyOperator(id);
  if (isN8nWorkbenchPrimary()) return { ok: false, ready: false, issues: [issue("n8n review",
    "Booking from this AI workbench is disabled while n8n training and canonical onboarding integration are being validated.", "Approval")] };
  if (confirmed !== true) return { ok: false, ready: false, issues: [issue("Authorization", "Explicit booking confirmation is required.", "Approval")] };
  const inspection = await inspectIntake(id);
  if (!inspection.ok || inspection.issues.length) return { ok: inspection.ok, ready: false, issues: inspection.issues };
  // Claim the Intake and create/resume its canonical onboarding draft only after the dry-run passes.
  const prepared = await preparePolicyIntakeHandoff(id);
  if (!prepared.ok) return { ok: false, ready: false, issues: [issue("Intake handoff", prepared.error)] };
  // Reread the authoritative saved draft and revision; no stale browser payload is accepted.
  const verified = await inspectIntake(id);
  if (!verified.ok || verified.issues.length) return { ok: verified.ok, ready: false, issues: verified.issues };
  const bookingPayload = payloadFromDraft(verified.draft, id, verified.revision, prepared.matchedCustomerId);
  const result = await onboardPolicy(bookingPayload);
  if (result.ok) {
    revalidatePath("/development/ai-policy-onboarding");
    return { ok: true, ready: true, issues: [], policyId: result.policyId, policyCode: result.policyCode };
  }
  if (result.kind === "customer_match") {
    return { ok: false, ready: false, issues: [issue("Customer matching", "Customer identity needs a human decision. " + result.candidates.length + " possible customer record(s) were found. Select the correct customer or create a new customer in standard onboarding.", "Customer")] };
  }
  if (result.kind === "ownership_conflict") {
    return { ok: false, ready: false, issues: [issue("Vehicle ownership", "Vehicle " + result.conflict.registrationNumber + " belongs to another customer. Resolve it through the audited Vehicle Transfer workflow.", "Vehicle")] };
  }
  if (result.kind === "business_conflict") {
    const conflict = result.conflict;
    const descriptions: Record<typeof conflict.type, string> = {
      manufacturer_unknown: "Manufacturer is not recognized in the master. Correct the vehicle make.",
      vehicle_identity_conflict: "Registration, chassis or engine differs from the existing vehicle. " + (conflict.type === "vehicle_identity_conflict" ? conflict.message : ""),
      policy_duplicate: "This policy number is already registered. Review the existing policy.",
      coverage_overlap: "Policy coverage overlaps an existing policy. Review the current coverage period.",
      active_policy_notice: "An active policy exists for this vehicle. Confirm its history through standard onboarding.",
      expired_policy_history: "An expired policy exists for this vehicle. Review the coverage history through standard onboarding.",
      coverage_gap: "There is a coverage gap before this policy starts. Review the period in standard onboarding.",
    };
    return { ok: false, ready: false, issues: [issue("Policy conflict", descriptions[conflict.type], "Policy")] };
  }
  return { ok: false, ready: false, issues: [issue(result.kind, result.error, "Policy")] };
}

/** Assign a human reviewer ONLY after the operator explicitly requests it.
 * Viewing, parsing and failed automatic bookings never call this action.
 * Claimed/uncertain auto-bookings cannot be taken over before reconciliation.
 */
export async function sendAiIntakeForManualReview(
  id:string,confirmed:boolean,reason="IT Super User explicitly approved transfer to Manual Onboarding",
):Promise<{ok:boolean;error?:string}>{
  const actor=await requireDevelopmentPolicyOperator(id);
  if(actor.role!=="it_super_user")return{ok:false,error:"Only IT Super User can transfer an Intake between queues."};
  if(!confirmed)return{ok:false,error:"Explicit transfer confirmation is required."};
  if(reason.trim().length<12||reason.length>500)return{ok:false,error:"A transfer reason of 12–500 characters is required."};
  const admin=createSupabaseAdminClient();
  const {data:source,error:sourceError}=await admin.from("policy_intake_requests")
    .select("id,intake_number,status,created_at,ocr_fields").eq("id",id)
    .maybeSingle<PolicyIntakeDuplicateCandidate>();
  if(sourceError||!source)return{ok:false,error:"The Intake could not be verified before transfer."};
  const duplicates=await loadPolicyIntakeDuplicateMatches(admin,[source]);
  if(!duplicates.ok)return{ok:false,error:"Duplicate protection is unavailable; transfer blocked."};
  if(duplicates.matches.has(id))return{ok:false,error:"This Intake is a confirmed duplicate and cannot enter pending Manual Onboarding."};
  const {data,error}=await admin.rpc("move_policy_intake_automation_to_manual_v2",{
    p_intake_id:id,p_actor_id:actor.id,p_reason:reason.trim(),
  });
  if(error||data!==true)return{ok:false,error:"Transfer blocked: check duplicate, AI lease, booking attempts and intake ownership."};
  await recordDailyWorkflowActivity(admin,{actorId:actor.id,table:"policy_intake_requests",
    recordId:id,action:"policy_intake_lane_transferred_to_manual"});
  revalidatePath("/development/ai-policy-onboarding");
  revalidatePath("/policy-intakes");
  return{ok:true};
}

export async function editSemiAutoIntake(id: string, takeOver = false): Promise<SemiAutoActionResult> {
  await requireDevelopmentPolicyOperator(id);
  if (isN8nWorkbenchPrimary()) return { ok: false, ready: false, issues: [issue("n8n review",
    "Use the standard Intake Review or canonical Policy Onboarding route for manual corrections. This workbench does not claim or overwrite Intakes.")] };
  // Only a second, explicitly confirmed action may take ownership of an assigned
  // Intake. The canonical handoff verifies permissions, duplicates and the live
  // assignee again and atomically claims the record before opening its draft.
  const handoff = await preparePolicyIntakeHandoff(id, takeOver === true);
  if (!handoff.ok) {
    if (handoff.conflict) {
      return {
        ok: false, ready: false, assignmentConflict: { reviewerName: handoff.reviewerName },
        issues: [issue("Reviewer assignment", handoff.error)],
      };
    }
    return { ok: false, ready: false, issues: [issue("Intake handoff", handoff.error)] };
  }
  return { ok: true, ready: false, issues: [], editUrl: "/policies/new?intake_id=" + encodeURIComponent(id) };
}

/**
 * Explicit semi-automated handoff. Re-extract n8n server-side and verify the
 * reviewed document + fingerprint before calling the canonical Intake draft
 * preparation. The canonical Policy Onboarding page remains responsible for
 * all editable fields, manual verification, approval, and final booking.
 */
export async function continueVerifiedN8nIntakeToOnboarding(
  id: string, documentId: string, fingerprint: string, confirmed: boolean, takeOver = false, fillEmptyFields = false,
  reviewerConfirmedSigningDate?:{
    date:string;documentSha256:string;expectedDraftRevision:number|null;expectedPreviousDate:string|null;
  },
): Promise<{ ok: boolean; editUrl?: string; error?: string; existingDraft?:boolean; assignmentConflict?: { reviewerName: string } }> {
  await requireDevelopmentPolicyOperator(id);
  // Do not claim or create a draft for someone who cannot open /policies/new.
  await requirePolicyCreator();
  if (!isN8nWorkbenchPrimary() || confirmed !== true) {
    return { ok: false, error: "A confirmed n8n-primary review is required before forwarding to Policy Onboarding." };
  }
  const handoff = await prepareVerifiedN8nIntakeHandoff(id,documentId,fingerprint,takeOver===true,fillEmptyFields===true,undefined,reviewerConfirmedSigningDate,false,true);
  if (!handoff.ok) {
    if (handoff.conflict) return { ok:false,error:handoff.error,assignmentConflict:{reviewerName:handoff.reviewerName} };
    return { ok:false,error:handoff.error };
  }
  revalidatePath("/development/ai-policy-onboarding");
  revalidatePath("/policy-intakes");
  revalidatePath("/policy-intakes/" + encodeURIComponent(id));
  return { ok:true,editUrl:"/policies/new?intake_id=" + encodeURIComponent(id),
    existingDraft:handoff.existingDraft === true };
}

/**
 * Read-only, source-verified comparison for older ICICI drafts. It does not
 * change queue state, reviewer, draft or registered policies.
 */
export type ReviewedIciciDraftComparison =
  | {ok:false;error:string}
  | {ok:true;intakeId:string;documentId:string;fingerprint:string;revision:number;
     savedIssueDate:string;pdfIssueDate:string;
     missingFields:string[];otherConflicts:string[];
     policyNumber:string;parserId:string;
     verifiedCpa:string;savedCpa:string;savedCpaOpted:"Yes"|"No";
     cpaNeedsReview:boolean;};

export async function reviewIciciVerifiedDraftRepair(id:string):Promise<ReviewedIciciDraftComparison>{
  await requireDevelopmentPolicyOperator(id);
  await requirePolicyCreator();
  if(!isN8nWorkbenchPrimary())return{ok:false,error:"n8n-primary verification is disabled."};
  const admin=createSupabaseAdminClient();
  const {data:queue,error:queueError}=await admin.from("policy_intake_ai_processing_queue")
    .select("state,document_id,extraction_fingerprint,checks_passed,exception_codes")
    .eq("intake_id",id).maybeSingle<{state:string;document_id:string;extraction_fingerprint:string|null;checks_passed:number;exception_codes:string[]}>();
  if(queueError||!queue||queue.checks_passed!==13||!queue.extraction_fingerprint
      ||!["exception","verified"].includes(queue.state)
      ||queue.exception_codes.some(code=>code!=="booking_review_required"))
    return{ok:false,error:"Only an independently validated ICICI draft held for booking review can be reconciled."};
  const {data:existing,error:draftError}=await admin.from("policy_intake_onboarding_drafts")
    .select("revision,draft_payload").eq("intake_id",id)
    .maybeSingle<{revision:number;draft_payload:PolicyIntakeDraft}>();
  if(draftError||!existing?.draft_payload)
    return{ok:false,error:"No previously saved onboarding draft exists for this Intake."};
  const extracted=await previewSemiAutoN8nExtraction(id);
  if(!extracted.ok)return{ok:false,error:extracted.error};
  const preview=extracted.preview;
  if(preview.documentId!==queue.document_id
    ||preview.fingerprint!==queue.extraction_fingerprint
    ||preview.checksPassed!==13||preview.warnings.length
    ||!["icici_3005_n8n_native_pdf","icici_3005_od_n8n_native_pdf"].includes(preview.parserId))
    return{ok:false,error:"The current verified PDF is different or has incomplete checks; reprocess and review before changing any saved draft."};
  if (!preview.premium) return {ok:false,error:"Only ICICI's complete printed premium breakdown can be reconciled here."};
  const pdfField=(key:string)=>preview.fields.find(field=>field.key===key)?.value?.trim()??"";
  const pdfIssueDate=pdfField("policy_issuance_date");
  if(policyDateDecision(pdfIssueDate)==="invalid"||policyDateDecision(pdfIssueDate)==="future")
    return{ok:false,error:"The PDF does not establish a valid separately printed issuance date."};
  const draft=existing.draft_payload;
  // No sensitive PDF text, signed URL, or raw policy data is logged.
  const fields:[keyof PolicyIntakeDraft,string][]=[
    ["insuredName",pdfField("insured_name")],["policyNo",pdfField("policy_number")],
    ["validFrom",pdfField("policy_start_date")],["validUpto",pdfField("policy_end_date")],
    ["tpValidUpto",pdfField("third_party_end_date")],
    ["vehicleClass",pdfField("vehicle_class")],["model",pdfField("vehicle_model")],
    ["fuelType",pdfField("vehicle_fuel_type")],["capacity",pdfField("vehicle_motor_power_kw")],
    ["manufacturingYear",pdfField("vehicle_manufacturing_year")],
  ];
  const missingFields=fields.filter(([key,val])=>val&&!String(draft[key]??"").trim()).map(([key])=>key);
  // Do not silently overwrite conflicts other than explicitly approved issue date.
  // Other strict identity/coverage/premium comparisons remain in the converter.
  const otherConflicts=fields.filter(([key,val])=>val&&String(draft[key]??"").trim()
    && key!=="model"&&key!=="vehicleClass"&&key!=="fuelType"
    && String(draft[key]??"").trim().toUpperCase()!==val.toUpperCase()).map(([key])=>key);
  const verifiedCpa=String(preview.premium.cpa);
  const savedCpa=String(draft.cpa??"");
  const savedCpaOpted=draft.cpaOpted==="Yes"?"Yes" as const:"No" as const;
  const cpaNeedsReview=(savedCpaOpted==="Yes")!==(preview.premium.cpa>0)
    || (savedCpa!=="" && Number(savedCpa)!==preview.premium.cpa);
  return{ok:true,intakeId:id,documentId:queue.document_id,
    fingerprint:preview.fingerprint,revision:existing.revision,
    savedIssueDate:draft.issuanceDate??"",pdfIssueDate,missingFields,
    otherConflicts,policyNumber:pdfField("policy_number"),parserId:preview.parserId,
    verifiedCpa,savedCpa,savedCpaOpted,cpaNeedsReview};
}

/** Separate explicit operator confirmation; applies NO policy booking. */
export async function applyReviewedIciciDraftRepair(
  id:string, documentId:string, fingerprint:string,
  revision:number,expectedSavedIssueDate:string,confirmed:boolean,
):Promise<{ok:boolean;error?:string;revision?:number}>{
  await requireDevelopmentPolicyOperator(id);
  await requirePolicyCreator();
  if(confirmed!==true||!Number.isSafeInteger(revision)||revision<1)
    return{ok:false,error:"Review the verified PDF changes and explicitly confirm before applying."};
  const review=await reviewIciciVerifiedDraftRepair(id);
  if(!review.ok)return review;
  if(review.documentId!==documentId||review.fingerprint!==fingerprint
    ||review.revision!==revision||review.savedIssueDate!==expectedSavedIssueDate)
    return{ok:false,error:"The saved draft or PDF changed; refresh the comparison. No changes were applied."};
  const out=await prepareVerifiedN8nIntakeHandoff(id,documentId,fingerprint,true,true,{
    expectedPrevious:expectedSavedIssueDate,expectedRevision:revision,
  });
  if(!out.ok)return{ok:false,error:out.error};
  revalidatePath("/development/ai-policy-onboarding");
  revalidatePath("/policy-intakes/"+encodeURIComponent(id));
  return{ok:true,revision:out.draftRevision};
}

/**
 * The existing Development workbench uses the n8n bridge only after a
 * deliberate button click and the same reviewer + finalizer permissions.
 * Preview is read-only and never marks the Intake as bookable.
 */
export async function previewSemiAutoN8nIntake(id: string): Promise<SemiAutoN8nResult> {
  await requireDevelopmentPolicyOperator(id);
  return previewSemiAutoN8nExtraction(id);
}

export type AiCustomerCandidateReview =
  | {ok:false;error:string}
  | {ok:true;insuredName:string|null;mobileLast4:string;otherOpenIntakes:number|null;
      candidates:Array<{id:string;customerCode:string;displayName:string;
        nameMatch:"verified_exact"|"different"|"unverified"}>;
      truncated:boolean;verificationNote:string};

/**
 * Phase 2 (read-only): a focused customer identity decision preview.
 * The current signed PDF must be reverified by n8n before proposing any
 * insured name. A shared mobile number is NOT proof of matching identity.
 * There is no customer creation, linking, decision persistence or booking here.
 */
export async function reviewAiIntakeCustomerCandidates(id:string):Promise<AiCustomerCandidateReview>{
  await requireDevelopmentPolicyOperator(id);
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)){
    return {ok:false,error:"Invalid Intake reference."};
  }
  const admin=createSupabaseAdminClient();
  const {data:intake,error:intakeError}=await admin.from("policy_intake_requests")
    .select("id,status,customer_mobile").eq("id",id)
    .maybeSingle<{id:string;status:string;customer_mobile:string}>();
  if(intakeError || !intake ||
    !["ready_for_review","in_review","needs_attention","processing"].includes(intake.status)){
    return {ok:false,error:"This Intake is no longer open for customer review."};
  }
  const normalizedPhone=(v:string)=>v.replace(/\D/g,"").slice(-10);
  const phone=normalizedPhone(intake.customer_mobile??"");
  if(!/^\d{10}$/.test(phone)){
    return {ok:false,error:"The Intake mobile number requires correction before customer matching."};
  }
  // Prefix/country-code formats vary across customer masters. Query by the
  // last 10 digits but require exact post-normalization equality on every hit.
  const {data:rows,error}=await admin.from("customers")
    .select("id,customer_code,contact_name,company_name,phone")
    .ilike("phone","%"+phone).limit(51)
    .returns<Array<{id:string;customer_code:string;contact_name:string;
      company_name:string|null;phone:string}>>();
  if(error)return {ok:false,error:"Customer master lookup is temporarily unavailable."};
  const candidates=(rows??[]).filter(row=>normalizedPhone(row.phone)===phone);
  // Another Intake using the same mobile is a review signal, not evidence
  // that the insured names are different or customers should be merged.
  const group=await admin.from("policy_intake_requests")
    .select("id",{count:"exact",head:true}).eq("customer_mobile",intake.customer_mobile)
    .in("status",["processing","ready_for_review","in_review","needs_attention"]);
  const otherOpenIntakes=group.error||group.count===null?null:Math.max(0,group.count-1);
  // A truncated result must NEVER be treated as a unique identity.
  const truncated=(rows??[]).length>=51;
  const extraction=await previewSemiAutoN8nExtraction(id);
  const pdfName=extraction.ok
    ? extraction.preview.fields.find(v=>v.key==="insured_name")?.value?.trim()??""
    : "";
  const normalizedName=(v:string)=>v.normalize("NFKC").replace(/\s+/g," ").trim().toUpperCase();
  const trustedName=pdfName && extraction.ok && extraction.preview.checksPassed===13 && extraction.preview.warnings.length===0
    ? pdfName:null;
  return {
    ok:true,insuredName:trustedName,mobileLast4:phone.slice(-4),otherOpenIntakes,truncated,
    candidates:candidates.slice(0,50).map(row=>({
      id:row.id,customerCode:row.customer_code,
      displayName:row.company_name?.trim()||row.contact_name,
      nameMatch:!trustedName?"unverified"
        :[row.company_name,row.contact_name].some(value=>normalizedName(value??"")===normalizedName(trustedName))
        ?"verified_exact":"different",
    })),
    verificationNote:trustedName
      ?"Insured name verified against the current PDF; matching is informational only. Explicit customer linking still requires canonical onboarding checks."
      :"Insured name could not be independently verified from the current PDF. All customer candidates require manual identity review.",
  };
}

/**
 * Explicit authorized reset of an already processed queue row. Never alters
 * OCR, saved onboarding drafts, customers, vehicles or registered policies.
 * The worker independently re-checks current PDF at the next scheduled run.
 */
/**
 * Refuse destructive queue resets / draft replacement while any automatic
 * booking or one-time recovery ledger is claimed, uncertain or booked.
 * Fail closed if a ledger cannot be read; no writes occur in this helper.
 */
async function aiReprocessBookingLedgerError(intakeId:string):Promise<string|null>{
  const admin=createSupabaseAdminClient();
  const hold=await checkAiBookingReprocessHold(async table=>{
    const {data,error}=await admin.from(table).select("state")
      .eq("intake_id",intakeId).maybeSingle<{state:string}>();
    return {state:data?.state??null,error:!!error};
  });
  if(hold==="booking_ledger_unavailable")
    return "Booking reconciliation could not be verified; reprocessing was not started.";
  if(hold==="booking_reconciliation_required")
    return "This Intake has a claimed, uncertain or booked automatic transaction. Reconcile its booking history before replacing or reprocessing its PDF evidence.";
  return null;
}

export async function reprocessAiPolicyIntake(id: string): Promise<{ok:boolean;error?:string}> {
  await requireDevelopmentPolicyOperator(id);
  if(!aiQueueEnabled())return{ok:false,error:"The automatic extraction queue is not enabled."};
  const admin=createSupabaseAdminClient();
  // A reprocess request cannot reopen a registered/completed policy or
  // override the canonical Policy Intake duplicate exclusion.
  const {data:intake,error:intakeError}=await admin.from("policy_intake_requests")
    .select("id,intake_number,status,policy_type,final_policy_id,created_at,ocr_fields")
    .eq("id",id).maybeSingle();
  if(intakeError||!intake||intake.policy_type!=="motor"
    ||!["processing","ready_for_review","in_review","needs_attention"].includes(intake.status)
    ||intake.final_policy_id){
    return{ok:false,error:"Only an open, unregistered Motor Intake can be reprocessed."};
  }
  const bookingHold=await aiReprocessBookingLedgerError(id);
  if(bookingHold)return{ok:false,error:bookingHold};
  const duplicates=await loadPolicyIntakeDuplicateMatches(admin,[intake]);
  if(!duplicates.ok)return{ok:false,error:"Duplicate safety check is unavailable; no queue change was made."};
  if(duplicates.matches.has(id))return{ok:false,error:"This Intake is a duplicate. Resolve it in Policy Intake before reprocessing."};
  const {data:copy,error:copyError}=await admin.from("policy_intake_documents")
    .select("id").eq("intake_id",id).eq("is_current",true)
    .maybeSingle<{id:string}>();
  if(copyError||!copy)return{ok:false,error:"The current private policy PDF must be available before reprocessing."};
  const {data:row,error:rowError}=await admin.from("policy_intake_ai_processing_queue")
    .select("document_id,state,processed_at").eq("intake_id",id)
    .maybeSingle<{document_id:string;state:string;processed_at:string|null}>();
  if(rowError||!row)return{ok:false,error:"The Intake has not entered the automatic queue yet."};
  if(row.document_id!==copy.id)return{ok:false,error:"The PDF changed; wait for the queue to register the new document version."};
  if(row.state==="processing"||row.state==="pending")return{ok:false,error:"This Intake is already queued or being processed."};
  if(row.processed_at && Date.now()-new Date(row.processed_at).getTime()<60_000)
    return{ok:false,error:"This Intake was just processed. Recheck after the current result has been reviewed."};
  const {data:updated,error:updateError}=await admin.from("policy_intake_ai_processing_queue")
    .update({state:"pending",exception_codes:[],field_keys:[],parser_id:null,
      extraction_fingerprint:null,checks_passed:0,
      lease_id:null,leased_until:null,attempts:0,retry_after:new Date().toISOString(),
      processed_at:null,last_error_code:null,updated_at:new Date().toISOString()})
    .eq("intake_id",id).eq("document_id",copy.id)
    .in("state",["exception","verified","unsupported","failed"])
    .select("intake_id").maybeSingle<{intake_id:string}>();
  if(updateError||!updated)return{ok:false,error:"The queue changed; refresh the Intake before trying again."};
  revalidatePath("/development/ai-policy-onboarding");
  return{ok:true};
}

/**
 * One-click, explicit fresh parse for an open Motor Intake. The verified
 * current PDF is re-read through n8n, then replaces the active parser-owned
 * OCR and saved onboarding draft. It never books or creates master records.
 */
export async function reparseAndReplaceAiPolicyIntakeDraft(
  id:string,
):Promise<{ok:boolean;editUrl?:string;error?:string}> {
  await requireDevelopmentPolicyOperator(id);
  await requirePolicyCreator();
  if(!isN8nWorkbenchPrimary())return{ok:false,error:"The n8n review workbench is not enabled."};
  const admin=createSupabaseAdminClient();
  const {data:intake,error}=await admin.from("policy_intake_requests")
    .select("id,intake_number,status,policy_type,final_policy_id,created_at,ocr_fields")
    .eq("id",id).maybeSingle();
  if(error||!intake||intake.policy_type!=="motor"
      ||!(["processing","ready_for_review","in_review","needs_attention"].includes(intake.status))
      ||intake.final_policy_id){
    return{ok:false,error:"Only an open, unbooked Motor Intake can be reparsed."};
  }
  const bookingHold=await aiReprocessBookingLedgerError(id);
  if(bookingHold)return{ok:false,error:bookingHold};
  const duplicate=await loadPolicyIntakeDuplicateMatches(admin,[intake]);
  if(!duplicate.ok)return{ok:false,error:"Duplicate verification is unavailable; nothing was replaced."};
  if(duplicate.matches.has(id))return{ok:false,error:"This Intake is a duplicate and cannot be reparsed into an onboarding draft."};
  const {data:currentDocument,error:documentError}=await admin.from("policy_intake_documents")
    .select("id").eq("intake_id",id).eq("is_current",true)
    .maybeSingle<{id:string}>();
  if(documentError||!currentDocument)return{ok:false,error:"The current private policy PDF is unavailable."};
  const {data:queue}=await admin.from("policy_intake_ai_processing_queue")
    .select("state,document_id").eq("intake_id",id)
    .maybeSingle<{state:string;document_id:string}>();
  if(queue && queue.document_id===currentDocument.id
      && ["pending","processing"].includes(queue.state)){
    return{ok:false,error:"This PDF is already being processed. Wait for that run to finish, then reparse."};
  }

  // Unsupported layouts remain in the same AI queue for parser training; no booking.
  const handoff=await prepareVerifiedN8nIntakeHandoff(
    id,null,null,false,false,undefined,undefined,true,
  );
  if(!handoff.ok)return{ok:false,error:handoff.error};
  revalidatePath("/development/ai-policy-onboarding");
  revalidatePath("/policy-intakes");
  revalidatePath("/policy-intakes/"+encodeURIComponent(id));
  return{ok:true,editUrl:"/policies/new?intake_id="+encodeURIComponent(id)};
}

export async function applySemiAutoN8nIntake(
  id: string, documentId: string, fingerprint: string, confirmed: boolean,
): Promise<{ ok: boolean; error?: string }> {
  await requireDevelopmentPolicyOperator(id);
  if (isN8nWorkbenchPrimary()) return { ok: false,
    error: "n8n is the authoritative extraction engine in this workbench, but automatic OCR application is disabled until the canonical handoff is validated." };
  if (confirmed !== true) return { ok: false, error: "Explicit confirmation is required to apply the reviewed OCR result." };
  const result = await applySemiAutoN8nExtraction(id, documentId, fingerprint);
  if (result.ok) {
    revalidatePath("/development/ai-policy-onboarding");
    revalidatePath("/policy-intakes");
    revalidatePath("/policy-intakes/" + encodeURIComponent(id));
  }
  return result;
}


