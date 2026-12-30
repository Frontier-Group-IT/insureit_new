import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { verifyIffcoRtoHandoff } from "../lib/policy-iffco-handoff-rto-evidence.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const actions = readFileSync(resolve(root, "app/development/ai-policy-onboarding/actions.ts"), "utf8");
const expectedImport = 'import { verifyIffcoRtoHandoff } from "@/lib/policy-iffco-handoff-rto-evidence.mjs";';
const invocation = "!verifyIffcoRtoHandoff({fields:extracted.preview.fields,draft:forwarded.draft}).ok";
const count = (source, needle) => source.split(needle).length - 1;
assert.equal(count(actions, expectedImport), 1, "IFFCO helper must have exactly one import");
assert.equal(count(actions, invocation), 1, "IFFCO helper must have exactly one use in canonical conversion");

const preamble = actions.indexOf("const expectedCommercialClass=");
const guardStart = actions.indexOf("if(commercial && (forwarded.draft.policyProduct", preamble);
const guardEnd = actions.indexOf('return fail("Verified commercial fields"', guardStart);
assert.ok(preamble > 0 && guardStart > preamble && guardEnd > guardStart,
  "commercial identity guard not found");
const guard = actions.slice(guardStart,guardEnd);
const iffcoStart = guard.indexOf("|| (iffco && (forwarded.draft.registrationMode");
const guardCall = guard.indexOf(invocation);
assert.ok(iffcoStart >= 0 && guardCall > iffcoStart,
  "source-qualified helper must only run under the IFFCO conditional");
assert.equal(count(guard, invocation), 1);
assert.ok(!guard.includes('forwarded.draft.remarks.includes("IFFCO_PROVISIONAL_RTO_FROM_INSURED_ADDRESS:")'),
  "old unconditional IFFCO provisional marker requirement must be removed");
assert.ok(!guard.includes('forwarded.draft.remarks.includes("IFFCO_REGISTERED_RTO_FROM_PLATE:")'),
  "old unconditional IFFCO registered marker requirement must be removed");

const protectedPredicates = [
 'forwarded.draft.policyProduct!==expectedCommercialProduct',
 'forwarded.draft.vehicleClass!==expectedCommercialClass',
 'forwarded.draft.manufacturingYear!==manufacturingEvidence.year',
 'forwarded.draft.capacity!==pdfField("vehicle_capacity")',
 'forwarded.draft.rtoName!==pdfField("vehicle_rto_name")',
 'forwarded.draft.rtoState!==pdfField("vehicle_rto_state")',
 'forwarded.draft.registrationMode',
 '?!!forwarded.draft.registrationNo',
 'forwarded.draft.fuelType!==pdfField("vehicle_fuel_type")',
 '!forwarded.draft.remarks.includes("IFFCO_FUEL_FROM_JCB_MODEL:")',
];
for(const predicate of protectedPredicates)
  assert.ok(guard.includes(predicate), "Existing protected predicate missing: " + predicate);

// Runtime-helper check with evidence shape consistent with certified IFFCO:
// no RTO city field means no invented city/note is required or allowed.
const status={key:"vehicle_registration_status",value:"registration_pending"};
const blank={rtoName:"",remarks:" IFFCO_FUEL_FROM_JCB_MODEL: certified source"};
assert.deepEqual(verifyIffcoRtoHandoff({fields:[status],draft:blank}),{ok:true,reason:""});
assert.equal(verifyIffcoRtoHandoff({fields:[status],draft:{
 rtoName:"Indore",remarks:blank.remarks}}).ok,false);
assert.equal(verifyIffcoRtoHandoff({fields:[status],draft:{
 rtoName:"",remarks:blank.remarks+" IFFCO_PROVISIONAL_RTO_FROM_INSURED_ADDRESS: Indore, MP"}}).ok,false);

console.log("PASS: IFFCO source-qualified action integration (unique import/call, IFFCO-only, protected guard predicates, no invented geography)");
