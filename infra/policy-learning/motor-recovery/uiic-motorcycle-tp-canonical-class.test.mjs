import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

test("UIIC motorcycle TP passes the shared commercial class parity check as TWP",()=>{
 const source=readFileSync("apps/web-portal/app/development/ai-policy-onboarding/actions.ts","utf8");
 const start=source.indexOf("const expectedCommercialClass=productVariant");
 const end=source.indexOf("const expectedCommercialProduct=productVariant",start);
 assert.ok(start>0&&end>start);
 const classBlock=source.slice(start,end);
 assert.match(classBlock,/\["go_digit_two_wheeler_od_native_pdf","hdfc_ergo_two_wheeler_tp_native_pdf","liberty_two_wheeler_tp_native_pdf","united_india_motorcycle_tp_native_pdf"\]\.includes\(variantParser\)\?"TWP"/);
 assert.match(classBlock,/\["zurich_kotak_private_car_tp_native_pdf","sbi_general_private_car_package_native_pdf","royal_sundaram_private_car_package_native_pdf"\]\.includes\(variantParser\)\?"PCP"/);
 assert.match(classBlock,/:"MISD"/);
 const productBlock=source.slice(end,source.indexOf("if(commercial &&",end));
 assert.match(productBlock,/:"Third Party"/);
});
