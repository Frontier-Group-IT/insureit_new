import test from "node:test";
import assert from "node:assert/strict";
import {buildAgentCWebReviewCandidate as candidate} from "../extensions/agent-c-web-review-candidate.mjs";
const files={
 "PIR-261202-41FF80":["IFFCO - TOKIO GENERAL INSURANCE CO. LTD\nContractors Plant and Machinery - Policy Schedule\nInsured's name: SYNTHETIC CUSTOMER .\nPolicy No…………: 98765432\nDate of Issuance…………: 25/11/2026\nPolicy effective from 0 hrs 25/11/2026\nTo MidNight 24/11/2027\nAmount 14830.00 0.00 0.00 2669.40 0.00\nTotal Tax ₹2669.4 Total Value ₹17499.4\nTotal Sum Insured 6850000\nChassis Number SYNTHCHASSIS12345\nRisk Location: ALL OVER INDIA"],
 "PIR-261202-9A7F7D":["IFFCO-TOKIO GENERAL INSURANCE CO. LTD\nIFFCO TOKIO Flexi Property Protector Policy - Schedule Cum Tax Invoice\nInsured SYNTHETIC ORGANISATION PRIVATE LIMITED\nPolicy Number 12345678\nPolicy Issuance Date 20/11/2026\nPeriod of Insurance: From: 20/11/2026 To: 19/11/2027\nPlot No 123 Synthetic Street, New Delhi Location address\nOccupancy Contractors Plant and Machinery - At one location only\nTotal Sum Insured 784,700.00\nNet Premium (Rs.) /Taxable Value 816.49\nTotal GST Amount (Rs.) 146.97 Total Premium Payable (Rs.) 963"],
 "PIR-261202-26A988":["IFFCO-TOKIO GENERAL INSURANCE CO. LTD\nMarine Inland Specific Voyage Policy Schedule cum Tax Invoice\nSYNTHETIC TRANSPORT COMPANY Unique Case ID 112233\nClient Name PVT LTD.\nPolicy Number 22334455\nPolicy Inception Date 19/11/2026\nExpiry Till the End of the Voyage\nPolicy Issuance Date 19/11/2026\nVoyage From SYNTHETIC CITY ONE\nVoyage To SYNTHETIC CITY TWO\nMode of Transit Rail/Road\nConsignment Value Markup (incidental) Value Total Sum Insured\n6,800,335.00 0.00 6,800,335\nPremium 4,600.02 Stamp Duty 1.00\nTotal GST Amount 828 Total Premium Payable 5,429"],
 "PIR-261202-D95E82":["UNIVERSAL SOMPO GENERAL INSURANCE COMPANY LIMITED\nDear Synthetic Insured\nWelcome.\nCertificate of Insurance cum Policy Schedule\nPRODUCT NAME : MOTOR - PRIVATE CAR PACKAGE POLICY ; POLICY NUMBER: AVO/2311/20159999\nPOLICY / INVOICE ISSUED DATE 02-12-2026\nPERIOD OF INSURANCE FROM 00:00:00 OF 06/12/2026 TO MIDNIGHT OF 05/12/2027\nUP16DN9999 K10CNC210414 MA3JMTB1SN MARUTI\nL805438\n386000 0 0 0 0 386000\nNET OWN DAMAGE PREMIUM (B+C) = I 7909\nNET LIABILITY PREMIUM (A+B) = II 2204\nTOTAL PACKAGE PREMIUM (I+II) 10113\nCompulsory PA Cover for Owner Driver under Section III, SI Rs.15 Lacs 0\nAdd: TOTAL ADD-ON PREMIUM (C) 2366 GST 18% : CGST (9%) ; SGST (9%) ; IGST (18%) 1820\nTOTAL POLICY PREMIUM 11933"],
 "PIR-261202-C18AE5":["The Oriental Insurance Company Limited\nMOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE\nMISCELANEOUS CLASS D VEHICLES PACKAGE POLICY - ZONE C\nPolicy No : 271702/31/2027/9999\nInsured's Name : SYNTHETIC CUSTOMER (GSTIN:0)\nPeriod of Insurance : FROM 17:54 ON 01/12/2026 TO MIDNIGHT OF 30/11/2027\nCollection No & Dt : CC 123 - 01/12/2026\nHR 30 W 6913 RTO Palwal 3105NH14A994123F SONALIKA DI 50 OPEN BODY 2760 2021 0 + 1 2893\n29 BS-IV DIESEL\nBXADR999426S3\n3,80,000 3,80,000\nSCHEDULE OF PREMIUM\nBASIC OD COVER 4,636.00 ADD :BASIC TP COVER 7,267.00\nADD :PA FOR OWNER DRIVER-GR36A 320.00\nADD :IMT23-COVERAGE FOR IMT 21 695.40 ADD :LL-PAID DRIVER, 50.00 EXCLUSIONS\nLESS :SIP DISCOUNT 4,265.00 TP TOTAL 7,637.00\nOD TOTAL 1,066.00 TOTAL PREMIUM 8,703.00\nMOTOR TOTAL OD 1,066.00 ADD :IGST 1,567.00\nSTAMP DUTY 0.50\nTOTAL AMOUNT 10,270.00\nDeductibles under Section-I"]
};
const attestation={
 sourceVerified:true,currentDocumentMatched:true,
 signatureBytesVerified:true,currentPdfSha256:"a".repeat(64),
 fingerprint:"b".repeat(64),documentId:"SYNTHETIC-ID"
};
test("five exact families create separate non-bookable review contracts",()=>{
 for(const [id,pages]of Object.entries(files)){
  const r=candidate(id,pages,attestation);
  assert.equal(r.ok,true,id+": "+r.reason);
  assert.equal(r.autoBookAllowed,false);
  assert.equal(r.autoFinalizeAllowed,false);
  assert.equal(r.bookingAllowed,false);
  assert.equal(r.canonicalAutoBookingTestAllowed,false);
  assert.equal(r.reviewRequired,true);
  assert.equal(r.productRoute.line,["PIR-261202-D95E82","PIR-261202-C18AE5"].includes(id)?"motor":"non_motor");
  assert.equal(new Set(r.fields.map(f=>f.key)).size,r.fields.length);
 }
});
test("Web review bridge maps Sompo Motor IDV, zero CPA, and preserves unprinted GST heads",()=>{
 const r=candidate("PIR-261202-D95E82",files["PIR-261202-D95E82"],attestation);
 const fields=Object.fromEntries(r.fields.map(x=>[x.key,x.value]));
 assert.equal(fields.idv,"386000.00");
 assert.equal(fields.cpa_premium,"0.00");
 assert.equal(fields.vehicle_registration_number,"UP16DN9999");
 assert.equal(r.premium.tax,"1820.00");
 assert.equal(r.premium.taxHeads,null);
 assert.ok(r.reviewHolds.includes("sompo_tax_heads_not_printed"));
 assert.ok(r.reviewHolds.includes("separate_tp_start_end_not_independently_proven"));
 assert.equal(fields.third_party_start_date,undefined);
});
test("Oriental specialized Class D cannot be mapped to an invented regular vehicle master",()=>{
 const r=candidate("PIR-261202-C18AE5",files["PIR-261202-C18AE5"],attestation);
 const fields=Object.fromEntries(r.fields.map(x=>[x.key,x.value]));
 assert.equal(fields.vehicle_class,undefined);
 assert.ok(r.reviewHolds.includes("oriental_class_d_master_unresolved"));
 assert.equal(r.premium.stamp,"0.00");
 assert.equal(r.premium.taxHeads.IGST,156700);
});
test("Non Motor risk contracts do not expose false Motor vehicle fields",()=>{
 for(const id of ["PIR-261202-41FF80","PIR-261202-9A7F7D"]){
  const r=candidate(id,files[id],attestation);
  assert.ok(r.nativeRisk);
  assert.equal(r.motorRisk,null);
  assert.ok(!r.fields.some(f=>f.key==="vehicle_registration_number"));
 }
});
test("Marine event expiry is typed and never given a calendar or Motor identity",()=>{
 const r=candidate("PIR-261202-26A988",files["PIR-261202-26A988"],attestation);
 assert.deepEqual(r.policyTerm,{kind:"voyage_event",endDate:null});
 assert.ok(!r.fields.some(f=>f.key==="policy_end_date"));
 assert.ok(r.reviewHolds.includes("marine_manual_review_event_expiry"));
 assert.equal(r.bookingAllowed,false);
});
test("Unverified identity and cross-insurer or wrong PDF cannot be accepted as source-ready",()=>{
 const r=candidate("PIR-261202-41FF80",files["PIR-261202-41FF80"],{});
 assert.equal(r.sourceReady,false);
 assert.ok(r.reviewHolds.includes("current_pdf_source_attestation_unverified"));
 const wrong=candidate("PIR-261202-41FF80",files["PIR-261202-D95E82"],attestation);
 assert.equal(wrong.ok,false);
 assert.equal(wrong.autoBookAllowed,false);
 assert.equal(candidate("PIR-OTHER",files["PIR-261202-41FF80"],attestation).ok,false);
});


