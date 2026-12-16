import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const page = readFileSync(new URL("../app/customer/(protected)/claims/[id]/stage/[stage]/page.tsx", import.meta.url), "utf8");
assert.ok(page.includes('Boolean(claim.policy_id)'));
assert.ok(page.includes('Boolean(claim.external_policy_id)'));
const spotPage = readFileSync(new URL("../app/customer/(protected)/spot-intimation/page.tsx", import.meta.url), "utf8");
const sourceRule = /const claimPrefix=claim\.claim_no\.trim\(\)\.toUpperCase\(\);[\s\S]*?const policySource=claimPrefix\.startsWith\("SIBL\/"\)[\s\S]*?\?"Sankalp Policy"[\s\S]*?claimPrefix\.startsWith\("EXT\/"\)[\s\S]*?\?"External Policy"[\s\S]*?claim\.policy_service_source==="external"\|\|Boolean\(claim\.external_policy_id\)/;
const detailPage = readFileSync(new URL("../app/customer/(protected)/claims/[id]/page.tsx", import.meta.url), "utf8");
for (const source of [page, spotPage, detailPage]) assert.match(source, sourceRule, "All shared headers classify SIBL and EXT control-number prefixes first");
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
assert.match(startClaimAction, /const historicalExternalPolicy = !policy && vehiclePolicies\.length === 1/, "Retain a unique external policy reference when policy expired");
assert.match(startClaimAction, /vehiclePolicies\[0\]\.source === "external" && vehiclePolicies\[0\]\.end_date < today/, "Never infer a historical external source from an active or future policy");
assert.match(startClaimAction, /if \(!policy && vehiclePolicies\.some\(item => item\.start_date <= today && item\.end_date >= today\)\)/, "Do not allow skipping a currently active policy");
assert.match(startClaimAction, /external_policy_id: historicalExternalPolicy\?\.id \?\? null/, "Historical external policy is linked in the claim draft");
assert.match(startClaimAction, /policy_service_source: historicalExternalPolicy \? "external" : policy \? "sibl" : null/, "Policy source is persisted rather than inferred from control prefix");
assert.match(startClaimAction, /historicalExternalPolicy \? base\.eq\("vehicle_id", vehicleId\)\.is\("policy_id", null\)/, "Duplicate recovery remains scoped to the vehicle and external reference");
assert.match(startClaimAction, /if \(policy\?\.source === "external"\)/, "Selected active external policy retains its existing self-managed registration flow");

const opsClaimsWorkspace = readFileSync(new URL("../app/claims/claims-workspace.tsx", import.meta.url), "utf8");
assert.match(opsClaimsWorkspace, /function isExternalClaim\(claim: QueueClaimRow\) \{ return claim\.claim_no\.trim\(\)\.toUpperCase\(\)\.startsWith\("EXT\/"\); \}/, "Operations must classify by control-number prefix only");
assert.doesNotMatch(opsClaimsWorkspace, /function isExternalClaim\(claim: QueueClaimRow\) \{ return claim\.policy_service_source/, "Do not categorize External based only on policy metadata");

const operationsClaimAction = readFileSync(new URL("../app/claims/new/add-claim-actions.ts",import.meta.url),"utf8");
assert.match(operationsClaimAction, /\.from\("external_policies"\)/, "Operations also resolves owned external policy references");
assert.match(operationsClaimAction, /\.eq\("customer_id", vehicle\.customer_id\)/, "Operations external lookup is customer-scoped");
assert.match(operationsClaimAction, /\.eq\("vehicle_id", vehicle\.id\)/, "Operations external lookup is vehicle-scoped");
assert.match(operationsClaimAction, /externalMatches\?\.length === 1/, "Never guess among multiple external policies");
assert.match(operationsClaimAction, /external_policy_id: historicalExternalPolicy\?\.id \?\? null/, "Operations links external policy before INSERT");
assert.match(operationsClaimAction, /policy_service_source: historicalExternalPolicy \? "external" : policy \? "sibl" : null/, "Database receives correct prefix-driving source");
