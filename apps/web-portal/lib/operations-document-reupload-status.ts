export type ReuploadStatusDocument = { id: string; verification_status?: string | null; rejection_reason?: string | null; created_at?: string | null; document_type?: string | null };
export function isReuploadRejected(document: ReuploadStatusDocument) {
  return document.verification_status === "rejected" && document.rejection_reason?.trim().toLowerCase() !== "replaced by newer upload";
}
export function reuploadPendingCount(documents: ReuploadStatusDocument[]) {
  return documents.filter(isReuploadRejected).length;
}
