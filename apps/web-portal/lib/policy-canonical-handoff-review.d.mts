export type CanonicalHandoffIssue = {
  field: string;
  message?: string;
};
export declare function classifyCanonicalHandoffReview(
  issue: CanonicalHandoffIssue | null | undefined,
): string | null;
