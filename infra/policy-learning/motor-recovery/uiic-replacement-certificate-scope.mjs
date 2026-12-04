/**
 * Source-only selector for UIIC GCV replacement-of-vehicle endorsements.
 * The initial endorsement schedule may print 0 tax/gross; the current
 * certificate and premium schedule are later in the SAME original PDF.
 * This function NEVER decides customer ownership, booking or endorsement
 * semantics. Invalid/ambiguous originals are not repaired by guessing.
 */
export function scopeCurrentUiicGcvReplacementCertificate(source) {
  if (typeof source !== "string" || source.length < 500 || source.length > 1500000) return null;
  if (!/^\s*UNITED INDIA INSURANCE COMPANY LIMITED[\s\S]{0,1200}\bENDORSEMENT SCHEDULE\b/i.test(source)) return null;
  if (!/\bREPLACEMENT OF VEHICLE\b/i.test(source.slice(0,2600))) return null;
  const headers=[...source.matchAll(/\bCERTIFICATE OF INSURANCE\s+MOTOR INSURANCE\s*-\s*GCV PUBLIC CARRIER OTHER THAN 3 WHEELER PACKAGE\b/gi)];
  if(headers.length!==1) return null;
  const ix=headers[0].index;
  const before=source.slice(0,ix),current=source.slice(ix);
  if(!/UNITED INDIA INSURANCE COMPANY LIMITED\s*$/i.test(before))return null;
  const endorsementPolicy=/\bPolicy Number\s+(\d{6,12}P\d{9})\b/i.exec(before)?.[1];
  const currentPolicy=/\bPolicy No\.?\s*:?\s*(\d{6,12}P\d{9})\b/i.exec(current)?.[1];
  if(!endorsementPolicy || !currentPolicy || endorsementPolicy!==currentPolicy)return null;
  if(!/\bGross OD\(A\)/i.test(current)||!/\bGross TP\(B\)/i.test(current)
    ||!/\bTOTAL PAYABLE PREMIUM\b/i.test(current)||!/\bStamp Duty\b/i.test(current))return null;
  return current;
}
