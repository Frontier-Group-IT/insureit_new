import assert from "node:assert/strict";
import test from "node:test";
import {classifyAgentCNativePages,parseAgentCNativePages} from "../extensions/agent-c-five-layout-native-source.mjs";;
import {assessAgentCParsedOriginal} from "../extensions/agent-c-source-candidate.mjs"
// Entirely synthetic documents. Never commit real policy-holder data or PDFs.
const originals={
 cpm:["IFFCO - TOKIO GENERAL INSURANCE CO. LTD\nContractors Plant and Machinery - Policy Schedule\nInsured's name: SYNTHETIC CUSTOMER .\nPolicy No…………: 98765432\nDate of Issuance…………: 25/11/2026\nPolicy effective from 0 hrs 25/11/2026\nTo MidNight 24/11/2027\nAmount 14830.00 0.00 0.00 2669.40 0.00\nTotal Tax ₹2669.4 Total Value ₹17499.4\nTotal Sum Insured 6850000\nChassis Number SYNTHCHASSIS12345\nRisk Location: ALL OVER INDIA",""],
 flexi:["IFFCO-TOKIO GENERAL INSURANCE CO. LTD\nIFFCO TOKIO Flexi Property Protector Policy - Schedule Cum Tax Invoice\nInsured SYNTHETIC ORGANISATION PRIVATE LIMITED\nPolicy Number 12345678\nPolicy Issuance Date 20/11/2026\nPeriod of Insurance: From: 20/11/2026 To: 19/11/2027\nPlot No 123 Synthetic Street, New Delhi Location address\nOccupancy Contractors Plant and Machinery - At one location only\nTotal Sum Insured 784,700.00\nNet Premium (Rs.) /Taxable Value 816.49\nTotal GST Amount (Rs.) 146.97 Total Premium Payable (Rs.) 963",""],
 marine:["IFFCO-TOKIO GENERAL INSURANCE CO. LTD\nMarine Inland Specific Voyage Policy Schedule cum Tax Invoice\nSYNTHETIC TRANSPORT COMPANY Unique Case ID 112233\nClient Name PVT LTD.\nPolicy Number 22334455\nPolicy Inception Date 19/11/2026\nExpiry Till the End of the Voyage\nPolicy Issuance Date 19/11/2026\nVoyage From SYNTHETIC CITY ONE\nVoyage To SYNTHETIC CITY TWO\nMode of Transit Rail/Road\nConsignment Value Markup (incidental) Value Total Sum Insured\n6,800,335.00 0.00 6,800,335\nPremium 4,600.02 Stamp Duty 1.00\nTotal GST Amount 828 Total Premium Payable 5,429",""],
 sompo:["UNIVERSAL SOMPO GENERAL INSURANCE COMPANY LIMITED\nDear Synthetic Insured\nWelcome.\nCertificate of Insurance cum Policy Schedule\nPRODUCT NAME : MOTOR - PRIVATE CAR PACKAGE POLICY ; POLICY NUMBER: AVO/2311/20159999\nPOLICY / INVOICE ISSUED DATE 02-12-2026\nPERIOD OF INSURANCE FROM 00:00:00 OF 06/12/2026 TO MIDNIGHT OF 05/12/2027\nUP16DN9999 K10CNC210414 MA3JMTB1SN MARUTI\nL805438\n386000 0 0 0 0 386000\nNET OWN DAMAGE PREMIUM (B+C) = I 7909\nNET LIABILITY PREMIUM (A+B) = II 2204\nTOTAL PACKAGE PREMIUM (I+II) 10113\nCompulsory PA Cover for Owner Driver under Section III, SI Rs.15 Lacs 0\nAdd: TOTAL ADD-ON PREMIUM (C) 2366 GST 18% : CGST (9%) ; SGST (9%) ; IGST (18%) 1820\nTOTAL POLICY PREMIUM 11933",""],
 oriental:["The Oriental Insurance Company Limited\nMOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE\nMISCELANEOUS CLASS D VEHICLES PACKAGE POLICY - ZONE C\nPolicy No : 271702/31/2027/9999\nInsured's Name : SYNTHETIC CUSTOMER (GSTIN:0)\nPeriod of Insurance : FROM 17:54 ON 01/12/2026 TO MIDNIGHT OF 30/11/2027\nCollection No & Dt : CC 123 - 01/12/2026\nHR 30 W 6913 RTO Palwal 3105NH14A994123F SONALIKA DI 50 OPEN BODY 2760 2021 0 + 1 2893\n29 BS-IV DIESEL\nBXADR999426S3\n3,80,000 3,80,000\nSCHEDULE OF PREMIUM\nBASIC OD COVER 4,636.00 ADD :BASIC TP COVER 7,267.00\nADD :PA FOR OWNER DRIVER-GR36A 320.00\nADD :IMT23-COVERAGE FOR IMT 21 695.40 ADD :LL-PAID DRIVER, 50.00 EXCLUSIONS\nLESS :SIP DISCOUNT 4,265.00 TP TOTAL 7,637.00\nOD TOTAL 1,066.00 TOTAL PREMIUM 8,703.00\nMOTOR TOTAL OD 1,066.00 ADD :IGST 1,567.00\nSTAMP DUTY 0.50\nTOTAL AMOUNT 10,270.00\nDeductibles under Section-I",""]
};
for(const [name,pages] of Object.entries(originals)){
 test(name+" synthetic positive, never grants automatic booking",()=>{
  const result=parseAgentCNativePages(pages);
  assert.equal(result.ok,true,JSON.stringify(result));assert.equal(result.autoBookAllowed,false);
 });
 test(name+" rejects tampered or absent premium",()=>{
  const tampered=[pages[0].replace(name==="cpm"?"17499.4":name==="flexi"?"146.97":name==="marine"?"5,429":name==="sompo"?"11933":"8,703.00","999999"),pages[1]];
  assert.equal(parseAgentCNativePages(tampered).ok,false);
 });
 test(name+" rejects wrong insurer/layout header",()=>{
  assert.equal(classifyAgentCNativePages([pages[0].replace(/IFFCO\s*[-–]?\s*TOKIO GENERAL INSURANCE CO\.?\s*LTD|UNIVERSAL SOMPO GENERAL INSURANCE COMPANY LIMITED|The Oriental Insurance Company Limited/i,"UNRELATED INSURER")]),null);
 });
}
test("marine event-based expiry never becomes an invented calendar date",()=>{
 const result=parseAgentCNativePages(originals.marine);
 assert.equal(result.fields.expiryType,"end_of_voyage");
 assert.equal(result.onboardingBlocker,"event_based_expiry_requires_canonical_support");
 assert.equal(result.fields.endDate,undefined);
});
test("company-owned Sompo can retain true zero CPA",()=>{
 assert.equal(parseAgentCNativePages(originals.sompo).motor.cpaPaise,0);
});
test("Oriental stamp is separately preserved, not counted twice",()=>{
 const result=parseAgentCNativePages(originals.oriental);
 assert.equal(result.motor.printedStampDutyPaise,50);
 assert.equal(result.premium.stampPaise,0);
});


