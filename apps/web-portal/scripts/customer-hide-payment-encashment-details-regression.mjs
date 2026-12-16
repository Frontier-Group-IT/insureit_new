import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const completed = read("../components/customer-portal/customer-internal-completed-journey.tsx");
const stagePage = read("../app/customer/(protected)/claims/[id]/stage/[stage]/page.tsx");
const stageFields = read("../lib/customer-claim-stage-fields.ts");

// Completed internal stages keep their title and green check, without a
// redundant "Completed" subtitle or a second "... Details" heading.
assert.ok(completed.includes('<section key={stage.key}'));
assert.ok(completed.includes('{stage.label}{allNineCompleted ? <span'), "Completed stage numbering appears beside the stage title");
assert.ok(completed.includes('{INTERNAL_JOURNEY_STAGES.findIndex(item => item.key === stage.key) + 1}/{INTERNAL_JOURNEY_STAGES.length}'), "Completed stages display n/9");
assert.ok(!completed.includes(' · Completed</span>'), "Remove redundant right-side Stage n of 9 · Completed badge");
assert.ok(completed.includes('<Check className="h-4 w-4"/>'));
assert.ok(!completed.includes('const status = "Completed"'));
assert.ok(!completed.includes('{status}</span>'));
assert.ok(!completed.includes('stage.label+" Details"'));
assert.equal((completed.match(/aria-label="Accident & Spot Intimation Details"/g) ?? []).length, 1);
assert.match(completed,/allNineCompleted && stage.key === "spot_intimation" \? <section aria-label="Accident & Spot Intimation Details"/, "Only completed Spot Intimation gets the approved details heading");

// All completed stages, including Payment Encashment, use the same saved
// milestone fields and fallback for missing recorded details.
assert.ok(!completed.includes('stage.key !== "payment_encashment"'));
assert.ok(completed.includes('const details = milestone?.details ?? {}'));
assert.ok(completed.includes('CUSTOMER_EXTERNAL_STAGE_FIELDS[stage.key]'));
assert.ok(completed.includes('details[field.key]'));
assert.ok(completed.includes('{[...fields,...extra].map('));
assert.ok(completed.includes('No details recorded for this stage yet.'));
assert.ok(stageFields.includes('payment_encashment: ['));
for (const key of ["depreciation_submitted", "satisfaction_submitted", "documents_submit_date", "payment_received_date", "payment_received_amount"]) {
  assert.ok(stageFields.includes('key: "' + key + '"'), 'Payment Encashment field missing: ' + key);
}

// Existing stage-specific document/evidence areas and route remain intact.
assert.ok(completed.includes('stage.key === "spot_intimation"'));
assert.ok(completed.includes('stage.key === "claim_intimation"'));
assert.ok(stagePage.includes("<CustomerInternalCompletedJourney"));

// Display-only change: no claim/milestone mutations or authorization changes.
assert.ok(!completed.includes(".update("));
assert.ok(!completed.includes(".delete("));

// Dashboard is limited to all nine completed internal stages; partial claims retain their stacked details.
const header = read("../components/customer-portal/customer-claim-stage-strip.tsx");
assert.ok(completed.includes("const allNineCompleted = completedStages === INTERNAL_JOURNEY_STAGES.length"));
assert.ok(completed.includes(".filter(stage => !allNineCompleted || stage.key === selectedStage.key)"));
assert.ok(completed.includes('aria-label="Completed claim stages"'));
assert.ok(completed.includes('prefetch={false}'));
assert.ok(completed.includes('query: { account: accountId }'));
assert.ok(stagePage.includes("selectedKey={selected.key}"));
assert.ok(stagePage.includes("completedFinancialSummary={allNineCompleted ?"));
assert.ok(header.includes("allNineCompleted && completedFinancialSummary"));
for (const key of ["bill_amount","do_amount","payment_received_amount"]) assert.ok(stagePage.includes(key));
assert.ok(header.includes('currency:"INR"'));
assert.ok(header.includes(' : "—"'));
assert.ok(completed.includes('allNineCompleted ? "grid-cols-1 sm:grid-cols-2 xl:grid-cols-5"'), "Fully completed stages must fit five detail fields in one desktop row while preserving responsive stacking.");
console.log("Customer completed journey compact labels, five-column dashboard and Payment Encashment regression passed");

