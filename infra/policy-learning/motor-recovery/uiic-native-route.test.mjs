import test from "node:test";
import assert from "node:assert/strict";
import {classifyKnownUntrainedPolicyLayout} from "../../../apps/web-portal/lib/policy-known-layout-classification.ts";

const issuer="UNITED INDIA INSURANCE COMPANY LIMITED\n";
const filler="Motor policy schedule "+("terms ".repeat(45));
test("n8n cannot take United motorcycle TP into the GCV contract",()=>{
 for(let i=0;i<3;i++){
  const pdf=issuer+"CERTIFICATE OF INSURANCE\nMOTORCYCLE / SCOOTER -\nLIABILITY ONLY\n"+filler;
  assert.equal(classifyKnownUntrainedPolicyLayout(pdf),
   "n8n_layout_untrained_uiic_motorcycle_liability");
 }
});
test("bundled private-car source is a distinct trained product",()=>{
 const pdf=issuer+"CERTIFICATE OF INSURANCE\nPRIVATE CAR-1 YEAR OWN DAMAGE COVER BUNDLED WITH 3 YEARS LIABILITY COVER\n"+filler;
 assert.equal(classifyKnownUntrainedPolicyLayout(pdf),
  "n8n_layout_untrained_uiic_private_car_bundled");
});
test("replacement-of-vehicle endorsement is never treated as fresh GCV issue",()=>{
 const pdf=issuer+"ENDORSEMENT SCHEDULE\nEndorsement Type Replacement of Vehicle\n"+
 "Endorsement Premium: 0.00\n"+issuer+"CERTIFICATE OF INSURANCE\nGCV Public Carrier Other Than 3 Wheeler-Package Policy\n"+filler;
 assert.equal(classifyKnownUntrainedPolicyLayout(pdf),
  "held_uiic_replacement_endorsement_requires_review");
});
test("already-working ordinary GCV and other insurers never change",()=>{
 assert.equal(classifyKnownUntrainedPolicyLayout(
  issuer+"CERTIFICATE OF INSURANCE\nGCV Public Carrier Other Than 3 Wheeler-Package Policy\n"+filler),null);
 assert.equal(classifyKnownUntrainedPolicyLayout(
  "IFFCO Tokio GENERAL INSURANCE\nGCV Public Carrier Other Than 3 Wheeler-Package Policy\n"+filler),null);
});
test("a full but ambiguous United India product cannot be forced to trained layout",()=>{
 assert.equal(classifyKnownUntrainedPolicyLayout(
  issuer+"CERTIFICATE OF INSURANCE\nMOTORCYCLE - LIABILITY ONLY\n"+filler),null);
});
