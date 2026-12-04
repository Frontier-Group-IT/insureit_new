import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {extractAgentCOriginalPdfBinary as extract,
 sanitizedAgentCBinaryReport as safe,
 parseLocalPdfSignatureSummary} from "../extensions/agent-c-original-pdf-binary.mjs";

const signed=Buffer.concat([
 Buffer.from("%PDF-1.7\n"),Buffer.alloc(512,32),Buffer.from("\n%%EOF")
]);
const sha=createHash("sha256").update(signed).digest("hex");
const runner=(command,args)=>{
 if(command==="pdfinfo")return "Pages: 2\nPDF version: 1.7\n";
 if(command==="pdfsig")return [
 "Digital Signature Info", "Signature #1:",
 "  - Signature Validation: Signature is Valid.",
 "  - Certificate Validation: Certificate issuer is unknown."
 ].join("\n");
 if(command==="pdftotext"){
  return args[1]==="1"?"Page ONE IFFCO policy layout test\n":
   "Page TWO source amount evidence\n";
 }
 throw new Error("unexpected tool");
};
const options={runner};
test("binary page extraction retains actual binary hash and independent page boundaries",()=>{
 const r=extract({intakeNumber:"PIR-261202-41FF80",pdfBytes:signed,
  expectedCurrentSha256:sha,documentId:"fixture_doc",
  parserId:"fixture_parser",parserRevision:"fixture_rev",
  queueFingerprint:"fixture_fingerprint"},options);
 assert.equal(r.ok,true);
 assert.equal(r.metadata.pdfSha256,sha);
 assert.equal(r.metadata.pageCount,2);
 assert.equal(r.pages.length,2);
 assert.notEqual(r.metadata.pageEvidence[0].localTextSha256,r.metadata.pageEvidence[1].localTextSha256);
 assert.equal(r.metadata.parserId,"fixture_parser");
 assert.equal(r.metadata.parserRevision,"fixture_rev");
 assert.equal(r.metadata.queueFingerprint,"fixture_fingerprint");
 assert.equal(r.metadata.signature.localCmsIntegrityValid,true);
 assert.equal(r.metadata.signature.certificatesTrustedByLocalValidator,false);
 assert.equal(r.metadata.currentProductionPdfIdentityVerified,false);
 assert.equal(r.metadata.sourceVerified,false);
 assert.equal(r.metadata.autoBookAllowed,false);
 const report=safe(r);
 assert.equal(report.pageBoundariesPreserved,true);
 assert.equal(report.pageTextsPresent,2);
 assert.equal(report.pdfSha256RecordedPrivately,true);
 assert.equal(JSON.stringify(report).includes(sha),false);
 assert.equal(JSON.stringify(report).includes("Page ONE"),false);
 assert.equal(JSON.stringify(report).includes("fixture_doc"),false);
});
test("five exact intake routes pass local binary boundary but no route auto-books",()=>{
 const ids=["PIR-261202-41FF80","PIR-261202-9A7F7D","PIR-261202-D95E82","PIR-261202-C18AE5","PIR-261202-26A988"];
 for(const id of ids){
  const v=extract({intakeNumber:id,pdfBytes:signed},options);
  assert.equal(v.ok,true,id);
  assert.equal(v.metadata.autoBookAllowed,false,id);
  assert.equal(v.metadata.authenticatedOriginalPdfVerified,false,id);
  assert.equal(v.metadata.locallySuppliedHashMatched,false,id);
 }
});
test("locally supplied SHA mismatch refuses source without extracting text",()=>{
 let executed=false;
 const r=extract({intakeNumber:"PIR-261202-9A7F7D",pdfBytes:signed,
 expectedCurrentSha256:"a".repeat(64)},{runner:()=>{executed=true;return "";}});
 assert.equal(r.ok,false);
 assert.equal(r.reason,"supplied_pdf_hash_mismatch");
 assert.equal(executed,false);
});
test("reject fake PDF headers, truncated PDF EOF, missing bytes and swapped case",()=>{
 for(const bytes of [
  Buffer.alloc(220),Buffer.from("%PDF-1.7\n"+("x".repeat(512))),
  Buffer.alloc(0)
 ]){
  assert.equal(extract({intakeNumber:"PIR-261202-26A988",pdfBytes:bytes},options).ok,false);
 }
 assert.equal(extract({intakeNumber:"PIR-OTHER",pdfBytes:signed},options).ok,false);
});
test("bad page count, no text, Poppler failure and unsigned PDF cannot certify",()=>{
 assert.equal(extract({intakeNumber:"PIR-261202-41FF80",pdfBytes:signed},{
  runner:()=> "not a valid pdfinfo count"
 }).reason,"original_pdf_page_count_invalid");
 const blank=extract({intakeNumber:"PIR-261202-41FF80",pdfBytes:signed},{
  runner:(cmd)=>cmd==="pdfinfo"?"Pages: 1":""});
 assert.equal(blank.reason,"original_pdf_no_extractable_text");
 const crash=extract({intakeNumber:"PIR-261202-41FF80",pdfBytes:signed},{
  runner:()=>{throw Error("Poppler crash")}}
 );
 assert.equal(crash.reason,"original_pdf_extraction_command_failed");
 const noSignature=extract({intakeNumber:"PIR-261202-41FF80",pdfBytes:signed},{
  runner:(cmd)=>cmd==="pdfinfo"?"Pages: 1":cmd==="pdftotext"?"source text":""
 });
 assert.equal(noSignature.ok,true);
 assert.equal(noSignature.metadata.signature.localCmsIntegrityValid,false);
 assert.equal(noSignature.metadata.sourceVerified,false);
});
test("invalid signature, partial signing and unknown trust are not equivalent to trusted source",()=>{
 const s=parseLocalPdfSignatureSummary(
 "Signature #1:\n  - Not total document signed\n  - Signature Validation: Signature is Invalid.\n  - Certificate Validation: Certificate issuer is unknown."
 );
 assert.equal(s.signatureCount,1);
 assert.equal(s.localCmsIntegrityValid,false);
 assert.equal(s.containsUnsignedIncrementalUpdates,true);
 assert.equal(s.certificatesTrustedByLocalValidator,false);
});
