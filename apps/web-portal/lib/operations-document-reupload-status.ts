export type ReuploadStatusDocument = { id: string; superseded_by_document_id?: string | null; verification_status?: string | null; rejection_reason?: string | null; created_at?: string | null; document_type?: string | null };
export function isReuploadRejected(document: ReuploadStatusDocument) {
  return !document.superseded_by_document_id && document.verification_status === "rejected" && document.rejection_reason?.trim().toLowerCase() !== "replaced by newer upload";
}
export function reuploadPendingCount(documents: ReuploadStatusDocument[]) {
  return documents.filter(isReuploadRejected).length;
}

/** Audited superseded originals remain in claim history, not active verification. */
export function activeClaimDocuments<T extends ReuploadStatusDocument>(documents: T[]): T[] {
  return documents.filter(document => !document.superseded_by_document_id);
}
