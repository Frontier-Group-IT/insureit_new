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
