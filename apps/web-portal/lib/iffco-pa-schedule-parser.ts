/**
 * IFFCO Tokio Individual Personal Accident schedule extraction.
 * Input MUST be text extracted from page one of the actual PDF, not
 * user-supplied policy fields. This is an offline parser, NOT a trusted
 * booking authorization or a replacement for the intake fingerprint.
 */
export type IffcoPaSchedule = {
  policyNumber: string;
  insuredName: string;
  issueDate: string;
  startDate: string;
  endDate: string;
  intermediaryCode: string;
  plan: string;
  coverPremium: number;
  taxablePremium: number;
  grossPremium: number;
  /** Existing Non-Motor model: one sum insured, not separate benefit columns. */
  sumInsured: number;
};

function capture(text: string, pattern: RegExp, field: string): string {
  const match = pattern.exec(text);
  if (!match?.[1]) throw new Error(`iffco_pa_missing_${field}`);
  return match[1].trim();
}
function iso(date: string): string {
  const [day, month, year] = date.split("/");
  const result = `${year}-${month}-${day}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(result) || Number.isNaN(Date.parse(result)) ||
      new Date(result).toISOString().slice(0, 10) !== result) {
    throw new Error("iffco_pa_invalid_date");
  }
  return result;
}
export function parseIffcoPaSchedule(firstPageText: string): IffcoPaSchedule {
  if (!/IFFCO[\s-]*TOKIO\s+GENERAL INSURANCE/i.test(firstPageText) ||
      !/INDIVIDUAL PERSONAL ACCIDENT POLICY/i.test(firstPageText) ||
      !/Coverage Details\s*-\s*Plan/i.test(firstPageText)) {
    throw new Error("iffco_pa_wrong_document");
  }
  const policyNumber = capture(firstPageText, /Policy\s*#\s*:\s*([A-Z0-9-]+)/i, "policy_number");
  const insuredName = capture(firstPageText, /Insured's Name:\s*([^\r\n]+)/i, "insured_name");
  const issueDate = iso(capture(firstPageText, /Issuance\/Invoice Date\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i, "issue_date"));
  const startDate = iso(capture(firstPageText, /Period of Insurance From[^\r\n]*?(\d{2}\/\d{2}\/\d{4})/i, "start_date"));
  const endDate = iso(capture(firstPageText, /To:\s*Midnight on\s*(\d{2}\/\d{2}\/\d{4})/i, "end_date"));
  const intermediaryCode = capture(firstPageText, /Intermediary No\.\s*([A-Z0-9]+)/i, "intermediary");
  const plan = capture(firstPageText, /Coverage Details\s*-\s*Plan\s*([A-Z0-9]+)/i, "plan");
  const amounts = capture(firstPageText, /Cover Premium \(Rs\)[\s\S]*?\n\s*(\d+\.\d{2}\s+\d+\.\d{2}\s+\d+\.\d{2})/i, "premium").split(/\s+/).map(Number);
  /* The portal stores only the principal Death capital sum insured. */
  const benefits = {
    death: Number(capture(firstPageText, /DEATH\s+(\d{4,})/i, "death")),
    ptd: Number(capture(firstPageText, /PTD\s+(\d{4,})/i, "ptd")),
    ppd: Number(capture(firstPageText, /PPD\s+(\d{4,})/i, "ppd")),
    ttd: Number(capture(firstPageText, /TTD\s+(\d{4,})/i, "ttd")),
  };
  if (startDate > endDate || issueDate > startDate || amounts.some(n => !Number.isFinite(n) || n < 0) ||
      Object.values(benefits).some(n => !Number.isFinite(n) || n <= 0)) {
    throw new Error("iffco_pa_invalid_schedule");
  }
  return { policyNumber, insuredName, issueDate, startDate, endDate,
    intermediaryCode, plan, coverPremium: amounts[0], taxablePremium: amounts[1],
    grossPremium: amounts[2], sumInsured: benefits.death };
}
