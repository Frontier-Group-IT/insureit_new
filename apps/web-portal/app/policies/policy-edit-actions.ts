"use server";

import { isBundledMotorCover, motorBundledExpiry } from "@/lib/motor-bundled-validity";
import { policyDateDecision } from "@/lib/policy-date-rule";

import { motorEndorsementTotals, confirmAutomaticAdjustment, AUTOMATIC_ENDORSEMENT_REASON, type AutomaticAdjustmentRequest } from "@/lib/automatic-endorsement-adjustment";
import { loadEndorsementContext } from "@/lib/policy-endorsement-server";
import { revalidatePath } from "next/cache";
import { canAccessPolicyCommercials } from "@/lib/policy-commercial-access";
import { requirePolicyEditor } from "@/lib/policy-access-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { resolvePolicyIntermediarySource } from "@/lib/policy-intermediary-source";
import { POLICY_ACTIVITY_ACTIONS, recordPolicyActivity, capturePolicyEditSnapshot, describePolicyEditChanges } from "@/lib/policy-activity";

export type EndorsementConversion = {
  target: "Motor" | "Non Motor" | "Life" | "Health"; insurerId:string; product:string; category:string;
  net:string; gst:string; gross:string; sumInsured:string; risk:Record<string,string>;
  proposal:string; sourcingDate:string; frequency:string; paymentMode:string; ppt:string; duration:string;
};
export type PolicyEditPayload = {
  vehicleClass: string;
  endorsement?: {intakeId:string;documentId:string;revision:string;customerRevision:string;vehicleRevision:string;master:{name:string;address:string;registration:string;chassis:string;engine:string;phone?:string;specification?:Record<string,string>};confirmed:boolean;masterCorrectionConfirmed?:boolean;automaticAdjustment?:AutomaticAdjustmentRequest|null;conversion?:EndorsementConversion|null;uploadedCopy?:{storagePath:string;fileName:string}|null;adjustment?:{premiumDelta:string;payinDelta:string;payoutDelta:string;reason:string}|null};
  dateApprovalId?: string | null;
  policy: {
    issuanceDate: string;
    rmName: string;
    intermediaryType: string;
    leadSource: string;
    intermediaryCode: string;
    businessLine: string;
    policyType: string;
    idv: string;
    policyNumber: string;
    insuranceCompanyId: string;
    validFrom: string;
    validUpto: string;
    odValidUpto?: string;
    tpValidUpto?: string;
    cpaValidUpto?: string;
    remarks: string;
  };
  premium: { od: string; tp: string; addOnPremium: string; cpaOpted: boolean; cpa: string };
  payin: { basis: string; odPercent: string; tpPercent: string; scheme: string; partialTp?: boolean; partialCpa?: boolean; provided: boolean };
  payout: { retention: string; odPercent: string; tpPercent: string; partialTp?: boolean; partialCpa?: boolean; flatAmount: string; status: string; date: string; voucherNumber: string; provided: boolean };
};

export type PolicyEditResult =
  | { ok: true; policyId: string; policyCode: string }
  | { ok: false; error: string };

type ExistingPayin = {
  payout_basis: string | null;
  projected_od_percent: number | null;
  projected_tp_percent: number | null;
  insurer_scheme_amount: number | null;
};
type ExistingPayout = {
  retention_amount: number | null;
  od_payout_percent: number | null;
  tp_payout_percent: number | null;
  payout_basis: string | null;
  partner_payout_amount: number | null;
  status: string | null;
  payout_date: string | null;
  voucher_number: string | null;
};

function validDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function validNumber(value: string) {
  if (value.trim() === "") return true;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0;
}

function validPercent(value: string) {
  if (value.trim() === "") return true;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 100;
}

function textNumber(value: number | null | undefined) {
  return value === null || value === undefined ? "" : String(value);
}

