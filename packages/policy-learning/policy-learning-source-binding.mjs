import {createHash} from "node:crypto";

/**
 * Bind a native parser response to the EXACT current document bytes and
 * authoritative server-side IDs. This is source identity verification, NOT
 * a PDF cryptographic signature verifier, semantic parser validator or booking
 * preflight. The caller must separately perform these and the existing n8n
 * insurer-specific validation contract.
 */
const HASH=/^[a-f0-9]{64}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PARSER_ID=/^[a-z][a-z0-9_]{3,119}$/;
const MAX_PDF_BYTES=25*1024*1024;
const invalid=reason=>Object.freeze({
  status:"review",reason,bookingAllowed:false,writeAllowed:false
});
const sha256=bytes=>createHash("sha256").update(bytes).digest("hex");

export function bindCurrentNativePdfSource({
 pdfBytes,currentDocumentId,currentDocumentSha256,currentDocumentRevision,
 n8nResponse,trustedValidation
}) {
  if(!Buffer.isBuffer(pdfBytes) || pdfBytes.length<9 ||
    pdfBytes.length>MAX_PDF_BYTES ||
    pdfBytes.subarray(0,5).toString("ascii")!=="%PDF-") {
    return invalid("pdf_bytes_unavailable_or_invalid");
  }
  if(!UUID.test(currentDocumentId??"") ||
    !HASH.test(currentDocumentSha256??"") ||
    !Number.isSafeInteger(currentDocumentRevision) ||
    currentDocumentRevision<1)
    return invalid("invalid_current_document_attestation");
  if(sha256(pdfBytes)!==currentDocumentSha256)
    return invalid("current_document_sha256_mismatch");
  if(!n8nResponse || typeof n8nResponse!=="object" ||
    n8nResponse.document_id!==currentDocumentId ||
    n8nResponse.contract_version!=="1" ||
    !PARSER_ID.test(n8nResponse.parser_id??"") ||
    typeof n8nResponse.parser_version!=="string" ||
    n8nResponse.parser_version.length<1 ||
    n8nResponse.parser_version.length>80)
    return invalid("parser_response_document_or_contract_mismatch");
  if(!trustedValidation || trustedValidation.validated!==true ||
    trustedValidation.currentDocumentId!==currentDocumentId ||
    trustedValidation.documentSha256!==currentDocumentSha256 ||
    trustedValidation.currentDocumentRevision!==currentDocumentRevision ||
    trustedValidation.parserId!==n8nResponse.parser_id ||
    trustedValidation.parserVersion!==n8nResponse.parser_version ||
    trustedValidation.fieldEvidenceVerified!==true ||
    trustedValidation.sourceIdentityVerified!==true)
    return invalid("existing_source_validator_not_correlated");
  // No OCR fields, PDF bytes, identifiers or source URL are emitted. A safe
  // downstream caller must never infer booking rights from this result.
  return Object.freeze({
    status:"document_and_parser_source_bound",
    verifiedBy:"correlated_existing_server_validator",
    parserFamily:n8nResponse.parser_id,
    parserVersion:n8nResponse.parser_version,
    revision:currentDocumentRevision,
    documentFingerprintVerified:true,
    sourceIdentityVerified:true,
    bookingAllowed:false,writeAllowed:false
  });
}
