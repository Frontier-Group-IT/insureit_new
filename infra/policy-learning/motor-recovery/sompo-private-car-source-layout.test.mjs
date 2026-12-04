import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {classifyKnownUntrainedPolicyLayout} from "../../../apps/web-portal/lib/policy-known-layout-classification.ts";

const sompo=[
 "Hello and welcome to your insurance certificate.",
 "SOMPO GENERAL INSURANCE COMPANY LIMITED",
 "Certificate of Insurance cum Policy Schedule",
 "PRODUCT NAME : MOTOR - PRIVATE CAR PACKAGE POLICY ;",
 "POLICY NUMBER: AVO/2311/123456789",
 "INSURED DETAILS VEHICLE DETAILS REGISTRATION NUMBER: MP20AB1234",
 "PREVIOUS POLICY PERIOD 2025-12-06-2026-12-05 | SBI General Insurance Company Limited",
 "VEHICLE MAKE MARUTI. SCHEDULE OF PREMIUM."
].join("\n");

test("classifies current SOMPO issuing certificate, not its SBI policy history",()=>{
 assert.equal(classifyKnownUntrainedPolicyLayout(sompo),"n8n_layout_untrained_sompo_private_car_package");
 for(const variant of [
   sompo.replace("SOMPO GENERAL INSURANCE COMPANY LIMITED","SOMPO GENERAL INSURANCE COMPANY LTD"),
   sompo.replace("PRODUCT NAME : MOTOR - PRIVATE CAR PACKAGE POLICY","PRODUCT NAME : MOTOR - PRIVATE CAR STANDALONE OWN DAMAGE"),
   sompo.replace("Certificate of Insurance cum Policy Schedule","Other documentation"),
   sompo.replace("SOMPO GENERAL INSURANCE COMPANY LIMITED","SBI GENERAL INSURANCE COMPANY LIMITED"),
 ])assert.notEqual(classifyKnownUntrainedPolicyLayout(variant),"n8n_layout_untrained_sompo_private_car_package");
});
test("historical SOMPO mention alone cannot override a different issuing certificate",()=>{
 const current=[
 "SBI GENERAL INSURANCE COMPANY LIMITED",
 "Certificate of Insurance cum Policy Schedule",
 "PRODUCT NAME : MOTOR - PRIVATE CAR PACKAGE POLICY",
 "PREVIOUS INSURER: SOMPO GENERAL INSURANCE COMPANY LIMITED"
 ].join("\n");
 assert.notEqual(classifyKnownUntrainedPolicyLayout(current),"n8n_layout_untrained_sompo_private_car_package");
});
test("existing parsers and auto-booking untouched; correct source diagnostic before fallback",()=>{
 const nontata=readFileSync(new URL("../../../apps/web-portal/lib/policy-nontata-commercial-n8n.ts",import.meta.url),"utf8");
 const bridge=readFileSync(new URL("../../../apps/web-portal/lib/policy-intake-semi-auto-n8n.ts",import.meta.url),"utf8");
 assert.match(nontata,/knownUntrained==="n8n_layout_untrained_sompo_private_car_package"/);
 assert.match(bridge,/"n8n_layout_untrained_sompo_private_car_package"/);
 assert.match(bridge,/SOMPO General Insurance Motor Private Car Package policy/);
 assert.ok(nontata.indexOf('knownUntrained==="n8n_layout_untrained_sompo_private_car_package"') <
           nontata.indexOf("const initial=insurerForText(text)"));
});
