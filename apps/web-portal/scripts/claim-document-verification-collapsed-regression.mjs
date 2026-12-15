import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const component = readFileSync("components/spot-survey/spot-survey-workspace-v2.tsx", "utf8");
const page = readFileSync("app/claims/[id]/page.tsx", "utf8");

assert.match(page, /<SpotSurveyWorkspace /, "Keep the existing claim stage-one workspace");
const start = component.indexOf('<section data-claim-document-verification="true"');
const end = component.indexOf("</section>", start);
assert.ok(start >= 0 && end > start, "Document Verification must render as a permanently visible section");
const panel = component.slice(start, end);
assert.doesNotMatch(panel, /<details\b|<summary\b/, "The main Document Verification section must not collapse");
assert.match(panel, /Document Verification/, "Keep the Document Verification heading visible");
assert.match(panel, /Documents Verified/, "Keep the verified documents label");
assert.match(panel, /\{verifiedCount\} \/ \{items\.length\}/, "Keep the verification counter");
assert.match(panel, /<BulkDocumentVerificationGroup /, "Preserve document verification actions");
assert.match(panel, /<ReusePolicyCopyButton /, "Preserve linked policy copy reuse");
assert.match(panel, /<FinalizeInitialDocumentVerificationButton /, "Preserve finalization workflow");
const group = readFileSync("components/spot-survey/bulk-document-verification-group.tsx", "utf8");
assert.ok(group.includes("const [isExpanded, setIsExpanded] = useState(false);"), "Multi-file Stage 1 categories start collapsed, regardless of verification status");
assert.ok(group.includes("const showDocumentRows = hasSingleFile || (hasMultipleFiles && isExpanded);"), "A single verified or unverified document is always visible");
assert.ok(group.includes(") : hasMultipleFiles ? ("), "Multi-file categories retain compact summary even when zero pending");
assert.ok(group.includes("if (hasMultipleFiles) setIsExpanded((expanded) => !expanded);"), "Expand/collapse controls affect multi-file categories only");
assert.ok(group.includes("<ClaimDocumentCollapsedStatus") && group.includes("verifiedCount={verifiedFileCount}") && group.includes("pendingCount={pendingFileCount}"), "Collapsed RC Copy shows verification counts");
console.log("Operations Claim Document Verification always-visible and all document categories collapsed-default regression passed");

const unclassifiedDialog = readFileSync("components/spot-survey/unclassified-documents-dialog.tsx", "utf8");
assert.match(unclassifiedDialog, /import \{ createPortal \} from "react-dom"/);
assert.ok(unclassifiedDialog.includes("document.body) : null"), "Mount dialog outside transformed claim workspace");
assert.ok(unclassifiedDialog.includes("fixed inset-0 z-[150] grid place-items-center"), "Center within viewport");
assert.ok(unclassifiedDialog.includes("sm:max-h-[calc(100dvh-48px)]") && unclassifiedDialog.includes("overflow-y-auto overscroll-contain"), "Keep dialog within viewport with internal scrolling");
assert.ok(unclassifiedDialog.includes("const visible = open && count > 0") && unclassifiedDialog.includes("[visible]"), "Restore scroll lock when last document disappears");
assert.ok(unclassifiedDialog.includes('[role="alertdialog"][aria-modal="true"]'), "Nested confirmation owns keyboard interaction");
assert.ok(component.includes("sm:grid-cols-[minmax(0,1fr)_136px_auto_auto]") && component.includes("col-span-3 min-w-0 truncate"), "Responsive file and action alignment");

const stages = readFileSync("components/claim-manager/operations-claim-stages.tsx", "utf8");
const spotActions = readFileSync("app/claims/internal-spot-intimation-actions.ts", "utf8");
const spotReader = readFileSync("lib/internal-spot-intimation.ts", "utf8");
assert.ok(stages.includes('onClick={() => void saveRemarksOnly()}') && stages.includes('aria-label="Edit remarks"'));
assert.ok(stages.includes('readOnly={independentRemarks && (!editingRemarks || savingRemarks)}'));
const remarksAction = spotActions.slice(spotActions.indexOf("export async function saveOperationsSpotRemarks"), spotActions.indexOf("function revalidateClaimPaths"));
assert.ok(remarksAction.includes("requireClaimWorkflowAccess") && remarksAction.includes("insertAuthorizedClaimStageDetail") && remarksAction.includes("access.isPartner"));
assert.ok(!remarksAction.includes('.update(') && !remarksAction.includes("claim_status_history"));
assert.ok(spotReader.includes('item === row || item.details?.milestone_key === "spot_intimation_remarks"'));

