import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {classifyKnownUntrainedPolicyLayout} from "../../../apps/web-portal/lib/policy-known-layout-classification.ts";

const original=[
 "UNITED INDIA INSURANCE COMPANY LIMITED",
 "ENDORSEMENT SCHEDULE",
 "MISCELLANEOUS PACKAGE POLICY",
 "Policy Number 2230003126P113835109 Dept. Motor",
 "Endorsement No. 2 Policy Start Date 03/12/2026",
 "Policy Expiry Date 02/12/2027",
 "Endorsement Effective Date 04/12/2026",
 "Endorsement Type Change in Customer Details",
 "ADDRESS CORRECTION",
 "UNITED INDIA INSURANCE COMPANY LIMITED",
 "CERTIFICATE OF INSURANCE",
 "MISCELLANEOUS AND SPECIAL TYPE OF VEHICLES - PACKAGE POLICY",
].join("\n");
const hold="held_uiic_endorsement_requires_review";
test("original United India address-correction endorsement is not new GCV booking",()=>{
 assert.equal(classifyKnownUntrainedPolicyLayout(original),hold);
});
test("native PDF first-page text may interleave issuer and endorsement title without becoming a new policy",()=>{
 const reversed=original.replace(
   "UNITED INDIA INSURANCE COMPANY LIMITED\nENDORSEMENT SCHEDULE",
   "ENDORSEMENT SCHEDULE\nUNITED INDIA INSURANCE COMPANY LIMITED"
 );
 assert.equal(classifyKnownUntrainedPolicyLayout(reversed),hold);
 const interleaved=original.replace(
   "UNITED INDIA INSURANCE COMPANY LIMITED\nENDORSEMENT SCHEDULE",
   "UNITED INDIA INSURANCE COMPANY LIMITED\nDO 30 GURUGRAM\nENDORSEMENT SCHEDULE"
 );
 assert.equal(classifyKnownUntrainedPolicyLayout(interleaved),hold);
 // Issuer elsewhere in a later appended policy cannot qualify the FIRST document.
 const wrongOrder="CERTIFICATE OF INSURANCE\n"+
   original.replace("UNITED INDIA INSURANCE COMPANY LIMITED","OTHER INSURER");
 assert.notEqual(classifyKnownUntrainedPolicyLayout(wrongOrder),hold);
});
test("future amendment types use the same first-page source contract",()=>{
 for(const change of ["Change in Customer Details","Change in Insurance Details",
                       "Change in Vehicle Details","Policy Cancellation"]){
  assert.equal(classifyKnownUntrainedPolicyLayout(original.replace("Change in Customer Details",change)),hold);
 }
});
test("source order, identity, document type and endorsement evidence fail closed",()=>{
 for(const mutated of [
  original.replace("UNITED INDIA INSURANCE COMPANY LIMITED","TATA AIG GENERAL INSURANCE COMPANY LIMITED"),
  original.replace("ENDORSEMENT SCHEDULE","CERTIFICATE OF INSURANCE"),
  original.replace("Endorsement No. 2","Endorsement No. 0"),
  original.replace("Endorsement No. 2","Endorsement omitted"),
  original.replace("Endorsement Effective Date","Cover Note issue date"),
  "UNITED INDIA INSURANCE COMPANY LIMITED\nCERTIFICATE OF INSURANCE\n"+original,
 ]){
  assert.notEqual(classifyKnownUntrainedPolicyLayout(mutated),hold);
 }
});
test("existing vehicle-replacement endorsement classification retains priority",()=>{
 const replacement=original+"\nREPLACEMENT OF VEHICLE\nGCV PUBLIC CARRIER OTHER THAN 3 WHEELER";
 assert.equal(classifyKnownUntrainedPolicyLayout(replacement),"held_uiic_replacement_endorsement_requires_review");
});
test("classifier is read only and bridge blocks before commercial parser",()=>{
 const fn=readFileSync(new URL("../../../apps/web-portal/lib/policy-known-layout-classification.ts",import.meta.url),"utf8");
 const bridge=readFileSync(new URL("../../../apps/web-portal/lib/policy-nontata-commercial-n8n.ts",import.meta.url),"utf8");
 const preview=readFileSync(new URL("../../../apps/web-portal/lib/policy-intake-semi-auto-n8n.ts",import.meta.url),"utf8");
 for(const src of [fn,bridge,preview])assert.ok(src.includes(hold));
 assert.match(bridge,/if\(knownUntrained=/);
 assert.ok(!/\b(?:delete|update)\s+public\.policy_intake_requests/i.test(fn));
});
