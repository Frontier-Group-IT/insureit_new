import fs from "node:fs";
import assert from "node:assert/strict";
import { roleCapabilities } from "../lib/roles.ts";
import { normalizePolicyNumber, policyNumberFromIntake } from "../lib/policy-intake-duplicate.ts";
import { selectPolicyIntakeCustomerMatch } from "../lib/policy-intake-customer-match.ts";

const read=(path)=>fs.readFileSync(new URL(`../${path}`,import.meta.url),"utf8");
const salesCreators=["director","sales_head","zonal_head","asm","sales_manager","relationship_manager","sales_executive"];
for(const role of salesCreators){assert(roleCapabilities[role].includes("view_policy_intakes"),`${role} must view policy intakes`);assert(roleCapabilities[role].includes("create_policy_intakes"),`${role} must initiate policy intakes`);assert(!roleCapabilities[role].includes("review_policy_intakes"),`${role} must not review policy intakes`);assert(!roleCapabilities[role].includes("finalize_policy_intakes"),`${role} must not finalize policy intakes`);}
for(const role of ["sales_operations_head","backoffice_executive"]){assert(roleCapabilities[role].includes("view_policy_intakes"),`${role} must view policy intakes`);assert(roleCapabilities[role].includes("review_policy_intakes"),`${role} must review policy intakes`);assert(roleCapabilities[role].includes("finalize_policy_intakes"),`${role} must explicitly finalize policy intakes`);}
assert(roleCapabilities.sales_operations_head.includes("create_policies"),"Operations Head needs governed policy-create authority to finalize reviewed intakes");assert(!roleCapabilities.backoffice_executive.includes("create_policy_intakes"),"Backoffice must remain Operations-side, not sales submitter");
assert(roleCapabilities.claims_head.includes("view_policy_intakes") && roleCapabilities.claims_head.includes("create_policy_intakes"),"Claims Head must access Policy Intake");
assert(!roleCapabilities.claims_head.includes("review_policy_intakes") && !roleCapabilities.claims_head.includes("finalize_policy_intakes"),"Claims Head must not gain Operations review/finalization rights");
for(const role of ["claim_processor","field_executive"])assert(!roleCapabilities[role].includes("view_policy_intakes"),`${role} must not inherit policy intake access`);

const duplicateGuard=read("lib/policy-intake-duplicate.ts");
assert.equal(normalizePolicyNumber(" n-857/7606 "),"N8577606","Policy numbers must compare in canonical normalized form");
assert.equal(policyNumberFromIntake([{key:"policy_number",label:"Policy number",value:" N-857/7606 ",confidence:1,page:1,evidence:"test"}]),"N8577606","OCR policy number must use the same canonical normalization");
assert(duplicateGuard.includes('.in("policy_no_normalized", normalizedNumbers)'),"Registered-policy duplicate detection must use policies.policy_no_normalized");
assert(!duplicateGuard.includes('.in("policy_code", normalizedNumbers)'),"Internal policy_code must never be used as the insurer policy-number duplicate key");
assert(duplicateGuard.includes("firstIntakeByPolicyNumber"),"Duplicate detector must retain earlier-intake duplicate protection");
assert(duplicateGuard.includes('candidate.status === "completed"'),"Completed historical intakes must not be reclassified as duplicates");

const openUi=read("components/policy-intake-workspace.tsx");
const aiUi=read("app/development/ai-policy-onboarding/page.tsx");
const intakeList=read("app/policy-intakes/page.tsx");
assert(openUi.includes('{ value: "open", label: "Manual Pending", count: stats.open }')
  && openUi.includes("open: bucketCounts.action_required + bucketCounts.in_review + bucketCounts.processing")
  && openUi.includes('if (view === "open") return ["action_required","in_review","processing"].includes(intakeBucket(row))')
  && openUi.includes('{ value: "all", label: "All Records", count: stats.all }'),
  "Manual Pending must exclude canonical duplicates, AI-owned work, completed and rejected while keeping history");
