/**
 * Agent C read-only review for Agent B's INACTIVE n8n original-PDF branch.
 * This module has NO network, filesystem, transaction or workflow effects.
 * Never emit raw source text, policyholder details, source hashes or private
 * Storage paths in an n8n shared execution summary.
 */
import {parseAgentCCanonicalSourcePages} from "./agent-c-five-layout-native-source.mjs";
import {assessAgentCParsedOriginal} from "./agent-c-source-candidate.mjs";

const VALID_IDS=new Set([
 "PIR-261202-41FF80","PIR-261202-9A7F7D",
 "PIR-261202-26A988","PIR-261202-D95E82","PIR-261202-C18AE5"
]);
const amountSafe=p=>Boolean(p&&[
 p.netPaise,p.taxPaise,p.stampPaise,p.roundingPaise,p.grossPaise
].every(Number.isSafeInteger)&&
 p.netPaise+p.taxPaise+p.stampPaise+p.roundingPaise===p.grossPaise);
export function previewAgentCInactiveOriginal(input){
 const id=String(input?.intakeNumber??"");
 const verifiedPageArray=Array.isArray(input?.pages)&&input.pages.length>0&&input.pages.every(p=>typeof p==='string'&&p.length>0);
 // B's existing inactive Extract From File node uses joinPages:true. Allow a
 // text-only smoke check, but NEVER treat its synthetic page 1 as provenance.
 const joinedTextSmoke=!verifiedPageArray&&typeof input?.text==='string'&&input.text.length>0;
 const pages=verifiedPageArray?input.pages:joinedTextSmoke?[input.text]:input?.pages;
 if(!VALID_IDS.has(id))return {
  intakeNumber:null,ok:false,reason:"not_agent_c_intake",
  autoBookAllowed:false,canonicalBookingTestAllowed:false
 };
 const parsed=Array.isArray(pages)&&pages.length&&pages.every(x=>typeof x==="string"&&x.length)
  ?parseAgentCCanonicalSourcePages(pages):null;
 const proof=parsed?.ok&&verifiedPageArray?assessAgentCParsedOriginal(id,{
  pages,sourceVerified:input.sourceVerified,
  currentDocumentMatched:input.currentDocumentMatched,
  signatureBytesVerified:input.signatureBytesVerified,
  currentPdfSha256:input.currentPdfSha256,
  documentId:input.documentId,
  fingerprint:input.fingerprint,
  businessLine:parsed.businessLine
 }):{eligible:false,reason:joinedTextSmoke?'individual_pdf_pages_required_for_source_admission':(parsed?.reason??'source_pages_missing')};
 const sourceIssues=Array.isArray(parsed?.extractionIssues)
  ?parsed.extractionIssues:[];
 const marine=id==="PIR-261202-26A988";
 return {
  intakeNumber:id,layout:parsed?.layout??null,
  sourceTextChecksPassed:parsed?.ok===true,
  sourceFieldEvidenceCount:verifiedPageArray?
    Object.keys(parsed?.sourceEvidence??{}).length+
    Object.keys(parsed?.baselineFieldEvidence??{}).length:0,
  pageLevelProvenanceAvailable:verifiedPageArray,
  joinedTextSmokeOnly:joinedTextSmoke,
  sourceRiskFields:Object.keys(parsed?.sourceRisk??{}).filter(k=>parsed.sourceRisk[k]!==null),
  sourceRiskMissingFields:Object.keys(parsed?.sourceRisk??{}).filter(k=>parsed.sourceRisk[k]===null),
  pagesSupplied:verifiedPageArray?pages.length:0,
  premiumArithmeticMatches:amountSafe(parsed?.premium),
  sourceAccountingIssues:sourceIssues,
  sourceAdmissionPassed:proof.eligible===true,
  sourceAdmissionReason:proof.reason??null,
  canonicalCandidateEligible:!marine&&proof.canonicalHandoffEligible===true,
  bookingDisposition:marine?"manual_review_only":
    "requires_separate_canonical_authorization",
  // Never authorize any policy write from this isolated output.
  autoBookAllowed:false,canonicalBookingTestAllowed:false,
  noProductionWrites:true,noExternalCalls:true
 };
}
