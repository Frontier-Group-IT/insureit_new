/**
 * INSUREIT policy learning registry (Phase 1).
 * Pure, read-only matching: no database, OCR, LLM, or booking side effects.
 * Approved rules only. Unapproved learning examples NEVER affect extraction.
 */
export function normalizeEvidence(value) {
  return String(value ?? "").normalize("NFKC").toUpperCase().replace(/\s+/g, " ").trim();
}
export function assertRule(rule) {
  if (!rule || typeof rule !== "object" || !/^[a-z0-9_-]{3,100}$/.test(rule.id ?? "")) throw new Error("invalid_rule_id");
  if (!Number.isSafeInteger(rule.version) || rule.version < 1) throw new Error("invalid_rule_version");
  if (!["approved", "candidate", "retired"].includes(rule.status)) throw new Error("invalid_rule_status");
  if (!Array.isArray(rule.signals) || rule.signals.length === 0) throw new Error("missing_signals");
  for (const s of rule.signals) {
    if (!["contains", "equals"].includes(s.op) || typeof s.value !== "string" || !s.value.trim()
      || !["insurer", "product", "text"].includes(s.field)) throw new Error("invalid_signal");
  }
  return rule;
}
function signalMatches(signal, input) {
  const actual = normalizeEvidence(input[signal.field]);
  const wanted = normalizeEvidence(signal.value);
  return signal.op === "equals" ? actual === wanted : actual.includes(wanted);
}
/** Match ONLY approved rules. Require all signals, a unique highest specificity,
 * and a positive insurer+product match so unrelated insurers cannot share layouts.
 */
export function matchApprovedRule(input, rules) {
  if (!input || !normalizeEvidence(input.insurer) || !normalizeEvidence(input.product)) {
    return { status: "review", reason: "missing_insurer_or_product" };
  }
  const matches = [];
  for (const candidate of rules ?? []) {
    const rule = assertRule(candidate);
    if (rule.status !== "approved") continue;
    if (!rule.signals.some(s => s.field === "insurer") || !rule.signals.some(s => s.field === "product")) continue;
    if (!rule.signals.every(s => signalMatches(s, input))) continue;
    matches.push(rule);
  }
  if (!matches.length) return { status: "review", reason: "no_approved_layout" };
  const specificity = r => r.signals.length;
  matches.sort((a,b) => specificity(b)-specificity(a) || a.id.localeCompare(b.id));
  if (matches.length > 1 && specificity(matches[0]) === specificity(matches[1]))
    return { status: "review", reason: "ambiguous_approved_layout", ruleIds: matches.filter(r => specificity(r) === specificity(matches[0])).map(r => r.id) };
  return { status: "matched", ruleId: matches[0].id, version: matches[0].version };
}
/** A correction is only a proposed example until tested and explicitly approved. */
export function makeCandidate({ id, insurer, product, textMarker, sourceCaseId }) {
  if (!sourceCaseId || !textMarker) throw new Error("missing_candidate_evidence");
  return assertRule({
    id, version: 1, status: "candidate", sourceCaseId,
    signals: [
      { field: "insurer", op: "equals", value: insurer },
      { field: "product", op: "equals", value: product },
      { field: "text", op: "contains", value: textMarker }
    ]
  });
}
