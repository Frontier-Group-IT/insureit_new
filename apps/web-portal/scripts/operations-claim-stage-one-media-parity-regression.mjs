import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (path) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), "utf8");
const stage = read("../components/claim-manager/operations-claim-stages.tsx");
const controls = read("../components/claim-manager/operations-claim-stage-one-attachments.tsx");
const operations = read("../app/claims/[id]/claim-document-upload-actions.ts");
const customerMultiple = read("../components/customer-portal/customer-claim-multiple-upload.tsx");
const customerVoice = read("../components/customer-portal/customer-claim-voice-recorder.tsx");
const page = read("../app/claims/[id]/page.tsx");
const readOnly = read("../components/claims/assistance-intake-panel.tsx");

assert.match(stage, /selected\.key === "spot_intimation"/, "Features belong to Stage 1.");
assert.match(page, /attachmentActions=\{\(voiceVerification\) => <OperationsClaimStageOneAttachments claimId=\{claim\.id\} voiceVerification=\{voiceVerification\}/, "Operations Stage 1 attachments must live inside Document Verification.");
assert.doesNotMatch(stage, /<OperationsClaimStageOneAttachments/, "Stage navigation must not render upload controls outside Document Verification.");
assert.doesNotMatch(page, /if \(claim\.claim_service_mode === "self_managed" && claim\.policy_service_source !== "external"\)/, "All self-managed claims must use the Operations editable route.");
assert.match(page, /unrestrictedStageEditing=\{isExternalOperationsClaim\}/, "Operations must edit self-managed external claims.");
assert.doesNotMatch(readOnly, /OperationsClaimStageOneAttachments/, "Read-only external viewer must never contain uploading actions.");

for (const label of ["Upload multiple documents", "Incident Voice Note", "Record Voice", "Choose audio", "Upload voice note"]) {
  assert.ok(controls.includes(label), `Missing customer-parity control: ${label}`);
}
assert.match(customerMultiple, /Upload multiple documents/, "Customer multi-upload reference must remain available.");
assert.match(customerVoice, /Record Voice/, "Customer voice recorder reference must remain available.");
assert.match(controls, /files\.length > \(voice \? 1 : 10\)/, "Uploads must be limited to ten documents, or one voice note.");
assert.match(controls, /prepareSpotSurveyMediaUpload/, "Videos must continue through the existing signed, validated spot-media endpoint.");
assert.match(controls, /prepareClaimDocumentUpload/, "Documents and audio must use the existing authorization-aware signed upload endpoint.");
assert.match(controls, /finalizeClaimDocumentUpload/, "Successful documents must be registered to the claim.");
assert.match(controls, /finalizeSpotSurveyMediaUpload/, "Successful videos must be registered to the claim.");
assert.match(controls, /cancelClaimDocumentUploads/, "Incomplete storage uploads must be recoverable.");
assert.match(controls, /navigator\.mediaDevices\.getUserMedia/, "Voice recording requires explicit microphone permission.");
assert.match(controls, /stream\.getTracks\(\)\.forEach/, "Microphone resources must be released.");
assert.match(operations, /requireClaimWorkflowAccess\(claimId/, "Claim upload actions must preserve workflow authorization.");
assert.match(operations, /data\.claim_service_mode === "self_managed" && access\.isPartner/, "Self-managed media uploads must remain Operations-only.");
assert.match(operations, /expectedAudio = documentType === "Incident Voice Note"/, "Only the intended document category can upload audio.");
assert.match(operations, /allowedAudioTypes = \["audio\/mp4", "audio\/x-m4a", "audio\/m4a", "audio\/webm", "audio\/ogg"\]/, "Audio must be format-validated.");
assert.match(operations, /file\.size > maxDocumentSizeBytes/, "Voice uploads must obey the five megabyte server limit.");
assert.match(controls, /router\.refresh\(\)/, "Successful uploads must refresh claim evidence.");

// The Operations document picker must upload immediately without a second confirmation.
assert.match(controls, /submitFiles\(files, false\);/, "Selecting documents must start uploading directly.");
assert.doesNotMatch(controls, />Upload Selected Files</, "Remove redundant second upload confirmation.");
assert.match(controls, /uploadLock\.current = true/, "Lock submissions synchronously to avoid duplicate batches.");
assert.match(controls, /if \(!files\.length \|\| uploadLock\.current\) return/, "An in-flight upload cannot be restarted.");
assert.match(controls, /files\.length > \(voice \? 1 : 10\)/, "Ten-file limit must still be enforced.");
assert.match(controls, /const problem = checkFile\(file, voice\)/, "Each selected file must be validated before upload.");
assert.match(controls, /setBulkProgress\(\{ done: 0, total: files\.length \}\)/, "Track upload progress for every chosen batch.");
assert.match(controls, /setBulkProgress\(prev => \(\{ \.\.\.prev, done: prev\.done \+ 1 \}\)\)/, "Progress must advance per file.");
assert.match(controls, /setSelectedBulk\(failed\)/, "Only failed files are retained after upload.");
assert.match(controls, /Retry failed files/, "Allow retry only when files failed.");
assert.match(controls, /submitFiles\(selectedBulk, false\)/, "Retry uses only the saved failed files.");
assert.match(controls, /setSelectedBulk\(files\)/, "Show selected files while uploading.");
assert.match(controls, /setBulkUploading\(false\)/, "Restore picker after upload completes.");
assert.match(controls, /window\.setTimeout\(\(\) => setBulkMessage\(null\), 3000\)/, "Success notice disappears after three seconds.");
assert.match(controls, /if \(voice\) setAudioFile\(null\)/, "Voice-note behavior remains intact.");

// Document upload and incident voice recording share one desktop row without merging their actions.
assert.match(controls, /className="mt-3 grid min-w-0 grid-cols-1 items-stretch gap-3 lg:grid-cols-2"/, "Bulk upload and voice note are side by side on desktop, stacked on mobile.");
assert.match(controls, /<section aria-label="Upload multiple claim documents" className="min-w-0 h-full">/, "Bulk uploader remains an independent responsive section.");
assert.match(controls, /<section aria-label="Incident voice note" className="min-w-0 min-h-\[104px\] h-full rounded-xl/, "Voice note remains an independent responsive section.");
assert.match(controls, /className="flex min-h-\[104px\] w-full items-center/, "Document upload has a matching compact height without stretching file progress.");
assert.match(controls, /ref=\{bulkPicker\} type="file" multiple/, "Keep direct multi-file selection.");
assert.match(controls, /ref=\{audioPicker\} type="file"/, "Keep separate audio-file input.");

console.log("Operations Stage 1 internal/external upload and voice parity regression passed.");

const spotWorkspace = read("../components/spot-survey/spot-survey-workspace-v2.tsx");
const finalWorkspace = read("../components/final-documents/final-documents-workspace-v2.tsx");
const customerEvidence = read("../components/customer-portal/customer-claim-evidence-workspace.tsx");
const customerGroups = read("../components/customer-portal/customer-claim-document-groups.tsx");
assert.match(spotWorkspace, /sortedItems = items\.filter\(\(item\) => item\.key !== "audio"\)\.sort/, "Operations Stage 1 uploaded categories precede empty ones and Audio stays outside the top grid.");
assert.match(spotWorkspace, /attachmentActions\(audioItem\?\.documents\.length/, "Operations Stage 1 voice verification remains inside the lower voice panel.");
assert.match(controls, /voiceVerification \? <div/, "Previously uploaded voice files have their own verifier without an eighth top card.");
assert.match(controls, /mode === "final" \? "Other Document"/, "Operations Stage 3 bulk documents retain the Other Document category.");
assert.match(finalWorkspace, /<OperationsClaimStageOneAttachments claimId=\{claimId\} mode="final"/, "Operations Stage 3 uses both lower panels inside Document Verification.");
assert.match(finalWorkspace, /visibleRows = rows\.filter\(.*\.sort/, "Stage 3 uploaded categories appear before empty categories within tabs.");
assert.match(customerEvidence, /orderedDefinitions = definitions\.filter/, "Customer Stage 1 sorts uploaded documents first.");
assert.match(customerEvidence, />Document Verification<\/h2>/, "Customer Stage 1 uses the shared verification section heading.");
assert.match(customerGroups, /orderedTypes = \[\.\.\.groups\[active\]\.types\]\.sort/, "Customer Stage 3 sorts uploaded documents first within tabs.");
assert.match(customerGroups, /<CustomerClaimMultipleUpload claimId=\{claimId\}/, "Customer Stage 3 multiple uploads remain inside Document Verification.");
assert.match(customerGroups, /<CustomerClaimVoiceRecorder claimId=\{claimId\}/, "Customer Stage 3 voice note remains inside Document Verification.");
assert.match(customerVoice, /hasSavedVoiceNotes \? "Audio" : "Incident Voice Note"/, "Uploaded customer voice notes switch to Audio layout.");
assert.match(customerVoice, /hasSavedVoiceNotes \? "Re-record voice" : "Record Voice"/, "An uploaded voice note provides a microphone re-record action.");
assert.match(customerVoice, /name="stage" value=\{stage\}/, "Stage-specific customer voice upload retains the submitted stage.");
