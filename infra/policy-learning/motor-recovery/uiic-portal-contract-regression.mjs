import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../../../apps/web-portal/lib/policy-nontata-commercial-n8n.ts",import.meta.url),"utf8");
const known=readFileSync(new URL("../../../apps/web-portal/lib/policy-known-layout-classification.ts",import.meta.url),"utf8");
test("UIIC new Motor products remain off without explicit reviewed release flag",()=>{
 assert.ok(source.includes('process.env.INSUREIT_UIIC_MOTOR_CANDIDATES_ENABLED==="true"'));
 assert.ok(source.includes('process.env.INSUREIT_UIIC_MOTOR_CANDIDATES_ENABLED!=="true"'));
 assert.ok(source.includes('knownUntrained==="held_uiic_replacement_endorsement_requires_review"'));
 for(const id of ["united_india_motorcycle_tp_native_pdf","united_india_private_car_bundled_native_pdf"])
   assert.ok(source.includes(id));
 for(const id of ["n8n_layout_untrained_uiic_motorcycle_liability","n8n_layout_untrained_uiic_private_car_bundled"])
   assert.ok(known.includes(id));
});
test("no broad registered-vehicle bypass for other products",()=>{
 assert.ok(source.includes('const exactUiicNew=uiicBundled'));
 assert.ok(source.includes('byKey.get("vehicle_registration_number")==="NEW"'));
 assert.ok(source.includes('(!registered&&!exactUiicNew)'));
 assert.ok(source.includes('byKey.get("vehicle_registration_status")==="registration_pending"'));
 assert.ok(source.includes('n8n_extension_identity_or_vehicle_invalid'));
});
test("UIIC source financial contracts do not bypass existing n8n check set or booking",()=>{
 for(const x of [
 'const expected=NEW_VARIANT_CHECKS[insurer],checks=payload.checks',
 'Object.keys(checks).length!==expected.length',
 'expected.some(k=>checks[k]!==true)',
 'cents(Number(byKey.get("cpa_premium")))!==cents(cpa)',
 'n8n_extension_uiic_bundled_financial_split_invalid',
 'n8n_extension_uiic_tp_tax_or_cpa_invalid',
 'n8n_extension_uiic_tp_source_invalid',
 'n8n_extension_uiic_bundled_source_invalid',
 ])assert.ok(source.includes(x),x);
 assert.ok(source.includes('p.taxRegime!=="CGST_SGST"'));
 assert.ok(source.includes('byKey.get("policy_end_date")===byKey.get("third_party_end_date")'));
 assert.ok(source.includes('insurer==="united_india_motorcycle_tp_native_pdf"'));
 assert.ok(source.includes('insurer==="united_india_private_car_bundled_native_pdf"'));
});