const classificationActions = readFileSync("app/claims/[id]/spot-survey-actions.ts", "utf8");
const classification = classificationActions.slice(classificationActions.indexOf("async function classifySpotSurveyAttachmentInternal"), classificationActions.indexOf("export async function replaceSpotSurveyDocument"));
assert.match(classification, /await context\(claimId\)/, "Classification retains canonical authorization");
assert.match(classification, /\.eq\("id", documentId\)\.eq\("claim_id", claimId\)\.eq\("document_type", document\.document_type\)\.select\("id, document_type"\)/, "Conditional update must return the changed document");
assert.match(classification, /if \(!updated \|\| updated\.id !== documentId \|\| updated\.document_type !== documentType\)/, "Never report a zero-row or conflicting update as success");
assert.match(classification, /claim_status_history[\s\S]*?auditWarning/, "Keep audit insert and surface failure");
assert.match(classification, /if \(refreshPaths\) revalidateClaimPaths\(claimId\)/, "Legacy action retains revalidation");
assert.match(classification, /classifySpotSurveyAttachmentFast[\s\S]*?classifySpotSurveyAttachmentInternal\(formData, false\)/, "Fast action does not block on route revalidation");
assert.match(component, /if \(lock\.current\) return;/, "Guard repeated submissions across both classification lists");
assert.match(component, /if \(!result\.ok \|\| !result\.documentType\)[\s\S]*?return;[\s\S]*?setConfirmed\(/, "Only confirmed server success updates local categories");
assert.match(component, /setConfirmed\([\s\S]*?startTransition\(\(\) => router\.refresh\(\)\)/, "Update local view before current-route refresh");
assert.match(component, /buildDocumentItems\(currentDocuments\)/, "Category cards use confirmed document data");
assert.match(component, /unclassifiedAttachments = currentDocuments\.filter/, "Both lists and counter use confirmed data");
assert.match(component, /pendingOverride=\{pendingDocumentId === document\.id\} disabled=\{pendingDocumentId !== null\}/, "Pending label and controls remain scoped");
assert.match(component, /finally \{\s*lock\.current = false;\s*setPendingDocumentId\(null\)/, "Clear pending state on all outcomes");
assert.match(component, /<ClaimStageErrorDialog message=\{classificationError\}/, "Show actionable classification errors");

const activityRemarks = readFileSync("components/claim-stage-activity-remarks.tsx", "utf8");
const operationsClaimPage = readFileSync("app/claims/[id]/page.tsx", "utf8");
assert.match(stages, /const operationsSpotRemarks = !partnerReadOnlyJourney && !partnerInternalStageOne && !partnerManagedJourney/,"Only Operations opts into claim-wide remarks");
assert.match(stages, /showOperationsRemarks=\{operationsSpotRemarks\}/,"Operations Remarks tab is present for every selected stage");
assert.match(stages, /claimRemark=\{operationsSpotRemarks \? savedSpotRemark : undefined\}/,"Never send the claim-wide remark to Partner views");
assert.match(stages, /selectedStageSharedRemark \|\| \(operationsSpotRemarks \? savedSpotRemark : ""\)/,"Keep stage-specific shared remarks and fall back to saved Spot Intimation remarks");
assert.match(stages, /selectedAvailable && savedSpotRemark\.trim\(\) \? persistSpotRemark : undefined/,"Edit an existing claim remark through the same scoped action");
assert.match(activityRemarks, /showOperationsRemarks=false/,"Other consumers retain existing behavior by default");
assert.match(activityRemarks, /const hasRemarks=showOperationsRemarks \|\|/,"Keep the tab visible even when no remarks exist");
assert.match(activityRemarks, /No remarks recorded\./,"Empty Operations remarks must not invent data");
assert.match(activityRemarks, /showOperationsRemarks && claimRemark\?\.trim\(\) && claimRemark\.trim\(\)!==value/,"Show the original claim remark alongside distinct stage remarks");
assert.match(operationsClaimPage, /<OperationsClaimStages[\s\S]*?spotDetails=\{effectiveSpotDetails\}[\s\S]*?unrestrictedStageEditing=\{isExternalOperationsClaim\}/,"Internal and External Operations use the same remarks panel");

// Compact workspace summary retains the live document-category count.
const compactVerificationWorkspace = readFileSync(new URL("../components/spot-survey/spot-survey-workspace-v2.tsx", import.meta.url), "utf8");
assert.ok(compactVerificationWorkspace.includes("Verified {verifiedCount}/{items.length}"));
assert.ok(!compactVerificationWorkspace.includes(">Documents Verified</span>"));
