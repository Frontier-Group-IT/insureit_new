/** Types for the fail-closed native-JS UIIC 0cc diagnostic helper. */
export type UiicZeroCcDiagnosticInput = {
  parserId: string;
  primaryFailedChecks: readonly string[];
  parserOk: boolean;
  failedChecks: unknown;
  warnings: unknown;
  fields: unknown;
};
export declare function classifyUiicPrintedZeroCcHold(
  input: UiicZeroCcDiagnosticInput,
): "n8n_uiic_printed_zero_cubic_capacity_review" | null;
