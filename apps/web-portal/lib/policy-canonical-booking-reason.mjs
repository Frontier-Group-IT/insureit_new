/**
 * Privacy-safe, exact-match canonical booking error classification.
 *
 * Only a literal error emitted by our server's canonical validation can
 * produce a specific durable code. Do not classify arbitrary client strings,
 * extract PII from error messages, or turn any code into retry permission.
 */
const validationReasons = new Map([
  ["Enter a valid non-negative Add-on Premium.", "canonical_addon_premium_invalid"],
  ["Enter the insured/customer name.", "canonical_insured_name_missing"],
  ["Enter a valid 10 digit Indian mobile number.", "canonical_mobile_invalid"],
  ["Enter a valid vehicle registration number.", "canonical_registration_invalid"],
  ["Select the vehicle class.", "canonical_vehicle_class_missing"],
  ["Select the vehicle make.", "canonical_vehicle_make_missing"],
  ["Enter the vehicle model.", "canonical_vehicle_model_missing"],
  ["Select the fuel type.", "canonical_vehicle_fuel_missing"],
  ["Select the year of manufacturing.", "canonical_manufacture_year_missing"],
  ["Enter the vehicle capacity.", "canonical_vehicle_capacity_missing"],
  ["Enter the chassis number.", "canonical_chassis_missing"],
  ["Enter the engine number.", "canonical_engine_missing"],
  ["CPA amount and cover selection must agree; zero CPA is allowed when not opted in.", "canonical_cpa_selection_mismatch"],
  ["Select an insurance company.", "canonical_insurer_missing"],
  ["Enter the policy number.", "canonical_policy_number_missing"],
  ["Select the policy type.", "canonical_policy_type_missing"],
  ["Enter valid policy issuance and validity dates.", "canonical_validity_date_invalid"],
  ["Policy Valid Upto cannot be before Valid From.", "canonical_validity_period_inverted"],
  ["Choose a valid policy issuance date within the current or an earlier month.", "canonical_issuance_date_invalid"],
  ["Email OTP approval is required before saving this earlier-month policy.", "canonical_date_approval_required"],
  ["Select a valid active Partner/POSP/MISP as the Lead Source.", "canonical_intermediary_missing"],
]);

export function classifyCanonicalBookingReview(issue) {
  if(!issue || typeof issue !== "object" || issue.field !== "Canonical booking" ||
    typeof issue.message !== "string") return null;
  return validationReasons.get(issue.message) ?? null;
}
