import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {prepareAgentCOriginalBinaryForD as run,
 sanitizedAgentCOriginalDIntegrationReport as safe
} from "../extensions/agent-c-original-binary-to-agent-d.mjs";
const pdf=Buffer.concat([Buffer.from("%PDF-1.7\n"),Buffer.alloc(512,32),Buffer.from("\n%%EOF")]);
const hash=createHash("sha256").update(pdf).digest("hex");
const CPM=[
 "IFFCO - TOKIO GENERAL INSURANCE CO. LTD","Contractors Plant and Machinery - Policy Schedule",
 "Insured's name: SYNTHETIC CUSTOMER .","Policy No…………: 98765432",
 "Date of Issuance…………: 25/11/2026","Policy effective from 0 hrs 25/11/2026",
 "To MidNight 24/11/2027","Premises/Project Site:","States: ALL",
 "Risk Location: ALL OVER INDIA","MACHINE Excavator","Year of Manufacture 2026",
 "Model: JCB EXCAVATOR JCB215FM","Machine Type: NEW",
 "Engine No: SYNTHENGINE1234","Serial No: SYNTHCHASSIS12345",
 "Amount 14830.00 0.00 0.00 2669.40 0.00",
 "Total Tax ₹2669.4 Total Value ₹17499.4","Total Sum Insured 6850000",
 "Chassis Number SYNTHCHASSIS12345"
].join("\n");
const FLEXI=[
 "IFFCO-TOKIO GENERAL INSURANCE CO. LTD",
 "IFFCO TOKIO Flexi Property Protector Policy - Schedule Cum Tax Invoice",
 "Insured SYNTHETIC ORGANISATION PRIVATE LIMITED","Policy Number 12345678",
 "Policy Issuance Date 20/11/2026",
 "Period of Insurance: From: 20/11/2026 To: 19/11/2027",
 "Plot No 123 Synthetic Street, New Delhi Location address",
 "Occupancy Contractors Plant and Machinery - At one location only",
 "Plant & Machinery 784,700.00","Total Sum Insured 784,700.00",
 "Net Premium (Rs.) /Taxable Value 816.49",
 "Total GST Amount (Rs.) 146.97 Total Premium Payable (Rs.) 963"
].join("\n");
const MARINE=[
 "IFFCO-TOKIO GENERAL INSURANCE CO. LTD",
 "Marine Inland Specific Voyage Policy Schedule cum Tax Invoice",
 "SYNTHETIC TRANSPORT COMPANY Unique Case ID 112233",
 "Client Name PVT LTD.","Policy Number 22334455",
 "Policy Inception Date 19/11/2026","Expiry Till the End of the Voyage",
 "Policy Issuance Date 19/11/2026","Voyage From SYNTHETIC CITY ONE",
 "Voyage To SYNTHETIC CITY TWO","Mode of Transit Rail/Road",
 "Consignment Value Markup (incidental) Value Total Sum Insured",
 "6,800,335.00 0.00 6,800,335",
 "Premium 4,600.02 Stamp Duty 1.00",
 "Total GST Amount 828 Total Premium Payable 5,429"
].join("\n");
const toolFor=text=>(cmd)=>cmd==="pdfinfo"?"Pages: 1":cmd==="pdfsig"?
 "Signature #1:\n  - Signature Validation: Signature is Valid.\n  - Certificate Validation: Certificate issuer is unknown.":text;
const args=(intakeNumber)=>({
 intakeNumber,pdfBytes:pdf,expectedCurrentSha256:hash,
 documentId:"FIXTURE_DOCUMENT",queueFingerprint:"FIXTURE_QUEUE_FINGERPRINT",
 parserId:"FIXTURE_PARSER",parserRevision:"FIXTURE_REVISION"
});
test("actual binary API reaches Agent D CPM evidence producer, but cannot certify",()=>{
 const x=run(args("PIR-261202-41FF80"),{runner:toolFor(CPM),todayISO:"2026-12-03"});
 assert.equal(x.ok,true,JSON.stringify(x));
 assert.equal(x.privateCandidate.sourceEvidenceCandidate.net_paise,1483000);
 assert.equal(x.privateCandidate.sourceEvidenceCandidate.igst_paise,266940);
 assert.equal(x.privateCandidate.sourceEvidenceCandidate.gross_paise,1749940);
 assert.equal(x.privateCandidate.sourceEvidenceCandidate.risk.machineType,"Excavator");
 assert.deepEqual(x.privateCandidate.agentDSqlCompatibilityHolds,[]);
 assert.equal(x.localPageEvidenceCount,1);
 assert.equal(x.premiumReconciled,true);
 assert.equal(x.protectedSourceCertified,false);
 assert.equal(x.authenticatedOriginalPdfVerified,false);
 assert.equal(x.autoBookAllowed,false);
 const publicReport=safe(x);
 assert.equal(JSON.stringify(publicReport).includes("SYNTHETIC CUSTOMER"),false);
 assert.equal(JSON.stringify(publicReport).includes(hash),false);
 assert.equal(JSON.stringify(publicReport).includes("FIXTURE_DOCUMENT"),false);
});
test("binary API preserves Flexi exact signed -46 and date preflight rejection after 15th",()=>{
 const f=run(args("PIR-261202-9A7F7D"),{runner:toolFor(FLEXI),todayISO:"2026-12-16"});
 assert.equal(f.ok,true);
 assert.equal(f.privateCandidate.sourceEvidenceCandidate.rounding_paise,-46);
 assert.equal(f.privateCandidate.sourceEvidenceCandidate.gross_paise,96300);
 assert.deepEqual(f.privateCandidate.agentDSqlCompatibilityHolds,[
  "agent_d_issuance_outside_approved_window"
 ]);
 assert.equal(f.protectedSourceCertified,false);
});
test("binary API Marine disposition cannot supply a calendar expiry or book",()=>{
 const x=run(args("PIR-261202-26A988"),{runner:toolFor(MARINE)});
 assert.equal(x.ok,true,JSON.stringify(x));
 assert.equal(x.marineDisposition,"manual_review_only");
 assert.deepEqual(x.privateCandidate.expiry,{kind:"voyage_event",endDate:null});
 assert.equal(x.privateCandidate.autoBookingFinalizerAllowed,false);
 assert.equal(x.privateCandidate.reviewerVerified,false);
 assert.equal(x.privateCandidate.reviewerAssignmentId,null);
 assert.equal(x.canonicalBookingAllowed,false);
});
test("binary API rejects source PDF whose parsed layout does not match intake",()=>{
 const x=run(args("PIR-261202-41FF80"),{runner:toolFor(FLEXI)});
 assert.equal(x.ok,false);
 assert.equal(x.reason,"binary_page_text_source_parser_mismatch");
 assert.equal(x.canonicalBookingAllowed,false);
});
test("binary API rejects original SHA mismatch before source-to-D mapping",()=>{
 const a=args("PIR-261202-41FF80");a.expectedCurrentSha256="0".repeat(64);
 const x=run(a,{runner:toolFor(CPM)});
 assert.equal(x.ok,false);
 assert.equal(x.reason,"supplied_pdf_hash_mismatch");
 assert.equal(x.autoBookAllowed,false);
});
