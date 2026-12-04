// Shared selection contract for the Reports Overview multi-select rollout.
// Shared Overview URL and validated RPC filter contract.
export const REPORT_BUSINESS_OPTIONS = [
  { key: "motor", label: "Motor" },
  { key: "non_motor", label: "Non Motor" },
  { key: "life", label: "Life" },
  { key: "health", label: "Health" },
] as const;
export type ReportBusinessKey = typeof REPORT_BUSINESS_OPTIONS[number]["key"];

export function parseReportBusinessSelection(value: string | undefined): ReportBusinessKey[] {
  if (value === undefined || value === "all") return REPORT_BUSINESS_OPTIONS.map(option => option.key);
  const tokens = new Set(value.split(",").map(token => token.trim().toLowerCase().replace(/[- ]+/g, "_")));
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

export function reportBusinessRpcScope(value: string | undefined): string | undefined {
  if (value === undefined) return undefined;
  const selection = parseReportBusinessSelection(value);
  if (selection.length === REPORT_BUSINESS_OPTIONS.length) return undefined;
  return REPORT_BUSINESS_OPTIONS.filter(option => selection.includes(option.key)).map(option => option.label).join(",") || "none";
}
export function selectOverviewBusiness(selection: readonly ReportBusinessKey[], key: ReportBusinessKey | "all"): ReportBusinessKey[] {
  if (key === "all") return parseReportBusinessSelection("all");
  if (selection.length === REPORT_BUSINESS_OPTIONS.length) return [key];
  const next = toggleReportBusinessSelection(selection, key);
  return next.length ? next : parseReportBusinessSelection("all");
}

/** Workspace URLs accept both historical display labels and canonical keys. */
export function workspaceBusinessKey(value: string | undefined): string {
  return serializeReportBusinessSelection(parseReportBusinessSelection(value));
}
export function workspaceBusinessQuery<T extends { business?: string; businessSelection?: string; category?: string }>(query: T): T {
  const key = workspaceBusinessKey(query.businessSelection ?? query.business);
  return { ...query, business: undefined, businessSelection: key, category: key === "non_motor" ? query.category : undefined };
}
export function writeWorkspaceBusiness(params: URLSearchParams, value: string | undefined) {
  const key = workspaceBusinessKey(value);
  params.delete("businessSelection");
  if (key === "all") params.delete("business"); else params.set("business", key);
  if (key !== "non_motor") params.delete("category");
}
