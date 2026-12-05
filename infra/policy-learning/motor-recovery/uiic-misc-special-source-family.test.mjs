import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {classifyKnownUntrainedPolicyLayout} from "../../../apps/web-portal/lib/policy-known-layout-classification.ts";

const certificate=[
 "UNITED INDIA INSURANCE COMPANY LIMITED",
 "CERTIFICATE OF INSURANCE",
 "MISCELLANEOUS AND SPECIAL TYPE OF VEHICLES - PACKAGE POLICY",
 "(FORM 51 OF CENTRAL MOTOR VEHICLE RULES 1989)",
 "Policy No. 1234567890 Certificate Number 1234567890",
 "Registration Number NEW",
 "Particulars of Vehicle Insured",
].join("\n");
const code="n8n_layout_untrained_uiic_misc_special_package";
test("both original Miscellaneous/Special Package variants never enter Goods Carrying Vehicle parser",()=>{
 assert.equal(classifyKnownUntrainedPolicyLayout(certificate),code);
 assert.equal(classifyKnownUntrainedPolicyLayout(certificate.replace("Registration Number NEW","Registration Number HR26AB1234")),code);
});
test("unrelated insurer, GCV, partial unsigned references and absent certificate fail closed",()=>{
 for(const changed of [
  certificate.replace("UNITED INDIA INSURANCE COMPANY LIMITED","THE NEW INDIA ASSURANCE CO. LTD."),
  certificate.replace("MISCELLANEOUS AND SPECIAL TYPE OF VEHICLES - PACKAGE POLICY","GCV PUBLIC CARRIER OTHER THAN 3 WHEELER"),
  certificate.replace("CERTIFICATE OF INSURANCE","MOTOR INSURANCE QUOTATION"),
  certificate.replace("(FORM 51 OF CENTRAL MOTOR VEHICLE RULES 1989)","PROPOSAL FORM"),
 ])assert.notEqual(classifyKnownUntrainedPolicyLayout(changed),code);
});
test("endorsement first-page takes precedence over appended miscellaneous certificate",()=>{
 const endorsement=[
  "UNITED INDIA INSURANCE COMPANY LIMITED",
  "ENDORSEMENT SCHEDULE",
  "Policy Number 1234",
  "Endorsement No. 2 Policy Start Date 01/12/2026",
  "Endorsement Effective Date 03/12/2026",
  certificate
 ].join("\n");
 assert.equal(classifyKnownUntrainedPolicyLayout(endorsement),"held_uiic_endorsement_requires_review");
});
test("routing refuses cross-product onboarding and does no writes",()=>{
 const bridge=readFileSync(new URL("../../../apps/web-portal/lib/policy-nontata-commercial-n8n.ts",import.meta.url),"utf8");
 const preview=readFileSync(new URL("../../../apps/web-portal/lib/policy-intake-semi-auto-n8n.ts",import.meta.url),"utf8");
 const classifier=readFileSync(new URL("../../../apps/web-portal/lib/policy-known-layout-classification.ts",import.meta.url),"utf8");
 for(const source of [bridge,preview,classifier])assert.ok(source.includes(code));
 assert.ok(bridge.includes("throw new Error(knownUntrained)"));
 assert.doesNotMatch(classifier,/\b(?:insert|update|delete)\s+(?:into\s+|from\s+)?public\./i);
});
