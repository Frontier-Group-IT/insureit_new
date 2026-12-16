import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = relative => readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
const page = read("../app/customer/(protected)/claims/[id]/stage/[stage]/page.tsx");
const actions = read("../app/customer/(protected)/claims/[id]/stage/[stage]/actions.ts");
const popup = read("../components/customer-portal/customer-insurer-claim-number-popup.tsx");
const submit = read("../components/customer-portal/customer-claim-stage-submit.tsx");

assert.match(page, /q\.saved==="claim_intimation" && selected\.key==="work_approval" && external/, "Popup must follow successful external Stage 3 only.");
assert.match(page, /item\.milestone_key === "claim_intimation" && item\.milestone_status === "completed"/, "Stage 3 completion must be persisted.");
assert.match(page, /!claim\.insurer_claim_no\?\.trim\(\)/, "Do not prompt when number already exists.");
assert.match(page, /<CustomerInsurerClaimNumberPopup/, "Stage 4 must render popup.");
assert.match(page, /stage\/work_approval\?account=/, "Popup must continue into Stage 4.");
assert.match(actions, /key==="claim_intimation" && !editingCompleted\?"&saved=claim_intimation":""/, "Only initial Stage 3 completion marks the optional insurer-number transition.");
assert.match(submit, /saveCustomerClaimStageWithFeedback\(mode, data\)/, "Stage 3 must first save on the server.");

