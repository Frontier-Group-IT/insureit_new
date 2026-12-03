/**
 * Agent B exact insurer/product printed-tax admission, NO global tax changes.
 * This module consumes an already independently certified original-PDF result;
 * the protected backend must itself verify PDF identity/fingerprint/operator.
 * Never accept these values directly from client or unauthenticated payload.
 */
const digits=x=>typeof x==='string' && /^\d+(?:\.\d{2})?$/.test(x);
const paise=x=>digits(x)?BigInt(x.split('.')[0])*100n+BigInt((x.split('.')[1]||'').padEnd(2,'0')):null;
const amount=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0?BigInt(Math.round(x*100)):null;
const deny=code=>({sourceTaxCertified:false,bookingAuthorized:false,code});
export function certifyUiicPrintedMotorcycleTax({verifiedOriginalSource,invoice}){
  const s=verifiedOriginalSource;
  if(!s||s.verified!==true||s.bookingAuthorized!==false||
    s.sourceParserId!=='united_india_two_wheeler_tp_native_pdf'||
    s.checksPassed!==24||s.vehicleRegistration?.status!=='registered'||
    !s.premium||!s.candidateCanonicalPremium)
    return deny('UIIC_TP_ORIGINAL_SOURCE_NOT_CERTIFIED');
  if(!invoice||invoice.issuer!=='United India Insurance Company Limited'||
    invoice.product!=='MOTORCYCLE / SCOOTER - LIABILITY ONLY'||
    invoice.sourceDisposition!=='printed_tax_lines_and_receipt_independently_matched'||
    invoice.ownerDriverCpaDisposition!=='removed_no_valid_driving_license'||
    !invoice.receiptGross||!Array.isArray(invoice.taxLines)||
    invoice.taxLines.length!==2)
    return deny('UIIC_TP_PRINTED_TAX_EVIDENCE_MISSING');
  const cg=invoice.taxLines.find(x=>x.name==='CGST'&&x.rate==='9%');
  const sg=invoice.taxLines.find(x=>x.name==='SGST'&&x.rate==='9%');
  if(!cg||!sg||!digits(invoice.net)||!digits(invoice.gross)||
    !digits(invoice.receiptGross)||!digits(cg.amount)||!digits(sg.amount)||
    !digits(invoice.cpa)||!digits(invoice.od))
    return deny('UIIC_TP_PRINTED_AMOUNT_FORMAT_INVALID');
  const net=paise(invoice.net),gross=paise(invoice.gross),receipt=paise(invoice.receiptGross);
  const cgst=paise(cg.amount),sgst=paise(sg.amount);
  if(net===null||gross===null||receipt===null||cgst===null||sgst===null||
     net+cgst+sgst!==gross||gross!==receipt||
     paise(invoice.cpa)!==0n||paise(invoice.od)!==0n||
     net!==amount(s.premium.net)||gross!==amount(s.premium.gross)||
     cgst+sgst!==amount(s.premium.gst)||
     paise(s.candidateCanonicalPremium.od)!==0n||
     paise(s.candidateCanonicalPremium.cpa)!==0n||
     paise(s.candidateCanonicalPremium.tp)!==net)
    return deny('UIIC_TP_PRINTED_PREMIUM_NOT_RECONCILED');

  // Canonical 18% on the source net is 128.52, NOT the source 128.00.
  // Do NOT invent a rounding line or force legacy generic GST calculations.
  const genericComputedTax=(net*18n)/100n;
  const difference=genericComputedTax-(cgst+sgst);
  return {
    sourceTaxCertified:true,
    bookingAuthorized:false,
    reason:'UIIC_TP_CANONICAL_SOURCE_TAX_ADAPTER_REQUIRED',
    insurerProductScope:'united_india_two_wheeler_tp_native_pdf',
    printed:{netPaise:net.toString(),cgstPaise:cgst.toString(),
      sgstPaise:sgst.toString(),gstPaise:(cgst+sgst).toString(),
      grossPaise:gross.toString(),receiptGrossPaise:receipt.toString()},
    genericComputedTaxPaise:genericComputedTax.toString(),
    computedVsPrintedDifferencePaise:difference.toString(),
    noInventedAdjustment:true,requiresProtectedCanonicalIntegration:true,
  };
}
