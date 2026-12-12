import { RegisterEmptyState } from "@/components/shared/register-empty-state";

/** Policy Intake queue uses the same empty-state visual system as the registers. */
export function PolicyIntakeEmptyState() {
  return (
    <RegisterEmptyState
      kind="policies"
      title="No policy intakes found"
      description="There are no records for the selected filters. Try changing the search, lead source, detail status, date range, or status view."
    />
  );
}
