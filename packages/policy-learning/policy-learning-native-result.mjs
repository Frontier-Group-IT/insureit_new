/**
 * Native n8n parser-result -> privacy-safe learning diagnostics.
 *
 * This classifies an existing insurer parser's exact check contract.
 * It NEVER copies field values, policy numbers, VINs, raw warnings,
 * PDF text, customer identifiers, or source URLs into diagnostics.
 * It neither repairs a policy nor authorizes intake/booking.
 */
const PARSER_PROFILES=Object.freeze({
  magma_private_car_package_native_pdf:{
    checks:18,
    family:"magma_private_car_package",
    trainingChecks:Object.freeze({
      vehicle_registration_verified:"registration_syntax_or_source",
      vehicle_fuel_source_verified:"manufacturer_model_fuel_evidence"
    })
  }
});
const KNOWN_REQUIREMENTS=Object.freeze({
  registration_syntax_or_source:[
    "source_document_registration_label",
    "verified_plate_class_and_format",
    "cross_insurer_registration_negative_fixtures"
  ],
  manufacturer_model_fuel_evidence:[
    "exact_make_model_capacity_year",
    "printed_or_independently_verified_fuel",
    "conflicting_fuel_and_generation_negative_fixtures"
  ]
});
const MAGMA_CHECKS=new Set([
  "insurer_product_verified","policy_number_verified","insured_name_verified",
  "issuance_date_printed","policy_dates_verified","vehicle_registration_verified",
  "vehicle_engine_chassis_verified","manufacturer_model_printed","vehicle_year_printed",
  "vehicle_capacity_printed","vehicle_idv_printed","vehicle_fuel_source_verified",
  "od_premium_reconciled","tp_cpa_paid_driver_reconciled","net_premium_reconciled",
  "tax_components_printed","gross_premium_reconciled","package_not_tp_only"
]);
const SAFE_CHECK=/^[a-z][a-z0-9_]{1,90}$/;

/**
 * This is a diagnostic bridge for source parser outputs, not proof of
 * independently validated PDF bytes or a certified current document.
 */
export function analyzeNativeParserLearningResult(response) {
  const parserId=response?.parser_id;
  if(typeof parserId!=="string" ||
    !Object.hasOwn(PARSER_PROFILES,parserId) ||
    response?.contract_version!=="1" ||
    response?.extraction_method!=="native_pdf_text" ||
    !response?.checks || typeof response.checks!=="object" ||
    Array.isArray(response.checks) ||
    !Array.isArray(response.fields)) {
    return {state:"review",reason:"unsupported_or_untrusted_parser_contract",
      bookingAllowed:false,writeAllowed:false,autoPromote:false};
  }
  const profile=PARSER_PROFILES[parserId];
  const checks=Object.entries(response.checks);
  if(checks.length!==profile.checks ||
    checks.some(([name,result])=>!SAFE_CHECK.test(name) || !MAGMA_CHECKS.has(name) || typeof result!=="boolean")) {
    return {state:"review",reason:"invalid_parser_check_contract",
      bookingAllowed:false,writeAllowed:false,autoPromote:false};
  }
  const failed=checks.filter(([,result])=>!result).map(([name])=>name).sort();
  const trainingKinds=[...new Set(failed.map(name=>profile.trainingChecks[name]).filter(Boolean))].sort();
  return {
    state:failed.length===0 && response.ok===true && response.validation_passed===true
      ? "source_parser_checks_passed" : "review",
    parserFamily:profile.family,
    checkCount:checks.length,
    failedCount:failed.length,
    // Only closed known check names are emitted, never remote error messages.
    failedChecks:failed,
    trainingCandidates:trainingKinds.map(kind=>({
      kind,
      status:"candidate",
      requiredEvidence:KNOWN_REQUIREMENTS[kind],
      verified:false
    })),
    remainingFailures:failed.filter(name=>!profile.trainingChecks[name]).length,
    bookingAllowed:false,
    writeAllowed:false,
    autoPromote:false
  };
}
