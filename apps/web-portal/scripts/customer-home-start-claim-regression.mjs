import fs from "node:fs";
import assert from "node:assert/strict";
const home=fs.readFileSync("app/customer/(protected)/home/page.tsx","utf8");
assert.match(home, /pathname: "\/customer\/start-claim", query: accountQuery/);
assert.match(home, /Start New Claim/);
assert.doesNotMatch(home, /Track Existing Claims/);
assert.match(home, /pathname:"\/customer\/claims",query:accountQuery/);
assert.doesNotMatch(home, /openClaims\.length \? "\/customer\/claims" : "\/customer\/start-claim"/);
assert.match(home, /resolveCustomerWebScope\(params\.account\)/);
assert.match(home, /loadCustomerClaimListContext\(account\.id\)/);
console.log("Customer Home permanent Start Claim regression passed.");

const selector=fs.readFileSync("components/customer-portal/customer-start-claim-selector.tsx","utf8");
const claimAction=fs.readFileSync("app/customer/(protected)/start-claim/actions.ts","utf8");
assert.match(selector,/confirmationGrantedRef\.current = true/,"Confirmation must grant form submission independently of React render state");
assert.match(selector,/claimFormRef\.current\?\.requestSubmit\(\)/,"Confirmation must submit the selected vehicle form");
assert.match(selector,/if \(!hasActivePolicy\) \{ setPolicyDialogOpen\(true\); return; \}/,"No-policy claims must preserve the active-policy warning");
assert.match(selector,/disabled=\{confirming\}/,"Confirmation must block repeat clicks");
assert.match(selector,/Preparing claim\.\.\./,"Show a loading state during submission");
assert.match(claimAction,/\.eq\("vehicle_id", vehicleId\)\.is\("policy_id", null\)\.is\("external_policy_id", null\)/,"No-policy draft recovery must remain scoped to vehicle and policy-free drafts");
assert.match(claimAction,/policy_id: policy\?\.id \?\? null/,"No-policy draft creation must use a null policy");
console.log("Customer no-policy Continue claim submission contract passed.");

