"use server";

import { revalidatePath } from "next/cache";
import { normalizeImportedDate } from "@/lib/indian-date";
import { matchesRequiredDocument, requiredDocumentTypesForStatus, verifiedStatusFor, type ClaimStatus } from "@/lib/claim-workflow";
import { insertAuthorizedClaimStageDetail, requireClaimWorkflowAccess } from "@/lib/claim-workflow-access";

const bucketName = "claim-documents";
const maxDocumentSizeBytes = 5 * 1024 * 1024;
const maxVideoSizeBytes = 50 * 1024 * 1024;
const maxSpotPhotoSizeBytes = 20 * 1024 * 1024;
const spotRequiredFields = ["spot_axle_status", "spot_overturned"] as const;
const rcDateFields = ["fitness_valid_upto", "tax_valid_upto", "insurance_valid_upto", "local_permit_valid_upto"] as const;
const insuranceRequiredFields = ["insurance_start_date", "insurance_end_date", "ncb_verified", "policy_type_check", "gvw_kg"] as const;
const dlRequiredFields = ["licence_valid_upto", "dl_inbound", "dl_valid_for_loss_vehicle"] as const;
const grRequiredFields = ["gr_gvw_kg", "unladen_weight_kg", "load_weight_kg", "load_difference_kg"] as const;
const maxBulkVerificationDocuments = 25;

type ClaimForVerification = { id: string; customer_id: string; current_status: ClaimStatus; accident_at: string | null; claim_service_mode: "broker_managed" | "self_managed"; policy_service_source: "sibl" | "external" | null };
type ClaimDocumentStatus = { id: string; document_type: string; verification_status: string; superseded_by_document_id: string | null };
type ActionResult = { ok: boolean; message?: string };
type VerificationType = "rc" | "insurance" | "document" | "detail";
type WorkflowDb = Awaited<ReturnType<typeof requireClaimWorkflowAccess>>["supabase"];
type WorkflowProfile = Awaited<ReturnType<typeof requireClaimWorkflowAccess>>["profile"];

async function context(claimId: string) {
  const access = await requireClaimWorkflowAccess(claimId, "You do not have permission to verify claim documents.");
  const { data, error } = await access.supabase.from("claims").select("id, customer_id, current_status, accident_at, claim_service_mode, policy_service_source").eq("id", claimId).maybeSingle<ClaimForVerification>();
  if (error || !data) throw new Error(error?.message ?? "Claim not found.");
  if (data.claim_service_mode === "self_managed" && access.isPartner) {
    throw new Error("Only authorized Operations users may manage documents for self-managed claims.");
  }
  return { ...access, claim: data };
}

function collectVerificationDetails(formData: FormData) {
  const ignored = new Set(["claimId", "documentId", "reverify"]);
  const details: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (ignored.has(key) || typeof value !== "string") continue;
    const cleanValue = value.trim();
    if (cleanValue) details[key] = cleanValue;
  }
  return details;
}

function parseDocumentIds(value: string) {
  const ids = Array.from(new Set(value.split(",").map((id) => id.trim()).filter(Boolean)));
  if (ids.length > maxBulkVerificationDocuments) throw new Error(`Select no more than ${maxBulkVerificationDocuments} files at a time.`);
  return ids;
}
function incidentDateOnly(value?: string | null) { if (!value) return null; const parsed = new Date(value); return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10); }
function statusFromExpiry(expiryDate: string | undefined, incidentDate: string | null) { if (!expiryDate || !incidentDate) return undefined; return expiryDate < incidentDate ? "Invalid" : "Valid"; }
function isSpotDocument(documentType: string) { const n = documentType.toLowerCase(); return n.includes("spot") || n.includes("accident photo") || n.includes("loss photo") || n.includes("vehicle photo"); }
function isDlDocument(documentType: string) { const n = documentType.toLowerCase(); return n.includes("driving") || n.includes("licence") || n.includes("license") || n.includes("dl"); }
function isGrDocument(documentType: string) { const n = documentType.toLowerCase(); return n.includes("gr") || n.includes("load challan") || n.includes("road challan"); }
function verificationTypeForDocument(documentType: string): VerificationType { const n = documentType.toLowerCase(); if (n.includes("registration") || n.includes("rc")) return "rc"; if (n.includes("policy") || n.includes("insurance")) return "insurance"; return "document"; }
function verificationFamilyForDocument(documentType: string) {
  const normalized = documentType.trim().toLowerCase();
  if (isSpotDocument(documentType)) return "spot";
  if (isDlDocument(documentType)) return "dl";
  if (isGrDocument(documentType)) return "gr";
  const type = verificationTypeForDocument(documentType);
  if (type === "rc" || type === "insurance") return type;
  if (normalized.includes("video")) return "video";
  if (normalized.includes("audio") || normalized.includes("voice")) return "audio";
  return `document:${normalized}`;
}
function requiredFieldsForDocument(documentType: string) {
  const type = verificationTypeForDocument(documentType);
  if (isSpotDocument(documentType)) return [...spotRequiredFields];
  if (type === "rc") return [...rcDateFields];
  if (type === "insurance") return [...insuranceRequiredFields];
  if (isDlDocument(documentType)) return [...dlRequiredFields];
  if (isGrDocument(documentType)) return [...grRequiredFields];
  return [];
}
function toNumber(value: string | undefined) { const parsed = Number(value); return Number.isFinite(parsed) ? parsed : 0; }
function formatFieldName(key: string) { return key.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase()); }

