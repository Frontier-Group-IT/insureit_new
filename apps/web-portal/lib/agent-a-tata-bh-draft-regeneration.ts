import { createHash } from "node:crypto";
import { buildPolicyOcrOnboardingUpdate, type OcrOperationalState, type OcrImportField } from "./policy-ocr-onboarding-apply";
import { isValidVehicleRegistrationNumber } from "./vehicle-registration";

/**
 * A pure, nonpersisting exact-Tata draft regeneration using the existing BH
 * mapper. Caller must obtain sourcePdfBytes from the CURRENT, server-verified
 * private document and require the existing Tata signature/receipt verifier.
 * No server action, Storage, n8n, database or booking call occurs here.
 */
type TataDraft = OcrOperationalState & {
  registrationMode: "registered" | "unregistered";
  issuanceDate: string;
};
type SourceProof = {
  intakeNumber: "PIR-261201-8D0360";
  currentDocumentId: string;
  queuedDocumentId: string;
  currentFingerprint: string;
  queuedFingerprint: string;
  expectedSha256: string;
  originalPdfBytes: Uint8Array;
  signedIssuanceVerified: boolean;
  verifiedIssuanceDate: string;
  parserId: string;
  checksPassed: number;
  warnings: readonly string[];
  fields: readonly OcrImportField[];
};
type Failure = { ok:false; reason:string };
type Success = { ok:true; next:TataDraft; sourceSha256:string };

export function proposeTataBhDraftRegeneration(original:TataDraft, proof:SourceProof): Failure|Success {
  const fail=(reason:string):Failure=>({ok:false,reason});
  if(proof.intakeNumber!=="PIR-261201-8D0360"||
     !proof.currentDocumentId||proof.currentDocumentId!==proof.queuedDocumentId||
     !/^[a-f0-9]{64}$/.test(proof.currentFingerprint)||
     proof.currentFingerprint!==proof.queuedFingerprint)
    return fail("source_revision_mismatch");
  if(!proof.originalPdfBytes?.byteLength) return fail("missing_original_pdf");
  const sourceSha256=createHash("sha256").update(proof.originalPdfBytes).digest("hex");
  if(sourceSha256!==proof.expectedSha256) return fail("source_pdf_sha256_mismatch");
  if(!proof.signedIssuanceVerified||proof.verifiedIssuanceDate!==original.issuanceDate)
    return fail("verified_issuance_date_mismatch");
  if(proof.parserId!=="tata_aig_private_car_saod_n8n_native_pdf"||
     proof.checksPassed!==18||proof.warnings.length)
    return fail("tata_verified_parser_failed");
  if(original.registrationMode!=="registered"||original.registrationNo.trim())
    return fail("not_stale_registered_draft");
  const statuses=proof.fields.filter(f=>f.key==="vehicle_registration_status");
  const plates=proof.fields.filter(f=>f.key==="vehicle_registration_number");
  if(statuses.length!==1||statuses[0].value!=="registered"||plates.length!==1)
    return fail("registration_source_ambiguous");
  // The two source fields are the ONLY fields passed to the existing mapper.
  const mapped=buildPolicyOcrOnboardingUpdate({
    mode:"create",registrationMode:"registered",rcVerified:false,
    current:{...original},manufacturers:[],insurers:[],
    fields:[statuses[0],plates[0]],sourceParserId:proof.parserId,
    sourceChecksPassed:proof.checksPassed,sourceWarnings:proof.warnings,
  });
  const plate=mapped.next.registrationNo;
  if(!plate||!isValidVehicleRegistrationNumber(plate)||!/^\d{2}BH(?!0000)\d{4}[A-HJ-NP-Z]{1,2}$/.test(plate))
    return fail("invalid_verified_bh_registration");
  return {ok:true,sourceSha256,next:{...original,registrationNo:plate}};
}
