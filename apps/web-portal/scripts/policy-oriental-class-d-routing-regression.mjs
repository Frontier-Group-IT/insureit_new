import assert from "node:assert/strict";
import test from "node:test";
import { classifyKnownUntrainedPolicyLayout } from "../lib/policy-known-layout-classification.ts";

const heading = "THE ORIENTAL INSURANCE COMPANY LIMITED\nMISCELANEOUS CLASS D VEHICLES PACKAGE POLICY - ZONE C\nMOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE";
const canonical = "THE ORIENTAL INSURANCE COMPANY LIMITED\nMISCELLANEOUS CLASS D VEHICLES PACKAGE POLICY - ZONE B\nMOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE";

test("Oriental Misc Class D is explicitly untrained, not GCCV", () => {
  assert.equal(classifyKnownUntrainedPolicyLayout(heading),
    "n8n_layout_untrained_oriental_misc_class_d_package");
  assert.equal(classifyKnownUntrainedPolicyLayout(canonical),
    "n8n_layout_untrained_oriental_misc_class_d_package");
});

test("Class D classification requires insurer AND product AND certificate", () => {
  const cases = [
    heading.replace("THE ORIENTAL INSURANCE COMPANY LIMITED","ANOTHER INSURER"),
    heading.replace("MISCELANEOUS CLASS D VEHICLES PACKAGE POLICY - ZONE C","GCCV-PUBLIC CARRIERS OTHER THAN THREE WHEELERS PACKAGE"),
    heading.replace("MOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE",""),
    "THE ORIENTAL INSURANCE COMPANY LIMITED\nSTANDALONE OWN DAMAGE(OD)-PRIVATE CAR POLICY",
  ];
  for (const source of cases) assert.equal(classifyKnownUntrainedPolicyLayout(source),null);
});

test("existing Oriental two-wheeler untrained diagnosis remains unchanged", () => {
  assert.equal(classifyKnownUntrainedPolicyLayout(
    "THE ORIENTAL INSURANCE COMPANY LIMITED\nMOTORISED-TWO WHEELERS PACKAGE POLICY - ZONE B\nMOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE"),
    "n8n_layout_untrained_oriental_two_wheeler_package");
});

test("Oriental Bharat Sookshma Udyam Suraksha non-motor schedule stays out of motor routing",()=>{
 const text="The Oriental Insurance Company Limited\nORIENTAL BHARAT SOOKSHMA UDYAM SURAKSHA POLICY POLICY SCHEDULE\nRISK DETAILS\n1 Location of the Risk\nSCHEDULE OF PREMIUM";
 assert.equal(classifyKnownUntrainedPolicyLayout(text),
   "n8n_layout_untrained_oriental_bharat_sookshma_udyam_suraksha");
 for(const candidate of [
  text.replace("The Oriental Insurance Company Limited","Different Insurance Company"),
  text.replace("ORIENTAL BHARAT SOOKSHMA UDYAM SURAKSHA POLICY POLICY SCHEDULE","GCCV-PUBLIC CARRIERS OTHER THAN THREE WHEELERS PACKAGE"),
  text.replace("RISK DETAILS","UNRELATED DETAILS"),
  text.replace("Location of the Risk","Vehicle Details"),
 ]) assert.equal(classifyKnownUntrainedPolicyLayout(candidate),null);
});