const strictIds={
 cpm:"PIR-261202-41FF80",flexi:"PIR-261202-9A7F7D",
 marine:"PIR-261202-26A988",sompo:"PIR-261202-D95E82",
 oriental:"PIR-261202-C18AE5"
};
const certifiedFixture=(key)=>({
 pages:originals[key].filter(page=>page.length>0),sourceVerified:true,currentDocumentMatched:true,
 signatureBytesVerified:true,currentPdfSha256:"a".repeat(64),
 fingerprint:"b".repeat(64),documentId:"SYNTH-CURRENT-DOC",
 businessLine:["sompo","oriental"].includes(key)?"motor":"non_motor"
});
test("strict original-source admission independently re-parses all five and never books",()=>{
 for(const key of Object.keys(originals)){
  const r=assessAgentCParsedOriginal(strictIds[key],certifiedFixture(key));
  assert.equal(r.eligible,true,key+": "+r.reason);
  assert.equal(r.sourceFieldsBoundToCurrentParser,true);
  assert.equal(r.autoBookAllowed,false);
  assert.ok(r.fieldEvidenceCount>0,key);
  assert.equal(r.canonicalHandoffEligible,key!=="marine"&&!r.sourceAccountingIssues.length);
  if(key==="marine")assert.equal(r.route,"marine_manual_review_extraction_only");
 }
});
test("strict original-source admission rejects fake current-source signature or byte attestation",()=>{
 const f=certifiedFixture("sompo");
 for(const x of [
  {...f,signatureBytesVerified:false},
  {...f,currentDocumentMatched:false},
  {...f,currentPdfSha256:"a".repeat(63)},
  {...f,sourceVerified:false},
  {...f,documentId:null},
 ]){
  assert.equal(assessAgentCParsedOriginal(strictIds.sompo,x).eligible,false);
 }
});
test("strict original-source admission rejects caller-provided conflicting Motor IDV or accounting",()=>{
 const f=certifiedFixture("sompo");
 const original=parseAgentCNativePages(originals.sompo);
 assert.equal(original.ok,true);
 const a=assessAgentCParsedOriginal(strictIds.sompo,{
  ...f,fields:{idvPaise:original.fields.idvPaise+100}
 });
 assert.equal(a.reason,"caller_field_differs_from_original_pdf");
 const b=assessAgentCParsedOriginal(strictIds.sompo,{
  ...f,premium:{grossPaise:original.premium.grossPaise+100}
 });
 assert.equal(b.reason,"caller_money_differs_from_original_pdf");
});
test("strict original-source admission rejects cross-intake layout even when attestation says true",()=>{
 const f=certifiedFixture("flexi");
 assert.equal(assessAgentCParsedOriginal(strictIds.cpm,f).eligible,false);
});
test("strict source-gated Marine never becomes a booked calendar policy",()=>{
 const f=certifiedFixture("marine");
 const r=assessAgentCParsedOriginal(strictIds.marine,f);
 assert.equal(r.canonicalHandoffEligible,false);
 assert.equal(r.autoBookAllowed,false);
 assert.equal(r.route,"marine_manual_review_extraction_only");
});
