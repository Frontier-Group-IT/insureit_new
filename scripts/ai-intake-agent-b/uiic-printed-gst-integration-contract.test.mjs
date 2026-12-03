import assert from 'node:assert/strict';
import {certifyUiicPrintedMotorcycleTax as check} from './uiic-printed-gst-integration-contract.mjs';
const source={
  verified:true,bookingAuthorized:false,sourceParserId:'united_india_two_wheeler_tp_native_pdf',
  checksPassed:24,vehicleRegistration:{status:'registered'},
  premium:{od:0,tp:714,net:714,gst:128,gross:842,cpa:0},
  candidateCanonicalPremium:{od:'0',tp:'714',cpa:'0'},
};
const invoice={
 issuer:'United India Insurance Company Limited',
 product:'MOTORCYCLE / SCOOTER - LIABILITY ONLY',
 sourceDisposition:'printed_tax_lines_and_receipt_independently_matched',
 ownerDriverCpaDisposition:'removed_no_valid_driving_license',
 od:'0.00',cpa:'0.00',net:'714.00',gross:'842.00',receiptGross:'842.00',
 taxLines:[{name:'CGST',rate:'9%',amount:'64.00'},{name:'SGST',rate:'9%',amount:'64.00'}],
};
const p=check({verifiedOriginalSource:source,invoice});
assert.equal(p.sourceTaxCertified,true);
assert.equal(p.bookingAuthorized,false);
assert.equal(p.printed.netPaise,'71400');
assert.equal(p.printed.cgstPaise,'6400');
assert.equal(p.printed.sgstPaise,'6400');
assert.equal(p.printed.gstPaise,'12800');
assert.equal(p.printed.grossPaise,'84200');
assert.equal(p.genericComputedTaxPaise,'12852');
assert.equal(p.computedVsPrintedDifferencePaise,'52');
assert.equal(p.noInventedAdjustment,true);
const failed=(src,inv)=>assert.equal(check({verifiedOriginalSource:src,invoice:inv}).sourceTaxCertified,false);
failed({...source,checksPassed:23},invoice);
failed({...source,sourceParserId:'united_india_private_car_bundled_native_pdf'},invoice);
failed({...source,bookingAuthorized:true},invoice);
failed({...source,premium:{...source.premium,gst:128.52}},invoice);
failed(source,{...invoice,receiptGross:'842.52'});
failed(source,{...invoice,net:'715.00'});
failed(source,{...invoice,cpa:'325.00'});
failed(source,{...invoice,ownerDriverCpaDisposition:'absent_unverified'});
failed(source,{...invoice,taxLines:invoice.taxLines.slice(0,1)});
failed(source,{...invoice,taxLines:[invoice.taxLines[0],{...invoice.taxLines[1],amount:'64.52'}]});
failed(source,{...invoice,gross:'842.52'});
failed(source,{...invoice,issuer:'Other Company'});
failed(source,{...invoice,sourceDisposition:'unverified'});
console.log('PASS: UIIC TP printed net 714 + CGST 64 + SGST 64 = 842; canonical 52 paise discrepancy retained without synthetic adjustment and negative source cases reject');
