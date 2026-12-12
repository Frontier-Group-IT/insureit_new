"use server";
import {surveyorContactError,SURVEYOR_PHONE_ERROR,SURVEYOR_EMAIL_ERROR,SURVEYOR_REQUIRED_ERROR} from "@/lib/surveyor-contact-validation";

import { isClaimStatus, type ClaimStatus } from "@/lib/claim-workflow";
import { insertAuthorizedClaimStageDetail, requireClaimWorkflowAccess } from "@/lib/claim-workflow-access";
import { revalidatePath } from "next/cache";
import { requireVerifiedClaimDocuments } from "@/lib/claim-pending-document-guard";

type OperationsStageKey =
  | "spot_status"
  | "claim_intimation"
  | "work_approval"
  | "repair_ri"
  | "billing"
  | "delivery_order"
  | "vehicle_delivery"
  | "payment_encashment";

type ManagedClaim = {
  id: string;
  current_status: ClaimStatus;
  claim_service_mode: "broker_managed" | "self_managed";
  policy_service_source: "sibl" | "external" | null;
};

type StageDetailsRow = { details: Record<string, unknown> | null; created_at: string };

const orderedStageKeys: readonly OperationsStageKey[] = ["spot_status", "claim_intimation", "work_approval", "repair_ri", "billing", "delivery_order", "vehicle_delivery", "payment_encashment"];

const stageStatuses: Record<OperationsStageKey, readonly ClaimStatus[]> = {
  spot_status: ["Initial Documents Submitted", "Initial Documents Verification Pending", "Documents Submitted", "Initial Documents Verified", "Claim Intimated", "Surveyor Appointed"],
  claim_intimation: ["Vehicle Inspected", "Spot Survey Completed", "Final Documents Awaited", "Final Documents Verification Pending", "Final Documents Submitted", "Final Documents Verified", "Claim Intimation", "Final Surveyor Details", "Survey Status"],
  work_approval: ["Survey Done", "Estimate Submitted", "Approval Pending", "Work Approval Status"],
  repair_ri: ["Work Approval Received", "Under Repair", "Repair Started", "Repair Done", "Repair Completed", "RA Intimation"],
  billing: ["RA Intimation Done"],
  delivery_order: ["Final Bill Submitted", "DO Status"],
  vehicle_delivery: ["DO Submitted"],
  payment_encashment: ["Payment Stage", "Claim Completion In Progress", "Settlement Under Process", "Claim Complete", "Settled", "Closed"],
};

const completionTargets: Record<OperationsStageKey, ClaimStatus> = {
  spot_status: "Final Documents Awaited",
  claim_intimation: "Survey Done",
  work_approval: "Work Approval Received",
  repair_ri: "RA Intimation Done",
  billing: "Final Bill Submitted",
  delivery_order: "DO Submitted",
  vehicle_delivery: "Payment Stage",
  payment_encashment: "Claim Complete",
};

const detailStageStatus: Record<OperationsStageKey, ClaimStatus> = {
  spot_status: "Surveyor Appointed",
  claim_intimation: "Survey Status",
  work_approval: "Work Approval Status",
  repair_ri: "RA Intimation",
  billing: "Final Bill Submitted",
  delivery_order: "DO Status",
  vehicle_delivery: "Payment Stage",
  payment_encashment: "Settlement Under Process",
};

const requiredFields: Record<OperationsStageKey, readonly string[]> = {
  spot_status: ["spot_survey_done_date"],
  claim_intimation: ["claim_intimation_date", "dealership_name", "dealership_location", "gate_in_date", "estimate_amount"],
  work_approval: ["approval_received_date", "cashless"],
  repair_ri: ["repair_complete_date", "ri_done_date"],
  billing: ["bill_date", "bill_amount"],
  delivery_order: ["assessment_received", "do_date", "do_amount"],
  vehicle_delivery: ["vehicle_received"],
  payment_encashment: ["depreciation_slip_submitted", "satisfaction_voucher_submitted", "payment_received_date", "payment_received_amount"],
};