assert(intakeList.includes('if (value === "open") return "open"')
  && intakeList.includes('return reviewer ? "action" : "open"'),
  "Policy Intake must default to true open work for non-reviewers");
assert(aiUi.includes("const total = intakeCounts.action_required + intakeCounts.in_review + intakeCounts.processing")
  && aiUi.includes('effectivePolicyIntakeBucket(row,duplicateIds.has(row.id),queue.get(row.id),autoRequested)')
  && aiUi.includes('workspaceRows.filter(row => displayBucket(row) !== "duplicate")'),
  "AI All Open and total must exclude confirmed duplicates while preserving Duplicate audit tab");

const actions=read("app/policy-intakes/actions.ts");

assert(actions.includes("existingOriginalIntakeResult"),"Original intake completions must be idempotent");
const originalCompletion = actions.slice(actions.indexOf("export async function completePolicyIntakeUpload("),actions.indexOf("export async function preparePolicyIntakeResponseUpload("));
assert(!originalCompletion.includes(".remove("),"Original completion must never delete an uploaded file on database conflicts");
assert(!originalCompletion.includes('.delete().eq("id",input.id)'),"Original completion must never delete an intake on a concurrent document conflict");
assert(originalCompletion.includes("if(retry)return retry"),"Duplicate database inserts must resolve against the already-saved intake");
assert(originalCompletion.includes("submitted_by_profile_id:profile.id"),"Original completion must maintain submitter ownership");
assert(read("components/policy-intake-form.tsx").includes("if(submittingRef.current)return"),"Client must suppress concurrent duplicate submissions");
assert(read("components/policy-intake-onboarding-context.tsx").includes('role="alertdialog"'),"Document open failures must appear in a dismissible dialog");

assert(actions.includes('canAccessIntermediary(profile.id,profile.role,leadSourceId,"create_policy_intakes")'),"Submission must re-check lead-source scope server-side using Policy Intake creation scope");
assert(actions.includes('profile.role === "claims_head" || await canAccessIntermediary'),"Claims Head may submit with any active lead source while other roles retain scope checks");
assert(read("lib/policy-intake-server.ts").includes('profile.role === "claims_head"'),"Claims Head source list must include all active sources");
assert(actions.includes('createSignedUploadUrl(storagePath,{upsert:false})'),"Large policy files must use direct signed storage upload instead of a Server Action request body");
assert(actions.includes('.from("policy_intake_requests").insert('),"Submission must persist the intake before automatic extraction");
assert(actions.includes('ocrStatus="pending" as const')
  && actions.includes('processing_lane:"automation"')
  && actions.includes('status="processing" as const')
  && !actions.includes("manualSplit"),
  "Every original Intake, including Life/Health, starts in one automation queue");
assert(actions.includes('if(aiQueueEnabled())')
  && actions.includes("processAiQueueBatch({preferredIntakeId:input.id})")
  && !actions.includes("processStoredOcr("),
  "All Policy Intakes use the n8n queue, not a silent legacy Google OCR fallback");
