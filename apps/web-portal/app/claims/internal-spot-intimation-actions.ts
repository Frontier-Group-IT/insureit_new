"use server";

import { revalidatePath } from "next/cache";
import { requireVerifiedClaimDocuments } from "@/lib/claim-pending-document-guard";
import { isClaimStatus, managerTransitions, type ClaimStatus } from "@/lib/claim-workflow";
import { insertAuthorizedClaimStageDetail, requireClaimWorkflowAccess } from "@/lib/claim-workflow-access";
import { validateInternalSpotIntimation } from "@/lib/internal-spot-intimation";

type ClaimRow = {
  id: string;
  current_status: ClaimStatus;
  claim_service_mode: "broker_managed" | "self_managed";
  accident_description: string | null;
  policy_service_source: "sibl" | "external" | null;
};

function textValue(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function combineDateAndTime(formData: FormData, dateField: string, timeField: string) {
  const date = textValue(formData, dateField);
  const time = textValue(formData, timeField);
  if (!date || !time) return;
  formData.set(dateField, `${date}T${time}`);
}

function normalizeSpotIntimationDateTimes(formData: FormData) {
  combineDateAndTime(formData, "incident_at", "incident_time");
  combineDateAndTime(formData, "spot_intimation_at", "spot_intimation_time");
}

function requireInternalSpotIntimationDriverDetails(formData: FormData) {
  const missing = [
    ["Driver Name", textValue(formData, "driver_name")],
    ["Driver Number", textValue(formData, "driver_phone")],
    ["Location", textValue(formData, "location") ?? textValue(formData, "accident_location")],
  ].filter((entry) => !entry[1]).map((entry) => entry[0]);
  if (missing.length) throw new Error(`Please complete the required Spot Intimation fields: ${missing.join(", ")}.`);
}

function mergeCustomerDriverDescription(existing: string | null, driverName: string | null, driverPhone: string | null) {
  const preserved = (existing ?? "").split(/\r?\n/).filter((line) => !/^\s*Driver:\s*/i.test(line) && !/^\s*Driver phone:\s*/i.test(line)).join("\n").trim();
  const driverLines = [driverName ? `Driver: ${driverName}` : null, driverPhone ? `Driver phone: ${driverPhone}` : null].filter(Boolean);
  return [preserved, ...driverLines].filter(Boolean).join("\n") || null;
}

async function loadManagedClaim(claimId: string, supabase: Awaited<ReturnType<typeof requireClaimWorkflowAccess>>["supabase"], isPartner: boolean) {
  const { data, error } = await supabase.from("claims").select("id,current_status,claim_service_mode,policy_service_source,accident_description").eq("id", claimId).maybeSingle<ClaimRow>();
  if (error || !data) throw new Error(error?.message ?? "Claim not found.");
  if (data.claim_service_mode === "self_managed" && isPartner) {
    throw new Error("Self-managed claim Spot Intimation is restricted to authorized Operations users.");
  }
  if (!isClaimStatus(data.current_status)) throw new Error("Claim has an unsupported status.");
  return data;
}

function normalizedDetails(claim: ClaimRow, formData: FormData) {
  const incidentAt = textValue(formData, "incident_at") ?? textValue(formData, "accident_at");
  const spotIntimationAt = textValue(formData, "spot_intimation_at");
  const normalized = validateInternalSpotIntimation(incidentAt, spotIntimationAt);
  const driverName = textValue(formData, "driver_name");
  const driverPhone = textValue(formData, "driver_phone");
  const location = textValue(formData, "location") ?? textValue(formData, "accident_location");
  // Checkboxes submit explicit "true" or "false" values. Always discard stale
  // death/remarks data when an earlier condition is unchecked.
  const driverInjured = formData.get("driver_injured") === "true";
  const driverDeceased = driverInjured && formData.get("driver_deceased") === "true";
  const driverInjuryRemarks = driverDeceased ? textValue(formData, "driver_injury_remarks") : null;
  if (driverDeceased && !driverInjuryRemarks) {
    throw new Error("Driver death remarks are required when Death is checked.");
  }
  if (driverInjuryRemarks && driverInjuryRemarks.length > 2000) {
    throw new Error("Driver death remarks must be 2000 characters or fewer.");
  }
  const accidentDescription = mergeCustomerDriverDescription(claim.accident_description, driverName, driverPhone);
  return {
    normalized,
    location,
    accidentDescription,
    details: {
      milestone_key: "spot_intimation",
      incident_at: normalized.incidentAt,
      accident_at: normalized.incidentAt,
      spot_intimation_at: normalized.spotIntimationAt,
      driver_name: driverName,
      driver_phone: driverPhone,
      driver_injured: driverInjured,
      driver_deceased: driverDeceased,
      driver_injury_remarks: driverInjuryRemarks,
      location,
      accident_location: location,
      accident_description: accidentDescription,
    },
  };
}

export async function advanceInternalSpotIntimation(claimId: string, formData: FormData) {
  normalizeSpotIntimationDateTimes(formData);
  requireInternalSpotIntimationDriverDetails(formData);
  const access = await requireClaimWorkflowAccess(claimId, "You do not have permission to update claim workflow stages.");
  const { profile, supabase } = access;
  const claim = await loadManagedClaim(claimId, supabase, access.isPartner);
  const requestedStatus = textValue(formData, "next_status");
  const nextStatus = isClaimStatus(requestedStatus) ? requestedStatus : null;
  const allowedStatus = managerTransitions[claim.current_status];
  if (!nextStatus || nextStatus !== allowedStatus) throw new Error("This status change is not allowed for the current claim stage.");

  await requireVerifiedClaimDocuments(supabase, claimId);
  const { normalized, location, accidentDescription, details } = normalizedDetails(claim, formData);
  const { error: updateError } = await supabase.from("claims").update({ current_status: nextStatus, accident_at: normalized.incidentAt, spot_intimation_at: normalized.spotIntimationAt, accident_location: location, accident_description: accidentDescription }).eq("id", claimId);
  if (updateError) throw new Error(updateError.message);
  await insertAuthorizedClaimStageDetail(access, { claim_id: claimId, stage: nextStatus, details, created_by: profile.id });
  const { error: historyError } = await supabase.from("claim_status_history").insert({ claim_id: claimId, from_status: claim.current_status, to_status: nextStatus, notes: textValue(formData, "notes") ?? `Claim moved to ${nextStatus}.`, changed_by: profile.id });
  if (historyError) throw new Error(historyError.message);
  revalidateClaimPaths(claimId);
}

/**
 * Return a safe, specific error response for Stage 1 advancement instead of allowing
 * Next.js to obscure an expected validation failure with a generic server digest.
 * The original action remains the only writer and enforces all authorization/gates.
 */
export async function advanceInternalSpotIntimationWithFeedback(
  claimId: string,
  formData: FormData,
): Promise<{ ok: boolean; message: string }> {
  try {
    await advanceInternalSpotIntimation(claimId, formData);
    return { ok: true, message: "Claim stage updated." };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "";
    console.error("Operations Spot Intimation advancement rejected", { claimId, reason });
    return { ok: false, message: spotIntimationFeedback(reason, "advance") };
  }
}

/**
 * Only expose expected validation failures: database errors and access details
 * must not become user-visible.
 */
function spotIntimationFeedback(reason: string, operation: "save" | "advance"): string {
  const pending = /^Verify first — (\d+) uploaded documents? pending verification: (.+)\.$/.exec(reason);
  if (pending) {
    const count = Number(pending[1]);
    const names = pending[2];
    return count === 1
      ? "Verification Pending — Verify the " + names + " before proceeding."
      : "Verification Pending — " + count + " documents require verification: " + names + ".";
  }
  const missing = /^Please complete the required Spot Intimation fields: ([a-zA-Z, ]+)\.$/.exec(reason);
  if (missing) return "Required Details Missing — Please enter " + missing[1] + ".";
  if ([
    "Accident date/time and Spot Intimation date/time are required.",
    "Enter valid accident and Spot Intimation date/time values.",
    "Accident and Spot Intimation date/time cannot be in the future.",
    "Spot Intimation cannot be earlier than the accident.",
  ].includes(reason)) return "Invalid Date or Time — " + reason;
  if ([
    "This status change is not allowed for the current claim stage.",
    "Claim has an unsupported status.",
  ].includes(reason)) return "Action Not Allowed — This claim cannot advance from its current stage.";
  if (reason === "Driver death remarks are required when Death is checked." ||
      reason === "Driver death remarks must be 2000 characters or fewer.") {
    return "Required Details Missing — " + reason;
  }
  if (reason === "Unable to check document verification. Please try again.") return reason;
  if (reason === "The Spot Intimation changes could not be persisted. Refresh the claim and try again." ||
      reason === "Accident details were saved, but the stage history could not be recorded. Please refresh the claim and retry Save Details. Do not advance the stage.") return reason;
  return operation === "save"
    ? "Unable to Save — Please retry or contact support."
    : "Unable to Advance — Please retry or contact support.";
}

export async function saveInternalSpotIntimationDetailsWithFeedback(
  claimId: string,
  formData: FormData,
): Promise<{ ok: boolean; message: string }> {
  try {
    await saveInternalSpotIntimationDetails(claimId, formData);
    return { ok: true, message: "Spot Intimation details saved." };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "";
    console.error("Operations Spot Intimation save rejected", { claimId, reason });
    return { ok: false, message: spotIntimationFeedback(reason, "save") };
  }
}

export async function saveInternalSpotIntimationDetails(claimId: string, formData: FormData) {
  normalizeSpotIntimationDateTimes(formData);
  requireInternalSpotIntimationDriverDetails(formData);
  const access = await requireClaimWorkflowAccess(claimId, "You do not have permission to update claim workflow stages.");
  const { profile, supabase } = access;
  const claim = await loadManagedClaim(claimId, supabase, access.isPartner);
  const { normalized, location, accidentDescription, details } = normalizedDetails(claim, formData);
  const { data: persistedClaim, error: claimError } = await supabase.from("claims").update({ accident_at: normalized.incidentAt, spot_intimation_at: normalized.spotIntimationAt, accident_location: location, accident_description: accidentDescription }).eq("id", claimId).select("id").maybeSingle<{ id: string }>();
  if (claimError) throw new Error(claimError.message);
  if (!persistedClaim) throw new Error("The Spot Intimation changes could not be persisted. Refresh the claim and try again.");
  try {
    await insertAuthorizedClaimStageDetail(access, { claim_id: claimId, stage: claim.current_status, details, created_by: profile.id });
  } catch (error) {
    // The claim update has already committed. Report that partial result explicitly
    // instead of implying the user's entered values were lost.
    console.error("Operations Spot Intimation stage detail persistence failed", {
      claimId, stage: claim.current_status,
      reason: error instanceof Error ? error.message : String(error),
    });
    revalidateClaimPaths(claimId);
    throw new Error("Accident details were saved, but the stage history could not be recorded. Please refresh the claim and retry Save Details. Do not advance the stage.");
  }
  revalidateClaimPaths(claimId);
}

// Append only the injury remark and its required checkbox context, never advance the claim.
export async function saveOperationsSpotRemarks(claimId: string, value: string): Promise<{ok:boolean; message:string}> {
  const remarks = typeof value === "string" ? value.trim() : "";
  if (!remarks || remarks.length > 2000) return {ok:false,message:"Enter remarks of 1 to 2000 characters."};
  try {
    const access = await requireClaimWorkflowAccess(claimId);
    if (access.isPartner) return {ok:false,message:"Action not allowed."};
    const claim = await loadManagedClaim(claimId, access.supabase, access.isPartner);
    await insertAuthorizedClaimStageDetail(access, {claim_id:claimId,stage:claim.current_status,created_by:access.profile.id,details:{
      milestone_key:"spot_intimation_remarks", driver_injured:true, driver_deceased:true, driver_injury_remarks:remarks,
    }});
    revalidateClaimPaths(claimId);
    return {ok:true,message:"Remarks saved."};
  } catch {
    return {ok:false,message:"Unable to save remarks. Please try again."};
  }
}

function revalidateClaimPaths(claimId: string) {
  revalidatePath(`/claims/${claimId}`);
  revalidatePath(`/partner/claims/${claimId}`);
  revalidatePath("/claims");
  revalidatePath("/partner/claims");
  revalidatePath("/dashboard");
}
