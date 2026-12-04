/**
 * Stable, privacy-safe taxonomy for AI Motor worker failures.
 * No raw error string, policy data, PII, URL, credentials or exception stack
 * are returned to persistent queue rows or production logs.
 */
const STAGES = new Set([
  "intake_lookup","duplicate_precheck","n8n_extract","master_lookup",
  "duplicate_check","verified_ocr_sync","eligibility","queue_finish",
  "issuance_sync","other",
]);

export function aiWorkerStage(stage) {
  return STAGES.has(stage) ? stage : "other";
}

export function aiWorkerFailureKind(error) {
  // Match known structural errors and HTTP codes without retaining the
  // potentially sensitive original error string.
  const message = error instanceof Error ? error.message : "";
  if (/(?:^|[^a-z0-9])(?:http[_ -]?(?:failure[_ -]?)?|status[_ -]?|origin error )530(?:$|[^0-9])/i.test(message))
    return "http_530";
  if (/\b(?:http[_ -]?502|status[_ -]?502|bad gateway)\b/i.test(message))
    return "http_502";
  if (/\b(?:http[_ -]?503|status[_ -]?503|service unavailable)\b/i.test(message))
    return "http_503";
  if (/\b(?:http[_ -]?429|status[_ -]?429|rate limit|too many requests)\b/i.test(message))
    return "rate_limited";
  if (/\b(?:timed? ?out|timeout|etimedout|aborterror)\b/i.test(message))
    return "timeout";
  if (/\b(?:econnreset|econnrefused|enotfound|fetch failed|network error)\b/i.test(message))
    return "transport";
  if (/\b(?:not authorized|permission denied|unauthorized|forbidden|invalid jwt)\b/i.test(message))
    return "auth_denied";
  if (/\b(?:duplicate lookup unavailable|duplicate protection unavailable)\b/i.test(message))
    return "duplicate_lookup";
  if (/\b(?:assessment master lookup failed)\b/i.test(message))
    return "master_lookup";
  if (/\b(?:verified ocr synchronization unavailable|ocr synchronization unavailable)\b/i.test(message))
    return "verified_ocr_sync";
  if (/\b(?:queue completion failed)\b/i.test(message))
    return "queue_completion";
  if (/\b(?:policy date|issuance draft sync)\b/i.test(message))
    return "issuance_sync";
  return "unexpected";
}

export class AiWorkerStageError extends Error {
  constructor(stage, cause) {
    super("Motor queue worker failed at an allowlisted stage");
    this.name="AiWorkerStageError";
    this.stage=aiWorkerStage(stage);
    this.kind=aiWorkerFailureKind(cause);
  }
}

export function aiWorkerDiagnosticCode(error) {
  const stage=error instanceof AiWorkerStageError ? error.stage : "other";
  const kind=error instanceof AiWorkerStageError ? error.kind : aiWorkerFailureKind(error);
  return `worker_${aiWorkerStage(stage)}_${kind}`;
}
