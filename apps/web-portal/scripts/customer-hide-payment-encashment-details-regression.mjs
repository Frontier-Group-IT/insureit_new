import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const completed = read("../components/customer-portal/customer-internal-completed-journey.tsx");
const stagePage = read("../app/customer/(protected)/claims/[id]/stage/[stage]/page.tsx");
const stageFields = read("../lib/customer-claim-stage-fields.ts");

// Completed internal stages keep their title and green check, without a
// redundant "Completed" subtitle or a second "... Details" heading.
assert.ok(completed.includes('<section key={stage.key}'));
assert.ok(completed.includes('{stage.label}</span>'));
assert.ok(completed.includes('<Check className="h-4 w-4"/>'));
assert.ok(!completed.includes('const status = "Completed"'));
assert.ok(!completed.includes('{status}</span>'));
assert.ok(!completed.includes('stage.label+" Details"'));
assert.ok(!completed.includes('Accident & Spot Intimation Details'));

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

// Only fully completed internal claims consume the remaining desktop workspace.
const layoutCss = read("../app/customer/(protected)/claims/[id]/stage/[stage]/customer-claim-reference.css");
assert.ok(stagePage.includes('allNineCompleted ? "customer-completed-claim-page" : "space-y-3"'));
for (const name of ["body","nav","panel","stage","details"]) assert.ok(completed.includes("customer-completed-claim-" + name));
assert.ok(layoutCss.includes(".customer-navigation-content:has(.customer-completed-claim-page) { height:100dvh; }"));
assert.ok(layoutCss.includes(".customer-completed-claim-details { flex:1 1 0; min-height:0; overflow-y:auto; }"));
assert.ok(layoutCss.includes("@media (min-width:1024px) and (min-height:650px)"));

// Completed-only reference header retains saved values and existing artwork.
assert.ok(header.includes('const completedReference = allNineCompleted && Boolean(completedFinancialSummary)'));
assert.ok(header.includes('completedFinancialSummary?.claimNumber'));
assert.ok(stagePage.includes('estimate: milestoneAmount("claim_intimation", "estimate_amount")'));
assert.ok(stagePage.includes('claimNumber: claim.insurer_claim_no?.trim() || null'));
assert.ok(header.includes('Track your claim progress'));
assert.ok(header.includes('h-10 w-10 shrink-0 place-items-center rounded-full'));
assert.ok(header.includes('xl:grid-cols-4'));
assert.ok(header.includes('/assets/customer-3d-icons/claims.png'));
assert.ok(header.includes('CustomerClaimLogo'));
assert.ok(layoutCss.includes('.completed-claim-reference-header'));
assert.ok(layoutCss.includes('.completed-claim-reference-field:not(:nth-child(5n))'));

// Shared reference injury display: retain saved data, original conditional behavior and artwork.
const injuryStrip = read("../components/claim-driver-injury-strip.tsx");
assert.ok(completed.includes("<ClaimDriverInjurySummary injury={spot.injury}"));
assert.ok(stagePage.includes("<ClaimDriverInjurySummary injury={injury}"));
assert.ok(injuryStrip.includes("/assets/customer-3d-icons/driver-injury-accident.webp"));
assert.ok(injuryStrip.includes("bg-[#E6EEFC]"));
assert.ok(injuryStrip.includes('value ? "Yes" : "No"'));
assert.ok(injuryStrip.includes("injury.driver_injured ?"));
assert.ok(injuryStrip.includes("injury.driver_deceased"));
assert.ok(injuryStrip.includes("injury.driver_injury_remarks"));
const injuryEdit = read("../app/customer/(protected)/spot-intimation/spot-intimation-save-form.tsx");
const injuryOps = read("../components/claim-manager/operations-claim-stages.tsx");
for (const source of [injuryEdit, injuryOps]) { assert.ok(source.includes("<ClaimDriverInjuryArtwork />")); assert.ok(source.includes("bg-[#E6EEFC]")); }

assert.ok(header.includes('label:"Delivery Order",value:completedFinancialSummary.deliveryOrder,icon:"/assets/Custom-Icons/optimized-128/claim-intimation.png"'), "Delivery Order must use the existing visible claim document artwork");
