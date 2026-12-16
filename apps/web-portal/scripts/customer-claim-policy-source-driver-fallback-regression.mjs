import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const page = readFileSync(new URL("../app/customer/(protected)/claims/[id]/stage/[stage]/page.tsx", import.meta.url), "utf8");
assert.ok(page.includes('Boolean(claim.policy_id)'));
assert.ok(page.includes('Boolean(claim.external_policy_id)'));
const spotPage = readFileSync(new URL("../app/customer/(protected)/spot-intimation/page.tsx", import.meta.url), "utf8");
const sourceRule = /const policySource=claim\.policy_service_source==="external"\|\|Boolean\(claim\.external_policy_id\)[\s\S]*?claim\.policy_service_source==="sibl"\|\|Boolean\(claim\.policy_id\)[\s\S]*?claimPrefix\.startsWith\("EX"\)[\s\S]*?claimPrefix\.startsWith\("SIBL"\)/;
const detailPage = readFileSync(new URL("../app/customer/(protected)/claims/[id]/page.tsx", import.meta.url), "utf8");
for (const source of [page, spotPage, detailPage]) assert.match(source, sourceRule, "All shared headers prioritize explicit linked-policy source before legacy control prefix");
assert.match(spotPage, /insurer:claim\.insurer_name,policySource\}/, "Spot header uses resolved source");
assert.doesNotMatch(spotPage, /policySource:claim\.policy_service_source==="sibl"/, "Do not revert to nullable source-only check");

assert.ok(page.includes('driverName:(preferCustomerSpot && descriptionDriverName)||(typeof spotDetails?.driver_name'));
assert.ok(page.includes('driverNumber:(preferCustomerSpot && descriptionDriverNumber)||(typeof spotDetails?.driver_phone'));
assert.ok(page.includes('["Driver Name",preferCustomerSpot?descriptionDriverName||milestone?.details?.driver_name:milestone?.details?.driver_name||descriptionDriverName]'));
assert.ok(page.includes('["Driver Number",preferCustomerSpot?descriptionDriverNumber||milestone?.details?.driver_phone:milestone?.details?.driver_phone||descriptionDriverNumber]'));
assert.ok(page.includes('const preferCustomerSpot=external && claim.claim_service_mode==="self_managed"'), "Internal and broker-managed claim display retain milestone priority.");
const description = "Driver: AKAKSDLK\nDriver phone: 9897685978";
assert.equal(description.match(/(?:^|\n)Driver:\s*([^\n]+)/i)?.[1]?.trim(), "AKAKSDLK");
assert.equal(description.match(/(?:^|\n)Driver phone:\s*([^\n]+)/i)?.[1]?.trim(), "9897685978");
assert.ok(page.includes("const injury=preferCustomerSpot?readDriverInjury(claim.customer_driver_injury,spotDetails)"), "Self-managed customer injury corrections take precedence over older milestone snapshots.");
console.log("Customer claim source and driver fallback regression passed");

const startClaimAction = readFileSync(new URL("../app/customer/(protected)/start-claim/actions.ts", import.meta.url), "utf8");
assert.match(startClaimAction, /const historicalExternalPolicy = !policy && vehiclePolicies\.length === 1 && vehiclePolicies\[0\]\.source === "external"/, "Single customer-owned historical external policy can be retained when no policy is active");
assert.match(startClaimAction, /external_policy_id: historicalExternalPolicy\?\.id \?\? null/, "Historical external policy is linked in the claim draft");
assert.match(startClaimAction, /policy_service_source: historicalExternalPolicy \? "external" : policy \? "sibl" : null/, "Policy source is persisted rather than inferred from control prefix");
assert.match(startClaimAction, /historicalExternalPolicy \? base\.eq\("vehicle_id", vehicleId\)\.is\("policy_id", null\)/, "Duplicate recovery remains scoped to the vehicle and external reference");
assert.match(startClaimAction, /if \(policy\?\.source === "external"\)/, "Selected active external policy retains its existing self-managed registration flow");
