import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {bindCurrentNativePdfSource as bind} from "./policy-learning-source-binding.mjs";
const pdfBytes=Buffer.from("%PDF-1.4\nSynthetic fake document for identity binding tests\n%%EOF","utf8");
const sha=createHash("sha256").update(pdfBytes).digest("hex");
const documentId="b4c8a6a8-6aa1-4d24-9d71-fd3ecfbe89ab";
const n8nResponse={
 contract_version:"1",document_id:documentId,parser_id:"magma_private_car_package_native_pdf",
 parser_version:"source-candidate-1",fields:[{key:"insured_name",value:"PRIVATE NAME"}]
};
const trustedValidation={
 validated:true,currentDocumentId:documentId,documentSha256:sha,
 currentDocumentRevision:3,parserId:n8nResponse.parser_id,
 parserVersion:n8nResponse.parser_version,
 fieldEvidenceVerified:true,sourceIdentityVerified:true
};
const base={pdfBytes,currentDocumentId:documentId,currentDocumentSha256:sha,
 currentDocumentRevision:3,n8nResponse,trustedValidation};
const success=bind(base);
assert.equal(success.status,"document_and_parser_source_bound");
assert.equal(success.documentFingerprintVerified,true);
assert.equal(success.bookingAllowed,false);
assert.equal(success.writeAllowed,false);
for(const secret of ["PRIVATE NAME",documentId,sha])
  assert.equal(JSON.stringify(success).includes(secret),false);
const denied=(patch,reason)=>assert.equal(bind({...base,...patch}).reason,reason);
denied({pdfBytes:Buffer.from("%PDF-1.4\nTAMPERED")}, "current_document_sha256_mismatch");
denied({pdfBytes:Buffer.from("not a pdf")}, "pdf_bytes_unavailable_or_invalid");
denied({currentDocumentRevision:2},"existing_source_validator_not_correlated");
denied({n8nResponse:{...n8nResponse,document_id:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"}},"parser_response_document_or_contract_mismatch");
denied({n8nResponse:{...n8nResponse,parser_version:"silent-upgrade"}},"existing_source_validator_not_correlated");
denied({trustedValidation:{...trustedValidation,fieldEvidenceVerified:false}},"existing_source_validator_not_correlated");
denied({trustedValidation:{...trustedValidation,sourceIdentityVerified:false}},"existing_source_validator_not_correlated");
denied({trustedValidation:{...trustedValidation,documentSha256:"f".repeat(64)}},"existing_source_validator_not_correlated");
denied({currentDocumentSha256:"f".repeat(64)},"current_document_sha256_mismatch");
assert.equal(bind({...base,pdfBytes:Buffer.alloc(25*1024*1024+1)}).status,"review");
console.log("native-PDF byte fingerprint/source validation binding: PASS");
