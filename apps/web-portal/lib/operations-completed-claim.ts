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
