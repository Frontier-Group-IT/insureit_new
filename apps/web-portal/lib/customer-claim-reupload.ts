/**
 * Customer-visible claim document re-upload state.  Reuse Operations' existing
 * claim_document_reuploaded events; never derive requests from claim progress.
 */
export type ClaimReuploadEvent = {
  id: string;
  title: string;
  event_type: string;
  message: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
};
export type ClaimReuploadDocument = {
  id: string;
  document_type: string;
  verification_status: string | null;
  created_at: string;
};
export type ClaimReuploadRequest = {
  id: string;
  documentType: string;
  documentId: string;
  reason: string;
  stage: "spot_intimation" | "claim_intimation" | "billing";
  status: "action_required" | "awaiting_verification";
};

export const normalizeClaimDocumentType = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]/g, "");

const aliases: Record<string, string> = {
  spotphoto: "accidentphoto",
  accidentphotos: "accidentphoto",
  grbill: "grloadbill",
  drivinglicence: "driverlicence",
  driverslicence: "driverlicence",
};

export function sameClaimDocumentType(a: string, b: string) {
  const left = normalizeClaimDocumentType(a);
  const right = normalizeClaimDocumentType(b);
  return (aliases[left] ?? left) === (aliases[right] ?? right);
}

const spotDocuments = new Set([
  "accidentphoto", "rccopy", "insurancecopy", "driverlicence", "grloadbill",
  "accidentvideo", "spotintimationattachment", "incidentvoicenote",
  "audio", "voicenote", "incidentaudio", "otherdocument",
]);
export function claimReuploadStage(documentType: string): ClaimReuploadRequest["stage"] {
  if (normalizeClaimDocumentType(documentType) === "finalworkshopbill") return "billing";
  return spotDocuments.has(normalizeClaimDocumentType(documentType)) ? "spot_intimation" : "claim_intimation";
}

export function resolveClaimReuploadRequests(
  events: ClaimReuploadEvent[],
  documents: ClaimReuploadDocument[],
): ClaimReuploadRequest[] {
  const seenDocuments = new Set<string>();
  const sortedEvents = [...events].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return sortedEvents.flatMap((event): ClaimReuploadRequest[] => {
    // The trigger also writes "Replacement document received" events; only
    // original Operations requests may generate a customer-facing notice.
    if (!event.title.toLowerCase().includes("reupload requested")) return [];
    const type = typeof event.metadata?.document_type === "string"
      ? event.metadata.document_type.trim() : "";
    const documentId = typeof event.metadata?.document_id === "string"
      ? event.metadata.document_id : "";
    // A real document from this customer-scoped claim must anchor every request.
    const original = documents.find(doc => doc.id === documentId && sameClaimDocumentType(doc.document_type, type));
    if (!type || !original) return [];
    if (seenDocuments.has(documentId)) return [];
    seenDocuments.add(documentId);
    if (original.verification_status !== "rejected") return [];
    const resolvedId = typeof event.metadata?.resolved_by_document_id === "string"
      ? event.metadata.resolved_by_document_id : "";
    // Never infer an exact replacement from an unrelated newer file of the same category.
    const replacement = documents.find(doc => doc.id === resolvedId && sameClaimDocumentType(doc.document_type, type));
    if (replacement?.verification_status === "verified") return [];
    if (event.event_type === "claim_document_reupload_resolved" && !replacement) return [];
    if (event.event_type === "claim_document_reupload_resolved" && replacement?.verification_status === "rejected") return [];
    return [{
      id: event.id,
      documentType: type,
      documentId,
      reason: event.message?.trim() || "Operations could not verify this file. Please upload a clearer replacement.",
      stage: claimReuploadStage(type),
      status: replacement && replacement.verification_status !== "rejected"
        ? "awaiting_verification" : "action_required",
    }];
  });
}
