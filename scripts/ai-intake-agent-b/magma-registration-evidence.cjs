'use strict';
// Candidate evidence-only fix for Magma private-car PDFs.
// A match is accepted only if BOTH the letter and certificate independently show
// the same registration. Do not infer registration or fuel from other fields.
function magmaRegistrationEvidence(text) {
  const raw=String(text||'').replace(/\u00a0/g,' ');
  const letter=raw.match(/Insured\s*&\s*Vehicle\s+Details([\s\S]{0,2400}?)Previous\s+Policy\s+Details/i)?.[1]||'';
  const certificate=raw.match(/CERTIFICATE\s+OF\s+INSURANCE\s+CUM\s+SCHEDULE([\s\S]{0,8000}?)IDV\s*\(/i)?.[1]||'';
  const a=letter.match(/Vehicle\s+Registration\s+No\.\s*([A-Z]{2}\s*\d{1,2}\s*[A-Z]{1,3}\s*\d{3,4})\b/i)?.[1];
  const b=certificate.match(/([A-Z]{2}\s*\d{1,2}\s*[A-Z]{1,3}\s*\d{3,4})\s*\/\s*[A-Z][A-Z ]{2,50}/i)?.[1];
  const normalize=v=>v?String(v).toUpperCase().replace(/[\s-]+/g,''):null;
  const n1=normalize(a),n2=normalize(b);
  const same=!!n1&&!!n2&&n1===n2;
  return {verified:same,registration:same?n1:null,reason:same?'two_source_registration_agreement':'registration_source_conflict_or_missing'};
}
module.exports={magmaRegistrationEvidence};
