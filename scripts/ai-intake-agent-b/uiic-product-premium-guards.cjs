'use strict';
// Product-specific evidence accounting only; never returns booking fields.
const amount=(s,label)=>{const m=String(s||'').match(new RegExp('\\b'+label+'\\s*:?\\s*([\\d,]+\\.\\d{2})\\b','i'));return m?Number(m[1].replace(/,/g,'')):null};
const cents=n=>Math.round(n*100);
function reconcileUiicTwoWheelerTp(raw){
 const t=String(raw||'').replace(/\r/g,'').replace(/\u00a0/g,' ');
 const head=t.slice(0,1200).replace(/\s+/g,' ');
 if(!/UNITED INDIA INSURANCE COMPANY LIMITED/i.test(head))return {valid:false,reason:'issuer_mismatch',requiresReview:true};
 if(!/MOTORCYCLE\s*\/\s*SCOOTER\s*-\s*LIABILITY ONLY/i.test(head))return {valid:false,reason:'product_mismatch',requiresReview:true};
 const inv=t.match(/Gross OD\(A\)[\s\S]{0,550}?TOTAL PAYABLE PREMIUM\s*[\d,]+\.\d{2}[\s\S]{0,80}?Stamp Duty\s*[\d,]+\.\d{2}/i)?.[0]||'';
 const receipt=t.match(/Premium:\s*[\d,]+\.\d{2}[\s\S]{0,220}?Total\s*\(Rounded Off\)\s*:\s*[\d,]+\.\d{2}/i)?.[0]||'';
 const a={od:amount(inv,'Gross OD\\(A\\)'),tp:amount(inv,'Gross TP\\(B\\)'),net:amount(inv,'Premium\\(A\\+B\\)'),cgst:amount(inv,'CGST\\(9%\\)'),sgst:amount(inv,'SGST\\(9%\\)'),gross:amount(inv,'TOTAL PAYABLE PREMIUM'),stamp:amount(inv,'Stamp Duty'),receiptPremium:amount(receipt,'Premium'),receiptCgst:amount(receipt,'CGST\\(9%\\)'),receiptSgst:amount(receipt,'SGST\\(9%\\)'),receiptGross:amount(receipt,'Total\\s*\\(Rounded Off\\)')};
 const all=Object.values(a).every(Number.isFinite);
 const invoiceOk=all&&cents(a.od)===0&&cents(a.tp)>0&&cents(a.net)===cents(a.tp)&&cents(a.gross)===cents(a.net+a.cgst+a.sgst);
 const receiptOk=all&&cents(a.receiptPremium)===cents(a.net)&&cents(a.receiptCgst)===cents(a.cgst)&&cents(a.receiptSgst)===cents(a.sgst)&&cents(a.receiptGross)===cents(a.gross);
 return {valid:Boolean(invoiceOk&&receiptOk),reason:!all?'source_components_missing':!invoiceOk?'invoice_mismatch':!receiptOk?'receipt_mismatch':'tp_invoice_receipt_reconciled',evidenceChecks:{invoice:Boolean(invoiceOk),receipt:Boolean(receiptOk),stampDisclosed:a.stamp!==null},product:'two_wheeler_liability_only',extractionVerified:false,requiresReview:true};
}
function reconcileUiicBundledPc(raw){
 const t=String(raw||'').replace(/\r/g,'').replace(/\u00a0/g,' ');
 const head=t.slice(0,2000).replace(/\s+/g,' ');
 if(!/UNITED INDIA INSURANCE COMPANY LIMITED/i.test(head))return {valid:false,reason:'issuer_mismatch',requiresReview:true};
 if(!/PRIVATE CAR\s*-\s*1 YEAR OWN DAMAGE COVER BUNDLED WITH 3 YEARS LIABILITY COVER/i.test(head))return {valid:false,reason:'product_mismatch',requiresReview:true};
 const inv=t.match(/Gross OD\(A\)[\s\S]{0,950}?TOTAL PAYABLE PREMIUM\s*[\d,]+\.\d{2}[\s\S]{0,100}?Stamp Duty\s*[\d,]+\.\d{2}/i)?.[0]||'';
 const a={od:amount(inv,'Gross OD\\(A\\)'),tp:amount(inv,'Gross TP\\(B\\)'),net:amount(inv,'Premium\\(A\\+B\\)'),igst:amount(inv,'IGST\\(18%\\)'),gross:amount(inv,'TOTAL PAYABLE PREMIUM'),stamp:amount(inv,'Stamp Duty')};
 const all=Object.values(a).every(Number.isFinite);
 const valid=all&&cents(a.od)>0&&cents(a.tp)>0&&cents(a.od+a.tp)===cents(a.net)&&cents(a.net+a.igst)===cents(a.gross);
 return {valid:Boolean(valid),reason:!all?'source_components_missing':!valid?'bundled_invoice_mismatch':'bundled_source_invoice_reconciled',product:'private_car_bundled',extractionVerified:false,requiresReview:true};
}
module.exports={reconcileUiicTwoWheelerTp,reconcileUiicBundledPc};
