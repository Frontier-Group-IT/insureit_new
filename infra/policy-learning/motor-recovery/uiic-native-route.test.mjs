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


/**
 * Snapshot contract for the two exact case-insensitive n8n draft IF predicates
 * (workflow 0uGscm0WUegvxa6V; draft a3258cf3-34d8-4db4-93ea-de67e7b1a190).
 * This is a synthetic regression fixture, NOT a webhook or booking test.
 * Keep synced with the draft route before publishing.
 */
function uiicDraftSourceRoutes(nativeText) {
 const header=String(nativeText).slice(0,15000).toUpperCase();
 const insurer=header.includes("UNITED INDIA INSURANCE COMPANY LIMITED");
 return {
  motorcycle:insurer&&header.includes("MOTORCYCLE / SCOOTER")&&header.includes("LIABILITY ONLY"),
  bundled:insurer&&header.includes("PRIVATE CAR-1 YEAR OWN DAMAGE COVER BUNDLED WITH 3 YEARS LIABILITY COVER"),
 };
}
test("exact n8n draft route snapshot directs three TP cases and one bundle without GCV diversion",()=>{
 const motorcycle=issuer+"CERTIFICATE OF INSURANCE\nMOTORCYCLE / SCOOTER -\nLIABILITY ONLY\n"+filler;
 const bundled=issuer+"CERTIFICATE OF INSURANCE\nPRIVATE CAR-1 YEAR OWN DAMAGE COVER BUNDLED WITH 3 YEARS LIABILITY COVER\n"+filler;
 const replacement=issuer+"ENDORSEMENT SCHEDULE\nReplacement of Vehicle\n"+issuer+
  "CERTIFICATE OF INSURANCE\nGCV Public Carrier Other Than 3 Wheeler-Package Policy\n"+filler;
 const ordinaryGcv=issuer+"CERTIFICATE OF INSURANCE\nGCV Public Carrier Other Than 3 Wheeler-Package Policy\n"+filler;
 const otherInsurer="OTHER GENERAL INSURANCE\nMOTORCYCLE / SCOOTER - LIABILITY ONLY\n"+filler;
 for(let i=0;i<3;i++)assert.deepEqual(uiicDraftSourceRoutes(motorcycle),{motorcycle:true,bundled:false});
 assert.deepEqual(uiicDraftSourceRoutes(bundled),{motorcycle:false,bundled:true});
 for(const source of [replacement,ordinaryGcv,otherInsurer])
  assert.deepEqual(uiicDraftSourceRoutes(source),{motorcycle:false,bundled:false});
});