function applyAutomaticValidity(details: Record<string, string>, incidentDate: string | null, documentType: string) {
  const type = verificationTypeForDocument(documentType);
  const requiredFields = requiredFieldsForDocument(documentType);
  const missingFields = requiredFields.filter((key) => !details[key]);
  const dateStatusPairs = [["fitness_valid_upto", "fitness_status"], ["tax_valid_upto", "tax_status"], ["insurance_valid_upto", "insurance_status"], ["pucc_valid_upto", "pucc_status"], ["local_permit_valid_upto", "local_permit_status"], ["national_permit_valid_upto", "national_permit_status"]] as const;
  const invalidFields: string[] = [];
  const finalDetails = { ...details };
  let missingInsuranceIncidentDate = false;
  if (isSpotDocument(documentType)) finalDetails.spot_photo_status = missingFields.length === 0 ? "Verified" : "Incomplete";
  for (const [dateKey, statusKey] of dateStatusPairs) {
    const autoStatus = statusFromExpiry(finalDetails[dateKey], incidentDate);
    if (!autoStatus) continue;
    finalDetails[statusKey] = autoStatus;
    if (autoStatus === "Invalid") invalidFields.push(dateKey);
  }
  if (type === "insurance") {
    const startDate = details.insurance_start_date;
    const endDate = details.insurance_end_date;
    missingInsuranceIncidentDate = !incidentDate;
    const malformedStart = Boolean(startDate && normalizeImportedDate(startDate) !== startDate);
    const malformedEnd = Boolean(endDate && normalizeImportedDate(endDate) !== endDate);
    if (malformedStart || malformedEnd) {
      if (malformedStart) invalidFields.push("insurance_start_date");
      if (malformedEnd) invalidFields.push("insurance_end_date");
      finalDetails.policy_status = "Invalid";
    } else if (startDate && endDate && startDate > endDate) { invalidFields.push("insurance_start_date"); finalDetails.policy_status = "Invalid"; }
    else if (startDate && endDate && incidentDate) {
      const before = incidentDate < startDate; const after = incidentDate > endDate;
      if (before) invalidFields.push("insurance_start_date"); if (after) invalidFields.push("insurance_end_date");
      finalDetails.policy_status = before || after ? "Invalid" : "Valid";
    } else finalDetails.policy_status = "";
  }
  if (isDlDocument(documentType)) {
    const dlStatus = statusFromExpiry(details.licence_valid_upto, incidentDate);
    finalDetails.dl_validity_status = dlStatus ?? "";
    finalDetails.dl_overall_status = dlStatus === "Valid" && details.dl_valid_for_loss_vehicle === "Yes" ? "Valid" : "Invalid";
    if (dlStatus !== "Valid") invalidFields.push("licence_valid_upto");
    if (details.dl_valid_for_loss_vehicle !== "Yes") invalidFields.push("dl_valid_for_loss_vehicle");
  }
  if (isGrDocument(documentType)) {
    const gvw = toNumber(details.gr_gvw_kg), unladen = toNumber(details.unladen_weight_kg), load = toNumber(details.load_weight_kg), submitted = toNumber(details.load_difference_kg);
    const calculated = gvw - unladen - load;
    finalDetails.load_difference_kg = String(calculated);
    finalDetails.gr_calculation = `(${gvw} - ${unladen}) - ${load} = ${calculated} kg`;
    finalDetails.gr_calculation_status = calculated >= 0 && submitted === calculated ? "Valid" : "Invalid";
    if (gvw <= 0) invalidFields.push("gr_gvw_kg"); if (unladen < 0) invalidFields.push("unladen_weight_kg"); if (load < 0) invalidFields.push("load_weight_kg"); if (calculated < 0 || submitted !== calculated) invalidFields.push("load_difference_kg");
  }
  const isValid = missingFields.length === 0 && !missingInsuranceIncidentDate && invalidFields.length === 0;
  const messages: string[] = [];
  if (missingInsuranceIncidentDate) messages.push("Accident date is required to verify policy validity.");
  if (missingFields.length) messages.push(`Please enter required fields: ${missingFields.map(formatFieldName).join(", ")}.`);
  if (invalidFields.length) messages.push(`Cannot verify document. Invalid field/value found for: ${Array.from(new Set(invalidFields)).map(formatFieldName).join(", ")}.`);
  return { finalDetails, isValid, invalidReason: messages.length ? messages.join(" ") : null };
}