const internalSpotStatusSurveyorFields = ["surveyor_name", "surveyor_email", "surveyor_phone"] as const;
function textValue(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
function booleanValue(formData: FormData, name: string) { return textValue(formData, name) === "true"; }
function isStageKey(value: string | null): value is OperationsStageKey { return Boolean(value && value in completionTargets); }
function currentStageKey(status: ClaimStatus) { return orderedStageKeys.find((key) => stageStatuses[key].includes(status)) ?? null; }

function stageDetailsFromForm(formData: FormData, stageKey: OperationsStageKey) {
  const details: Record<string, string | number> = { milestone_key: stageKey };
  for (const [key, value] of formData.entries()) {
    if (["notes", "next_status", "current_status", "milestone_key", "save_only", "completed_at"].includes(key)) continue;
    if (typeof value !== "string" || !value.trim()) continue;
    const numericValue = Number(value.replace(/,/g, ""));
    details[key] = Number.isFinite(numericValue) && /amount|tds|gst|labour|parts|bill|received|estimate/i.test(key) ? numericValue : value.trim();
  }
  details.updated_at = new Date().toISOString();
  return details;
}

function stageFinancialUpdate(stageKey: OperationsStageKey, details: Record<string, string | number>) {
  const numeric = (key: string) => {
    const value = details[key];
    return typeof value === "number" && Number.isFinite(value) ? value : null;
  };

  if (stageKey === "claim_intimation") {
    const estimateAmount = numeric("estimate_amount");
    return estimateAmount === null ? null : { estimate_amount: estimateAmount };
  }
  if (stageKey === "billing") {
    const billAmount = numeric("bill_amount");
    return billAmount === null ? null : { bill_amount: billAmount };
  }
  if (stageKey === "delivery_order") {
    const doAmount = numeric("do_amount");
    return doAmount === null ? null : { do_amount: doAmount };
  }
  return null;
}

async function syncClaimFinancialStageAmount(
  supabase: Awaited<ReturnType<typeof requireClaimWorkflowAccess>>["supabase"],
  claimId: string,
  stageKey: OperationsStageKey,
  details: Record<string, string | number>,
) {
  const financialUpdate = stageFinancialUpdate(stageKey, details);
  if (!financialUpdate) return;

  const { error } = await supabase.from("claim_financials").upsert(
    {
      claim_id: claimId,
      ...financialUpdate,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "claim_id" },
  );
  if (error) throw new Error(`Claim financial amount could not be saved: ${error.message}`);
}

function stageHistoryNote(formData: FormData, stageKey: OperationsStageKey) {
  if (stageKey !== "spot_status") return textValue(formData, "notes") ?? `Operations completed ${stageKey.replaceAll("_", " ")} and opened the next journey stage.`;
  const surveyorName = textValue(formData, "surveyor_name") ?? "Not provided";
  const surveyorEmail = textValue(formData, "surveyor_email") ?? "Not provided";
  const surveyorPhone = textValue(formData, "surveyor_phone") ?? "Not provided";
  return `Surveyor details — Name: ${surveyorName} | Email: ${surveyorEmail} | Number: ${surveyorPhone}`;
}

function spotSurveyorUpdateNote(formData: FormData) {
  const surveyorName = textValue(formData, "surveyor_name") ?? "Not provided";
  const surveyorEmail = textValue(formData, "surveyor_email") ?? "Not provided";
  const surveyorPhone = textValue(formData, "surveyor_phone") ?? "Not provided";
  return `Spot surveyor details updated — Name: ${surveyorName} | Email: ${surveyorEmail} | Number: ${surveyorPhone}`;
}
function detailText(details: Record<string, unknown> | null | undefined, key: string) { const value = details?.[key]; return typeof value === "string" ? value.trim() : ""; }
function spotSurveyorDetailsChanged(previousDetails: Record<string, unknown> | null | undefined, formData: FormData) {
  return detailText(previousDetails, "surveyor_name") !== (textValue(formData, "surveyor_name") ?? "")
    || detailText(previousDetails, "surveyor_email") !== (textValue(formData, "surveyor_email") ?? "")
    || detailText(previousDetails, "surveyor_phone") !== (textValue(formData, "surveyor_phone") ?? "");
}

export async function completeClaimJourneyStage(claimId: string, formData: FormData) {
  const access = await requireClaimWorkflowAccess(claimId, "You do not have permission to update claim workflow stages.");
  const { profile, supabase } = access;
  const stageKeyValue = textValue(formData, "milestone_key");
  if (!isStageKey(stageKeyValue)) throw new Error("This claim stage cannot be saved from this form.");
  const stageKey = stageKeyValue;
  const saveOnly = booleanValue(formData, "save_only");

  for (const field of requiredFields[stageKey]) if (!textValue(formData, field)) throw new Error("Complete all mandatory stage fields before saving details.");
  if (stageKey === "vehicle_delivery" && booleanValue(formData, "vehicle_received") && !textValue(formData, "vehicle_received_date")) throw new Error("Vehicle Received Date is mandatory when the vehicle is received.");

  const { data: claim, error: claimError } = await supabase.from("claims").select("id,current_status,claim_service_mode,policy_service_source").eq("id", claimId).maybeSingle<ManagedClaim>();
  if (claimError || !claim) throw new Error(claimError?.message ?? "Claim not found.");
  if (claim.claim_service_mode === "self_managed" && access.isPartner) {
    throw new Error("Self-managed claims can only be edited by authorized Operations users.");
  }
  if (access.isPartner && (claim.policy_service_source !== "external" || !saveOnly)) {
    throw new Error("Partners may save External Claim stage details without advancing Operations stages.");
  }
  if (!isClaimStatus(claim.current_status)) throw new Error("The claim has an unsupported workflow status.");

  if (stageKey === "spot_status" && claim.policy_service_source !== "external") {
    for (const field of internalSpotStatusSurveyorFields) if (!textValue(formData, field)) throw new Error(SURVEYOR_REQUIRED_ERROR);
  }

  for (const field of ["surveyor_phone", "surveyor_email"]) {
    const invalid = surveyorContactError(field, textValue(formData, field) ?? "");
    if (invalid) throw new Error(invalid);
  }

  const activeKey = currentStageKey(claim.current_status);
  const targetIndex = orderedStageKeys.indexOf(stageKey);
  const activeIndex = activeKey ? orderedStageKeys.indexOf(activeKey) : orderedStageKeys.length - 1;
  const terminal = ["Claim Complete", "Settled", "Closed"].includes(claim.current_status);

  if (!terminal && targetIndex > activeIndex) {
    const externalSaveOnlyEdit = claim.policy_service_source === "external" && saveOnly;
    if (!externalSaveOnlyEdit) throw new Error("This stage is not available yet. Complete the current stage first.");
  }

  await requireVerifiedClaimDocuments(supabase, claimId);
  const details = stageDetailsFromForm(formData, stageKey);
  const vehicleDeliveryReady = stageKey !== "vehicle_delivery" || booleanValue(formData, "vehicle_received");
  const shouldAdvance = !saveOnly && !terminal && stageKey === activeKey && vehicleDeliveryReady;
  const nextStatus = completionTargets[stageKey];
  const completedSpotStatusEdit = stageKey === "spot_status" && (terminal || targetIndex < activeIndex);
  let notifySpotStatusEdit = false;

  if (completedSpotStatusEdit) {
    const { data: previousSpotStatus, error: previousSpotStatusError } = await supabase.from("claim_stage_details").select("details,created_at").eq("claim_id", claimId).eq("stage", detailStageStatus.spot_status).eq("details->>milestone_key", "spot_status").order("created_at", { ascending: false }).limit(1).maybeSingle<StageDetailsRow>();
    if (previousSpotStatusError) throw new Error(previousSpotStatusError.message);
    notifySpotStatusEdit = spotSurveyorDetailsChanged(previousSpotStatus?.details, formData);
  }

  await insertAuthorizedClaimStageDetail(access, { claim_id: claimId, stage: detailStageStatus[stageKey], details: shouldAdvance ? { ...details, completed_at: new Date().toISOString() } : details, created_by: profile.id });
  await syncClaimFinancialStageAmount(supabase, claimId, stageKey, details);

  if (!shouldAdvance) {
    if (notifySpotStatusEdit) {
      const { error: historyError } = await supabase.from("claim_status_history").insert({ claim_id: claimId, from_status: claim.current_status, to_status: claim.current_status, notes: spotSurveyorUpdateNote(formData), changed_by: profile.id });
      if (historyError) throw new Error(historyError.message);
    }
    revalidateClaimPaths(claimId);
    return { ok: true, nextStatus: claim.current_status, advanced: false };
  }

  const { data: persisted, error: persistedError } = await supabase.from("claims").select("id,current_status").eq("id", claimId).maybeSingle<{ id: string; current_status: ClaimStatus }>();
  if (persistedError) throw new Error(persistedError.message);
  if (!persisted || persisted.current_status !== nextStatus) throw new Error("The claim stage could not be persisted. Refresh the claim and try again.");

  const { error: historyError } = await supabase.from("claim_status_history").insert({ claim_id: claimId, from_status: claim.current_status, to_status: nextStatus, notes: stageHistoryNote(formData, stageKey), changed_by: profile.id });
  if (historyError) throw new Error(historyError.message);
  revalidateClaimPaths(claimId);
  return { ok: true, nextStatus, advanced: true };
}

/**
 * Safe action boundary for interactive Operations Stage 3 submissions.
 * Validation errors must be returned as data, not sent to the RSC error
 * boundary (which shows a generic production Server Components failure).
 * The original completion function retains all permission and verification
 * rules; this wrapper never advances or persists anything by itself.
 */
export async function completeClaimJourneyStageWithFeedback(
  claimId: string,
  formData: FormData,
): Promise<{ ok: boolean; advanced: boolean; message?: string }> {
  try {
    const result = await completeClaimJourneyStage(claimId, formData);
    return { ok: true, advanced: result.advanced };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "";
    console.error("Operations claim stage save rejected", {
      claimId,
      stage: String(formData.get("milestone_key") ?? ""),
      reason,
    });
    const pending = /^Verify first — (\d+) uploaded documents? pending verification(?:: (.+))?\.$/.exec(reason);
    if (pending) {
      const count = Number(pending[1]);
      return {
        ok: false,
        advanced: false,
        message: `${pending[2] ? `Verify these documents before saving: ${pending[2]}` : `Verify ${count} uploaded document${count === 1 ? "" : "s"} before saving this stage.`}`,
      };
    }
    const safeMessages = [
      SURVEYOR_PHONE_ERROR, SURVEYOR_EMAIL_ERROR, SURVEYOR_REQUIRED_ERROR,
      "Complete all mandatory stage fields before saving details.",
      "This stage is not available yet. Complete the current stage first.",
      "Vehicle Received Date is mandatory when the vehicle is received.",
      "This claim stage cannot be saved from this form.",
      "The claim stage could not be persisted. Refresh the claim and try again.",
      "Unable to check document verification. Please try again.",
    ];
    return {
      ok: false,
      advanced: false,
      message: safeMessages.includes(reason) ? reason : "Unable to save this claim stage. Your entered details are preserved; please try again.",
    };
  }
}

function revalidateClaimPaths(claimId: string) {
  revalidatePath(`/claims/${claimId}`);
  revalidatePath(`/partner/claims/${claimId}`);
  revalidatePath("/claims");
  revalidatePath("/partner/claims");
  revalidatePath("/dashboard");
}

// Edit an existing explicitly shared remark, never a private note or a claim status.
export async function editSharedClaimStageRemark(claimId:string, stage:string, value:string) {
  const remarks=typeof value==="string"?value.trim():"";
  if (!orderedStageKeys.includes(stage as OperationsStageKey) || !remarks || remarks.length>2000) return {ok:false,message:"Enter remarks of 1 to 2000 characters."};
  try {
    const access=await requireClaimWorkflowAccess(claimId);
    if(access.isPartner) return {ok:false,message:"Action not allowed."};
    const {data:rows,error}=await access.supabase.from("claim_stage_details").select("details").eq("claim_id",claimId).or("details->>milestone_key.eq."+stage+",and(details->>milestone_key.eq.shared_stage_remark,details->>remark_stage.eq."+stage+")").order("created_at",{ascending:false}).limit(250);
    if(error || !rows?.some(row=>typeof row.details?.customer_visible_remarks==="string" && row.details.customer_visible_remarks.trim())) return {ok:false,message:"No existing shared remarks to edit."};
    const {data:claim,error:claimError}=await access.supabase.from("claims").select("current_status").eq("id",claimId).maybeSingle();
    if(claimError || !claim) return {ok:false,message:"Claim unavailable."};
    await insertAuthorizedClaimStageDetail(access,{claim_id:claimId,stage:claim.current_status,created_by:access.profile.id,details:{milestone_key:"shared_stage_remark",remark_stage:stage,customer_visible_remarks:remarks}});
    revalidatePath("/claims/"+claimId); revalidatePath("/partner/claims/"+claimId); revalidatePath("/customer/claims/"+claimId+"/stage/"+stage);
    return {ok:true,message:"Remarks saved."};
  } catch { return {ok:false,message:"Unable to save remarks. Please retry."}; }
}