test("CPM productRisk is engineering, not a registered Motor risk",()=>{
 const r=candidate("PIR-261202-41FF80",files["PIR-261202-41FF80"],attestation);
 assert.equal(r.productRisk.type,"engineering_cpm");
 assert.equal(r.productRisk.equipment.serial,"SYNTHCHASSIS12345");
 assert.equal(r.productRisk.riskLocation,"ALL OVER INDIA");
 assert.equal(r.motorRisk,null);
 assert.equal(r.autoBookAllowed,false);
});
test("Flexi typed contract cannot silently infer unprinted property coverages",()=>{
 const r=candidate("PIR-261202-9A7F7D",files["PIR-261202-9A7F7D"],attestation);
 assert.equal(r.productRisk.type,"property_flexi");
 assert.equal(r.productRisk.itemSumInsuredPaise,null);
 assert.equal(r.productRisk.printedCoverages.fire,null);
 assert.equal(r.productRisk.location!==null,true);
 assert.equal(r.bookingAllowed,false);
});
test("Marine cargo risk retains event expiry, no booked date, no Motor data",()=>{
 const r=candidate("PIR-261202-26A988",files["PIR-261202-26A988"],attestation);
 assert.equal(r.productRisk.type,"marine_specific_voyage");
 assert.equal(r.productRisk.expiry.endDate,null);
 assert.equal(r.productRisk.bookedByAuto,false);
 assert.equal(r.motorRisk,null);
});
