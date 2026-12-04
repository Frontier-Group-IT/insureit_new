import test from "node:test";
import assert from "node:assert/strict";
import {buildUiicMotorSourceCandidate as parse} from "./uiic-motor-source-candidate.mjs";
const head="UNITED INDIA INSURANCE COMPANY LIMITED\nCERTIFICATE OF INSURANCE\n";
const tp=head+[
"MOTORCYCLE / SCOOTER - LIABILITY ONLY",
"Period of Insurance From 19:45 Hrs of 28/11/2026 To Midnight of 27/11/2027",
"Policy Number :2230003126P113557192",
"Date of Issue: 28/11/2026","Receipt Date: 28/11/2026",
"Engine No. HA11EFE9F53314 Chassis Number MBLHA11AEE9F24985",
"VEHICLE DETAILS",
"Registration Number HR - 24 - T - 2059",
"Obsolete Vehicle & Engine Number No & HA11EFE9F53314",
"Chassis Number MBLHA11AEE9F24985",
"Vehicle Make & Model",
"HERO MOTOCORP LTD & HF DELUXE",
"Type Of Body / Fuel Type",
"Solo with Pillion / Petrol",
"Year Of Manufacture 2014",
"Cubic Capacity/KW 97",
"Insured Name/ID : MR SAMPLE POLICYHOLDER/23684134375",
"Gross OD(A) 0.00","B. Basic TP 714.00","Total Liability Premium 714.00",
"Premium:","714.00","CGST(9%): 64.00","SGST(9%): 64.00",
"Stamp Duty:","1.00","Total(Rounded Off): 842.00",
"Compulsory Personal Accident (CPA) cover is removed, since the policy prints an accepted exception."
].join("\n");
const bundle=head+[
"PRIVATE CAR-1 YEAR OWN DAMAGE COVER BUNDLED WITH 3 YEARS LIABILITY COVER",
"Policy Number :2230003126P112629763",
"Date of Issue: 12/11/2026","Receipt Date: 12/11/2026",
"Own Damage From 17:17 Hrs of 12/11/2026 To Midnight of 11/11/2027",
"Liability From 17:17 Hrs of 12/11/2026 To Midnight of 11/11/2029",
"Engine No. DUMB14567 Chassis Number MEXK26D21VT009157",
"VEHICLE DETAILS","Registration Number NEW",
"Obsolete Vehicle & Engine Number No & DUMB14567",
"Chassis Number MEXK26D21VT009157",
"Vehicle Make & Model",
"VOLKSWAGEN & VIRTUS GT PLUS 1.5 TSI EVO DSG",
"Type Of Body / Fuel Type","Sedan / Petrol",
"Year Of Manufacture 2026","Cubic Capacity/KW 1498",
"Insured Name/ID : MR TEST SAMPLE/23675729799",
"Insured's Declared Value 1700516",
"A. Basic - OD 13,023.23","Sub Total (Additions) 13,678.16",
"Gross OD(A) 26,701.00","B. Basic - TP 10,640.00",
"Compulsory PA for Owner Driver","(From 12/11/2026 To 11/11/2027)","325.00",
"LL to Paid Driver IMT 28 150.00","Gross TP(B) 11,115.00",
"Premium(A+B)","37,816.00","IGST(18%)","6,807.00",
"TOTAL PAYABLE PREMIUM","44,623.00","Stamp Duty","1.00"
].join("\n");
test("two-wheeler candidate retains source fields; never books",()=>{
 const o=parse(tp);
 assert.equal(o.candidateReady,true,JSON.stringify(o.checks));assert.equal(o.autoFinalizeAllowed,false);
 const f=Object.fromEntries(o.fields.map(x=>[x.key,x.value]));
 assert.equal(f.vehicle_registration_number,"HR24T2059");
 assert.equal(f.vehicle_fuel_type,"Petrol");
 assert.equal(f.idv,"0");assert.equal(f.od_premium,"0");assert.equal(f.tp_premium,"714");
});
test("bundled unregistered vehicle has independent OD and TP end dates",()=>{
 const o=parse(bundle);assert.equal(o.candidateReady,true,JSON.stringify(o.checks));assert.equal(o.autoFinalizeAllowed,false);
 const f=Object.fromEntries(o.fields.map(x=>[x.key,x.value]));
 assert.equal(f.vehicle_registration_number,"NEW");
 assert.equal(f.vehicle_registration_status,"registration_pending");
 assert.equal(f.policy_end_date,"2027-11-11");
 assert.equal(f.third_party_end_date,"2029-11-11");
 assert.equal(f.idv,"1700516");assert.equal(f.cpa_premium,"325");
});
test("does not silently infer absent vehicle or policy evidence",()=>{
 assert.equal(parse(tp.replace("HERO MOTOCORP LTD & HF DELUXE","Unidentified Make Model")).candidateReady,false);
 assert.equal(parse(tp.replace("Cubic Capacity/KW 97","Unknown Capacity")).candidateReady,false);
 assert.equal(parse(bundle.replace("Registration Number NEW","Registration Number MP20ABC1234")).candidateReady,false);
 assert.equal(parse(bundle.replace("IGST(18%)","IGST(0%)")).candidateReady,false);
});


test("bundled split engine is admitted only with exact certificate and chassis corroboration",()=>{
 const split=bundle
  .replace("Engine No. DUMB14567 Chassis Number MEXK26D21VT009157",
   "No DUM B14567 MEXK26D21VT009157")
  .replace("Obsolete Vehicle & Engine Number No & DUMB14567",
   "Obsolete Vehicle & Engine Number No & DUM B14567 Year Of Manufacture\nVehicle Weight(Kg.)\n2026");
 const passed=parse(split);
 assert.equal(passed.candidateReady,true,JSON.stringify(passed.checks));
 const e=passed.fields.find(f=>f.key==="vehicle_engine_number");
 assert.equal(e?.value,"DUMB14567");
 assert.match(e?.evidence||"",/split tokens match certificate and schedule/);
 const mismatched=split.replace("No DUM B14567 MEXK26D21VT009157","No DUM C14567 MEXK26D21VT009157");
 assert.equal(parse(mismatched).candidateReady,false);
 const chassisMismatch=split.replace("No DUM B14567 MEXK26D21VT009157","No DUM B14567 MEXK26D21VT009158");
 assert.equal(parse(chassisMismatch).candidateReady,false);
});