assert(actions.includes('policy_type:input.policyType'),"New intake must persist the selected policy type");
assert(!/from\(["']policies["']\)\s*\.insert\(/.test(actions),"Sales intake submission must never insert a real policy");
assert(actions.includes('input.storagePath.startsWith(`intakes/${input.id}/original/`)'),"Original upload must use the isolated intake source-document prefix");
assert(actions.includes('createSignedUrl(data.storage_path,300)'),"Policy-copy access must use a short-lived signed URL");
assert(actions.includes('requirePolicyIntakeFinalizer(id)'),"Closing an intake must require explicit record-scoped Finalize authority");
assert(actions.includes('preparePolicyIntakeResponseUpload'),"Initiators must be able to respond when Operations requests another document");
assert(actions.includes('.from("policy_intake_documents")'),"Original and replacement copies must retain document lineage");
assert(!actions.includes('remove([intake.storage_path])'),"Replacement uploads must not delete the previous policy copy");
assert(actions.includes('.from("policy_documents")'),"Finalization must attach the accepted intake copy to the final policy");
assert(actions.includes('if(!isProposalType(intake.policy_type))'),"Life/Health proposal forms must never be promoted as an official final policy copy");
assert(actions.includes("Manual Intake review is retired. Use AI Policy Studio."),"Direct manual intake claiming must be denied for all reviewers");
assert(actions.includes("matched_customer_id:null"),"Policy Intake submission must not preselect a customer from mobile alone");
const aiWorker=read("lib/ai-policy-onboarding-queue-server.ts");
assert(aiWorker.includes("const customerName=normalizedName(")
  && aiWorker.includes("const phone=normalizedPhone(")
  && aiWorker.includes("const exact=phoneMatches.filter(")
  && aiWorker.includes("sharedPhoneHasDistinctNames:sharedDifferentNames"),
  "AI assessment must compare normalized insured name AND mobile and never treat shared mobile as exact identity");
assert.equal(selectPolicyIntakeCustomerMatch([
  {id:"cust-rajesh",contact_name:"Rajesh Kumar",company_name:null},
  {id:"cust-abc",contact_name:"Accounts Contact",company_name:"ABC Transport Pvt Ltd"},
],"ABC TRANSPORT PVT. LTD."),"cust-abc","Same mobile with a different legal owner must resolve to the matching insured identity");
assert.equal(selectPolicyIntakeCustomerMatch([
  {id:"cust-rajesh",contact_name:"Rajesh Kumar",company_name:null},
],"ABC Transport Pvt Ltd"),null,"Same mobile alone must never force an unrelated existing customer");

const intakeForm=read("components/policy-intake-form.tsx");
assert(intakeForm.includes('fetch(signedUrl,{method:"PUT"'),"Browser must upload policy bytes directly to signed private storage");
assert(intakeForm.includes("Saving policy intake"),"Sales submission must communicate immediate save instead of blocking on OCR");
assert(intakeForm.includes("fetched in the background"),"Sales must be told policy and vehicle details are fetched in the background for Motor/Non-Motor");
assert(intakeForm.includes("Proposal form"),"Life/Health intake must present the upload as a Proposal Form");
assert(intakeForm.includes("Life/Health proposals also enter AI automation"),"Proposal uploads must explain the unified automation and untrained review state");
assert(intakeForm.includes("Upload couldn't be completed"),"Upload failures must stay on the form with a recoverable error");
const reviewSummary=read("lib/policy-intake-review-summary.ts");
const portfolioPage=read("app/policies/page.tsx");
assert(reviewSummary.includes("fetchAllPages<PolicyIntakeSummaryRow"),"Policy Register intake summary must read all pages, not just 500 rows");
assert(!reviewSummary.includes(".limit(500)"),"Policy Register intake counts must not have a fixed 500-record ceiling");
assert(reviewSummary.includes('options.intakeOrFilter'),"Summary must honor the authorized intake scope");
assert(reviewSummary.includes('options.denyAll'),"Summary must fail closed for empty hierarchy scope");
assert(portfolioPage.includes("getRmPolicyIntakePredicates(profile.id, profile.role)"),"Portfolio counts must match Queue hierarchy authorization");
assert(portfolioPage.includes("intakeHierarchyScoped && !intakePredicates?.length"),"Unresolved hierarchy predicates must never show organization totals");
const dashboardPage=read("app/dashboard/page.tsx");
const dashboardView=read("app/dashboard-v2/dashboard-view.tsx");
assert(dashboardPage.includes('getRmPolicyIntakePredicates(profile.id, profile.role)'),"Dashboard intake counts must use Queue hierarchy scope");
assert(dashboardPage.includes("includeNeedsAttention: true"),"Dashboard Action Required must include needs_attention records");
assert(dashboardView.includes('label: "Policy Intake"'),"Needs attention must include Policy Intake");
assert(dashboardView.includes('href="/policy-intakes?view=action"'),"Action Required must open the corresponding Intake Queue");
assert(dashboardView.includes('href="/policy-intakes?view=in_review"'),"In Review must open the corresponding Intake Queue");
const queue=read("app/policy-intakes/page.tsx");
assert(queue.includes("loadPolicyIntakeDuplicateMatches(admin, rows)"),"Policy Intake queue must use the shared duplicate detector");
assert(queue.includes('status: duplicate ? "Duplicate" : row.status') && queue.includes("effectivePolicyIntakeBucket(row, duplicate, evidence, autoRequested)"),"Detected duplicates must be removed from Ready for review and shown in the Duplicate bucket");
assert(queue.includes("policy_type"),"Policy Intake queue payload must include the stored policy type");
const retryActions=read("app/policy-intakes/retry-actions.ts");
assert(retryActions.includes("requirePolicyIntakeViewer(id)"),"Retry-state lookup must verify ownership of the requested intake, including RM submitters");
assert(/retryable:\\s*false/.test(retryActions),"Legacy retry-state lookup must never offer the retired OCR pathway");
assert(retryActions.includes("await requirePolicyIntakeReviewer(id);"),"Actual OCR retry execution must remain reviewer-only");
assert(!retryActions.includes("old manual OCR retry is retired"),"Do not route Retry Fetch to retired manual OCR");
assert(retryActions.includes("processAiQueueBatch({ preferredIntakeId: id, maxBatch: 1 })"),"Retry must request the existing AI workbench worker");
assert(retryActions.includes("checkAiBookingReprocessHold"),"Retry must fail closed on booking reconciliation holds");
assert(retryActions.includes("reprocessAiPolicyIntake(id)"),"Terminal AI queue resets must use the existing operator-restricted flow");

const detail=read("app/policy-intakes/[id]/page.tsx");
assert(detail.includes("PolicyIntakeResponseUpload"),"Needs-attention intake must expose the response uploader to its initiator");
assert(/hasEffectiveCapability\(profile,\s*["']finalize_policy_intakes["'],\s*["']approve["']\)/.test(detail),"Detail page must distinguish Review from Finalize authority");
assert(detail.includes("Automated extraction needs attention"),"OCR technical failures must remain actionable in AI Studio");
assert(detail.includes("Policy Intake Review")&&detail.includes('title="Vehicle Details"')&&detail.includes('title="Policy & Premium"'),"Intake detail must retain the compact pre-onboarding review structure");
assert(detail.includes('title="Source & Customer"')
  && detail.includes('data.customer_mobile || "—"')
  && detail.includes('data.lead_source_name || "—"')
  && detail.includes('data.lead_source_type.toUpperCase()')
  && detail.includes('Submitted by <strong')
  && detail.includes('title="Vehicle Details"')
  && detail.includes('title="Policy & Premium"')
  && detail.includes('source="OCR"'),
  "Review page must retain separately identified Sales-supplied source/customer information and OCR-proposed vehicle/policy fields");
assert(detail.includes("Duplicate policy intake")&&detail.includes("View Existing Policy"),"Duplicate detail must explain the match and link Operations to the existing policy");
assert(detail.includes("duplicateBlocked")&&detail.includes("PolicyIntakeHandoffButton")&&detail.includes('data.processing_lane === "manual"')&&!detail.includes("PolicyIntakeReviewActions"),"Only authorized manual-owned Intakes may display the original governed handoff control");
const workspace=read("components/policy-intake-workspace.tsx");
assert(workspace.includes("Policy Intake Queue"),"Operations intake queue must use the register workspace");
assert(workspace.includes("Action Required")&&workspace.includes("RegisterPagination"),"Operations intake queue must expose status views and pagination");
assert(workspace.includes("rowTones")&&workspace.includes("ready_for_review"),"Intake rows must retain status-based background coding");
assert(workspace.includes("All Lead Source")&&workspace.includes("All Detail Status")&&workspace.includes("From date")&&workspace.includes("To date"),"Operations queue must expose lead-source, OCR and date filters");
assert(workspace.includes("inReview: bucketCounts.in_review") && workspace.includes('if (isManualWork(row) || ["completed","duplicate","rejected"].includes(bucket)) bucketCounts[bucket]++'),"Global In Review uses the canonical effective status buckets, excluding derived duplicates");
assert(workspace.includes('myActiveWork: baseFiltered.filter((row) => isManualWork(row) && intakeBucket(row) === "in_review"') && workspace.includes('row.assigned_to_profile_id === currentProfileId'),"My Active Work remains assigned-reviewer subset of effective In Review");
assert(workspace.includes('{ value: "in_review", label: "In Review", count: stats.inReview }'),"Reviewer queue must expose global In Review as a primary status bucket");
assert(workspace.includes('My Active Work <span className="ml-1.5 opacity-80">{stats.myActiveWork}</span>'),"Reviewer queue must keep My Active Work as a separate personal shortcut");
assert(workspace.includes("Policy Type"),"Policy Intake Queue must show Policy Type beside Lead Source");
assert(workspace.includes('return "Action required"') && !workspace.includes('return "Stored"'),"Life/Health proposals must not masquerade as extracted or stored-only records");

const contextCard=read("components/policy-intake-onboarding-context.tsx");
assert(contextCard.includes("View Policy Copy"),"Policy Onboarding footer must keep the intake policy copy available to Operations");
assert(contextCard.includes('FOOTER_TARGET_ID="policy-intake-footer-left-target"'),"Intake context must target the bottom-left onboarding footer area");
assert(contextCard.includes('label==="Book Active Policy"||label==="Booking policy…"'),"Intake context must anchor beside the existing policy footer actions");
assert(contextCard.includes('searchParams.get("intake_id")'),"Policy-copy visibility must use the authoritative Add Policy intake_id URL");
assert(contextCard.includes("verifyPolicyIntakeCurrentPolicyCopy(intakeId)"),"Policy-copy visibility must verify the current Intake document before rendering");
assert(contextCard.includes("verifyPolicyIntakeCurrentPolicyCopy(context.id)"),"Opening the Intake policy copy must re-check the current document to avoid stale copy access");
assert(!contextCard.includes("sessionStorage.getItem"),"Policy-copy visibility must not depend on stale sessionStorage Intake context");
assert(!contextCard.includes('document.getElementById("policy-summary-fixed-card")'),"Intake context must no longer mount in the right-side policy summary area");
const commercialShell=read("components/policy-commercial-shell.tsx");assert(commercialShell.includes("PolicyIntakeOnboardingContextCard"),"Policy Onboarding must render the intake context for its footer action");
const unifiedForm=read("components/policy-unified-form.tsx");
assert(unifiedForm.includes('if(sourceIntakeId){router.push("/policy-intakes");}'),"Completed Policy Intake booking must return Operations to the Policy Intake Queue");
assert(!unifiedForm.includes('router.push(`/policy-intakes/${encodeURIComponent(sourceIntakeId)}?success=completed`)'),"Completed Policy Intake booking must not return to the individual Intake Review page");
assert(unifiedForm.includes('router.push(`/policy-intakes/${encodeURIComponent(sourceIntakeId)}`)'),"Save & Return to Intake must keep returning to the individual Intake Review page");
assert(unifiedForm.includes('router.push(`/policies?success=policy_created&policy=${encodeURIComponent(result.policyCode)}&policy_id=${encodeURIComponent(result.policyId)}`)'),"Direct Policy Onboarding must keep returning to the Policy Register");
assert(unifiedForm.includes('flatPayoutAmount: saved.form.flatPayoutAmount ?? ""'),"Legacy saved Motor drafts must hydrate a missing FLAT payout amount safely.");
assert(unifiedForm.includes('(form.flatPayoutAmount??"").trim()!==""'),"FLAT payout entered-state must tolerate legacy drafts without flatPayoutAmount.");
const saveConfirmation=read("components/policy-save-confirmation.tsx");
const policyDocumentActions=read("app/policies/policy-document-actions.ts");
const policyOnboardingActions=read("lib/policy-onboarding-engine.ts");
assert(saveConfirmation.includes('POLICY_INTAKE_PENDING_KEY = "insureit:policy-intake:pending:v1"'),"Policy save confirmation must recognize Policy Intake onboarding context");
assert(saveConfirmation.includes("if (getPendingPolicyIntakeId()) return;"),"Policy Intake onboarding must bypass the generic policy-copy upload choice modal");
assert(saveConfirmation.includes("getPendingPolicyIntakeId() ? legacySaveButtonLabel : saveButtonLabel"),"Policy Intake onboarding must retain Book Active Policy wording instead of Upload Policy");
assert(saveConfirmation.includes("const maxFileBytes = 15 * 1024 * 1024;"),"Direct Policy Onboarding must enforce the 15 MB policy-copy limit before upload.");
assert(saveConfirmation.includes("Policy copy is too large")&&saveConfirmation.includes("Maximum allowed size is"),"Oversize policy copies must show a clear blocking popup in Policy Onboarding.");
assert(policyDocumentActions.includes("const MAX_POLICY_COPY_BYTES = 15 * 1024 * 1024;"),"Policy-copy server action must enforce 15 MB as a backstop.");
assert(policyDocumentActions.includes("Policy copy must be 15 MB or smaller."),"Policy-copy server rejection must state the 15 MB limit clearly.");
assert(policyOnboardingActions.includes("customers!vehicles_customer_id_fkey(contact_name, phone)"),"Policy Onboarding vehicle-owner lookup must explicitly use vehicles_customer_id_fkey.");
assert(policyOnboardingActions.includes("customers!vehicles_customer_id_fkey(contact_name,phone,address,city,district,state,pincode,country,source)"),"Existing vehicle selection must explicitly use vehicles_customer_id_fkey.");
assert(policyOnboardingActions.includes('diagnosticStage = "policy_intake_policy_copy_guard"'),"Intake finalization must verify the current policy copy before invoking the booking RPC.");
assert(policyOnboardingActions.includes('"Policy copy is required to complete registration. Upload or restore the current Policy Intake copy and try again."'),"Missing Intake policy copy must block final registration with a clear validation error.");
assert(policyOnboardingActions.includes('rpc:finalize_policy_intake_motor_v1'),"Intake conversion must use the transactional finalizer instead of ordinary direct policy booking.");
assert(actions.includes('.eq("document_type","policy_copy").eq("source_intake_id",id)'),"Legacy Intake completion fallback must verify the official linked policy copy before closing the Intake.");
assert(!/\.from\("vehicles"\)[\s\S]{0,260}customers\(/.test(policyOnboardingActions),"Policy Onboarding must not use an ambiguous bare vehicles -> customers embed.");
const copyState=read("app/policy-intakes/policy-copy-state-actions.ts");assert(copyState.includes('requirePolicyIntakeFinalizer(id)'),"Policy-copy reuse must require Finalize authority server-side");assert(copyState.includes('.from("policy_intake_documents")')&&copyState.includes('.eq("is_current", true)'),"Policy-copy reuse must verify the current Intake document, including replacements");assert(copyState.includes('document.storage_bucket !== intake.storage_bucket || document.storage_path !== intake.storage_path'),"Policy-copy reuse must reject stale Intake document references");
const copyBridge=read("components/policy-intake-copy-reuse-bridge.tsx");assert(copyBridge.includes('searchParams.get("intake_id")'),"Policy-copy reuse must recover Intake context from the authoritative onboarding URL rather than relying only on origin-scoped session state");assert(copyBridge.includes("verifyPolicyIntakeCurrentPolicyCopy(intakeId)"),"Policy-copy reuse must be server-verified before bypassing the upload modal");assert(copyBridge.includes('sessionStorage.setItem(KEY'),"Verified Intake context must restore the existing Policy Save confirmation contract");
const routeEnhancements=read("components/policy-route-enhancements.tsx");assert(routeEnhancements.includes("PolicyIntakeCopyReuseBridge"),"Policy routes must mount the Intake copy reuse bridge before save confirmation");

const handoff=read("app/policy-intakes/handoff-actions.ts");
assert(handoff.includes("buildPolicyOcrOnboardingUpdate"),"Operations handoff must reuse the governed OCR onboarding mapper");
assert(handoff.includes('cpaOpted:"No"'),"OCR liability amount must not silently opt owner-driver CPA in");
assert(handoff.includes("loadPolicyIntakeDuplicateMatches(admin,[intake])"),"Policy Onboarding handoff must re-check duplicate status server-side");
assert(handoff.includes("duplicate and cannot be sent to Policy Onboarding")&&handoff.includes("duplicate and cannot continue in Policy Onboarding"),"Duplicate intakes must be blocked both before handoff and when reopening an existing onboarding draft");
assert(handoff.includes("resolveConfirmedIntakeCustomerId"),"Policy Intake handoff must re-confirm mobile matches against insured identity");
assert(handoff.includes("ocrInsuredName"),"Existing Intake drafts must use OCR insured identity to defend against legacy phone-only matches");
const onboardingActions=read("lib/policy-onboarding-engine.ts");
assert(onboardingActions.includes("selectedIdentityMatches"),"Policy booking must validate a preselected customer against the submitted insured name and mobile");
assert(onboardingActions.includes("if (!selectedIdentityMatches) selectedCustomerId = null"),"Stale or phone-only customer selections must be cleared before policy booking");
const migration=read("../../supabase/migrations/202608240001_policy_intake_workflow.sql");assert(migration.includes("create table if not exists public.policy_intake_requests"),"Intake table migration missing");assert(migration.includes("enable row level security"),"Intake table must enable RLS");assert(migration.includes("revoke all on public.policy_intake_requests from anon, authenticated"),"Browser roles must not receive direct intake-table access");
const lineage=read("../../supabase/migrations/20260824164500_policy_intake_document_lineage.sql");assert(lineage.includes("create table if not exists public.policy_intake_documents"),"Intake document history migration missing");assert(lineage.includes("source_intake_id"),"Official policy document must retain its source intake lineage");
const permissions=read("lib/permission-management.ts");assert(permissions.includes('label:"Initiate policy intake"'),"Permission UI must use Initiate terminology");assert(permissions.includes('label:"Review policy intake"'),"Permission UI must use Review terminology");assert(permissions.includes('label:"Finalize policy intake"'),"Permission UI must expose separate Finalize authority");
const navigation=read("components/claim-manager/app-navigation.tsx");assert(navigation.includes('key:"policy-intakes"'),"Fleet navigation must contain a Policy Intakes group");assert(navigation.includes('href:"/policy-intakes/new"'),"Sales intake creation link missing");
const bridgeIssue=read("app/api/partner/policy-intakes/bridge/issue/route.ts");
const bridgeConsume=read("app/api/partner/policy-intakes/bridge/consume/route.ts");
const bridgeContinue=read("app/api/partner/policy-intakes/bridge/continue/route.ts");
const bridgePage=read("app/policy-intakes/bridge/page.tsx");
const bridgeCrypto=read("lib/partner-intake-web-bridge.ts");
const bridgeMigration=read("../../supabase/migrations/20261113055000_partner_policy_intake_web_handoff_tickets.sql");
const middleware=read("middleware.ts");
assert.match(bridgeIssue,/getPartnerEmployeeIntakeReadScope/, "Bridge issuance enforces scoped employee visibility");
assert.match(bridgeIssue,/hasEffectiveCapability\(profile, "finalize_policy_intakes", "approve"\)/, "Bridge issuance requires finalizer approval");
assert.match(bridgeIssue,/expected_reviewer_id !== intake.assigned_to_profile_id/, "Takeover confirmation must match the exact reviewer");
assert.match(bridgeIssue,/loadPolicyIntakeDuplicateMatches/, "Duplicate intake must not be bridged");
assert.match(bridgeConsume,/\.delete\(\)\.eq\("code_hash", code_hash\)/, "Redeeming a bridge ticket must be atomic and single-use");
assert.match(bridgeConsume,/\.auth\.getUser\(session.access_token\)/, "Bridge verifies the actual Supabase identity");
assert.match(bridgeContinue,/intent\.expected_reviewer_id/, "Website must recheck assignment at commit");
assert.match(bridgeContinue,/preparePolicyIntakeHandoff\(intent.intake_id, intent.take_over\)/, "Resume reuses existing authorized draft handoff");
assert.match(bridgePage,/window\.history\.replaceState/, "Remove one-use code fragment before network calls");
assert.match(bridgePage,/window\.location\.replace\(result.path\)/, "Successful handoff opens Policy Onboarding");
assert.match(bridgeCrypto,/AES-GCM/, "Bridge keeps sessions encrypted at rest");
assert.match(bridgeCrypto,/PARTNER_INTAKE_BRIDGE_KEY/, "Bridge requires a configured encryption key");
assert.match(bridgeMigration,/enable row level security/, "Single-use ticket table must enforce RLS");
assert.match(bridgeMigration,/revoke all on public\.partner_policy_intake_web_handoff_tickets/, "No public ticket reads");
assert.match(middleware,/pathname === "\/policy-intakes\/bridge"/, "Only the bridge entry may bypass initial website cookie check");
assert.doesNotMatch(middleware,/pathname === "\/policies\/new"\) return NextResponse.next/, "Onboarding must stay behind portal authentication");

console.log("policy intake workflow regression: ok");
const rejectButton=read("components/policy-intake-reject-button.tsx");
const rejectDetail=read("app/policy-intakes/[id]/page.tsx");
assert(rejectButton.includes('updatePolicyIntakeStatus(id, "rejected", reason.trim())')
  && rejectButton.includes("Confirm Rejection")
  && rejectButton.includes("Reason for rejection")
  && rejectButton.includes("reason.trim().length >= 10")
  && rejectButton.includes('role="alertdialog"'),
  "Manual reviewer rejection must require a reason and an explicit confirmation modal");
assert(rejectDetail.includes('data.processing_lane === "manual"')
  && rejectDetail.includes("PolicyIntakeRejectButton")
  && rejectDetail.includes("PolicyIntakeHandoffButton"),
  "Keep the existing Intake detail layout and place rejection beside the existing manual onboarding action");
assert(actions.includes('.eq("processing_lane","manual").is("final_policy_id",null)')
  && actions.includes('reason of 10–1000 characters'),
  "The rejection backend must enforce manual ownership, unbooked state and a mandatory meaningful reason");

assert(intakeList.includes("const rows = allRows;") && workspace.includes('if (view === "all") return true;'), "All Records must retain both authorized lanes");
assert(workspace.includes('if (["open","action","in_review","processing","mine"].includes(view) && !isManualWork(row)) return false;'), "Actionable views must remain manual only");
assert(workspace.includes("Intake Type") && workspace.includes('row.ai_queue_state === "pending"') && workspace.includes('row.policy_type !== "motor"'), "Show lane but only expose safe current AI queue retries for open Motor intakes");
assert(detail.includes('!duplicateBlocked && data.processing_lane === "manual" && owner'), "Only manual intakes can receive correction uploads");
assert(actions.includes('intake.processing_lane!=="manual"') && actions.includes('data.processing_lane!=="manual"'), "Both replacement upload stages must reject automatic intakes");
