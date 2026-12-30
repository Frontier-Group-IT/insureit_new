import test from "node:test";
import assert from "node:assert/strict";
import {compileAgentCInactiveN8nCode} from "./agent-c-generate-inactive-code.mjs";
const source=compileAgentCInactiveN8nCode();
const execute=(items)=>new Function("$input",source)({all:()=>items.map(json=>({json}))});
test("self-contained inactive n8n Code body compiles without require/import or network",()=>{
 assert.equal(typeof source,"string");
 assert.ok(source.includes("previewAgentCInactiveOriginal"));
 assert.doesNotMatch(source,/(?:^|\n)\s*import\s+\{/);
 assert.doesNotMatch(source,/fetch\s*\(|http\.request\s*\(|\.from\("policies"\)/);
 assert.doesNotThrow(()=>new Function("$input",source));
});
test("inactive n8n adapter rejects unknown intake and leaks no raw source text",()=>{
 const s="HIGHLY SENSITIVE SYNTHETIC POLICYHOLDER";
 const result=execute([{intakeNumber:"PIR-OUTSIDE",pages:[s]}]);
 assert.equal(result.length,1);
 assert.equal(result[0].json.ok,false);
 assert.equal(result[0].json.autoBookAllowed,false);
 assert.equal(JSON.stringify(result).includes(s),false);
});
test("inactive n8n adapter returns only safe read-only source evidence summary",()=>{
 const raw="IFFCO - TOKIO GENERAL INSURANCE CO. LTD\nContractors Plant and Machinery - Policy Schedule\nInsured's name: SYNTHETIC CUSTOMER\nPolicy No: 12345678";
 const result=execute([{intakeNumber:"PIR-261202-41FF80",pages:[raw]}]);
 assert.equal(result[0].json.intakeNumber,"PIR-261202-41FF80");
 assert.equal(result[0].json.autoBookAllowed,false);
 assert.equal(result[0].json.canonicalBookingTestAllowed,false);
 assert.equal(result[0].json.noProductionWrites,true);
 assert.equal(result[0].json.sourceTextChecksPassed,false);
 assert.equal(JSON.stringify(result).includes("SYNTHETIC CUSTOMER"),false);
});
test("inactive n8n preview keeps Marine manual irrespective of source admission",()=>{
 const result=execute([{intakeNumber:"PIR-261202-26A988",pages:["IFFCO - TOKIO GENERAL INSURANCE CO. LTD\nMarine Inland Specific Voyage Policy Schedule cum Tax Invoice"]}]);
 assert.equal(result[0].json.bookingDisposition,"manual_review_only");
 assert.equal(result[0].json.autoBookAllowed,false);
});


test("existing Agent B joined-PDF text can run smoke extraction but never impersonate page evidence",()=>{
 const pdfText="IFFCO - TOKIO GENERAL INSURANCE CO. LTD\nContractors Plant and Machinery - Policy Schedule\nInsured's name: SYNTHETIC CUSTOMER .\nPolicy No…………: 98765432\nDate of Issuance…………: 25/11/2026\nPolicy effective from 0 hrs 25/11/2026\nTo MidNight 24/11/2027\nAmount 14830.00 0.00 0.00 2669.40 0.00\nTotal Tax ₹2669.4 Total Value ₹17499.4\nTotal Sum Insured 6850000\nChassis Number SYNTHCHASSIS12345\nRisk Location: ALL OVER INDIA";
 const x=execute([{intakeNumber:"PIR-261202-41FF80",text:pdfText,
  sourceVerified:true,currentDocumentMatched:true,signatureBytesVerified:true,
  currentPdfSha256:"a".repeat(64),documentId:"synthetic",fingerprint:"b".repeat(64)}])[0].json;
 assert.equal(x.joinedTextSmokeOnly,true);
 assert.equal(x.sourceTextChecksPassed,true);
 assert.equal(x.pageLevelProvenanceAvailable,false);
 assert.equal(x.sourceFieldEvidenceCount,0);
 assert.equal(x.sourceAdmissionPassed,false);
 assert.equal(x.sourceAdmissionReason,"individual_pdf_pages_required_for_source_admission");
 assert.equal(x.canonicalCandidateEligible,false);
 assert.equal(x.autoBookAllowed,false);
 assert.equal(x.pagesSupplied,0);
 assert.equal(JSON.stringify(x).includes("SYNTHETIC CUSTOMER"),false);
});
test("individual pages retain page evidence path while caller attestation is still insufficient",()=>{
 const x=execute([{intakeNumber:"PIR-261202-41FF80",pages:["IFFCO - TOKIO GENERAL INSURANCE CO. LTD\nContractors Plant and Machinery - Policy Schedule"]}])[0].json;
 assert.equal(x.joinedTextSmokeOnly,false);
 assert.equal(x.pageLevelProvenanceAvailable,true);
 assert.equal(x.autoBookAllowed,false);
});
