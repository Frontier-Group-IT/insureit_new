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
assert.match(stage, /<OperationsClaimStageOneAttachments claimId=\{claimId\}/, "Editable stage one must render the controls.");
assert.match(stage, /!partnerReadOnlyJourney && !partnerManagedJourney && !partnerInternalStageOne/, "Partner read-only/managed screens must not gain Operations upload controls.");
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
assert.match(controls, /<section aria-label="Upload multiple claim documents" className="operations-multi-document-card min-w-0 h-full/, "Bulk uploader remains an independent responsive section.");
assert.match(controls, /<section aria-label="Incident voice note" className="min-w-0 min-h-\[64px\] h-full rounded-xl/, "Voice note remains an independent responsive section.");
assert.match(controls, /className="operations-multi-document-trigger flex min-h-\[42px\] w-full items-center/, "Document upload has a matching compact height without stretching file progress.");
assert.match(controls, /ref=\{bulkPicker\} type="file" multiple/, "Keep direct multi-file selection.");
assert.match(controls, /<input\b(?=[^>]*ref=\{audioPicker\})(?=[^>]*type="file")(?=[^>]*aria-label="Choose audio")(?=[^>]*disabled=\{busy\|\|recording\})(?=[^>]*accept="audio\/mp4,)[^>]*>/, "Keep separate accessible audio-file input disabled while recording or uploading.");

console.log("Operations Stage 1 internal/external upload and voice parity regression passed.");

const workspace = read("../components/spot-survey/spot-survey-workspace-v2.tsx");
assert.ok(page.includes("spotContent={<SpotSurveyWorkspace inlineStageOneAttachments"));
assert.ok(workspace.includes("allItems.filter(item=>item.key!==\"audio\").sort"));
assert.ok(workspace.includes("savedVoiceCount={audioItem?.documents.length ?? 0}"));
assert.ok(workspace.includes("allItems.every(item=>isItemVerified(item,verifications))"),"Preserve existing completion gate");
assert.ok(stage.lastIndexOf('form="spot-intimation-form"') > stage.indexOf('{!stageOneActivityBeforeSave && !stageThreeActivityInDocuments ? <div className="px-4 pb-3">{stageActivity}'), "Embedded Stage 1 activity appears before the final Save Details footer");
assert.ok(controls.includes("savedVoiceCount ?") && controls.includes("voiceGroup"));
const verificationGroup = read("../components/spot-survey/bulk-document-verification-group.tsx");
assert.ok(workspace.includes("voiceGroup={audioItem ? { item: audioItem, claim, verifications } : undefined}"), "Pass saved evidence to the single audio card.");
assert.match(controls, /\{voiceGroup \? \(\s*<BulkDocumentVerificationGroup \{\.\.\.voiceGroup\} hideUpload showAudioPlayer audioControls=\{\{ actions: voiceActions, footer: voiceFooter \}\} \/>\s*\) : \(\s*<section aria-label="Incident voice note"/, "Saved audio renders directly, not inside the empty-state section.");
assert.doesNotMatch(controls, /voiceContent/, "Remove the nested audio card slot.");
assert.match(verificationGroup, /const integratedAudio = item\.key === "audio" && showAudioPlayer && Boolean\(audioControls\)/, "Only the opted-in audio group receives integrated controls.");
assert.ok(verificationGroup.indexOf("integratedAudio ? audioControls?.actions : null") < verificationGroup.indexOf("allVerified && hasMultipleFiles ? ("), "Microphone and upload precede verification controls.");
assert.match(verificationGroup, /integratedAudio \? audioControls\?\.footer : null/, "Keep recording preview and status in the same saved audio card.");
assert.match(verificationGroup, /target\.closest\("button, a, input, label, select, textarea, audio"\)/, "Audio playback must not toggle the document group.");
assert.match(controls, /<Mic className="h-4 w-4" \/>.*\n.*\{!savedVoiceCount \? <label title="Choose audio"/, "Microphone precedes the upload control when no audio is saved.");
assert.match(controls, /\{!savedVoiceCount \? <label title="Choose audio"[\s\S]*?<\/label> : null\}/, "Hide header audio picker after a saved voice note exists.");
assert.match(verificationGroup, /<RequestCustomerDocumentReuploadButton claimId=\{claim.id\} documentId=\{document.id\}/, "Retain the saved file red re-upload request action.");

assert.match(verificationGroup, /<audio controls preload="metadata" src=\{document\.signedUrl\}/, "Saved voice notes load duration metadata without autoplay");
assert.match(verificationGroup, /audio\.duration === Infinity && audio\.paused/, "Handle recorded WebM without finite duration metadata");
assert.match(verificationGroup, /if \(audio\.paused\) audio\.currentTime = 0/, "Restore initial position when duration becomes known");

assert.doesNotMatch(verificationGroup, /const inlineAudio|\{inlineAudio \?/, "Saved Operations Audio must not place its player in the header");
assert.ok(verificationGroup.includes('{documentRows}') && verificationGroup.indexOf('{documentRows}') > verificationGroup.indexOf('integratedAudio ? audioControls?.actions : null'), "Keep file rows after verification controls are defined");
assert.match(verificationGroup, /const compactSavedAudio = integratedAudio && hasSingleFile/, "Only a single saved Operations audio file loses the outer card");
assert.match(verificationGroup, /if \(compactSavedAudio\) return <div className="min-w-0 h-full" aria-label="Audio">\{documentRows\}\{audioControls\?\.footer\}<\/div>/, "Render single saved audio without a surrounding card or header");
assert.match(verificationGroup, /trailingActions=\{compactSavedAudio \? verificationControls : undefined\}/, "Move recording and verification actions into the saved row");
assert.ok(verificationGroup.indexOf("{trailingActions}") > verificationGroup.indexOf('actionLabel="Replace" iconOnly'), "Append audio actions after existing file controls");
assert.ok(verificationGroup.indexOf("{trailingActions}") < verificationGroup.indexOf("<audio controls"), "Keep player beneath the file controls");
assert.equal(verificationGroup.split('{documentRows}').length - 1, 2, "Mutually exclusive compact and regular render paths");
assert.ok(workspace.includes('inlineStageOneAttachments ? "" : "mx-auto max-w-[1440px]"'), "Only Operations embedded document verification uses full width");
assert.match(workspace, /grid gap-3 sm:grid-cols-2 lg:grid-cols-3/, "Keep three equal desktop category columns");
assert.match(verificationGroup, /unoptimized=\{directArtwork\}/, "Operations artwork bypasses image optimizer");
assert.match(verificationGroup, /onError=\{directArtwork \? \(\) => setFailedImage\(image\)/, "Operations artwork has an accessible glyph fallback");
const savedVoice = read("../components/customer-portal/customer-claim-saved-voice-notes.tsx");
assert.ok(customerVoice.includes('const inlineSavedVoice = pairedLayout && hasSavedVoice'), "Paired read-only and editable voice cards use inline saved audio");
assert.ok(customerVoice.includes('{inlineSavedVoice ? savedVoiceNotes : null}') && customerVoice.includes('{!inlineSavedVoice ? savedVoiceNotes : null}'), "Render uploaded voice notes only once");
assert.ok(savedVoice.includes('min-w-0 flex-[1_1_240px] space-y-1') && savedVoice.includes('preload="metadata"'), "Compact saved audio wraps when necessary and loads duration");
assert.ok(customerMultiple.includes('h-full min-h-[64px] p-2'), "Paired multi-document card has compact minimum height");

assert.doesNotMatch(savedVoice, /<p[^>]*title=\{file\.file_name/, "Saved customer audio must not display filename above player");
assert.match(savedVoice, /aria-label=\{file\.file_name \|\| "Uploaded voice note"\}/, "Retain accessible audio identity");

// Operations category headings: title precedes count, no visible expansion glyph.
const stage3Category = read("../components/final-documents/stage3-document-verification-group.tsx");
assert.match(verificationGroup, /\{item\.title\}\{!operationsArtwork && !integratedAudio \? \(isExpanded \? " −" : " \+"\) : null\}<\/button>\s*\{operationsArtwork \|\| integratedAudio \? <span[^>]*>\{item\.documents\.length\}/, "Operations Stage 1 name precedes count, legacy non-Operations controls unchanged");
assert.match(stage3Category, /<span[^>]*>\{item\.title\}<\/span>\s*<span[^>]*>\{item\.documents\.length\}/, "Stage 3 name precedes count");
for (const category of [verificationGroup, stage3Category]) {
  assert.match(category, /aria-expanded=\{isExpanded\}/);
  assert.match(category, /toggleExpanded\(\)/);
  assert.match(category, /actionLabel="Upload" iconOnly/);
}
