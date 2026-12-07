import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const read = (relative) => readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
const page = read("../app/customer/(protected)/claims/page.tsx");
const illustration = read("../public/assets/customer-claims/empty-state.svg");

assert.match(page, /rows\.length \? \(/, "Existing claim cards must remain the populated state.");
assert.match(page, /claims-motion-empty/, "Empty results must display the illustrated placeholder.");
assert.match(page, /src="\/assets\/customer-claims\/empty-state\.svg"/, "Use the new local empty-state illustration.");
assert.match(page, /claims\.length === 0 \? "No claims yet" : "No matching claims"/, "Distinguish no claims from a search/filter with no matches.");
assert.match(page, /Try another search\./, "Keep search guidance for nonmatching searches.");
assert.match(page, /Showing \{filtered\.length/, "Keep pagination results and counts unchanged.");
assert.match(page, /<CustomerClaimsSearch/, "Preserve search controls.");
assert.doesNotMatch(page, /filterOptions|statusFilter|matchesStatus|params\.filter|<details|aria-label="Claim status"/, "Remove status dropdown and status-based register visibility.");
assert.match(page, /const filtered = enriched\.filter\(\(item\) => \{\s*const \{ claim, stage \} = item;\s*if \(!query\) return true;/, "Show all authorized claims without a search, regardless of old status URLs.");
assert.match(page, /const action = !rejected && !completed && needsAction\(item\)/, "Retain action-required badge classification.");
assert.match(page, /customerClaimFilter\(item\.claim, "action"/, "Keep existing action classification.");
assert.match(page, /Start a New Claim/, "Preserve create-claim action.");
assert.match(page, /aria-hidden="true"/, "Illustration must remain decorative to screen readers.");
assert.match(illustration, /<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/, "Local placeholder must be a valid SVG asset.");
assert.match(illustration, /No claims found/, "Illustration must describe claims.");
console.log("Customer Claims empty-state placeholder regression passed.");
