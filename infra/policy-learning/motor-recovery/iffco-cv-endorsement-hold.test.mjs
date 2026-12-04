import test from "node:test";
import assert from "node:assert/strict";
import {classifyKnownUntrainedPolicyLayout as classify} from "../../../apps/web-portal/lib/policy-known-layout-classification.ts";
const issuer="IFFCO - TOKIO GENERAL INSURANCE CO. LTD\n";
const endorsement="Endorsement Commercial Vehicle Package Policy\nPolicy Schedule Cum Tax Invoice\nORIGINAL FOR RECIPIENT\n";
const normal="Commercial Vehicle Package Policy\nPolicy Schedule Cum Tax Invoice\n";
const extra="Servicing Office\nTax Invoice\n".repeat(18);
test("actual IFFCO CV endorsement header is a review hold, not a fresh package policy",()=>{
 assert.equal(classify(issuer+endorsement+extra),
  "held_iffco_commercial_vehicle_endorsement_requires_review");
});
test("ordinary IFFCO CV package remains with existing full policy parser",()=>{
 assert.equal(classify(issuer+normal+extra),null);
 assert.equal(classify(issuer+"Commercial Vehicle Package Policy\n"+extra),null);
});
test("wrong insurer, missing endorsement or missing invoice evidence fail closed",()=>{
 assert.equal(classify("SOME OTHER GENERAL INSURANCE CO. LTD\n"+endorsement+extra),null);
 assert.equal(classify(issuer+"Endorsement Commercial Vehicle Package Policy\n"+extra),null);
 assert.equal(classify(issuer+"Endorsement Fire Policy\nPolicy Schedule Cum Tax Invoice\n"+extra),null);
});
test("unrelated Motor and Non-Motor products stay on their original routes",()=>{
 assert.equal(classify("UNITED INDIA INSURANCE COMPANY LIMITED\nMOTORCYCLE / SCOOTER - LIABILITY ONLY\n"+extra),
 "n8n_layout_untrained_uiic_motorcycle_liability");
 assert.equal(classify("THE ORIENTAL INSURANCE COMPANY LIMITED\nMISCELANEOUS CLASS D VEHICLES PACKAGE POLICY - ZONE B\nMOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE\n"+extra),
 "n8n_layout_untrained_oriental_misc_class_d_package");
});
