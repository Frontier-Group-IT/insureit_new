import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const source = readFileSync("app/customer/(protected)/claims/page.tsx", "utf8");
assert.match(source, /from\("customers"\)\.select\("id,phone"\)\.eq\("id", account\.id\)/, "Customer contact must be scoped to the selected authorized account and use phone");
assert.match(source, /customerContact\?\.phone/, "Customer mobile column must display the phone field");
assert.doesNotMatch(source, /customerContact\?\.mobile|customerContact\.mobile|select\("id,mobile"\)/, "Legacy nonexistent mobile column must not be referenced");
assert.doesNotMatch(source, /Insurer Claim No\. <span/, "Customer Claims cards must not show insurer claim number line");
assert.match(source, /<Link href=\{stageHref\}/, "Track Claim must retain navigation to the existing journey stage");
assert.match(source, /claim\.claim_no \|\| "—"/, "Internal control number must remain unchanged");
console.log("Customer Claims phone and missing insurer claim number regression passed");

assert.match(source, /<article key=\{claim\.id\} className="claims-reference-card"/);
assert.equal((source.match(/>Track Claim <ArrowRight/g)||[]).length,1,"One explicit tracking action per card");
assert.doesNotMatch(source,/View Details|conic-gradient/);
assert.match(source,/loadCustomerWebVehicles\(account.id\)/);
assert.match(source,/loadCustomerHomeArtwork\(visibleVehicles\)/);
assert.match(source,/getRegisterClaimAmount\(milestones_by_claim.get\(claim.id\)/);
const styles=readFileSync("app/customer/(protected)/claims/customer-claims-motion.css","utf8");
assert.match(styles,/repeat\(3,minmax\(0,1fr\)\)/);
assert.ok(styles.includes('[data-customer-theme="dark"] .claims-reference-card'));

const amountSource=readFileSync("app/customer/(protected)/claims/claim-register-amount.ts","utf8");
assert.match(amountSource,/settled\?"payment_received_amount":"estimate_amount"/);
assert.match(amountSource,/milestone_status==="completed"/);
assert.match(amountSource,/matching.length===1/);
assert.match(amountSource,/Number.isFinite\(value\)&&value>=0\?value:null/);