async function saveVerificationHistory(supabase: WorkflowDb, params: { claimId: string; documentId: string | null; documentType: string; verificationType: VerificationType; incidentDate: string | null; isValid: boolean; invalidReason: string | null; details: Record<string, unknown>; verifiedBy: string | null }) {
  const { error } = await supabase.from("claim_document_verifications").insert({ claim_id: params.claimId, document_id: params.documentId, document_type: params.documentType, verification_type: params.verificationType, incident_date: params.incidentDate, is_valid: params.isValid, invalid_reason: params.invalidReason, details: params.details, verified_by: params.verifiedBy });
  if (error) throw new Error(error.message);
}

async function advanceAfterInitialDocumentsVerified(supabase: WorkflowDb, claim: ClaimForVerification, profileId: string | null) {
  const nextStatus = verifiedStatusFor(claim.current_status);
  if (!nextStatus || nextStatus === claim.current_status) return false;
  const { data: documents, error: documentsError } = await supabase.from("claim_documents").select("id, document_type, verification_status, superseded_by_document_id").eq("claim_id", claim.id).returns<ClaimDocumentStatus[]>();
  if (documentsError) throw new Error(documentsError.message);
  const requiredTypes = requiredDocumentTypesForStatus(claim.current_status);
  const allVerified = requiredTypes.length > 0 && requiredTypes.every((type) => {
    const matching = documents.filter((document) => !document.superseded_by_document_id && matchesRequiredDocument(document.document_type, type));
    return matching.length > 0 && matching.every((document) => document.verification_status === "verified");
  });
  if (!allVerified) return false;
  const { data: updatedClaim, error: updateError } = await supabase.rpc("advance_initial_documents_verified", { p_claim_id: claim.id, p_actor_id: profileId });
  if (updateError) throw new Error(updateError.message);
  if (!updatedClaim?.ok || updatedClaim.next_status !== nextStatus) throw new Error("All required documents are verified, but the claim status could not be advanced.");
  return true;
}

