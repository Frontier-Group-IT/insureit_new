import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (path) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");
const stage1 = read("../components/spot-survey/bulk-document-verification-group.tsx");
const stage3 = read("../components/final-documents/stage3-document-verification-group.tsx");
const stage3Workspace = read("../components/final-documents/final-documents-workspace-v2.tsx");
const billUpload = read("../components/claims/external-claim-bill-upload.tsx");
const verificationButton = read("../components/spot-survey/verification-action-button.tsx");
const requestButton = read("../components/spot-survey/request-customer-document-reupload-button.tsx");
const server = read("../app/claims/[id]/spot-survey-actions.ts");
const operations = read("../app/claims/[id]/page.tsx");

assert.match(stage1, /<RequestCustomerDocumentReuploadButton claimId=\{claim\.id\} documentId=\{document\.id\} fileName=\{document\.file_name\}/, "Stage 1 must offer exact-file customer re-upload for both internal and external claims.");
assert.match(stage3, /<RequestCustomerDocumentReuploadButton claimId=\{claim\.id\} documentId=\{document\.id\} fileName=\{document\.file_name\}/, "Stage 3 must retain its existing exact-document customer re-upload action.");
assert.match(billUpload, /mode === "operations" && !readonly \? <RequestCustomerDocumentReuploadButton claimId=\{claimId\} documentId=\{file\.id\}/, "Operations Billing must provide exact-file customer re-upload without exposing the action in customer mode.");
for (const source of [stage1, stage3]) {
  assert.match(source, /document\.verification_status !== "rejected" && \(document\.verification_status === "verified" \|\| Boolean\(verification\?\.is_valid\)\)/, "An explicitly rejected document must not remain visually verified from historical verification.");
}
assert.doesNotMatch(stage3, /<VerificationActionButton[^\n]*variant="icon"/, "Stage 3 must not render the redundant blue document-check icon in file rows.");
assert.match(stage3, /documentIds=\{selectedDocumentIds\}/, "Pending Stage 3 documents must retain category-level verification through selected file IDs.");
assert.doesNotMatch(stage1, /variant="icon"/, "Stage 1 file rows must not show the blue document-check reverify icon.");
assert.match(verificationButton, /<FileCheck2/, "The shared icon implementation remains available to other consumers.");
assert.doesNotMatch(verificationButton, /<RefreshCw/, "Circular refresh icon is reserved for customer re-upload.");
assert.match(requestButton, /createPortal\(/, "The request dialog must escape document-card stacking contexts.");
assert.match(requestButton, /document\.body/, "The request dialog must be attached to document.body.");
assert.match(requestButton, /requestSpotSurveyDocumentReupload\(formData\)/, "The re-upload dialog must submit the existing authorized server action.");
assert.match(server, /data\.claim_service_mode === "self_managed" && access\.isPartner/, "All self-managed document requests must remain restricted to authorized Operations, never Partners.");
assert.match(server, /\.eq\("id", documentId\)\.eq\("claim_id", claimId\)/, "Document re-upload must be claim-scoped.");
assert.match(server, /event_type: "claim_document_reuploaded"/, "Re-upload requests must retain Customer activity notification behavior.");
assert.match(stage3Workspace, /document\.verification_status !== "rejected" && \(document\.verification_status === "verified" \|\| Boolean\(verification\?\.is_valid\)\)/, "Stage 3 header counts must respect rejected document status.");
assert.match(operations, /<SpotSurveyWorkspace/, "Operations Stage 1 must remain shared for internal and external claims.");
assert.match(operations, /<FinalDocumentsWorkspaceV2/, "Operations Stage 3 must remain shared for internal and external claims.");
console.log("Operations Stage 1/3 and Billing upload re-upload regressions passed.");

for (const source of [stage1, stage3]) {
  assert.match(source, /Re-upload Requested/, "Rejected document categories visibly identify the re-upload request");
  assert.doesNotMatch(source, /Invalid document · Awaiting re-upload/, "Remove redundant invalid document label");
  assert.match(source, /isReuploadRejected\(document\) && reasonOpen \? <div/, "Reason panel and divider only render when expanded");
  assert.match(source, /document\.rejection_reason \|\|/, "Persisted rejection reason is visible");
  assert.match(source, /rejectedFileCount > 0 && selectableIds\.length === 0 \? null/, "No category Verify action for rejected-only files");
  assert.match(source, /rejectedCount=\{rejectedFileCount\}/, "Collapsed cards separately count rejected files");
}
assert.match(billUpload, /!isReuploadRejected\(file\)/, "Rejected workshop bills cannot be verified from the UI");
const spotWorkspace = read("../components/spot-survey/spot-survey-workspace-v2.tsx");
assert.match(spotWorkspace, /document\.verification_status !== "rejected" &&/, "Stage 1 verified count excludes rejected files even with historic successful verification");
assert.match(spotWorkspace, /Re-upload Pending/, "Stage 1 displays the pending re-upload counter");
assert.match(stage3Workspace, /Re-upload Pending/, "Stage 3 displays the pending re-upload counter");

for (const source of [stage1, stage3, billUpload]) {
  assert.match(source, /aria-expanded=\{(?:reasonOpen|openReasons\.has\(file\.id\))\}/, "Reason disclosure must expose accessible expansion state");
  assert.match(source, /<ChevronDown aria-hidden="true"/, "Reason toggle is icon only");
  assert.doesNotMatch(source, /<summary[^>]*>[^<]*View reason/, "No separate View reason label");
}
assert.match(stage1, /useState\(false\);\s*\n  const \[deletePending/, "Stage 1 reason defaults closed");
assert.match(stage3, /useState\(false\);\s*\n  const \[deletePending/, "Stage 3 reason defaults closed");

// An audit-proven replacement removes only the old document from live counts.
const activeStatus = read("../lib/operations-document-reupload-status.ts");
assert.match(activeStatus, /!document\\.superseded_by_document_id/);
assert.match(spotWorkspace, /buildDocumentItems\\(activeClaimDocuments\\(currentDocuments\\)\\)/);
assert.match(server, /!document\\.superseded_by_document_id && matchesRequiredDocument/);
assert.match(server, /Historical replaced documents cannot be verified/);
assert.match(stage3Workspace, /activeClaimDocuments\\(documents\\)\\.filter/);
console.log("Historical replaced file excluded from live counts without deleting audit records.");
