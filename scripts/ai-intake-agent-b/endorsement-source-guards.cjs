'use strict';
// Agent B source-evidence guards: never generate booking fields or override review.
function amount(section, label) {
  const m=section.match(new RegExp('\\b'+label+'\\s*:?\\s*([\\d,]+\\.\\d{2})\\b','i'));
  return m?Number(m[1].replace(/,/g,'')):null;
}
function reconcileUiicEndorsement(input) {
  const t=String(input||'').replace(/\r/g,'').replace(/\u00a0/g,' ');
  if(!/UNITED INDIA INSURANCE COMPANY LIMITED/i.test(t.slice(0,400)))return {valid:false,reason:'issuer_mismatch'};
  if(!/ENDORSEMENT SCHEDULE[\s\S]{0,150}?COMMERCIAL PACKAGE POLICY/i.test(t.slice(0,500)))
    return {valid:false,reason:'not_endorsement'};
  const end=t.match(/Endorsement Premium\s*:\s*[\d,.]+[\s\S]{0,550}?Total Endorsement Premium\s*:\s*[\d,.]+/i)?.[0]||'';
  const inv=t.match(/Gross OD\(A\)[\s\S]{0,850}?TOTAL PAYABLE PREMIUM\s*[\d,]+\.\d{2}[\s\S]{0,65}?Stamp Duty\s*[\d,]+\.\d{2}/i)?.[0]||'';
  const ev={
    endorsementPremium:amount(end,'Endorsement Premium'),
    endorsementIgst:amount(end,'Endorsement IGST\\(0%\\)'),
    endorsementStamp:amount(end,'Endorsement Stamp Duty'),
    endorsementTotal:amount(end,'Total Endorsement Premium'),
    od:amount(inv,'Gross OD\\(A\\)'),
    tp:amount(inv,'Gross TP\\(B\\)'),
    net:amount(inv,'Premium\\(A\\+B\\)'),
    igstOthers:amount(inv,'IGST-Others\\(18%\\)'),
    igstTp:amount(inv,'IGST-Basic TP\\(5%\\)'),
    gross:amount(inv,'TOTAL PAYABLE PREMIUM'),
    stamp:amount(inv,'Stamp Duty')
  };
  const all=Object.values(ev).every(Number.isFinite);
  const cents=n=>Math.round(n*100);
  const endorsementConsistent=all&&cents(ev.endorsementPremium+ev.endorsementIgst+ev.endorsementStamp)===cents(ev.endorsementTotal);
  // Printed original invoice gross excludes separately disclosed stamp. Never add stamp without source proof.
  const invoiceConsistent=all&&cents(ev.od+ev.tp)===cents(ev.net)&&cents(ev.net+ev.igstOthers+ev.igstTp)===cents(ev.gross);
  return {valid:Boolean(endorsementConsistent&&invoiceConsistent),reason:!all?'source_components_missing':!endorsementConsistent?'endorsement_totals_conflict':!invoiceConsistent?'base_invoice_totals_conflict':'separate_endorsement_and_invoice_reconciled',
    endorsementConsistent:Boolean(endorsementConsistent),invoiceConsistent:Boolean(invoiceConsistent),
    // Remains review-only because accurate premiums do not verify modified vehicle/master/identity.
    extractionVerified:false,requiresReview:true};
}
function classifyIffcoEndorsement(input) {
  const first=String(input||'').replace(/\u00a0/g,' ').slice(0,5500).replace(/\s+/g,' ').toUpperCase();
  if(!/IFFCO\s*-\s*TOKIO GENERAL INSURANCE CO\.?\s*LTD|IFFCO TOKIO GENERAL INSURANCE/.test(first))
    return {kind:'issuer_mismatch',requiresReview:true};
  if(/\bENDORSEMENT\s+COMMERCIAL\s+VEHICLE\s+PACKAGE\s+POLICY\b/.test(first))
    return {kind:'cv_endorsement',requiresReview:true};
  if(/\bCOMMERCIAL VEHICLE CERTIFICATE OF INSURANCE\b/.test(first))
    return {kind:'cv_certificate',requiresReview:false};
  return {kind:'unknown',requiresReview:true};
}
module.exports={reconcileUiicEndorsement,classifyIffcoEndorsement};