export async function verifySpotSurveyDocument(formData: FormData): Promise<ActionResult> {
  try {
    const documentIds = parseDocumentIds(String(formData.get("documentId") ?? "").trim());
    const claimId = String(formData.get("claimId") ?? "").trim();
    if (!documentIds.length || !claimId) throw new Error("Missing claim or document id.");
    const { profile, claim, supabase, isPartner } = await context(claimId);
    const reverify = formData.get("reverify") === "true";
    // Only an explicitly requested, single-document Operations review may repeat a verified result.
    if (reverify && (isPartner || documentIds.length !== 1)) throw new Error("Re-verification is available to Operations for one document at a time.");
    const rawDetails = collectVerificationDetails(formData);
    const incidentDate = incidentDateOnly(claim.accident_at);
    const { data: selectedDocuments, error: documentError } = await supabase.from("claim_documents").select("id, document_type, verification_status, superseded_by_document_id").eq("claim_id", claimId).in("id", documentIds).returns<ClaimDocumentStatus[]>();
    if (documentError) throw new Error(documentError.message);
    if ((selectedDocuments ?? []).length !== documentIds.length) throw new Error("One or more selected documents are unavailable for this claim.");
    const byId = new Map((selectedDocuments ?? []).map((document) => [document.id, document]));
    const documents = documentIds.map((id) => byId.get(id)).filter((document): document is ClaimDocumentStatus => Boolean(document));
    if (new Set(documents.map((document) => verificationFamilyForDocument(document.document_type))).size !== 1) throw new Error("Selected files must belong to the same document category.");
    if (documents.some((document) => document.superseded_by_document_id)) throw new Error("Historical replaced documents cannot be verified.");
    if (documents.some((document) => document.verification_status === "rejected")) throw new Error("Replace rejected files before selecting them for verification.");
    if (reverify && documents[0]?.verification_status !== "verified") throw new Error("Only previously verified documents can be re-verified.");
    const documentsToVerify = reverify ? documents : documents.filter((document) => document.verification_status !== "verified");
    if (!documentsToVerify.length) return { ok: true, message: "Selected documents are already verified." };

    const verifiedAt = new Date().toISOString();
    const attempts = documentsToVerify.map((document) => {
      const { finalDetails, isValid, invalidReason } = applyAutomaticValidity(rawDetails, incidentDate, document.document_type);
      const detailsPayload = { verification_type: "spot_survey_document", document_type: document.document_type, document_id: document.id, incident_date: incidentDate, is_valid: isValid, invalid_reason: invalidReason, ...finalDetails, verified: isValid, verified_at: verifiedAt };
      return { document, detailsPayload, isValid, invalidReason };
    });
    const invalidAttempt = attempts.find((attempt) => !attempt.isValid);
    if (invalidAttempt) {
      const { error: verificationError } = await supabase.from("claim_document_verifications").insert(attempts.map((attempt) => ({ claim_id: claimId, document_id: attempt.document.id, document_type: attempt.document.document_type, verification_type: verificationTypeForDocument(attempt.document.document_type), incident_date: incidentDate, is_valid: false, invalid_reason: attempt.invalidReason, details: attempt.detailsPayload, verified_by: profile.id })));
      if (verificationError) throw new Error(verificationError.message);
      const invalidReason = invalidAttempt.invalidReason ?? "Document cannot be verified because required details are missing or invalid.";
      await supabase.from("claim_status_history").insert({ claim_id: claimId, from_status: claim.current_status, to_status: claim.current_status, notes: invalidReason, changed_by: profile.id });
      revalidateClaimPaths(claimId);
      return { ok: false, message: invalidReason };
    }

    const idsToVerify = documentsToVerify.map((document) => document.id);
    const { error: reviewError } = await supabase.from("claim_documents").update({ verification_status: "verified", verified_by: profile.id, verified_at: verifiedAt, rejection_reason: null }).eq("claim_id", claimId).in("id", idsToVerify);
    if (reviewError) throw new Error(reviewError.message);
    for (const attempt of attempts) {
      await insertAuthorizedClaimStageDetail({ isPartner, supabase }, { claim_id: claimId, stage: claim.current_status, details: attempt.detailsPayload, created_by: profile.id });
    }
    const { error: verificationError } = await supabase.from("claim_document_verifications").insert(attempts.map((attempt) => ({ claim_id: claimId, document_id: attempt.document.id, document_type: attempt.document.document_type, verification_type: verificationTypeForDocument(attempt.document.document_type), incident_date: incidentDate, is_valid: true, invalid_reason: null, details: attempt.detailsPayload, verified_by: profile.id })));
    if (verificationError) throw new Error(verificationError.message);
    if (!reverify) await advanceAfterInitialDocumentsVerified(supabase, claim, profile.id);
    const documentLabel = documentsToVerify[0]?.document_type ?? "Document";
    await supabase.from("claim_status_history").insert({ claim_id: claimId, from_status: claim.current_status, to_status: claim.current_status, notes: reverify ? `${documentLabel} document re-verified by Operations.` : `${documentsToVerify.length} ${documentLabel} file${documentsToVerify.length === 1 ? "" : "s"} verified during spot survey.`, changed_by: profile.id });
    revalidateClaimPaths(claimId);
    return { ok: true, message: reverify ? "Document re-verified successfully." : `${documentsToVerify.length} document${documentsToVerify.length === 1 ? "" : "s"} verified successfully.` };
  } catch (error) {
    console.error("verifySpotSurveyDocument failed", error);
    return { ok: false, message: error instanceof Error ? error.message : "Verification failed." };
  }
}

