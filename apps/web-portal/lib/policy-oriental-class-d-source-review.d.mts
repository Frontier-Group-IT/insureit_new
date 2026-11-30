/** Types for the read-only, fail-closed Class D source reviewer. */
export declare function classifyOrientalClassDReview(
  value: unknown,
  ids: { intakeId: string; documentId: string; requestId: string },
): "n8n_oriental_class_d_source_contract_invalid"
 | "n8n_oriental_class_d_canonical_handoff_required";

export declare function mapOrientalClassDReviewPremium(
 value: unknown, ids: { intakeId:string; documentId:string; requestId:string },
): {od:string;addOnPremium:string;tp:string;cpa:string;cpaOpted:"Yes"|"No"};
