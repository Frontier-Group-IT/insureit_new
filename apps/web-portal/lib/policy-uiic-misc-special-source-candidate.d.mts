/** Fail-closed, source-only evidence result for UIIC miscellaneous vehicles.
 * Neither function authorizes a customer, vehicle or policy write. */
export type UiicMiscSpecialCanonicalCandidate = {
  vehicle_type: "MISD";
  vehicle_class_code: "MISD";
  body_type: "FIRE BRIGADE";
  vehicle_make: "Tata Motors";
  vehicle_model: "FIRE FIGHTER LP 1613 7C42";
  registration_status: "registration_pending";
  policy_type: "Package";
  premium_components: { od: number; tp: number; net: number; igst: number; gross: number };
  gst_accounting: "rounded_igst_18_percent";
  stamp_accounting: "stamp_1_printed_not_added_to_gross";
  requires_canonical_customer_identity: true;
  requires_authorized_booking_validation: true;
  booking_allowed: false;
};
export declare function classifyUiicMiscFireCanonicalHold(
  raw: string,
): "n8n_uiic_misc_fire_source_verified_preflight_required" | null;
export declare function assessUiicMiscSpecialSource(raw: string): {
  source_valid: boolean;
  review_required: true;
  auto_finalize_allowed: false;
  failed_checks: string[];
  checks: Record<string, boolean>;
  vehicle_type: "fire_brigade" | "mortuary_van" | null;
  canonical_vehicle_candidate: UiicMiscSpecialCanonicalCandidate | null;
  fields: Record<string, string | number | null>;
};

export type UiicFireSourceOcrField = {
  key:string;label:string;value:string;confidence:null;page:null;evidence:string;
};
export type UiicFireSourceRead = {
  parserId:"united_india_misc_fire_brigade_native_source_v1";
  parserVersion:"source-candidate-1";
  fields:UiicFireSourceOcrField[];
  warnings:[];
  checksPassed:19;
  premium:{od:number;tp:number;net:number;gst:number;gross:number;cpa:0};
  candidateCanonicalPremium:{od:string;tp:string;addOnPremium:"0";cpa:"0";cpaOpted:"No"};
};
export declare function extractUiicFireVerifiedSource(raw:string):UiicFireSourceRead|null;