export async function deleteVerifiedSpotSurveyDocument(claimId: string, documentId: string): Promise<ActionResult> {
  try {
    if (!claimId.trim() || !documentId.trim()) throw new Error("Missing claim or document id.");
    const { profile, claim, supabase } = await context(claimId);
    const { data: document, error: documentError } = await supabase
      .from("claim_documents")
      .select("id, document_type, file_name, storage_bucket, storage_path, verification_status")
      .eq("claim_id", claimId)
      .eq("id", documentId)
      .maybeSingle<{ id: string; document_type: string; file_name: string; storage_bucket: string; storage_path: string; verification_status: string }>();
    if (documentError || !document) throw new Error(documentError?.message ?? "Document not found.");
    // Keep the existing claim-scoped authorization and verification audit for all document states.

    // Preserve verification history while detaching it from the document row that is being removed.
    const { error: verificationDetachError } = await supabase
      .from("claim_document_verifications")
      .update({ document_id: null })
      .eq("claim_id", claimId)
      .eq("document_id", documentId);
    if (verificationDetachError) throw new Error(verificationDetachError.message);

    const { error: deleteError } = await supabase
      .from("claim_documents")
      .delete()
      .eq("claim_id", claimId)
      .eq("id", documentId);
    if (deleteError) throw new Error(deleteError.message);

    if (document.storage_bucket && document.storage_path) {
      const { error: storageError } = await supabase.storage.from(document.storage_bucket).remove([document.storage_path]);
      if (storageError) console.error("Claim document storage cleanup failed", storageError);
    }

    await supabase.from("claim_status_history").insert({
      claim_id: claimId,
      from_status: claim.current_status,
      to_status: claim.current_status,
      notes: `${document.verification_status} ${document.document_type} document "${document.file_name}" deleted by claim manager.`,
      changed_by: profile.id,
    });

    revalidateClaimPaths(claimId);
    return { ok: true, message: "Document deleted." };
  } catch (error) {
    console.error("deleteVerifiedSpotSurveyDocument failed", error);
    return { ok: false, message: error instanceof Error ? error.message : "Verified document could not be deleted." };
  }
}

export async function finalizeInitialDocumentVerification(claimId: string): Promise<ActionResult> {
  try {
    if (!claimId.trim()) throw new Error("Missing claim id.");
    const { profile, claim, supabase, isPartner } = await context(claimId);
    const advanced = await advanceAfterInitialDocumentsVerified(supabase, claim, profile.id);
    if (!advanced) throw new Error("This claim is not eligible for initial document finalization.");
    revalidateClaimPaths(claimId);
    return { ok: true, message: "Initial document verification finalized." };
  } catch (error) {
    console.error("finalizeInitialDocumentVerification failed", error);
    return { ok: false, message: error instanceof Error ? error.message : "Could not finalize document verification." };
  }
}

