import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const read = (relative) => readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");

const data = read("../lib/customer-web-phase2-data.ts");
const resolver = read("../lib/customer-claim-reupload.ts");
const notice = read("../components/customer-portal/customer-claim-reupload-notice.tsx");
const claimPage = read("../app/customer/(protected)/claims/[id]/page.tsx");
const stagePage = read("../app/customer/(protected)/claims/[id]/stage/[stage]/page.tsx");
const focus = read("../components/customer-portal/customer-claim-reupload-focus.tsx");
const completed = read("../components/customer-portal/customer-internal-completed-journey.tsx");
const group = read("../components/customer-portal/customer-claim-document-groups.tsx");
const workspace = read("../components/customer-portal/customer-claim-evidence-workspace.tsx");
const compact = read("../components/customer-portal/customer-claim-compact-document.tsx");
const bulk = read("../components/customer-portal/customer-claim-multiple-upload.tsx");
const bill = read("../components/claims/external-claim-bill-upload.tsx");
const action = read("../app/customer/(protected)/claims/[id]/stage/[stage]/upload-action.ts");

// Exact same activity family as the Customer App; preserve tenant and claim scope.
assert.match(data, /\.from\("customer_activity_events"\)/);
assert.match(data, /\.eq\("customer_id", customerId\)\.eq\("claim_id", claimId\)/);
assert.match(data, /"claim_document_reuploaded", "claim_document_reupload_resolved"/);
assert.match(resolver, /event\.title\.toLowerCase\(\)\.includes\("reupload requested"\)/);
assert.match(resolver, /original\.verification_status !== "rejected"/);
assert.match(resolver, /replacement\?\.verification_status === "verified"/);
assert.match(resolver, /"awaiting_verification"/);
assert.match(resolver, /finalworkshopbill/);

// Warning must be visible on both claim overview and stage screens, even after claim completion.
assert.match(claimPage, /<CustomerClaimReuploadNotice requests=\{reuploadRequests\}/);
assert.match(stagePage, /<CustomerClaimReuploadNotice requests=\{reuploadRequests\}/g);
assert.match(notice, /Please update your document/);
assert.match(notice, /rounded-xl border border-\[#EAB308\] bg-white/, "Action-required alert retains a compact white card with uniform yellow border.");
assert.match(notice, /const actionRequests = requests\.filter\(\(request\) => request\.status === "action_required"\);/, "Only actionable requests may render.");
assert.match(notice, /if \(!actionRequests\.length\) return null;/, "Hide entire notice when no replacement action remains.");
assert.match(notice, /actionRequests\.map\(/, "Mixed requests display only actionable rows.");
assert.match(notice, /sticky top-\[70px\] z-30/, "Document replacement alert stays visible below the customer header when scrolling.");
assert.match(claimPage, /<CustomerClaimReuploadNotice requests=\{reuploadRequests\}/, "Claim overview shares sticky alert for internal and external claims.");
assert.match(stagePage, /<CustomerClaimReuploadNotice requests=\{reuploadRequests\}/g, "Stage page shares sticky alert for both claim types.");
assert.match(notice, /Action required/, "Pending replacement stays visually distinct.");
assert.match(notice, /request\.reason/, "Exact Operations rejection reason remains visible.");
assert.doesNotMatch(notice, /Replacement submitted|Awaiting verification|Awaiting Operations verification|Operations will review the uploaded replacement/i, "Do not render replacement-submitted status section or rows.");
assert.match(notice, /Replace now/, "Replace action retains direct document-specific navigation.");
assert.match(notice, /actionRequests\.map\(\(request\) => \(/, "Replacement links only render for actionable requests.");
assert.match(notice, /request: request\.id/);
assert.match(stagePage, /selectedRequest = reuploadRequests\.find/);
assert.match(stagePage, /request\.status === "action_required"/);
assert.match(stagePage, /<CustomerClaimReuploadFocus requestId=\{selectedRequest\?\.id \?\? null\}/);
assert.match(focus, /getElementById\("claim-reupload-target"\)/);
assert.match(focus, /scrollIntoView/);

// Group, card, and completed view only expose the exact requested document upload.
assert.match(group, /groups\.findIndex/);
assert.match(group, /setActive\(requestedGroup\)/);
assert.match(group, /reuploadTarget=/);
assert.match(compact, /id=\{reuploadTarget \? "claim-reupload-target" : undefined\}/);
assert.match(compact, /name="reupload_request" value=\{reuploadRequestId\}/);
assert.match(completed, /allowUpload=\{false\}/);
assert.match(completed, /reuploadStage === "spot_intimation"/);
assert.match(completed, /reuploadStage === "claim_intimation"/);
assert.match(workspace, /reuploadDocumentType/);
assert.match(bulk, /data\.set\("reupload_request",reuploadRequestId\)/);
assert.match(bill, /form\.set\("reupload_request", reuploadRequestId\)/);

// Do not weaken protected completed-claim or stage-two guards for unrelated uploads.
assert.match(action, /request\.id === requestId && request\.status === "action_required"/);
assert.match(action, /sameClaimDocumentType\(request\.documentType, type\)/);
assert.match(action, /!authorizedReplacement/);
assert.match(action, /Completed managed claims cannot accept new customer documents/);
assert.match(action, /Stage 1 documents are locked/);
assert.match(action, /Completed claims accept only replacement of an unverified workshop bill/, "Completed claims still block unrelated workshop bill uploads.");
assert.match(action, /replacementDocumentId/, "Only the selected pending bill can authorize replacement on a completed claim.");
assert.doesNotMatch(stagePage, /update\(\{\s*current_status/, "Navigation must not modify claim completion.");
console.log("Customer Portal re-upload warning, exact-document navigation, and server guard contracts passed");

const migration = read("../../../supabase/migrations/20261214080000_exact_customer_claim_document_replacement.sql");
const operationsPage = read("../app/claims/[id]/page.tsx");
const finalLoader = read("../components/final-documents/final-document-verification-data-actions.ts");
assert.match(resolver, /documentId: string/);
assert.match(resolver, /seenDocuments\.has\(documentId\)/);
assert.doesNotMatch(resolver, /documents\.filter\(doc => doc\.id !== original\.id/, "Do not guess replacements by category.");
assert.equal((action.match(/db\.rpc\("replace_customer_claim_requested_document"/g) ?? []).length, 2, "Normal and signed-video replacements both use exact-record RPC.");
assert.match(action, /replacementRequest && files\.length !== 1/);
assert.match(action, /requestId && !replacementRequest/);
assert.match(migration, /for update/i);
assert.match(migration, /v_old\.verification_status <> 'rejected'/);
assert.match(migration, /metadata->>'document_id'=p_document_id::text/);
assert.match(migration, /update public\.claim_documents set/);
assert.doesNotMatch(migration, /insert into public\.claim_documents/i);
assert.match(migration, /verification_status='pending', rejection_reason=null, verified_by=null, verified_at=null/);
assert.match(migration, /previous_storage_path/);
assert.match(migration, /revoke all[\s\S]*?from public, anon, authenticated/);
assert.match(operationsPage, /Date\.parse\(row\.created_at\) >= Date\.parse\(replacedAt\)/);
assert.match(finalLoader, /Date\.parse\(row\.created_at\) >= Date\.parse\(replacedAt\)/);
assert.match(bill, /replacingDocumentId !== result\.uploaded\.id/);
console.log("Exact document replacement and history isolation source contracts passed");
