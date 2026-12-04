/** Bounded, non-PII failure classifications for the Motor intake worker. */
export type AiWorkerStage =
  | "intake_lookup" | "duplicate_precheck" | "n8n_extract"
  | "master_lookup" | "duplicate_check" | "verified_ocr_sync"
  | "eligibility" | "queue_finish" | "issuance_sync" | "other";
export type AiWorkerFailureKind =
  | "http_530" | "http_502" | "http_503" | "rate_limited"
  | "timeout" | "transport" | "auth_denied" | "duplicate_lookup"
  | "master_lookup" | "verified_ocr_sync" | "queue_completion"
  | "issuance_sync" | "unexpected";
export function aiWorkerStage(stage: unknown): AiWorkerStage;
export function aiWorkerFailureKind(error: unknown): AiWorkerFailureKind;
export class AiWorkerStageError extends Error {
  readonly stage: AiWorkerStage;
  readonly kind: AiWorkerFailureKind;
  constructor(stage: string, cause: unknown);
}
export function aiWorkerDiagnosticCode(error: unknown): string;