export async function updatePolicyOnboarding(policyId: string, payload: PolicyEditPayload): Promise<PolicyEditResult> {
  if (isBundledMotorCover(payload.vehicleClass, payload.policy.policyType)) {
    payload = {...payload, policy:{...payload.policy,validUpto: String(payload.policy.odValidUpto || motorBundledExpiry(String(payload.policy.validFrom ?? ""),1))}};
  }
  const profile = await requirePolicyEditor(policyId);

  if (!/^[0-9a-f-]{36}$/i.test(policyId)) return { ok: false, error: "Invalid policy reference." };
  if (!payload.policy.policyNumber.trim()) return { ok: false, error: "Enter the policy number." };
  if (!payload.policy.policyType.trim()) return { ok: false, error: "Select the policy product." };
  if (!payload.policy.insuranceCompanyId.trim()) return { ok: false, error: "Select an insurance company." };
  if (!validDate(payload.policy.issuanceDate) || !validDate(payload.policy.validFrom) || !validDate(payload.policy.validUpto)) {
    return { ok: false, error: "Enter valid policy issuance and validity dates." };
  }
  if (payload.policy.validUpto < payload.policy.validFrom) return { ok: false, error: "Policy Valid Upto cannot be before Valid From." };
  const dateDecision = policyDateDecision(payload.policy.issuanceDate);
  if (dateDecision === "invalid" || dateDecision === "future") return { ok: false, error: "Choose a valid issuance date within the current or an earlier month." };
  const cpaAmount = Number(payload.premium.cpa);
  if (payload.vehicleClass.trim().toUpperCase() === "GCV" && (!payload.premium.cpaOpted || !Number.isFinite(cpaAmount) || cpaAmount <= 0)) {
    return { ok: false, error: "CPA amount is mandatory for GCV policies and must be greater than 0." };
  }

  const monetaryValues = [payload.policy.idv, payload.premium.od, payload.premium.tp, payload.premium.cpa, payload.premium.addOnPremium, payload.payin.scheme, payload.payout.flatAmount];
  if (monetaryValues.some((value) => !validNumber(value))) return { ok: false, error: "Review the premium and scheme values." };

  const percentageValues = [payload.payin.odPercent, payload.payin.tpPercent, payload.payout.odPercent, payload.payout.tpPercent];
  if (percentageValues.some((value) => !validPercent(value))) return { ok: false, error: "Pay-in and payout percentages must be between 0 and 100." };

  try {
    const sourceResolution = await resolvePolicyIntermediarySource(payload.policy);
    if (!sourceResolution.ok) return { ok: false, error: sourceResolution.error };

    const admin = createSupabaseAdminClient();
    const activityBefore = await capturePolicyEditSnapshot(admin, policyId).catch(() => null);
    const { data: existingDate, error: existingDateError } = await admin.from("policies").select("issuance_date").eq("id", policyId).maybeSingle<{issuance_date: string | null}>();
    if (existingDateError || !existingDate) return { ok: false, error: "Could not confirm the existing policy date." };
    if (existingDate.issuance_date !== payload.policy.issuanceDate && dateDecision === "otp_required" && !payload.dateApprovalId) return { ok: false, error: "Email OTP approval is required to change this policy to an earlier-month date." };
    if (profile.role === "operations_head_life") {
      const { data: original } = await admin.from("policies")
        .select("intermediary_code,rm_name").eq("id", policyId)
        .maybeSingle<{ intermediary_code: string | null; rm_name: string | null }>();
      if (!original ||
          original.intermediary_code?.trim() !== sourceResolution.source.intermediaryCode ||
          (original.rm_name ?? "").trim().toLowerCase() !== payload.policy.rmName.trim().toLowerCase()) {
        return { ok: false, error: "The assigned intermediary and RM cannot be changed by this role." };
      }
    }
    let protectedPayin = payload.payin;
    let protectedPayout = payload.payout;

    if (!canAccessPolicyCommercials(profile, profile.role === "operations_head_life")) {
      const [payinResult, payoutResult] = await Promise.all([
        admin.from("policy_payin_details").select("payout_basis,projected_od_percent,projected_tp_percent,insurer_scheme_amount").eq("policy_id", policyId).maybeSingle<ExistingPayin>(),
        admin.from("policy_intermediary_payouts").select("retention_amount,od_payout_percent,tp_payout_percent,payout_basis,partner_payout_amount,status,payout_date,voucher_number").eq("policy_id", policyId).order("created_at", { ascending: false }).limit(1).maybeSingle<ExistingPayout>(),
      ]);
      if (payinResult.error || payoutResult.error) return { ok: false, error: "We couldn't preserve the restricted commercial details. Please try again." };
      const payin = payinResult.data;
      const payout = payoutResult.data;
      protectedPayin = {
        basis: payin?.payout_basis ?? "NET",
        odPercent: textNumber(payin?.projected_od_percent),
        tpPercent: textNumber(payin?.projected_tp_percent),
        scheme: textNumber(payin?.insurer_scheme_amount),
        provided: false,
      };
      protectedPayout = {
        retention: textNumber(payout?.retention_amount),
        odPercent: textNumber(payout?.od_payout_percent),
        tpPercent: textNumber(payout?.tp_payout_percent),
        status: payout?.status ?? "Pending",
        date: payout?.payout_date ?? "",
        voucherNumber: payout?.voucher_number ?? "",
        flatAmount: payout?.payout_basis === "FIXED_AMOUNT" ? textNumber(payout?.partner_payout_amount) : "",
        provided: false,
      };
    }

    const addOnAmount = Number(payload.premium.addOnPremium || 0);
    if (!Number.isFinite(addOnAmount) || addOnAmount > 100000000 || addOnAmount < 0) {
      return { ok: false, error: "Add-on Premium must be a valid non-negative amount." };
    }
    const normalizedPayload = {
      ...payload,
      policy: { ...payload.policy, ...sourceResolution.source },
      payin: protectedPayin,
      payout: protectedPayout,
    };
    const context=payload.endorsement?await loadEndorsementContext(policyId,payload.endorsement.intakeId):null;
    if(payload.endorsement&&(!context||!payload.endorsement.confirmed||context.documentId!==payload.endorsement.documentId||context.revision!==payload.endorsement.revision||context.customerRevision!==payload.endorsement.customerRevision||context.vehicleRevision!==payload.endorsement.vehicleRevision))return {ok:false,error:"Policy or intake changed. Reload before saving."};
    if(context?.manualVerification&&(payload.endorsement?.uploadedCopy||payload.endorsement?.conversion))return {ok:false,error:"Use the manually verified intake PDF and the same business line. Replace the intake document and verify it again if needed."};
    let autoPlan:Record<string,unknown>|null=null;
    if(payload.endorsement?.automaticAdjustment){
      if(!canAccessPolicyCommercials(profile,profile.role==="operations_head_life")||payload.endorsement.conversion)return {ok:false,error:"Financial adjustment access denied."};
      const number=(v:string)=>Number(v||0);
      const proposed=motorEndorsementTotals({vehicleClass:payload.vehicleClass,product:payload.policy.policyType,od:number(payload.premium.od),tp:number(payload.premium.tp),addOn:number(payload.premium.addOnPremium),cpa:payload.premium.cpaOpted?number(payload.premium.cpa):0,payinOd:number(protectedPayin.odPercent),payinTp:number(protectedPayin.tpPercent),scheme:number(protectedPayin.scheme),partialTp:Boolean(protectedPayin.partialTp),partialCpa:Boolean(protectedPayin.partialCpa),basis:protectedPayin.basis,payoutOd:number(protectedPayout.odPercent),payoutTp:number(protectedPayout.tpPercent),flat:number(protectedPayout.flatAmount),payoutPartialTp:Boolean(protectedPayout.partialTp),payoutPartialCpa:Boolean(protectedPayout.partialCpa)});
      const checked=confirmAutomaticAdjustment(context?.financialBaseline??null,{...payload.endorsement.automaticAdjustment,reason:AUTOMATIC_ENDORSEMENT_REASON},proposed);
      if(!checked.ok)return {ok:false,error:checked.error};
      autoPlan=checked.plan;
    }
    const directEndorsement=payload.endorsement?.intakeId==="direct";
    if(directEndorsement&&(!payload.endorsement?.uploadedCopy||payload.endorsement.conversion))return {ok:false,error:"Direct endorsement requires an uploaded PDF and the same business line."};
    let verifiedCopy: {storagePath:string;fileName:string;size:number}|null=null;
    if(payload.endorsement?.uploadedCopy){
      const copy=payload.endorsement.uploadedCopy;
      const prefix=`endorsement-staging/${policyId}/${payload.endorsement.intakeId}/${profile.id}/`;
      if(!copy.storagePath.startsWith(prefix)||! /^[0-9a-f-]{36}\.pdf$/i.test(copy.storagePath.slice(prefix.length))||!copy.fileName.toLowerCase().endsWith(".pdf")||copy.fileName.length>250)return {ok:false,error:"Invalid endorsement upload reference."};
      const {data:blob,error:downloadError}=await admin.storage.from("policy-documents").download(copy.storagePath);
      if(downloadError||!blob||blob.size>15*1024*1024||blob.size<5||await blob.slice(0,5).text()!=="%PDF-")return {ok:false,error:"The uploaded endorsement PDF could not be verified."};
      verifiedCopy={storagePath:copy.storagePath,fileName:copy.fileName,size:blob.size};
    }
    const endorsementArgs=payload.endorsement?{p_policy_id:policyId,p_intake_id:directEndorsement?null:payload.endorsement.intakeId,p_document_id:directEndorsement?null:payload.endorsement.documentId,p_expected_revision:payload.endorsement.revision,p_requester:profile.id,p_approval_id:payload.dateApprovalId??null,p_payload:{...normalizedPayload,endorsement:{...payload.endorsement,direct:directEndorsement,uploadedCopy:verifiedCopy,financialAuthorized:canAccessPolicyCommercials(profile,profile.role === "operations_head_life")}}} : null;
    const { data, error } = endorsementArgs ? (autoPlan?await admin.rpc("save_policy_endorsement_with_auto_adjustment_v1",{...endorsementArgs,p_auto: autoPlan}):await admin.rpc("save_policy_endorsement_v1",endorsementArgs)) : await admin.rpc("save_motor_policy_with_date_approval_v1", { p_requester: profile.id, p_approval_id: payload.dateApprovalId ?? null, 
      p_operation: "edit",
      p_policy_id: policyId,
      p_payload: normalizedPayload,
    });
    if (error) {
      if(payload.endorsement){
        const messages:Record<string,string>={ENDORSEMENT_SHARED_CUSTOMER_REVIEW_REQUIRED:"Customer is shared by other policies. Resolve the shared customer record before saving.",ENDORSEMENT_SHARED_VEHICLE_REVIEW_REQUIRED:"Vehicle is shared by other policies. Resolve the shared vehicle record before saving.",ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED:"This financial change requires an authorized adjustment.",ENDORSEMENT_POSTED_PREMIUM_EDIT:"Protected premium amounts could not be reconciled. Reload and review the endorsement.",ENDORSEMENT_AUTO_ADJUSTMENT_CHANGED:"Financial records changed. Reload before saving.",ENDORSEMENT_AUTO_ADJUSTMENT_PREVIOUS:"Accounts must reconcile the previous adjustment before another financial endorsement.",ENDORSEMENT_AUTO_ADJUSTMENT_REQUIRED:"Financial amounts could not be verified. Review the endorsement.",ENDORSEMENT_CONVERSION_INVALID:"Complete valid target business-line details.",ENDORSEMENT_CONVERSION_DEPENDENCIES:"This policy has claims or conflicting target records; conversion requires dependency reconciliation.",ENDORSEMENT_CONVERSION_COMMERCIAL_REVIEW:"Existing commercial projections must be reconciled before reclassification.",ENDORSEMENT_CONVERSION_INSURER:"Select an active insurer for the target business line.",ENDORSEMENT_CONVERSION_PREMIUM:"Verify target premium, GST and sum insured.",ENDORSEMENT_CONVERSION_RISK:"Complete the mandatory target risk details.",ENDORSEMENT_CONVERSION_CASE:"Complete the proposal, sourcing date and payment details.",ENDORSEMENT_CONVERSION_CASE_EXISTS:"This proposal already has a case; reconcile it before conversion.",ENDORSEMENT_BUSINESS_LINE_REVIEW_REQUIRED:"Business-line conversion requires a dedicated reviewed conversion transaction.",ENDORSEMENT_ADJUSTMENT_REASON_REQUIRED:"Enter a clear financial adjustment reason.",ENDORSEMENT_ADJUSTMENT_INVALID:"Enter signed adjustment amounts with up to two decimal places and at least one nonzero amount.",ENDORSEMENT_ADJUSTMENT_UNSETTLED:"Use normal premium and commercial fields for an unsettled policy.",ENDORSEMENT_NUMBER_ALREADY_USED:"This policy number is already linked to another policy.",ENDORSEMENT_STORAGE_IMMUTABLE:"The historical document cannot be replaced.",ENDORSEMENT_VEHICLE_IDENTITY_CONFLICT:"The corrected vehicle identity conflicts with another vehicle.",ENDORSEMENT_AI_RECONCILIATION_REQUIRED:"The intake has an unresolved AI booking attempt.",ENDORSEMENT_RELATIONSHIP_UNVERIFIED:"The uploaded document cannot be linked to this policy with the available evidence.",ENDORSEMENT_ORIGINAL_COPY_REQUIRED:"The original policy copy is missing.",ENDORSEMENT_MASTER_CHANGED:"Customer or vehicle details changed. Reload before saving.",ENDORSEMENT_MASTER_CORRECTION_DENIED:"You do not have permission to correct common masters.",ENDORSEMENT_ACCOUNT_PHONE_REVIEW_REQUIRED:"Use the verified customer account phone-change process first.",ENDORSEMENT_CUSTOMER_IDENTITY_CONFLICT:"This phone belongs to another customer. Review the customer identity or ownership transfer.",ENDORSEMENT_LEGACY_MASTER_REVIEW_REQUIRED:"Another linked policy has a historical identity correction. Reconcile it before changing the common master.",ENDORSEMENT_MASTER_INVALID:"Review the insured phone and vehicle specifications.",ENDORSEMENT_COVERAGE_REVIEW_REQUIRED:"Changing the insurer or coverage dates requires a separate coverage review."};
        if(messages[error.message])return {ok:false,error:messages[error.message]};
      }
      // Keep raw SQL/constraint details server-side. Give finance reconciliation
      // failures an actionable but non-sensitive message rather than generic retry.
      if (error.code === "23514" && error.message?.includes("policy_payin_details_after_tds_consistency_check")) {
        console.error("Policy edit failed Pay-in/TDS consistency validation", { policyId, code: error.code });
        return { ok: false, error: "The policy Pay-in and TDS amounts did not balance, so no changes were saved. Please contact support." };
      }
      return { ok: false, error: "We couldn't save the policy changes. Please try again." };
    }

    const result = data as { ok?: boolean; policyId?: string; policyCode?: string } | null;
    if (!result?.ok || !result.policyId) return { ok: false, error: "We couldn't complete the policy update. Please try again." };

    const activityAfter = await capturePolicyEditSnapshot(admin, result.policyId).catch(() => null);
    const activityChanges = describePolicyEditChanges(activityBefore, activityAfter);
    // Skip a misleading edit event only when both snapshots confirm no tracked change.
    // Unknown snapshots still retain the audit event, without inventing field values.
    if (activityChanges === null || activityChanges.length > 0)
      await recordPolicyActivity(admin, result.policyId, profile.id, POLICY_ACTIVITY_ACTIONS.POLICY_EDITED, activityChanges);
    if(payload.endorsement&&!directEndorsement){revalidatePath("/policy-intakes");revalidatePath(`/policy-intakes/${payload.endorsement.intakeId}`);}
    revalidatePath("/policies");
    revalidatePath(`/policies/${policyId}/edit`);
    return { ok: true, policyId: result.policyId, policyCode: result.policyCode ?? "" };
  } catch {
    return { ok: false, error: "We couldn't save the policy changes. Please try again." };
  }
}
