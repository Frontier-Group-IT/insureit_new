import { evaluateShadow } from "./policy-learning-shadow.mjs";
import { normalizeEvidence } from "./policy-learning-registry.mjs";

/**
 * Privacy-preserving adapter for an ALREADY validated n8n/queue result.
 * No PDFs or individual values are retained in its output.
 * Do not treat a parser ID or checks count alone as independently verified.
 */
const KNOWN_PARSER_IDS = Object.freeze({
  icici_3005_n8n_native_pdf: 13,
  icici_3005_od_n8n_native_pdf: 13,
  tata_aig_private_car_saod_n8n_native_pdf: 18,
  tata_aig_private_car_package_n8n_native_pdf: 18,
  tata_aig_private_car_bundled_n8n_native_pdf: 18,
  oriental_gccv_native_pdf: 17
});
const MARKER_ENUM = new Set([
  "own_damage_schedule", "package_schedule", "liability_schedule",
  "commercial_vehicle_schedule", "misc_class_d_schedule"
]);
const MARKER_TOKENS = Object.freeze({
  own_damage_schedule: "OWN DAMAGE SCHEDULE",
  package_schedule: "PACKAGE SCHEDULE",
  liability_schedule: "LIABILITY SCHEDULE",
  commercial_vehicle_schedule: "COMMERCIAL VEHICLE SCHEDULE",
  misc_class_d_schedule: "MISC CLASS D SCHEDULE"
});
const SAFE_ID = /^[a-z0-9_]{3,100}$/;
const SHA256 = /^[a-f0-9]{64}$/;
const ALLOWED_QUEUE_STATES = new Set(["verified","exception","unsupported","failed","processing","pending","duplicate"]);
export function toLearningShadowInput(snapshot) {
  if (!snapshot || typeof snapshot !== "object" ||
      !SAFE_ID.test(snapshot.parserId ?? "") ||
      !Object.hasOwn(KNOWN_PARSER_IDS, snapshot.parserId) ||
      !ALLOWED_QUEUE_STATES.has(snapshot.queueState) ||
      !Array.isArray(snapshot.fields) ||
      !Array.isArray(snapshot.layoutMarkers)) {
    return {status:"review",reason:"invalid_or_untrained_snapshot"};
  }
  const safeFields = snapshot.fields.filter(f =>
    f && typeof f === "object" && ["insurer_name","policy_product"].includes(f.key)
    && typeof f.value === "string" && f.value.length <= 160
  );
  const insurer = safeFields.filter(f=>f.key==="insurer_name");
  const product = safeFields.filter(f=>f.key==="policy_product");
  if (insurer.length !== 1 || product.length !== 1 ||
      !normalizeEvidence(insurer[0].value) || !normalizeEvidence(product[0].value)) {
    return {status:"review",reason:"unverified_or_ambiguous_identity"};
  }
  const markers = [...new Set(snapshot.layoutMarkers)];
  if (markers.length === 0 || markers.some(m=>typeof m!=="string" || !MARKER_ENUM.has(m))) {
    return {status:"review",reason:"layout_markers_not_certified"};
  }
  // Accept source attestation only alongside immutable document evidence.
  // This is still not an independent PDF verification: caller must use the
  // already validated n8n bridge + current-document checks upstream.
  if (snapshot.validationPassed !== true || snapshot.currentDocument !== true ||
      snapshot.checksPassed !== KNOWN_PARSER_IDS[snapshot.parserId] ||
      typeof snapshot.parserVersion !== "string" || !/^[a-zA-Z0-9._-]{1,80}$/.test(snapshot.parserVersion) ||
      typeof snapshot.documentFingerprint !== "string" || !SHA256.test(snapshot.documentFingerprint)) {
    return {status:"review",reason:"missing_verified_source_provenance"};
  }
  // The caller must explicitly attest that CURRENT PDF, field evidence and
  // insurer/product identity passed the existing validated extraction contract.
  // Queue.status alone, an n8n 'ok', a parser ID, or a check count is insufficient.
  if (snapshot.sourceVerified !== true || snapshot.queueState !== "verified") {
    return {status:"review",reason:"current_source_not_verified"};
  }
  return {
    status:"accepted",
    input:{
      insurer:normalizeEvidence(insurer[0].value),
      product:normalizeEvidence(product[0].value),
      text:markers.map(m=>MARKER_TOKENS[m]).join(" ")
    },
    parserId:snapshot.parserId
  };
}
/** Caller may use this to generate aggregate shadow diagnostics only; not to
 * change queue state, extracted values, policy readiness or booking outcomes.
 */
export function compareVerifiedN8nShadow(snapshot, registry) {
  const mapped=toLearningShadowInput(snapshot);
  if(mapped.status!=="accepted") return {
    mode:"shadow_only",match:{status:"review",reason:mapped.reason},
    bookingAllowed:false,writeAllowed:false,
    comparisonStatus:"source_not_comparable"
  };
  const result=evaluateShadow(mapped.input,registry,{status:"verified",parserId:mapped.parserId});
  return {
    ...result,
    comparisonStatus:"comparable",
    // Do not expose raw insurer name, product, PDF or source data.
    baselineParser:undefined
  };
}
