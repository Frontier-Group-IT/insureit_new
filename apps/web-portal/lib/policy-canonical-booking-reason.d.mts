export type CanonicalBookingIssue = {
  field: string;
  message?: string;
};
export declare function classifyCanonicalBookingReview(
  issue: CanonicalBookingIssue | null | undefined,
): string | null;
