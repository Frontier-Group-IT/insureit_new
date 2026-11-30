export declare function classifyOrientalTwoWheelerReview(
  value: unknown,
  ids: { intakeId: string; documentId: string; requestId: string },
): "n8n_oriental_two_wheeler_source_contract_invalid"
 | "n8n_oriental_two_wheeler_canonical_handoff_required";

export declare function mapOrientalTwoWheelerReviewPremium(
 value: unknown,ids:{intakeId:string;documentId:string;requestId:string},
):{od:string;addOnPremium:string;tp:string;cpa:string;cpaOpted:"Yes"|"No"};
