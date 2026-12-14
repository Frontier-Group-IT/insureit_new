import { INTERNAL_JOURNEY_STAGES } from "@insureit/claim-journey";

type Milestone = { milestone_key: string; milestone_status: string };
type StageDetail = { details: unknown };

/** Operations legacy journeys may have stage detail history instead of nine milestone rows.
 * Require terminal status AND evidence of every stage; never infer completion from UI alone.
 */
export function operationsClaimPdfReady(status: string, milestones: Milestone[], history: StageDetail[]) {
  const completed = new Set(milestones.filter(row => ["completed", "not_applicable"].includes(row.milestone_status)).map(row => row.milestone_key));
  if (INTERNAL_JOURNEY_STAGES.every(stage => completed.has(stage.key))) return true;
  if (!["Claim Complete", "Settled", "Closed"].includes(status)) return false;
  const conflicting = milestones.some(row => INTERNAL_JOURNEY_STAGES.some(stage => stage.key === row.milestone_key) && !["completed", "not_applicable"].includes(row.milestone_status));
  if (conflicting) return false;
  const recorded = new Set(history.map(row => {
    const details = row.details;
    return details && typeof details === "object" && !Array.isArray(details) ? (details as Record<string, unknown>).milestone_key : null;
  }));
  return INTERNAL_JOURNEY_STAGES.every(stage => completed.has(stage.key) || recorded.has(stage.key));
}

const legacyFields = new Set(["incident_at","incident_time","spot_intimation_at","spot_intimation_time","driver_name","driver_phone","location","driver_injured","driver_deceased","driver_injury_remarks","spot_survey_done_date","surveyor_name","surveyor_email","surveyor_phone","claim_intimation_date","dealership_name","dealership_location","contact_person_name","contact_number","gate_in_date","estimate_amount","approval_received_date","cashless","repair_complete_date","ri_requested_date","ri_done_date","bill_date","bill_amount","assessment_received","do_date","do_amount","vehicle_received","vehicle_received_date","depreciation_slip_submitted","satisfaction_voucher_submitted","documents_submit_date","payment_received_date","payment_received_amount"]);

export function legacyPdfStageFields(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const details = value as Record<string, unknown>;
  if (!INTERNAL_JOURNEY_STAGES.some(stage => stage.key === details.milestone_key)) return null;
  return Object.fromEntries(Object.entries(details).filter(([key, field]) => legacyFields.has(key) && ["string", "number", "boolean"].includes(typeof field)));
}