export async function requestSpotSurveyDocumentReupload(formData: FormData): Promise<ActionResult> {
  try {
    const documentId = String(formData.get("documentId") ?? "").trim();
    const claimId = String(formData.get("claimId") ?? "").trim();
    const reason = String(formData.get("reason") ?? "Document reupload requested by claim manager.").trim() || "Document reupload requested by claim manager.";
    if (!documentId || !claimId) throw new Error("Missing claim or document id.");
    const { profile, claim, supabase, isPartner } = await context(claimId);
    const { data: document, error: documentError } = await supabase.from("claim_documents").select("id, document_type, file_name, superseded_by_document_id").eq("id", documentId).eq("claim_id", claimId).maybeSingle<{ id: string; document_type: string; file_name: string; superseded_by_document_id: string | null }>();
    if (documentError || !document) throw new Error(documentError?.message ?? "Document not found.");
    if (document.superseded_by_document_id) throw new Error("A newer replacement already supersedes this document.");
    const { error: updateError } = await supabase.from("claim_documents").update({ verification_status: "rejected", rejection_reason: reason, verified_by: profile.id, verified_at: new Date().toISOString() }).eq("id", documentId).eq("claim_id", claimId);
    if (updateError) throw new Error(updateError.message);
    const detailsPayload = { verification_type: "reupload_requested", document_type: document.document_type, document_id: document.id, file_name: document.file_name, reason, requested_at: new Date().toISOString(), requested_by: profile.id };
    await insertAuthorizedClaimStageDetail({ isPartner, supabase }, { claim_id: claimId, stage: claim.current_status, details: detailsPayload, created_by: profile.id });
    await saveVerificationHistory(supabase, { claimId, documentId: document.id, documentType: document.document_type, verificationType: verificationTypeForDocument(document.document_type), incidentDate: incidentDateOnly(claim.accident_at), isValid: false, invalidReason: reason, details: detailsPayload, verifiedBy: profile.id });
    await supabase.from("claim_status_history").insert({ claim_id: claimId, from_status: claim.current_status, to_status: claim.current_status, notes: `Reupload requested for ${document.document_type}. ${reason}`, changed_by: profile.id });
    await supabase.from("customer_activity_events").insert({ customer_id: claim.customer_id, claim_id: claimId, source_table: "claim_documents", source_id: document.id, event_type: "claim_document_reuploaded", title: `${document.document_type} reupload requested`, message: reason, priority: "high", status: "new", metadata: { document_type: document.document_type, document_id: document.id, file_name: document.file_name, requested_by: profile.id } });
    revalidateClaimPaths(claimId);
    return { ok: true, message: "Reupload request sent to customer." };
  } catch (error) {
    console.error("requestSpotSurveyDocumentReupload failed", error);
    return { ok: false, message: error instanceof Error ? error.message : "Reupload request failed." };
  }
}

export async function verifySpotSurveyDetail(formData: FormData): Promise<ActionResult> {
  try {
    const claimId = String(formData.get("claimId") ?? "").trim();
    const detailKey = String(formData.get("detailKey") ?? "").trim();
    const detailLabel = String(formData.get("detailLabel") ?? "").trim();
    const detailValue = String(formData.get("detailValue") ?? "").trim();
    if (!claimId || !detailKey) throw new Error("Missing claim or detail id.");
    const { profile, claim, supabase, isPartner } = await context(claimId);
    const detailPayload = { verification_type: "spot_survey_detail", spot_survey_detail_key: detailKey, label: detailLabel, value: detailValue, verified: true, verified_at: new Date().toISOString() };
    await insertAuthorizedClaimStageDetail({ isPartner, supabase }, { claim_id: claimId, stage: claim.current_status, details: detailPayload, created_by: profile.id });
    await saveVerificationHistory(supabase, { claimId, documentId: null, documentType: detailLabel || detailKey, verificationType: "detail", incidentDate: incidentDateOnly(claim.accident_at), isValid: true, invalidReason: null, details: detailPayload, verifiedBy: profile.id });
    await supabase.from("claim_status_history").insert({ claim_id: claimId, from_status: claim.current_status, to_status: claim.current_status, notes: `${detailLabel || detailKey} verified during spot survey.`, changed_by: profile.id });
    revalidateClaimPaths(claimId);
    return { ok: true, message: "Details verified successfully." };
  } catch (error) {
    console.error("verifySpotSurveyDetail failed", error);
    return { ok: false, message: error instanceof Error ? error.message : "Detail verification failed." };
  }
}

