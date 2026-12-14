"use server";

import { matchesClaimIntimationDocument } from "@insureit/claim-journey";
import { revalidatePath } from "next/cache";
import { operationsClaimPdfReady } from "@/lib/operations-completed-claim";
import { requireClaimWorkflowAccess } from "@/lib/claim-workflow-access";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";

const bucketName = "claim-documents";
type ActionResult = { ok: boolean; message?: string; missingFields?: string[] };
type ClaimRow = { id: string; customer_id: string | null; current_status: string | null; policy_service_source: "sibl" | "external" | null };

type ClaimIntimationDetails = {
  claim_intimation_date: string;
  dealership_name: string;
  dealership_location: string;
  gate_in_date: string;
  estimate_amount: string;
};

async function loadClaim(claimId: string) {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("claims").select("id, customer_id, current_status, policy_service_source").eq("id", claimId).maybeSingle<ClaimRow>();
  if (error || !data) throw new Error(error?.message ?? "Claim not found.");
  return data;
}

function safeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

function clean(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}

function isDateValue(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00`));
}

function detailText(details: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = details[key];
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value)) return String(value);
  }
  return "";
}

export async function loadFinalClaimIntimationDetails(claimId: string): Promise<{ ok: boolean; details?: ClaimIntimationDetails; message?: string }> {
  try {
    if (!claimId) throw new Error("Missing claim id.");
    const { supabase } = await requireClaimWorkflowAccess(claimId, "You do not have permission to view final documents.");
    const claim = await loadClaim(claimId);
    const { data, error } = await supabase
      .from("claim_stage_details")
      .select("details")
      .eq("claim_id", claimId)
      .filter("details->>verification_type", "eq", "final_documents_dealership_details")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle<{ details: Record<string, unknown> | null }>();
    if (error) throw new Error(error.message);

    let customerDetails: Record<string, unknown> = {};
    if (claim.policy_service_source === "external") {
      const { data: customerMilestone, error: customerMilestoneError } = await supabase
        .from("claim_milestones")
        .select("details")
        .eq("claim_id", claimId)
        .eq("milestone_key", "claim_intimation")
        .maybeSingle<{ details: Record<string, unknown> | null }>();
      if (customerMilestoneError) throw new Error(customerMilestoneError.message);
      customerDetails = customerMilestone?.details ?? {};
    }

    const details = data?.details ?? {};
    return {
      ok: true,
      details: {
        claim_intimation_date: detailText(details, "claim_intimation_date", "contact_person_name") || detailText(customerDetails, "claim_intimation_date"),
        dealership_name: detailText(details, "dealership_name") || detailText(customerDetails, "dealership_name"),
        dealership_location: detailText(details, "dealership_location", "dealership_address") || detailText(customerDetails, "dealership_location", "dealership_address"),
        gate_in_date: detailText(details, "gate_in_date", "contact_number") || detailText(customerDetails, "gate_in_date"),
        estimate_amount: detailText(details, "estimate_amount") || detailText(customerDetails, "estimate_amount")
      }
    };
  } catch (error) {
    console.error("loadFinalClaimIntimationDetails failed", error);
    return { ok: false, message: error instanceof Error ? error.message : "Unable to load claim intimation details." };
  }
}

export async function saveFinalDealershipDetails(formData: FormData): Promise<ActionResult> {
  try {
    const claimId = clean(formData.get("claimId"));
    if (!claimId) throw new Error("Missing claim id.");
    const { profile, supabase } = await requireClaimWorkflowAccess(claimId, "You do not have permission to update final documents.");
    const claim = await loadClaim(claimId);
    const claimIntimationDate = clean(formData.get("claim_intimation_date"));
    const dealershipName = clean(formData.get("dealership_name"));
    const dealershipLocation = clean(formData.get("dealership_location"));
    const gateInDate = clean(formData.get("gate_in_date"));
    const estimateAmountText = clean(formData.get("estimate_amount"));
    const estimateAmount = Number(estimateAmountText);

    const missing = [
      ["Claim Intimation Date", claimIntimationDate], ["Dealership Name", dealershipName], ["Dealership Location", dealershipLocation], ["Gate-in Date", gateInDate], ["Estimate Amount", estimateAmountText]
    ].filter(([, value]) => !value).map(([label]) => label);
    if (missing.length) return { ok: false, missingFields: missing, message: "Please complete the required details to continue." };
    if (!isDateValue(claimIntimationDate)) throw new Error("Please select a valid Claim Intimation Date.");
    if (!isDateValue(gateInDate)) throw new Error("Please select a valid Gate-in Date.");
    if (!Number.isFinite(estimateAmount) || estimateAmount < 0) throw new Error("Please enter a valid Estimate Amount.");

    const details = {
      verification_type: "final_documents_dealership_details",
      claim_intimation_date: claimIntimationDate,
      dealership_name: dealershipName,
      dealership_location: dealershipLocation,
      gate_in_date: gateInDate,
      estimate_amount: estimateAmount,
      dealership_address: dealershipLocation,
      contact_person_name: claimIntimationDate,
      contact_number: gateInDate,
      saved_at: new Date().toISOString(),
      saved_by: profile.id
    };

    const { error } = await supabase.from("claim_stage_details").insert({ claim_id: claimId, stage: claim.current_status ?? "Final Documents", details, created_by: profile.id });
    if (error) throw new Error(error.message);
    revalidateClaimPaths(claimId);
    return { ok: true, message: "Stage details saved." };
  } catch (error) {
    console.error("saveFinalDealershipDetails failed", error);
    const reason = error instanceof Error ? error.message : "";
    const safe = ["Please select a valid Claim Intimation Date.", "Please select a valid Gate-in Date.", "Please enter a valid Estimate Amount.", "You do not have permission to update final documents."];
    return { ok: false, message: safe.includes(reason) ? reason : "Unable to save stage details. Please try again." };
  }
}


// Operations-only insurer reference update. The existing claim workflow access
// gate enforces the same permissions as Stage 3 details; never use a client-side
// direct table write for insurer claim numbers.
export async function saveOperationsInsurerClaimNumber(formData: FormData): Promise<ActionResult> {
  try {
    const claimId = clean(formData.get("claimId"));
    const claimNumber = clean(formData.get("insurer_claim_no"));
    if (!claimId) throw new Error("Missing claim id.");
    if (!claimNumber || claimNumber.length > 120) throw new Error("Enter a valid insurer claim number (up to 120 characters).");
    const { supabase, isPartner } = await requireClaimWorkflowAccess(claimId, "You do not have permission to update this claim.");
    const completedHeader = formData.get("completedHeader") === "1";
    if (completedHeader && isPartner) throw new Error("You do not have permission to update this claim.");
    const { data: claim, error: readError } = await supabase
      .from("claims")
      .select("id, insurer_claim_no, policy_service_source, current_status")
      .eq("id", claimId)
      .single<{ id: string; insurer_claim_no: string | null; policy_service_source: string | null; current_status: string }>();
    if (readError || !claim) throw new Error(readError?.message ?? "Claim not found.");
    if (completedHeader) {
      const [milestones, history] = await Promise.all([
        supabase.from("claim_milestones").select("milestone_key,milestone_status").eq("claim_id", claimId),
        supabase.from("claim_stage_details").select("details").eq("claim_id", claimId),
      ]);
      if (milestones.error || history.error || !operationsClaimPdfReady(claim.current_status, milestones.data ?? [], history.data ?? [])) throw new Error("Complete all nine claim stages before adding the claim number here.");
    } else if (claim.policy_service_source === "external") throw new Error("This action is only available for Internal Claims.");
    if (claim.insurer_claim_no?.trim()) throw new Error("An insurer claim number is already recorded. Refresh to view it.");
    let update = supabase.from("claims")
      .update({ insurer_claim_no: claimNumber })
      .eq("id", claimId);
    update = claim.insurer_claim_no === null ? update.is("insurer_claim_no", null) : update.eq("insurer_claim_no", claim.insurer_claim_no);
    const { data: updated, error } = await update.select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!updated) throw new Error("The insurer claim number was already updated. Refresh the claim.");
    revalidateClaimPaths(claimId);
    revalidatePath(`/customer/claims/${claimId}`, "layout");
    return { ok: true, message: "Insurer claim number saved." };
  } catch (error) {
    console.error("saveOperationsInsurerClaimNumber failed", error);
    return { ok: false, message: error instanceof Error ? error.message : "Unable to save insurer claim number." };
  }
}

export async function uploadFinalDocument(formData: FormData): Promise<ActionResult> {
  try {
    const claimId = clean(formData.get("claimId"));
    const documentType = clean(formData.get("documentType"));
    const file = formData.get("file");
    if (!claimId || !documentType) throw new Error("Missing claim or document type.");
    if (!(file instanceof File) || !file.size) throw new Error("Please select a file to upload.");

    const { profile, supabase } = await requireClaimWorkflowAccess(claimId, "You do not have permission to update final documents.");
    const claim = await loadClaim(claimId);
    const safeName = safeFileName(file.name);
    const storagePath = `${claimId}/final-documents/${Date.now()}-${safeName}`;
    const { error: uploadError } = await supabase.storage.from(bucketName).upload(storagePath, file, { cacheControl: "3600", upsert: false });
    if (uploadError) throw new Error(uploadError.message);

    const { data: insertedDocument, error: insertError } = await supabase
      .from("claim_documents")
      .insert({ claim_id: claimId, customer_id: claim.customer_id, document_type: documentType, file_name: safeName, storage_bucket: bucketName, storage_path: storagePath, verification_status: "pending" })
      .select("id")
      .single<{ id: string }>();
    if (insertError || !insertedDocument) {
      await supabase.storage.from(bucketName).remove([storagePath]);
      throw new Error(insertError?.message ?? "The document record could not be created.");
    }

    const { data: existingDocuments, error: existingError } = await supabase
      .from("claim_documents")
      .select("id, document_type")
      .eq("claim_id", claimId)
      .neq("id", insertedDocument.id)
      .neq("verification_status", "rejected")
      .returns<{ id: string; document_type: string }[]>();
    if (existingError) {
      await supabase.from("claim_documents").delete().eq("id", insertedDocument.id);
      await supabase.storage.from(bucketName).remove([storagePath]);
      throw new Error(existingError.message);
    }
    const replacedIds = (existingDocuments ?? []).filter((document) => matchesClaimIntimationDocument(document.document_type, documentType)).map((document) => document.id);
    if (replacedIds.length) {
      const { error: replacementError } = await supabase.from("claim_documents").update({ verification_status: "rejected", rejection_reason: "Replaced by newer upload", verified_by: profile.id, verified_at: new Date().toISOString() }).in("id", replacedIds);
      if (replacementError) {
        await supabase.from("claim_documents").delete().eq("id", insertedDocument.id);
        await supabase.storage.from(bucketName).remove([storagePath]);
        throw new Error(replacementError.message);
      }
    }

    await supabase.from("claim_stage_details").insert({ claim_id: claimId, stage: claim.current_status ?? "Final Documents", details: { verification_type: "final_document_uploaded", document_type: documentType, file_name: safeName, uploaded_at: new Date().toISOString(), uploaded_by: profile.id }, created_by: profile.id });
    revalidateClaimPaths(claimId);
    return { ok: true, message: `${documentType} uploaded.` };
  } catch (error) {
    console.error("uploadFinalDocument failed", error);
    return { ok: false, message: error instanceof Error ? error.message : "Upload failed." };
  }
}

export async function verifyFinalDocument(formData: FormData): Promise<ActionResult> {
  try {
    const claimId = clean(formData.get("claimId"));
    const documentId = clean(formData.get("documentId"));
    const documentType = clean(formData.get("documentType"));
    if (!claimId || !documentId || !documentType) throw new Error("Upload the document before verification.");
    const { profile, supabase } = await requireClaimWorkflowAccess(claimId, "You do not have permission to verify claim documents.");
    const claim = await loadClaim(claimId);
    const { error } = await supabase.from("claim_documents").update({ verification_status: "verified", verified_by: profile.id, verified_at: new Date().toISOString(), rejection_reason: null }).eq("id", documentId).eq("claim_id", claimId);
    if (error) throw new Error(error.message);
    await supabase.from("claim_stage_details").insert({ claim_id: claimId, stage: claim.current_status ?? "Final Documents", details: { verification_type: "final_document_verified", document_type: documentType, document_id: documentId, verified_at: new Date().toISOString(), verified_by: profile.id }, created_by: profile.id });
    await supabase.from("claim_status_history").insert({ claim_id: claimId, from_status: claim.current_status, to_status: claim.current_status, notes: `${documentType} verified in final documents stage.`, changed_by: profile.id });
    revalidateClaimPaths(claimId);
    return { ok: true, message: `${documentType} verified.` };
  } catch (error) {
    console.error("verifyFinalDocument failed", error);
    return { ok: false, message: error instanceof Error ? error.message : "Verification failed." };
  }
}

export async function submitFinalDocumentsDraft(formData: FormData): Promise<ActionResult> {
  try {
    const claimId = clean(formData.get("claimId"));
    if (!claimId) throw new Error("Missing claim id.");
    const { profile, supabase } = await requireClaimWorkflowAccess(claimId, "You do not have permission to update final documents.");
    const claim = await loadClaim(claimId);
    // Draft save is intentionally independent of document verification and
    // mandatory-field completion. It never changes claim status or verifies a file.
    const fields = {
      claim_intimation_date: clean(formData.get("claim_intimation_date")),
      dealership_name: clean(formData.get("dealership_name")),
      dealership_location: clean(formData.get("dealership_location")),
      gate_in_date: clean(formData.get("gate_in_date")),
      estimate_amount: clean(formData.get("estimate_amount")),
    };
    const hasFieldValues = Object.values(fields).some(Boolean);
    if (hasFieldValues) {
      const { error: draftError } = await supabase.from("claim_stage_details").insert({
        claim_id: claimId,
        stage: claim.current_status ?? "Final Documents",
        details: {
          verification_type: "final_documents_dealership_details",
          ...fields,
          draft: true,
          saved_at: new Date().toISOString(),
          saved_by: profile.id,
        },
        created_by: profile.id,
      });
      if (draftError) throw new Error(draftError.message);
    } else {
      const { error: draftError } = await supabase.from("claim_stage_details").insert({
        claim_id: claimId,
        stage: claim.current_status ?? "Final Documents",
        details: { verification_type: "final_documents_draft_saved", saved_at: new Date().toISOString(), saved_by: profile.id },
        created_by: profile.id,
      });
      if (draftError) throw new Error(draftError.message);
    }
    revalidateClaimPaths(claimId);
    return { ok: true, message: "Draft saved. Verification is still required before completing this stage." };
  } catch (error) {
    console.error("submitFinalDocumentsDraft failed", error);
    return { ok: false, message: "Unable to save draft. Please try again." };
  }
}

function revalidateClaimPaths(claimId: string) {
  revalidatePath(`/claims/${claimId}`);
  revalidatePath(`/partner/claims/${claimId}`);
  revalidatePath(`/claims/${claimId}/final-documents`);
  revalidatePath("/claims");
  revalidatePath("/partner/claims");
  revalidatePath("/dashboard");
}