// Only fully completed internal claims use the natural-height dashboard layout.
const layoutCss = read("../app/customer/(protected)/claims/[id]/stage/[stage]/customer-claim-reference.css");
assert.ok(stagePage.includes('allNineCompleted ? "customer-completed-claim-page" : "space-y-3"'));
for (const name of ["body","nav","panel","stage","details"]) assert.ok(completed.includes("customer-completed-claim-" + name));
const completedHeightCss = layoutCss.slice(layoutCss.indexOf("/* Fully completed internal claims"), layoutCss.indexOf("/* Approved completed internal header:"));
assert.ok(completedHeightCss.includes(".customer-completed-claim-body { flex:1 0 auto;"));
assert.ok(completedHeightCss.includes(".customer-completed-claim-details { flex:1 0 auto; overflow:visible; }"));
assert.ok(completedHeightCss.includes("@media (min-width:1024px)"));
assert.doesNotMatch(completedHeightCss, /overflow-y:auto|height:100dvh|grid-template-rows:minmax\(0,1fr\)|flex:1 1 0/, "Completed stages must use natural height and outer-page scrolling");

// Completed-only reference header retains saved values and existing artwork.
assert.ok(header.includes('const completedReference = allNineCompleted && Boolean(completedFinancialSummary)'));
assert.ok(header.includes('completedFinancialSummary?.claimNumber'));
assert.ok(stagePage.includes('estimate: milestoneAmount("claim_intimation", "estimate_amount")'));
assert.ok(stagePage.includes('claimNumber: claim.insurer_claim_no?.trim() || null'));
assert.ok(!header.includes('Track your claim progress'), 'Approved subtitle removal must remain in effect');
assert.ok(header.includes('h-10 w-10 shrink-0 place-items-center rounded-full'));
assert.ok(header.includes('xl:grid-cols-5'));
assert.ok(header.includes('/assets/customer-3d-icons/claims.png'));
assert.ok(header.includes('CustomerClaimLogo'));
assert.ok(layoutCss.includes('.completed-claim-reference-header'));
assert.ok(layoutCss.includes('.completed-claim-reference-field:not(:nth-child(5n))'));

// Shared reference injury display: retain saved data, original conditional behavior and artwork.
const injuryStrip = read("../components/claim-driver-injury-strip.tsx");
assert.ok(completed.includes("<ClaimDriverInjurySummary injury={spot.injury}"));
assert.ok(stagePage.includes("<ClaimDriverInjurySummary injury={injury}"));
assert.ok(injuryStrip.includes("/assets/customer-3d-icons/driver-injury-accident.webp"));
assert.ok(injuryStrip.includes("border border-[#DCE2EA] bg-white"));
assert.ok(injuryStrip.includes('value ? "Yes" : "No"'));
assert.ok(injuryStrip.includes("injury.driver_injured ?"));
assert.ok(injuryStrip.includes("injury.driver_deceased"));
assert.ok(injuryStrip.includes("injury.driver_injury_remarks"));
const injuryEdit = read("../app/customer/(protected)/spot-intimation/spot-intimation-save-form.tsx");
const injuryOps = read("../components/claim-manager/operations-claim-stages.tsx");
for (const source of [injuryEdit, injuryOps]) { assert.ok(source.includes("<ClaimDriverInjuryArtwork />")); assert.ok(source.includes("bg-white px-3 py-2")); }

assert.ok(header.includes('label:"Delivery Order",value:completedFinancialSummary.deliveryOrder,icon:"/assets/Custom-Icons/optimized-128/claim-intimation.png"'), "Delivery Order must use the existing visible claim document artwork");


// Claim control number determines only the displayed policy source. Execute the
 // actual route expression against legacy, contradictory, and fallback records.
