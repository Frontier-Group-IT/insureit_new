import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../components/customer-portal/customer-claim-stage-strip.tsx", import.meta.url), "utf8");

assert.match(source, /const allNineCompleted = INTERNAL_JOURNEY_STAGES\.every\(stage => completedKeys\.includes\(stage\.key\)\)/,
  "Only completion of all nine stages should reveal PDF actions and hide Back.");
assert.match(source, /\{allNineCompleted \? <>[\s\S]*?Open PDF[\s\S]*?Download PDF[\s\S]*?<\/\> : null\}/,
  "Completed journey retains both PDF buttons.");
assert.match(source, /\{!allNineCompleted \? <Link href=\{\{ pathname: "\/customer\/claims", query: \{ account: accountId \} \}\}[^\n]*>Back<\/Link> : null\}/,
  "Back must be hidden only while completed-claim PDF controls are shown.");
assert.match(source, /aria-label="Back to claims"/,
  "The incomplete journey must retain its accessible back navigation.");
console.log("Customer completed claim PDF header without Back regression passed.");

const css = readFileSync(new URL("../app/customer/(protected)/claims/[id]/stage/[stage]/customer-claim-reference.css", import.meta.url), "utf8");
assert.match(css, /\.completed-claim-reference-header\s*\{\s*background:#fff;/, "Completed Claim Journey outer section uses pure white.");
assert.match(source, /bg-\[linear-gradient\(110deg,#073B9F,#075AD7_65%,#0879E5\)\]/, "Keep the blue financial summary banner.");

assert.match(source, /label:"Vehicle No\."[\s\S]*?label:"Loss Date"[\s\S]*?label:"Policy Source"/);
assert.match(source, /formatIndianDateTime\(claimSummary\.lossDate\)\.split\(","\)\[0\]/);
assert.doesNotMatch(source, /label:"Claim Status"/);
const stagePage = readFileSync(new URL("../app/customer/(protected)/claims/[id]/stage/[stage]/page.tsx", import.meta.url), "utf8");
const detailPage = readFileSync(new URL("../app/customer/(protected)/claims/[id]/page.tsx", import.meta.url), "utf8");
assert.equal((stagePage.match(/lossDate:claim\.accident_at/g) || []).length, 2);
assert.match(detailPage, /lossDate:claim\.accident_at/);

const spotPage = readFileSync(new URL("../app/customer/(protected)/spot-intimation/page.tsx", import.meta.url), "utf8");
assert.match(spotPage, /lossDate:claim\.accident_at/);

assert.doesNotMatch(source, /Track your claim progress/i, "Remove the completed Claim Journey subtitle entirely.");
assert.match(source, /<h2[^>]*>Claim Journey<\/h2>/, "Keep the Claim Journey title.");

// Completed external journeys reuse the same Customer-owned claim number editor without weakening eligibility.
assert.match(stagePage, /const canAddCompletedExternalClaimNumber = completedExternalJourney && claim\.claim_service_mode === "self_managed" && !claim\.insurer_claim_no\?\.trim\(\)/, "Only eligible self-managed completed external claims can add a missing insurer number.");
assert.match(stagePage, /milestone_key === "claim_intimation" && \["completed", "not_applicable"\]\.includes\(item\.milestone_status\)/, "Persisted Stage 3 completion remains required.");
assert.match(stagePage, /externalClaimNumber=\{completedExternalJourney \? \{ value: claim\.insurer_claim_no\?\.trim\(\) \|\| null, canAdd: canAddCompletedExternalClaimNumber \} : undefined\}/, "Completed external summary passes authorized editor configuration.");
assert.match(source, /label === "Claim No\." && externalClaimNumber\?\.canAdd && !value\?\.trim\(\) \? <ClaimNumberHeaderButton/, "Only empty, authorized claim number cells show the existing button.");
assert.match(source, /accountId=\{accountId\}/, "Customer button retains account-scoped save action.");