export async function uploadSpotSurveyMedia(formData: FormData): Promise<ActionResult> {
  try {
    const claimId = String(formData.get("claimId") ?? "").trim();
    const files = formData.getAll("files").filter((value): value is File => value instanceof File && value.size > 0);
    if (!claimId || !files.length) throw new Error("Please select at least one spot photo or video.");
    const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "video/mp4", "video/quicktime", "video/webm"]);
    for (const file of files) {
      const isVideo = file.type.startsWith("video/") || /\.(mp4|mov|webm|mkv|avi)$/i.test(file.name);
      if (!allowedTypes.has(file.type) && !/\.(jpg|jpeg|png|webp|heic|mp4|mov|webm|mkv|avi)$/i.test(file.name)) throw new Error(`${file.name} is not a supported photo/video format.`);
      const maxFileSize = isVideo ? maxVideoSizeBytes : maxSpotPhotoSizeBytes;
      if (file.size > maxFileSize) throw new Error(`${file.name} exceeds the ${isVideo ? "50MB video" : "20MB photo"} per-file limit.`);
    }
    const { profile, claim, supabase, isPartner } = await context(claimId);
    const uploadedPaths: string[] = [];
    const rows: Array<{ claim_id: string; customer_id: string; document_type: string; file_name: string; storage_bucket: string; storage_path: string; verification_status: "pending" }> = [];
    try {
      for (const [index, file] of files.entries()) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const storagePath = `${claimId}/spot/${Date.now()}-${index}-${safeName}`;
        const { error: uploadError } = await supabase.storage.from(bucketName).upload(storagePath, file, { cacheControl: "3600", upsert: false });
        if (uploadError) throw new Error(uploadError.message);
        uploadedPaths.push(storagePath);
        rows.push({ claim_id: claimId, customer_id: claim.customer_id, document_type: file.type.startsWith("video/") ? "Accident Video" : "Accident Photo", file_name: safeName, storage_bucket: bucketName, storage_path: storagePath, verification_status: "pending" });
      }
      const { error: insertError } = await supabase.from("claim_documents").insert(rows);
      if (insertError) throw new Error(insertError.message);
    } catch (error) {
      if (uploadedPaths.length) await supabase.storage.from(bucketName).remove(uploadedPaths);
      throw error;
    }
    await supabase.from("claim_status_history").insert({ claim_id: claimId, from_status: claim.current_status, to_status: claim.current_status, notes: `${files.length} spot photo/video file${files.length === 1 ? "" : "s"} uploaded by claim manager.`, changed_by: profile.id });
    revalidateClaimPaths(claimId);
    return { ok: true, message: `${files.length} spot photo/video file${files.length === 1 ? "" : "s"} uploaded successfully.` };
  } catch (error) {
    console.error("uploadSpotSurveyMedia failed", error);
    return { ok: false, message: error instanceof Error ? error.message : "Spot media upload failed." };
  }
}

async function classifySpotSurveyAttachmentInternal(formData: FormData, refreshPaths: boolean): Promise<ActionResult & { documentType?: string; auditWarning?: string }> {
  try {
    const claimId = String(formData.get("claimId") ?? "").trim();
    const documentId = String(formData.get("documentId") ?? "").trim();
    const documentType = String(formData.get("documentType") ?? "").trim();
    const allowedTypes = new Set(["Accident Photo", "Accident Video", "RC Copy", "Insurance Copy", "Driver Licence", "GR / Load Bill"]);
    if (!claimId || !documentId || !allowedTypes.has(documentType)) throw new Error("Choose a valid document category.");
    const { profile, claim, supabase } = await context(claimId);
    const { data: document, error: documentError } = await supabase.from("claim_documents").select("id, document_type, file_name").eq("id", documentId).eq("claim_id", claimId).maybeSingle<{ id: string; document_type: string; file_name: string }>();
    if (documentError || !document) throw new Error(documentError?.message ?? "Document not found.");
    // Customer bulk uploads use "Other Document"; Operations bulk uploads use "Spot Intimation Attachment".
    // Both must be explicitly classified before per-category verification; never update a reviewed category.
    if (!["Spot Intimation Attachment", "Other Document"].includes(document.document_type)) throw new Error("This attachment has already been classified.");
    const { data: updated, error: updateError } = await supabase.from("claim_documents").update({ document_type: documentType }).eq("id", documentId).eq("claim_id", claimId).eq("document_type", document.document_type).select("id, document_type").maybeSingle<{ id: string; document_type: string }>();
    if (updateError) throw new Error(updateError.message);
    if (!updated || updated.id !== documentId || updated.document_type !== documentType) throw new Error("The document changed before classification. Refresh the claim and try again.");
    // The category is committed. Never report it as unsaved if the independent audit insert fails.
    let auditWarning: string | undefined;
    try {
      const { error: auditError } = await supabase.from("claim_status_history").insert({ claim_id: claimId, from_status: claim.current_status, to_status: claim.current_status, notes: `${document.file_name} classified as ${documentType} during spot verification.`, changed_by: profile.id });
      if (auditError) throw auditError;
    } catch (auditError) {
      console.error("claim classification audit insert failed", auditError);
      auditWarning = "Document classified, but activity history could not be recorded. Please contact support.";
    }
    if (refreshPaths) revalidateClaimPaths(claimId);
    return { ok: true, message: "Attachment classified successfully.", documentType: updated.document_type, auditWarning };
  } catch (error) {
    console.error("classifySpotSurveyAttachment failed", error);
    return { ok: false, message: error instanceof Error ? error.message : "Attachment classification failed." };
  }
}

