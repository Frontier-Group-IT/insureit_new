import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = p => readFileSync(new URL(p, import.meta.url), "utf8");
const header = read("../components/spot-survey/spot-survey-workspace-v2.tsx");
const headerCss = read("../components/spot-survey/claim-journey-header.module.css");
const claimPage = read("../app/claims/[id]/page.tsx");
const insurerLogo = read("../lib/insurer-logo.ts");

assert.match(header, /vehicle: "\/assets\/customer-3d-icons\/brand_new_vehicle\.png"/, "Use the existing dedicated 3D vehicle artwork.");
assert.match(header, /<Info label="Vehicle No\." title=\{vehicleNumber\} logo=\{<HeaderIcon src=\{claimHeaderIcons\.vehicle\} alt="Vehicle" \/>/, "Vehicle Number shows the 3D vehicle graphic in the existing white icon container.");
assert.doesNotMatch(header, /vehicle: "\/assets\/customer-3d-icons\/my_vehicles\.png"/, "Do not return to the old multi-vehicle icon.");
assert.match(header, /import \{ CarFront \} from "lucide-react"/, "Preserve the manufacturer-logo fallback.");
assert.match(header, /<Info label="Model" title=\{model\} singleLine logo=\{<ManufacturerLogo name=\{make\} \/>\}/, "Model must stay in one line and retain manufacturer icon");
assert.doesNotMatch(header, /label="Vehicle No\. & Model"/, "Combined vehicle/model field must be removed");
assert.match(header, /lg:grid-cols-7/, "Claim header must accommodate seven fields");
assert.match(header, /items-center justify-between gap-2 border-b border-white\/20 px-3 py-2 sm:px-4/, "Exactly the title and PDF/Back action row gets the horizontal divider.");
assert.match(header, /singleLine \? "truncate whitespace-nowrap" : "break-words"/, "Only model and policy values truncate to one line.");
assert.match(header, /title=\{singleLine \? title : undefined\}/, "Hover reveals the full model or policy number.");
assert.doesNotMatch(header, /label.*border-b/, "Do not place horizontal rules beneath individual field labels.");

assert.match(headerCss, /\.field:not\(:nth-child\(7n\)\) \{ border-right: 1px solid rgba\(255, 255, 255, \.20\); \}/, "Desktop claim header has light dividers after the first six items, not the seventh");
assert.match(headerCss, /\.field:nth-child\(odd\) \{ border-right: 1px solid rgba\(255, 255, 255, \.20\); \}/, "Tablet two-column header has a separator between each pair");
assert.match(headerCss, /\.field \{[^}]*border: 0;/, "Mobile single-column header retains no dividers");
assert.doesNotMatch(headerCss, /nth-child\(5n\)/, "Header separators must match the actual seven-column grid");

assert.match(header, /<Info label="Policy No\." title=\{claim\.policies\?\.policy_no \?\? "-"\} singleLine logo=\{<InsurerLogo name=\{insurerName\} \/>\}/, "Policy number must stay in one line with insurer logo");
assert.match(header, /const insurerName = claim\.insurance_companies\?\.name/, "Insurer identity must come from the claim relation");
assert.match(header, /const src = getInsurerLogo\(name\)/, "Use canonical managed/static insurer-logo endpoint");
assert.match(header, /if \(!src\) return <HeaderIcon src=\{claimHeaderIcons\.policy\}/, "Missing insurer must retain generic policy icon");
assert.match(insurerLogo, /export function getInsurerLogo/, "Reuse existing insurer logo resolution");
assert.match(claimPage, /insurance_companies\(name, contact_email, contact_phone\)/, "Operations claim query must supply insurer name");
assert.match(claimPage, /<SpotClaimHeader/, "Same header is used by claim journey");
assert.match(header, /export function SpotClaimHeader/, "Internal and external flows share component");
// Completed PDF actions belong beside Back inside the blue Operations claim header.
assert.match(claimPage, /const allNineCompletedForPdf = !pdfMilestonesError && !stageRowsError && operationsClaimPdfReady\(/, "PDF requires verified completion via shared eligibility");
assert.match(claimPage, /const claimPdfActions = allNineCompletedForPdf \? \(/, "PDF actions remain completion-gated");
assert.match(claimPage, /<SpotClaimHeader headerActions=\{claimPdfActions\}/, "Pass PDF actions into the blue claim header");
assert.doesNotMatch(claimPage, /\{claimPdfActions\}\s*<div>/, "No separate PDF action row above header");
assert.match(header, /return <InfoStrip claim=\{claim\} heading=\{heading\} headerActions=\{headerActions\}/, "Header forwards optional actions");
assert.match(header, /\{headerActions\}\s*<Link prefetch=\{false\} href="\/claims"/, "PDF controls appear immediately to the left of Back");
assert.match(claimPage, /pdfUrl \+ "\?preview=1"[^]*?target="_blank" rel="noopener noreferrer"/, "Preview link remains a new-tab action");
assert.match(claimPage, /<FileDown className="h-4 w-4" \/> Download PDF/, "Download link remains unchanged");
const actions = read("../components/final-documents/final-documents-actions.ts");
const button = read("../components/claim-manager/claim-number-header-button.tsx");
assert.ok(claimPage.includes('allNineCompletedForPdf && !claim.insurer_claim_no?.trim() && await hasEffectiveCapability(profile, "manage_claims", "edit")'));
assert.ok(header.includes('canAddClaimNumber && !claim.insurer_claim_no?.trim()'));
assert.ok(button.includes('data.set("completedHeader", "1")'));
assert.ok(actions.includes('completedHeader && isPartner'));
assert.ok(actions.includes('operationsClaimPdfReady(claim.current_status, milestones.data ?? [], history.data ?? [])'));
assert.ok(actions.includes('else if (claim.policy_service_source === "external")'));
assert.ok(actions.includes('update.eq("insurer_claim_no", claim.insurer_claim_no)'));
console.log("Operations Claim Journey header and completed claim number regression passed.");

assert.match(button, /data-operations-claim-number-highlight=\{!accountId \? "true" : undefined\}/, "Only Operations gets the highlight");
assert.match(button, /accountId \? "bg-white text-\[#174A87\] hover:bg-\[#EAF2FF\]" : "bg-\[#EAF2FF\]/, "Customer retains original colors");
assert.match(button, /motion-safe:animate-\[claim-number-glow_2s_ease-in-out_3\]/, "Gentle bounded pulse does not move layout");
assert.match(button, /motion-reduce:animate-none/);
assert.match(button, /if \(saved\) return <span/, "After save remove highlighted trigger");

assert.ok(button.includes("hover:bg-[#EAF2FF] hover:text-[#174A87] hover:ring-0 hover:shadow-none motion-safe:hover:animate-none"), "Restore original blue hover and suppress blue glow while hovered");
const financialSummary = claimPage.slice(claimPage.indexOf('aria-label="Completed claim financial summary"'), claimPage.indexOf('<OperationsClaimStages'));
assert.ok(financialSummary.indexOf(">100%</span>") < financialSummary.indexOf("Cover Dates"));
assert.equal((financialSummary.match(/>100%<\/span>/g) || []).length, 1);
assert.ok(claimPage.includes("lg:grid-cols-[auto_repeat(7,minmax(0,1fr))]"));
for (const name of ["renewal.png","policy-booked.png","claim-assessment.png"]) {
 assert.ok(financialSummary.includes(name));
 assert.ok(readFileSync(new URL("../public/assets/Custom-Icons/optimized-128/"+name,import.meta.url)).length > 0);
}

const billing = read("../components/claims/external-claim-bill-upload.tsx");
assert.ok(billing.includes('mode === "operations" && compact'));
assert.ok(billing.includes("data-operations-billing-category"));
assert.ok(billing.includes("border-green-200 bg-green-50/75"));
assert.ok(billing.includes("deleteVerifiedSpotSurveyDocument(claimId, deleteTarget.id)"));
assert.ok(billing.includes('actionLabel="Replace" iconOnly'));
assert.ok(claimPage.includes('{policyCopy.fileName || "Policy copy"}'));
assert.ok(!button.includes("#FFF1C2") && !button.includes("251,191,36"));

// No redundant "Claim No." label above the Add Claim No. trigger.
assert.match(header, /hideLabel=\{canAddClaimNumber && !claim\.insurer_claim_no\?\.trim\(\)\}/, "Hide Claim No. label only while the editable claim number is missing");
assert.match(header, /\{!hideLabel \? <span className="block text-\[9px\]/, "Other claim summary labels, including saved claim numbers, stay visible");
const claimNumberButton = read("../components/claim-manager/claim-number-header-button.tsx");
assert.match(claimNumberButton, /if \(saved\) return <span role="status"/, "Saved claim number replaces the button immediately");
assert.match(claimNumberButton, />Claim No\.<\/span><span className="mt-0\.5 block break-words/, "After save show Claim No. followed by the saved number");
assert.match(claimNumberButton, /router\.refresh\(\)/, "Keep the existing claim save refresh");