const policySourceBlock = stagePage.match(/const claimPrefix=claim\.claim_no\.trim\(\)\.toUpperCase\(\);\s*const policySource=[\s\S]*?:"—";/);
assert.ok(policySourceBlock, "Policy source must prioritize normalized claim control prefixes.");
const resolveDisplayedPolicySource = new Function("claim", policySourceBlock[0] + "\nreturn policySource;");
const noLink = { policy_service_source: null, policy_id: null, external_policy_id: null };
for (const [claim_no, overrides, expected] of [
  ["SIBL/1164", {}, "Sankalp Policy"],
  [" sibl/123 ", { policy_service_source: "external", external_policy_id: "external" }, "Sankalp Policy"],
  ["EXT/123", {}, "External Policy"],
  ["ext/123", { policy_service_source: "sibl", policy_id: "internal" }, "External Policy"],
  ["OTHER/123", { policy_service_source: "external" }, "External Policy"],
  ["OTHER/123", { external_policy_id: "external" }, "External Policy"],
  ["OTHER/123", { policy_service_source: "sibl" }, "Sankalp Policy"],
  ["OTHER/123", { policy_id: "internal" }, "Sankalp Policy"],
  ["OTHER/123", {}, "—"],
]) assert.equal(resolveDisplayedPolicySource({ ...noLink, ...overrides, claim_no }), expected, claim_no);
assert.ok(stagePage.includes("const external=isExternalCustomerClaim(claim);"), "Do not change claim classification or workflow.");
assert.ok(stagePage.includes("policySource,") && stagePage.includes("insurer:claim.insurer_name,policySource}}"), "Both header render paths must receive the resolved source.");
console.log("Customer Claim Journey display-only policy source prefix regression passed.");

 // External completed claims use the same dashboard only after all nine persisted stages are complete.
 assert.ok(stagePage.includes('projection?.completed === true && INTERNAL_JOURNEY_STAGES.every'));
 assert.ok(stagePage.includes('completedExternalJourney && (canEditStage || q.mode !== "edit") && !selectedRequest'));
 assert.ok(stagePage.includes('completedCount={completedJourneyStages}'));
 assert.ok(stagePage.includes('externalEditAvailable={completedExternalJourney &&'));
 assert.ok(completed.includes('allNineCompleted && externalEditAvailable'));
 assert.ok(completed.includes('mode: "edit"'));
 assert.ok(completed.includes('<ExternalClaimBillUpload mode="customer"'));
 const register = read("../app/customer/(protected)/claims/page.tsx");
 assert.ok(register.includes('completedExternalJourney ? INTERNAL_JOURNEY_STAGES[0].key'));
 assert.ok(register.includes('completedExternalJourney ? "" : "&mode=edit"'));
 console.log("External completed customer journey parity and edit escape regression passed.");

const copyResolver = read("../lib/customer-claim-policy-copy.ts");
const copyRoute = read("../app/customer/(protected)/claims/[id]/policy-copy/route.ts");
assert.ok(header.indexOf('>Policy Copy</p>') > header.indexOf('label:"Amount Received"'));
assert.ok(header.includes('completedFinancialSummary.policyCopy.fileName?.trim() || "Policy copy"'));
assert.ok(!header.includes('>Open policy copy</a>'));
assert.ok(stagePage.includes('allNineCompleted ? await findCustomerClaimPolicyCopy'));
assert.ok(copyResolver.includes('claim.customer_id !== accountId'));
assert.ok(copyResolver.includes('findLinkedClaimPolicyCopy(admin, claim)'));
assert.ok(copyResolver.includes('.eq("claim_id", claim.id).eq("customer_id", accountId)'));
assert.ok(copyResolver.includes('.is("superseded_by_document_id", null)'));
assert.ok(copyResolver.includes('doc.verification_status !== "rejected"'));
assert.ok(copyRoute.includes('loadCustomerClaimDetail(account.id, id)'));
assert.ok(copyRoute.includes('createSignedUrl(document.storage_path, 60)'));
console.log("Completed customer claim Policy Copy column and customer-scope regression passed.");
