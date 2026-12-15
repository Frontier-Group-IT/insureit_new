import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(resolve(root, file), "utf8");
const stages = read("components/claim-manager/operations-claim-stages.tsx");
const claimIntimation = read("components/final-documents/final-documents-workspace-v2.tsx");
const heading = read("components/spot-survey/spot-survey-workspace-v2.tsx");

for (const [stage, next] of [
  ["claim_intimation", "work_approval"],
  ["work_approval", "repair_ri"],
  ["repair_ri", "billing"],
]) {
  assert.match(stages, new RegExp('\\{ key: "' + stage + '"'));
  assert.match(stages, new RegExp('\\{ key: "' + next + '"'));
}
assert.match(stages, /nextStageKey: nextStageKeyFor\(milestoneKey\)/);
assert.match(stages, /completedFinalStage: milestoneKey === "payment_encashment" && result\.advanced/, "Redirect eligibility must require server-confirmed Stage 9 advancement.");
assert.match(stages, /if \(!result\.ok\) return \{ ok: false/, "Failed stage saves must not redirect.");
assert.match(stages, /if \(state\.completedFinalStage\) \{[\s\S]*?router\.replace\("\/claims"\);[\s\S]*?return;/, "Successful final-stage completion must return to Operations Claim Register.");
assert.match(stages, /if \(state\.completedFinalStage\)[\s\S]*?if \(state\.nextStageKey\)/, "Final redirect must take priority over ordinary stage navigation.");

assert.match(stages, /setSelectedKey\(state\.nextStageKey\)/);
assert.match(stages, /if \(!spotState\.ok\) return;/, "Failed Spot Intimation saves must not navigate.");
assert.match(stages, /const nextKey = nextStageKeyFor\("spot_intimation"\)/, "Stage 1 Save Details should target Spot Status.");
assert.match(stages, /const canOpenNext = unrestrictedStageEditing \|\| journeyComplete \|\| activeIndex >= 1/, "Only already accessible next stages may open.");
assert.match(stages, /if \(nextKey && canOpenNext\) \{[\s\S]*?setSelectedKey\(nextKey\);[\s\S]*?router\.replace\(\x60\/claims\/\$\{claimId\}\?stage=\$\{nextKey\}\x60\);/, "Successful Stage 1 save must navigate to next stage.");
assert.match(stages, /await saveInternalSpotIntimationDetailsWithFeedback\(claimId, formData\)/, "Save Details must use server-safe feedback without automatic workflow advancement.");
const internalSpotActions = read("app/claims/internal-spot-intimation-actions.ts");
assert.match(internalSpotActions, /await saveInternalSpotIntimationDetails\(claimId, formData\)/, "The feedback wrapper must call the original authorized save-only action.");

assert.match(stages, /router\.replace\(\`\$\{partnerManagedJourney/);
assert.match(stages, /selected\.key === "spot_status" \? "grid-cols-4 gap-2 items-start"/, "Spot Status stays in four columns without scrolling at all widths.");
assert.match(stages, /selected\.key === "spot_status" \|\| selected\.key === "billing"/, "Stage 2 inputs must use full available grid width.");
assert.match(stages, /selected\.key === "spot_status" \? "text-\[8px\]" : "text-\[9px\]"/, "Only Spot Status labels should be smaller.");
assert.match(stages, /selected\.key === "spot_status" \|\| selected\.key === "delivery_order" \|\| selected\.key === "vehicle_delivery" \|\| selected\.key === "payment_encashment" \|\| selected\.key === "work_approval" \? "mt-3 flex min-h-10 flex-wrap items-center justify-end gap-2"/, "Stage 2 and Work Approval Save footer have no extra divider.");
assert.match(stages, /className="mt-1 block h-\[34px\] w-full/, "Stage 2 text controls must keep 34px height.");
assert.match(stages, /billingCompact \? "mt-1 h-\[34px\] max-w-full/, "Stage 2 date input must preserve 34px height.");
assert.ok(stages.includes('selected.key === "payment_encashment" ? "w-full grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1.05fr)_minmax(0,1.05fr)_minmax(0,0.85fr)] gap-2 items-start"'), "Stage 9 has five aligned single-row columns.");
assert.ok(stages.includes('selected.key === "work_approval" ? "min-w-[900px] !grid-cols-5 items-start"'), "Stage 4 aligns five fields at wide desktop widths.");
assert.ok(stages.includes('selected.key === "payment_encashment" || selected.key === "delivery_order" || selected.key === "vehicle_delivery" || selected.key === "work_approval" ? "" : "max-w-[254px]"'), "Stage 4 and Stage 9 Yes/No controls use their grid cell widths.");
assert.ok(stages.includes('const useAppDatePicker = field.type === "date"'), "Native date behavior is preserved.");
assert.match(stages, /sm:grid-cols-2/, "Keep responsive narrow-screen wrapping.");
assert.match(stages, /name: "depreciation_slip_submitted"/);
assert.match(stages, /name: "satisfaction_voucher_submitted"/);
assert.match(stages, /name: "documents_submit_date"/);
assert.match(stages, /name: "payment_received_date"/);
assert.match(stages, /name: "payment_received_amount"/);
assert.match(claimIntimation, /closeClaimNumberPrompt\(advanceToWorkApproval = advanceAfterClaimNumber\)/);
assert.match(claimIntimation, /if \(advanceToWorkApproval\) \{[\s\S]*?router\.replace\(\`\/claims\/\$\{claimId\}\?stage=work_approval\`\);[\s\S]*?return;/);
assert.match(claimIntimation, /onClick=\{\(\) => closeClaimNumberPrompt\(\)\}/);
assert.match(claimIntimation, /closeClaimNumberPrompt\(advanceAfterClaimNumber\)/);
assert.doesNotMatch(claimIntimation, /router\.replace\(\`\/claims\/\$\{claimId\}\?stage=work_approval\`\);\s*router\.refresh\(\)/);



assert.match(heading, /\{heading\}/);
assert.match(heading, /<Image src=\{claimHeaderIcons\.claim\} alt="" width=\{34\}/);
assert.match(heading, /rounded-xl border border-white bg-white/);

console.log("Operations Claim Journey save navigation, Stage 9 layout and 3D heading regression passed.");


// Compact inputs preserve the dedicated submit footer and Vehicle Delivery date variant.
assert.match(stages, /grid min-w-0 items-start gap-2 \$\{selected.key === "payment_encashment" \|\| selected.key === "billing" \|\| selected.key === "delivery_order" \|\| selected.key === "spot_status" \? "" : "sm:grid-cols-2"\}/);
assert.match(stages, /<AppStyleDateInput name=\{field.name\} value=\{value\} required=\{required\} compact billingCompact=\{selected.key === "billing"\} vehicleDeliveryCompact=\{selected.key === "vehicle_delivery"\} \/>/);
assert.ok(stages.includes('vehicleDeliveryCompact ? "h-[34px] max-w-full px-3"'));
assert.ok(stages.includes('h-[34px] text-[12px]'));
assert.match(stages, /mt-4 flex min-h-10 flex-wrap items-center justify-end gap-2 border-t border-\[#D9E3F0\] pt-3/);
assert.ok(stages.includes('selected.key === "repair_ri" ? "" : selected.key === "vehicle_delivery" ? "" : "max-w-[260px]"'));

// Delivery Order input labels and inputs occupy three bounded columns, including narrow-screen scrolling.
assert.ok(stages.includes('selected.key === "delivery_order" ? "min-w-[720px] grid-cols-[repeat(3,minmax(0,1fr))] gap-2 items-start"'));
assert.ok(stages.includes('selected.key === "delivery_order" || selected.key === "work_approval" ? "w-full overflow-x-auto pb-1" : ""'));
assert.ok(stages.includes('selected.key === "payment_encashment" || selected.key === "delivery_order" || selected.key === "spot_status" ? "mt-1 block w-full min-w-0" : ""'));

// Spot Status has four equal-width columns, block headings and aligned compact controls with no scroll.
assert.ok(stages.includes('selected.key === "spot_status" ? "grid-cols-4 gap-2 items-start"'));
assert.ok(stages.includes('selected.key === "spot_status" ? "!whitespace-normal" : ""'));
assert.ok(stages.includes('selected.key === "spot_status" ? "block min-h-8 lg:min-h-4 leading-4 break-words"'));
assert.doesNotMatch(stages,/selected.key === "spot_status" \? "w-full overflow-x-auto"/);

// Payment Encashment must fit all five headings and controls in one full-width row with no horizontal scrollbar.
assert.ok(stages.includes('selected.key === "payment_encashment" ? "w-full grid-cols-[minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1.05fr)_minmax(0,1.05fr)_minmax(0,0.85fr)] gap-2 items-start'));
assert.ok(stages.includes('selected.key === "payment_encashment" ? "gap-1" : "gap-2"'), "Compact Yes/No groups must conserve width.");
assert.ok(stages.includes('selected.key === "payment_encashment" ? "min-h-8 whitespace-normal break-words"'), "Payment headings wrap within their grid cells.");
assert.ok(stages.includes('selected.key === "payment_encashment" ? "block min-h-8 whitespace-normal break-words leading-4"'), "Date and amount headings align over inputs.");
assert.doesNotMatch(stages,/selected.key === "payment_encashment" \? "w-full overflow-x-auto/, "Payment stage must not enable scrolling.");
assert.doesNotMatch(stages,/min-w-\[1120px\]/, "Payment stage must not force a 1120px minimum width.");

// All nine Operations Claim Journey stages use white primary form/detail backgrounds.
assert.ok(stages.includes('className="mt-3 rounded-xl border border-[#D9E6F7] bg-white p-3"'));
assert.ok(stages.includes('className="rounded-xl border border-[#D9E6F7] bg-white p-4"'));
assert.ok(stages.includes('operations-claim-motion-nav grid grid-cols-9'));
assert.ok(stages.includes('bg-[#EAF2FF] p-2'), "Keep stage-navigation blue.");
assert.doesNotMatch(stages,/bg-\[#F8FBFF\] p-[34]/);

const pdfPage = read("app/claims/[id]/page.tsx");
const pdfRoute = read("app/claims/[id]/download/route.ts");
const pdfEligibility = read("lib/operations-completed-claim.ts");
assert.match(pdfPage, /operationsClaimPdfReady\(claim.current_status, pdfMilestones/);
assert.match(pdfRoute, /operationsClaimPdfReady\(claim.current_status, milestones, history\)/);
assert.match(pdfRoute, /canAccessCustomer\(profile.id, profile.role, claim.customer_id, "view_claims"\)/);
assert.match(pdfEligibility, /if \(!\["Claim Complete", "Settled", "Closed"\].includes\(status\)\) return false/);
assert.match(pdfEligibility, /if \(conflicting\) return false/);
assert.match(pdfEligibility, /completed.has\(stage.key\) \|\| recorded.has\(stage.key\)/);
assert.match(pdfRoute, /legacyPdfStageFields\(row.details\)/);
assert.match(heading, /\{headerActions\}[\s\S]*?href="\/claims"[^\n]*>Back/);
assert.match(stages, /disabled=\{externalExplicitSave \? !formDirty : trackChanges && selectedSaveOnly && !formDirty\}/);
assert.match(stages, /disabled=\{externalExplicitSave \? !spotDirty : trackChanges && !spotCurrentEditable && !spotDirty\}/);
assert.match(stages, /claimFormSignature\(form\) !== baselineRef.current/);
assert.match(stages, /onClick=\{cancelStage\}/);
assert.doesNotMatch(stages, /disabled=\{spotSubmitting\}[\s\S]{0,80}onClick=\{cancelStage\}/);
assert.match(claimIntimation, /disabled=\{isPending \|\| \(externalExplicitSave \? !detailsDirty[^}]*: \(!allowStageAdvance && !detailsDirty && !showClaimNumberPrompt\)\)\}/, "Completed claims stay save-only and require edits unless a missing internal insurer claim number needs the existing prompt.");
assert.match(claimIntimation, /if \(externalExplicitSave \|\| !allowStageAdvance \|\| !dirtyDetailFieldsRef.current.size\) return/);
console.log("Completed Operations PDF parity, save-only dirty state and Cancel navigation contracts passed.");

const customerStage = read("app/customer/(protected)/claims/[id]/stage/[stage]/page.tsx");
const customerJourney = read("components/customer-portal/customer-internal-completed-journey.tsx");
const customerDraft = read("components/customer-portal/customer-claim-stage-draft-form.tsx");
const customerSubmit = read("components/customer-portal/customer-claim-stage-submit.tsx");
assert.match(stages, /const externalExplicitSave = unrestrictedStageEditing && !partnerReadOnlyJourney && !partnerManagedJourney && !partnerInternalStageOne/);
assert.match(stages, /if \(externalExplicitSave\) \{ setFormDirty\(false\); setSpotDirty\(false\); setStageResetVersion/);
assert.match(pdfPage, /<FinalDocumentsWorkspaceV2 externalExplicitSave=\{isExternalOperationsClaim\}/);
assert.match(customerStage, /const canEditStage = external && \(selected.key === "spot_intimation" \?/);
assert.match(customerStage, /externalStageForm=\{completedExternalJourney \? externalStageForm : undefined\}/);
assert.match(customerStage, /externalStageFooter=\{completedExternalJourney \? externalStageFooter : undefined\}/);
assert.match(customerJourney, /externalEditAvailable && !externalStageForm/);
assert.match(customerDraft, /signature\(form\) !== baseline.current && form.checkValidity\(\)/);
assert.match(customerDraft, /clearCustomerClaimDraft\(key\); setResetVersion/);
assert.match(customerSubmit, /disabled=\{saving !== null \|\| \(explicitSave && !canSave\)\}/);
assert.match(customerSubmit, /external-claim-reset/);
console.log("External-only explicit stage editing and cancel regression passed.");

// External customer Stage 1 uses scoped edit-only correction and preserves workflow state.
const customerActions = read("app/customer/(protected)/claims/[id]/stage/[stage]/actions.ts");
assert.match(customerActions, /async function saveCustomerExternalSpotCorrection\(form: FormData, navigate: boolean\)/);
assert.match(customerActions, /isExternalCustomerClaim\(claim\) \|\| claim.claim_service_mode !== "self_managed"/);
assert.match(customerActions, /claim.current_status === "Draft"/);
assert.match(customerActions, /\.eq\("id", claim.id\)\.eq\("customer_id", account.id\)/);
assert.match(customerActions, /\.eq\("claim_service_mode", "self_managed"\)\.neq\("current_status", "Draft"\)/);
assert.match(customerActions, /if \(String\(form.get\("stage"\) \|\| ""\) === "spot_intimation"\) return saveCustomerExternalSpotCorrection\(form, navigate\)/);
assert.doesNotMatch(customerActions.slice(customerActions.indexOf("async function saveCustomerExternalSpotCorrection"), customerActions.indexOf("export async function saveCustomerExternalStage")), /milestone_status:|current_status:|save_self_managed_milestone/);
assert.match(customerStage, /const externalSpotForm = canEditStage && selected.key === "spot_intimation"/);
assert.match(customerStage, /CustomerClaimStageDraftForm key=\{"external-spot:" \+ claim.id \+ ":" \+ account.id\} explicitSave/);
assert.match(customerStage, /externalStageForm = externalSpotForm \?\?/);
assert.match(customerStage, /selected.key==="spot_intimation" && completed && !canEditStage/);
assert.match(pdfPage, /const externalDriverName = claim.claim_service_mode === "self_managed" \? claim.accident_description\?\.match/);
assert.match(pdfPage, /externalDriverInjury = claim.claim_service_mode === "self_managed" \? readDriverInjury\(claim.customer_driver_injury\) : null/);
console.log("Customer external Stage 1 inline editing, scope and save-only regression passed.");

assert.match(pdfPage, /driver_name: externalDriverName \?\? externalMilestoneSpot.driver_name/, "Preserve broker-managed and legacy customer milestone details when no customer correction exists");
