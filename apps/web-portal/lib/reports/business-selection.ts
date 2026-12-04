// Shared selection contract for the Reports Overview multi-select rollout.
// Not connected to existing scalar report loaders until their union semantics are verified.
export const REPORT_BUSINESS_OPTIONS = [
  { key: "motor", label: "Motor" },
  { key: "non_motor", label: "Non Motor" },
  { key: "life", label: "Life" },
  { key: "health", label: "Health" },
] as const;
export type ReportBusinessKey = typeof REPORT_BUSINESS_OPTIONS[number]["key"];

export function parseReportBusinessSelection(value: string | undefined): ReportBusinessKey[] {
  if (value === undefined || value === "all") return REPORT_BUSINESS_OPTIONS.map(option => option.key);
  const tokens = new Set(value.split(","));
  return REPORT_BUSINESS_OPTIONS.filter(option => tokens.has(option.key)).map(option => option.key);
}

export function serializeReportBusinessSelection(selection: readonly ReportBusinessKey[]): string {
  const keys = REPORT_BUSINESS_OPTIONS.filter(option => selection.includes(option.key)).map(option => option.key);
  return keys.length === REPORT_BUSINESS_OPTIONS.length ? "all" : keys.join(",") || "none";
}

export function toggleReportBusinessSelection(selection: readonly ReportBusinessKey[], key: ReportBusinessKey | "all"): ReportBusinessKey[] {
  const current = new Set(selection);
  if (key === "all") return REPORT_BUSINESS_OPTIONS.every(option => current.has(option.key)) ? [] : REPORT_BUSINESS_OPTIONS.map(option => option.key);
  if (current.has(key)) current.delete(key); else current.add(key);
  return REPORT_BUSINESS_OPTIONS.filter(option => current.has(option.key)).map(option => option.key);
}