assert.match(selector,/useActionState\(prepareCustomerClaim/,"Claim server errors must return to the start-claim form");
assert.match(selector,/role="alert"/,"Claim errors must be visible inline");
assert.match(claimAction,/error\?\.code === "23514"/,"Policyless database constraint errors should be reported clearly");
assert.match(claimAction,/console\.error\("Customer claim draft creation failed"/,"Database failures must be logged server-side");

const startClaimPage=fs.readFileSync("app/customer/(protected)/start-claim/page.tsx","utf8");
assert.match(startClaimPage,/vehicle_id: claim\.vehicle_id/,"Selected-vehicle draft detection must include vehicle ID");
assert.match(selector, /claim\.vehicle_id === vehicleId && !claim\.policy_id &&/, "Policy-free existing claims remain discoverable");
assert.match(selector, /historicalExternalPolicy && claim\.external_policy_id === historicalExternalPolicy\.id/, "Historical external drafts resume instead of creating duplicate claims");
assert.match(selector,/existingClaim\.current_status === "Draft" \? "\/customer\/spot-intimation"/,"Existing drafts should resume at Spot Intimation");
assert.match(claimAction,/existingClaimResult\(active\.id, active\.current_status, account\.id\)/,"Server must resume drafts through scoped result");
assert.match(claimAction,/recoveryCode: recoveryError\?\.code/,"Log the actual recovery failure code");
console.log("Policy-free claim draft resume and recovery diagnostics regression passed.");

const claimLogo=fs.readFileSync("components/customer-portal/customer-claim-logo.tsx","utf8");
const spotPage=fs.readFileSync("app/customer/(protected)/spot-intimation/page.tsx","utf8");
assert.match(claimLogo,/getVehicleBrandLogo\(value\)/,"Customer header vehicle mark must use managed manufacturer resolver");
assert.match(claimLogo,/getInsurerLogo\(value\)/,"Customer header insurer mark must use managed insurer resolver");
assert.match(claimLogo,/kind === "insurer"[\s\S]*<Shield/,"Missing insurer must show a neutral icon");
assert.match(spotPage, /<CustomerClaimStageStrip/, "Claim Journey remains present");
console.log("Spot Intimation managed logo resolution regression passed.");

const spotLayout=fs.readFileSync("app/customer/(protected)/spot-intimation/page.tsx","utf8");
const voiceRecorder=fs.readFileSync("components/customer-portal/customer-claim-voice-recorder.tsx","utf8");
const claimUpload=fs.readFileSync("app/customer/(protected)/claims/[id]/stage/[stage]/upload-action.ts","utf8");
assert.match(spotLayout,/<CustomerClaimStageStrip/,"Spot Intimation must display nine-stage progress");
assert.match(spotLayout,/<CustomerClaimEvidenceWorkspace/,"Spot Intimation must offer existing authenticated documents");
assert.match(spotLayout,/<CustomerClaimVoiceRecorder/,"Spot Intimation must offer browser voice recording");
assert.match(spotLayout,/\/stage\/spot_status\?account=/,"Spot Intimation should continue to stage 2");
assert.match(voiceRecorder,/MediaRecorder/,"Voice note recording must use supported browser recording");
assert.match(voiceRecorder,/uploadCustomerClaimDocument/,"Voice note must use existing authorized upload action");
assert.doesNotMatch(claimUpload,/redirect\(/,"Evidence uploads must not navigate away or reset unsaved stage form values");
assert.match(claimUpload,/return \{ error: null, uploaded: saved\.data, uploadedCount: 1 \}/,"Successful single-file evidence uploads must return metadata and a confirmed count");
console.log("Spot Intimation nine-stage layout, evidence and voice note regression passed.");

const stagePage=fs.readFileSync("app/customer/(protected)/claims/[id]/stage/[stage]/page.tsx","utf8");
const stageActions=fs.readFileSync("app/customer/(protected)/claims/[id]/stage/[stage]/actions.ts","utf8");
assert.match(stagePage,/selected\.key==="spot_intimation" && claim\.current_status==="Draft"/,"Draft Stage 1 should use editable incident form");
assert.match(stagePage,/redirect\("\/customer\/spot-intimation\?account="/,"Draft Stage 1 must route to editable form");
assert.match(stagePage,/const canEditStage = external && \(selected.key === "spot_intimation" \? \(claim.claim_service_mode === "self_managed"[^\n]+: Boolean\(CUSTOMER_EXTERNAL_STAGE_FIELDS\[selected.key\]\)/,"External Stage 1 requires self-managed ownership; other stages require configured fields");
assert.match(stagePage,/completed \|\| activeIndex===currentIndex/,"Completed external claim stages must remain editable while upcoming stages stay gated");
assert.match(stagePage, /<CustomerClaimStageSubmit explicitSave formId="customer-claim-stage-details-form" variant="continue" label="Save Details" \/>/, "Eligible stages share the compact explicit Save Details action.");
const stageSubmit=fs.readFileSync("components/customer-portal/customer-claim-stage-submit.tsx","utf8");
assert.match(stageSubmit,/variant === "continue" \? "Save & Continue"/,"Shared action must display Save & Continue for eligible stages");
assert.match(stageSubmit,/saveCustomerClaimStageWithFeedback/,"Shared action must preserve the authenticated stage save path");
assert.match(stageActions,/const next=INTERNAL_JOURNEY_STAGES\[index\+1\]/,"Successful stage submissions should route to the next stage");
console.log("Customer nine-stage editing permissions and navigation regression passed.");

const brokerSpot=fs.readFileSync("app/customer/(protected)/spot-intimation/page.tsx","utf8");
assert.match(brokerSpot,/owned\.claim_service_mode==="broker_managed"/,"Customer broker-managed draft save must be explicitly scoped");
assert.match(brokerSpot,/\.eq\("claim_service_mode","broker_managed"\)/,"Broker draft update must retain mode guard");
assert.match(brokerSpot,/\.eq\("customer_id",authorized\.id\)/,"Broker draft update must stay authorized to the customer");
assert.match(brokerSpot,/\.eq\("current_status","Draft"\)/,"Broker draft update must not change progressed claims");
assert.match(brokerSpot,/Customer Spot Intimation save failed unexpectedly/,"Unexpected save failures must return an inline error");
console.log("Customer broker Spot Intimation guard and failure-handling regression passed.");

const compactDocument=fs.readFileSync("components/customer-portal/customer-claim-compact-document.tsx","utf8");
const compactOpen=fs.readFileSync("app/customer/claim-documents/[id]/open/route.ts","utf8");
const compactStage3=fs.readFileSync("components/customer-portal/customer-claim-document-groups.tsx","utf8");
const compactStage1=fs.readFileSync("components/customer-portal/customer-claim-evidence-workspace.tsx","utf8");
const compactSaveForm=fs.readFileSync("app/customer/(protected)/spot-intimation/spot-intimation-save-form.tsx","utf8");
assert.match(compactDocument,/ordered\[0\]/,"Show latest document by default");
assert.match(compactDocument,/expanded\?ordered\.slice\(1\)/,"Collapse extra files by default");
assert.match(compactDocument,/form\.current\?\.requestSubmit\(\)/,"Upload icon must actually submit selected file");
assert.match(compactDocument,/target="_blank"/,"Click document to open it");
assert.match(compactOpen,/loadCustomerClaimDetail\(account\.id,claimId\)/,"Document open must authorize claim");
assert.match(compactOpen,/\.eq\("customer_id",account\.id\)/,"Document open must scope to customer");
assert.match(compactStage1,/CustomerClaimCompactDocument/,"Use shared compact files in Stage 1");
assert.match(compactStage3,/CustomerClaimCompactDocument/,"Use shared compact files in Stage 3");
assert.match(spotLayout,/lg:grid-cols-3 min-\[1440px\]:grid-cols-5/,"Spot Intimation must reflow and align five compact fields on wide desktop screens");
assert.match(spotLayout,/Accident &amp; Spot Intimation Details/,"Spot Intimation Section 1 must use the reference heading");
assert.match(spotLayout,/Accident Date &amp; Time/,"Accident date and time must remain grouped");
assert.match(spotLayout,/Spot Intimation Date &amp; Time/,"Spot intimation date and time must remain grouped");
assert.doesNotMatch(spotLayout,/Back to Start Claim/,"Back to Start Claim must stay removed");
assert.doesNotMatch(spotLayout,/Your details will be securely submitted/,"Remove footer helper");
assert.match(compactSaveForm,/rounded-2xl border border-\[#DBE4F0\] bg-white p-2\.5 sm:p-3/,"Cancel and Save must be inside a compact action section");
assert.match(compactSaveForm,/<\/form>\s*\{evidence\}\s*<div className="rounded-2xl border border-\[#DBE4F0\] bg-white p-2\.5 sm:p-3">[\s\S]*?<Link href=\{cancelHref\}[\s\S]*?<button type="submit" form="customer-spot-intimation-form"/,"Independent evidence must precede the action section while Cancel and Save retain their original targets");
console.log("Compact stage 1 and 3 document and incident layout regression passed.");

assert.doesNotMatch(compactSaveForm, /\{activity\}/, "Customer form must not render Activity Status");

assert.ok(selector.includes('`/customer/claims/${encodeURIComponent(existingClaim.id)}/stage/spot_intimation`'), "View Existing Claim must open the Spot Intimation stage, not the PDF-style detail route");
assert.ok(claimAction.includes('"/customer/claims/" + encodeURIComponent(claimId) + "/stage/spot_intimation?account=" + encodeURIComponent(accountId)'), "Server-side existing-claim recovery must use the same stage route");
assert.ok(selector.includes('query: { account: accountId, ...(existingClaim.current_status === "Draft" ? { id: existingClaim.id } : {}) }'), "Preserve customer account and draft resume parameters");
