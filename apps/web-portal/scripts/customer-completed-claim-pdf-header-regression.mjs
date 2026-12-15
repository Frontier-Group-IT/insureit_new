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
