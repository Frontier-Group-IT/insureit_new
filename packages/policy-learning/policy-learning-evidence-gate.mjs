import { assertRule } from "./policy-learning-registry.mjs";

/**
 * Pure preflight for reviewing new native-PDF layout rules.
 * This DOES NOT independently verify a PDF, authenticate a human reviewer,
 * approve a rule, write data or authorize extraction/booking. The later
 * trusted server must verify all attestations and documentary provenance.
 */
const HASH=/^[a-f0-9]{64}$/;
const SAFE_ID=/^[a-z0-9_-]{4,100}$/;
const ACTOR_UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const validActor=value=>typeof value==="string"&&(SAFE_ID.test(value)||ACTOR_UUID.test(value));
const SOURCES=new Set(["current_pdf_verified","independent_current_pdf_verified"]);
const EVIDENCE_KEYS=new Set(["caseId","documentSha256","kind","source","verifiedBy","verifiedAt","cohort"]);
const KINDS=new Set(["positive","negative"]);
const SIGNAL_FIELDS=new Set(["insurer","product","text"]);
const APPROVED_MARKER_VOCAB=new Set(["OWN DAMAGE SCHEDULE","PACKAGE SCHEDULE","LIABILITY SCHEDULE","COMMERCIAL VEHICLE SCHEDULE","MISC CLASS D SCHEDULE"]);
function invalid(reason) {
  return Object.freeze({status:"review_required",eligibleForHumanReview:false,
    approved:false,autoPromote:false,bookingAllowed:false,reason});
}
function safeCase(c) {
  if(!c || typeof c!=="object" || Array.isArray(c) ||
    Object.keys(c).some(k=>!EVIDENCE_KEYS.has(k))) return false;
  return SAFE_ID.test(c.caseId??"") && HASH.test(c.documentSha256??"") &&
    KINDS.has(c.kind) && SOURCES.has(c.source) && c.cohort==="training" &&
    SAFE_ID.test(c.verifiedBy??"") &&
    typeof c.verifiedAt==="string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(c.verifiedAt) &&
    Number.isFinite(Date.parse(c.verifiedAt));
}
function safeSignal(rule) {
  if(rule.signals.length<3 || rule.signals.length>10) return false;
  const provider=rule.signals.filter(s=>s.field==="insurer");
  const product=rule.signals.filter(s=>s.field==="product");
  const marker=rule.signals.filter(s=>s.field==="text");
  if(provider.length!==1 || product.length!==1 || marker.length<1) return false;
  if(provider[0].op!=="equals" || product[0].op!=="equals") return false;
  return rule.signals.every(s=>SIGNAL_FIELDS.has(s.field) &&
    typeof s.value==="string" && s.value.length<=80 &&
    (s.field!=="text" || (s.op==="contains" && APPROVED_MARKER_VOCAB.has(s.value))));
}

/** For real rules, attestation fields are supplied ONLY by the verified PDF
 * ingestion service, never by browser claims or model-generated responses.
 */
export function preflightNativeRulePromotion({candidate,trainingCases,regression,requestedBy,reviewerId}) {
  try { assertRule(candidate); } catch { return invalid("invalid_candidate_rule"); }
  if(candidate.status!=="candidate" || !safeSignal(candidate))
    return invalid("candidate_scope_or_signals_invalid");
  if(!validActor(requestedBy) || !validActor(reviewerId) ||
    requestedBy===reviewerId)
    return invalid("independent_reviewer_required");
  if(!Array.isArray(trainingCases) || trainingCases.length<3 ||
    trainingCases.length>100 || trainingCases.some(c=>!safeCase(c)))
    return invalid("unverified_or_unsafe_training_evidence");
  const ids=new Set(trainingCases.map(c=>c.caseId));
  const documents=new Set(trainingCases.map(c=>c.documentSha256));
  if(ids.size!==trainingCases.length || documents.size!==trainingCases.length)
    return invalid("duplicate_case_or_pdf_evidence");
  const positives=trainingCases.filter(c=>c.kind==="positive");
  const negatives=trainingCases.filter(c=>c.kind==="negative");
  if(positives.length<2 || negatives.length<1)
    return invalid("insufficient_independent_positive_negative_evidence");
  if(!regression || typeof regression!=="object" ||
    regression.passed!==true || regression.crossInsurerPassed!==true ||
    regression.canonicalFieldConsistencyPassed!==true ||
    regression.premiumReconciliationPassed!==true ||
    regression.issueDateRulesPassed!==true ||
    regression.identityGuardsPassed!==true ||
    regression.blindHoldoutSealed!==true ||
    !Array.isArray(regression.passedCaseIds) ||
    new Set(regression.passedCaseIds).size!==regression.passedCaseIds.length ||
    !trainingCases.every(c=>regression.passedCaseIds.includes(c.caseId)))
    return invalid("regression_or_holdout_gate_incomplete");
  return Object.freeze({
    status:"eligible_for_independent_review",
    eligibleForHumanReview:true,
    approved:false,autoPromote:false,bookingAllowed:false,
    ruleId:candidate.id,version:candidate.version,
    trainingCaseCount:trainingCases.length,
    distinctPdfCount:documents.size,
    positiveCount:positives.length,negativeCount:negatives.length,
    reviewerSeparationVerified:true,
    blindHoldoutSealed:true,
    reason:"await_trusted_source_verification_and_explicit_approval"
  });
}