export async function classifySpotSurveyAttachment(formData: FormData): Promise<ActionResult> {
  return classifySpotSurveyAttachmentInternal(formData, true);
}

// The claim workspace applies the confirmed result locally, then refreshes the current route.
export async function classifySpotSurveyAttachmentFast(formData: FormData): Promise<ActionResult & { documentType?: string; auditWarning?: string }> {
  return classifySpotSurveyAttachmentInternal(formData, false);
}

export async function classifySpotSurveyAttachmentForm(formData: FormData): Promise<void> {
  const result = await classifySpotSurveyAttachment(formData);
  if (!result.ok) throw new Error(result.message);
}

export async function replaceSpotSurveyDocument(formData: FormData): Promise<ActionResult> {
  try {
    const claimId = String(formData.get("claimId") ?? "").trim();
    const documentType = String(formData.get("documentType") ?? "").trim();
    const customerId = String(formData.get("customerId") ?? "").trim();
    const file = formData.get("file");
    if (!claimId || !documentType || !customerId || !(file instanceof File) || !file.size) throw new Error("Missing replacement document details.");
    const isVideo = documentType.toLowerCase().includes("video");
    const maxSize = isVideo ? maxVideoSizeBytes : maxDocumentSizeBytes;
    if (file.size > maxSize) throw new Error(`The selected file exceeds the ${isVideo ? "50 MB" : "5 MB"} limit.`);
    const allowedTypes = isVideo ? ["video/mp4", "video/quicktime", "video/webm"] : ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    const extensionAllowed = isVideo ? /\.(mp4|mov|webm|mkv|avi)$/i.test(file.name) : /\.(jpg|jpeg|png|webp|pdf)$/i.test(file.name);
    if (file.type && !allowedTypes.includes(file.type) && !extensionAllowed) throw new Error("Unsupported document format.");
    const { profile, claim, supabase, isPartner } = await context(claimId);
    if (customerId !== claim.customer_id) throw new Error("The document customer does not match this claim.");
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath = `${claimId}/${Date.now()}-${safeName}`;
    const { error: uploadError } = await supabase.storage.from(bucketName).upload(storagePath, file, { cacheControl: "3600", upsert: false });
    if (uploadError) throw new Error(uploadError.message);
    const { error: insertError } = await supabase.from("claim_documents").insert({ claim_id: claimId, customer_id: customerId, document_type: documentType, file_name: safeName, storage_bucket: bucketName, storage_path: storagePath, verification_status: "pending" });
    if (insertError) { await supabase.storage.from(bucketName).remove([storagePath]); throw new Error(insertError.message); }
    await supabase.from("claim_status_history").insert({ claim_id: claimId, from_status: null, to_status: null, notes: `${documentType} replaced by claim manager.`, changed_by: profile.id });
    revalidateClaimPaths(claimId);
    return { ok: true, message: "Document replaced successfully." };
  } catch (error) {
    console.error("replaceSpotSurveyDocument failed", error);
    return { ok: false, message: error instanceof Error ? error.message : "Document replacement failed." };
  }
}

function revalidateClaimPaths(claimId: string) {
  revalidatePath(`/claims/${claimId}`);
  revalidatePath(`/partner/claims/${claimId}`);
  revalidatePath("/claims");
  revalidatePath("/partner/claims");
  revalidatePath("/dashboard");
}
