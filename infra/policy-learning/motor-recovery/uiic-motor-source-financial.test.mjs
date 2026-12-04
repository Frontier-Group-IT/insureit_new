import test from "node:test";
import assert from "node:assert/strict";
import {assessUiicMotorFinancialSource as check} from "./uiic-motor-source-financial.mjs";
const base="UNITED INDIA INSURANCE COMPANY LIMITED\nCERTIFICATE OF INSURANCE\n";
const tp=base+[
"MOTORCYCLE / SCOOTER -","LIABILITY ONLY",
"Engine No. HA11EFE9F53314 Chassis Number MBLHA11AEE9F24985",
"Date of Issue: 28/11/2026","Receipt Date: 28/11/2026",
"Gross OD(A) 0.00","B. Basic TP 714.00",
"Total Liability Premium 714.00","Premium:","714.00",
"CGST(9%): 64.00","SGST(9%): 64.00",
"Stamp Duty:","1.00","Total(Rounded Off): 842.00",
"Compulsory Personal Accident (CPA) cover is",
"removed, since he/she is not holding a valid driving license.",
].join("\n");
const bundle=base+[
"PRIVATE CAR-1 YEAR OWN DAMAGE COVER BUNDLED WITH 3 YEARS LIABILITY COVER",
"Engine No. DUMB14567 Chassis Number MEXK26D21VT009157",
"Date of Issue: 12/11/2026","Receipt Date: 12/11/2026",
"Own Damage From 17:17 Hrs of 12/11/2026 To Midnight of 11/11/2027",
"Liability From 17:17 Hrs of 12/11/2026 To Midnight of 11/11/2029",
"A. Basic - OD 13,023.23","Sub Total (Additions) 13,678.16",
"Gross OD(A) 26,701.00","B. Basic - TP 10,640.00",
"Compulsory PA for Owner Driver","(From 12/11/2026 To 11/11/2027)","325.00",
"LL to Paid Driver IMT 28 150.00","Gross TP(B) 11,115.00",
"Premium(A+B)","37,816.00","IGST(18%)","6,807.00",
"TOTAL PAYABLE PREMIUM","44,623.00","Stamp Duty","1.00",
].join("\n");
test("source-backed motorcycle TP 714, taxes 64 each, and separate stamp",()=>{
 const p=check(tp);assert.equal(p.family,"motorcycle_liability");assert.deepEqual(Object.entries(p.checks).filter(([,v])=>!v),[]);
 assert.equal(p.ok,true);assert.equal(p.financial.gross,842);assert.equal(p.autoFinalizeAllowed,false);
});
test("reject incorrect CPA waiver, tax mismatch and missing engine",()=>{
 assert.equal(check(tp.replace("cover is\nremoved","cover is\nincluded")).ok,false);
 assert.equal(check(tp.replace("CGST(9%): 64.00","CGST(9%): 74.00")).ok,false);
 assert.equal(check(tp.replace("Engine No.","Unknown engine")).ok,false);
});
test("private car bundled OD, TP, CPA, GST and distinct OD/TP end dates",()=>{
 const p=check(bundle);assert.equal(p.family,"private_car_bundled");assert.deepEqual(Object.entries(p.checks).filter(([,v])=>!v),[]);
 assert.equal(p.ok,true);assert.equal(p.financial.gross,44623);assert.equal(p.dates.tpEnd,"2029-11-11");assert.equal(p.autoFinalizeAllowed,false);
});
test("reject incorrect bundled TP, missing CPA and collapsed dates",()=>{
 assert.equal(check(bundle.replace("Gross TP(B) 11,115.00","Gross TP(B) 10,790.00")).ok,false);
 assert.equal(check(bundle.replace("325.00","0.00")).ok,false);
 assert.equal(check(bundle.replace("11/11/2029","11/11/2027")).ok,false);
});
test("unrelated and ordinary GCV source remain outside this contract",()=>{
 assert.equal(check("unrelated").ok,false);
 assert.equal(check(base+"GCV Public Carrier Other Than 3 Wheeler-Package Policy\n"+"Motor policy ".repeat(12)).ok,false);
});