assert.match(popup, /Add insurer claim number\?/, "Match reference heading.");
assert.match(popup, /placeholder="Enter claim number"/);
assert.doesNotMatch(popup, /focus-within:ring-2/, "Insurer claim number input must not show a double outer focus ring.");
assert.match(popup, /focus:!ring-0 focus-visible:!outline-none/, "Nested input must not add its own border or focus outline.");
assert.match(popup, />\s*Not now\s*<\/button>/, "Optional skip is required.");
assert.match(popup, /Saving\.\.\." : "Continue"/, "Continue action must show save state.");
assert.match(popup, /role="dialog" aria-modal="true"/);
assert.match(popup, /router\.replace\(destination\)/, "Dismiss the one-time query parameter.");
assert.match(popup, /if \(!value\)/, "Require a number only on Continue.");
assert.match(popup, /setError\(result\.error\)/, "Show safe errors without losing text.");
assert.match(popup, /saveCustomerExternalInsurerClaimNumber\(accountId, claimId, value\)/);

assert.match(actions, /export async function saveCustomerExternalInsurerClaimNumber/, "Must use server-scoped action.");
assert.match(actions, /resolveCustomerWebScope\(accountId\)/);
assert.match(actions, /loadCustomerClaimDetail\(account\.id, claimId\)/);
assert.match(actions, /isExternalCustomerClaim\(claim\)/, "Internal claims must be excluded.");
assert.match(actions, /stageThree\.milestone_status/, "Must verify persisted Stage 3 milestone.");
assert.match(actions, /if \(claim\.insurer_claim_no\?\.trim\(\)\)/, "Cannot overwrite existing number.");
assert.match(actions, /\.eq\("id", claim\.id\)/);
assert.match(actions, /\.eq\("customer_id", account\.id\)/);
assert.match(actions, /\.is\("insurer_claim_no", null\)/, "Concurrent updates must not overwrite.");
assert.match(actions, /\.select\("id"\)\s*\.maybeSingle\(\)/, "Require evidence update succeeded.");
assert.doesNotMatch(actions.slice(actions.indexOf("export async function saveCustomerExternalInsurerClaimNumber"), actions.indexOf("/** Save incomplete Stage 3")), /service_role|createSupabaseAdminClient|claim_milestones"\)\.update/, "No privileged bypass or stage update.");
const strip = read("../components/customer-portal/customer-claim-stage-strip.tsx");
const button = read("../components/claim-manager/claim-number-header-button.tsx");
assert.ok(page.includes('activeIndex >= 3 && claim.claim_service_mode === "self_managed"'));
assert.ok(page.includes('Boolean(claim.insurer_claim_no?.trim()) || activeIndex >= 3'));
assert.ok(strip.includes('externalClaimNumber?.canAdd && !value?.trim()'));
assert.ok(strip.includes('accountId={accountId}'));
assert.ok(button.includes('saveCustomerExternalInsurerClaimNumber(accountId, claimId, value)'));
assert.ok(button.includes('setSaved(value); setOpen(false); router.refresh()'));
assert.ok(actions.includes('update.eq("insurer_claim_no", claim.insurer_claim_no)'));
console.log("External Stage 3 optional insurer claim number popup and later header regression passed.");


// Customer external Stage 1 correction uses the same scoped save flow as other inline stages.
const draftForm = read("../components/customer-portal/customer-claim-stage-draft-form.tsx");
const completedJourney = read("../components/customer-portal/customer-internal-completed-journey.tsx");
const stageOneSave = actions.slice(actions.indexOf("async function saveCustomerExternalSpotCorrection"), actions.indexOf("export async function saveCustomerExternalStage"));
assert.ok(stageOneSave.includes('resolveCustomerWebScope(String(form.get("account") || ""))'), "Stage 1 resolves the signed-in customer account.");
assert.ok(stageOneSave.includes("loadCustomerClaimDetail(account.id, claimId)"), "Stage 1 reloads the account-scoped claim.");
assert.ok(stageOneSave.includes('!isExternalCustomerClaim(claim) || claim.claim_service_mode !== "self_managed"'), "Internal and broker-managed claims may not use the external correction action.");
assert.ok(stageOneSave.includes('["completed", "not_applicable"].includes(stageOne.milestone_status)'), "Stage 1 checks existing milestone completion.");
assert.ok(stageOneSave.includes('.eq("id", claim.id).eq("customer_id", account.id)'), "Stage 1 updates only the authorized customer-owned claim.");
assert.ok(stageOneSave.includes('.eq("claim_service_mode", "self_managed").neq("current_status", "Draft")'), "Race-safe write filters retain self-managed and non-draft limits.");
assert.ok(stageOneSave.includes("parseDriverInjury(form)"), "Stage 1 preserves validated driver injury data.");
assert.ok(stageOneSave.includes('if (spot < incident)'), "Spot intimation cannot precede the accident.");
assert.doesNotMatch(stageOneSave, /claim_milestones|\.rpc\(|service_role|createSupabaseAdminClient|milestone_status:/, "Stage 1 correction must not advance workflow or use elevated access.");
assert.match(actions, /if \(String\(form\.get\("stage"\) \|\| ""\) === "spot_intimation"\) return saveCustomerExternalSpotCorrection\(form, navigate\)/, "Existing stage-save action routes only Stage 1 to its guarded correction.");
assert.ok(page.includes('const externalSpotForm = canEditStage && selected.key === "spot_intimation"'), "External Stage 1 renders its inline form only when authorized.");
assert.ok(page.includes('stage="spot_intimation" className="customer-claim-ref-details'), "Stage 1 includes the existing explicit-save draft form.");
assert.ok(page.includes("externalStageForm={completedExternalJourney ? externalStageForm : undefined}"), "Completed journeys show authorized inline form.");
assert.ok(completedJourney.includes("{externalStageForm ? externalStageForm :"), "Completed journey embeds the saved form in the stage panel.");
assert.ok(page.includes('const externalStageFooter = canEditStage'), "Save and Cancel are gated by server-derived edit eligibility.");
assert.ok(draftForm.includes('form.dispatchEvent(new CustomEvent("external-claim-dirty"'), "Save availability follows the changed-field signature.");
assert.ok(draftForm.includes('form.addEventListener("external-claim-reset", reset)'), "Cancel clears the draft and resets the form.");
assert.ok(submit.includes('document.getElementById(formId)?.dispatchEvent(new Event("external-claim-reset"))'), "Cancel remains in place.");
assert.ok(submit.includes("form.reportValidity()"), "Save validates entered data.");
assert.ok(submit.includes("saveCustomerClaimStageWithFeedback(mode, data)"), "Save uses the existing safe server action.");
assert.ok(page.includes("canAddCompletedExternalClaimNumber"), "The synchronized branch retains PR #5954's completed claim number button.");
