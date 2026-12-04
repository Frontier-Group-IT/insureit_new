import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {assessNiaAdditionalGcvSource,NIA_ZERO_CHARGE_EVIDENCE}
  from "../../../apps/web-portal/lib/policy-nia-additional-gcv-source.mjs";

const handoff=readFileSync(new URL("../../../apps/web-portal/app/policy-intakes/handoff-actions.ts",import.meta.url),"utf8");
const queue=readFileSync(new URL("../../../apps/web-portal/lib/ai-policy-onboarding-queue-server.ts",import.meta.url),"utf8");
const convert=readFileSync(new URL("../../../apps/web-portal/app/development/ai-policy-onboarding/actions.ts",import.meta.url),"utf8");
const field=(key,value,evidence="Native PDF policy schedule")=>({key,value,evidence});
const source=[
 field("insured_name","Example"),field("policy_number","NIA123456789"),field("insurer_name","The New India Assurance Company Limited"),
 field("policy_issuance_date","2026-12-04"),field("policy_start_date","2026-12-04"),field("policy_end_date","2027-12-03"),
 field("third_party_start_date","2026-12-04"),field("third_party_end_date","2027-12-03"),
 field("policy_product","Commercial Vehicle Package Policy"),field("vehicle_class","Commercial Vehicle - Goods Carrying"),
 field("vehicle_make","TATA MOTOR"),field("vehicle_model","SIGNA 4832.TK"),field("vehicle_fuel_type","Diesel"),
 field("vehicle_manufacturing_year","2025"),field("vehicle_capacity","47500"),
 field("vehicle_chassis_number","MAT12345678901234"),field("vehicle_engine_number","CUMMINS123456"),
 field("vehicle_registration_status","registered"),field("vehicle_registration_number","MP-20-XB-7749"),
 field("vehicle_rto_name","Jabalpur"),field("idv","2200000"),field("od_premium","31882"),
 field("tp_premium","44392"),field("cpa_premium","0",NIA_ZERO_CHARGE_EVIDENCE),
];
const p={od:31882,tp:44392,net:76274,gst:7978,gross:84252};
const input=fields=>({parserId:"new_india_cv_native_pdf",checksPassed:16,warnings:[],fields,commercialPremium:p});

test("NIA registered Signa is certified independently of the old unregistered-only rule",()=>{
 assert.equal(assessNiaAdditionalGcvSource(input(source)).eligible,true);
 assert.equal(assessNiaAdditionalGcvSource(input(source.map(f=>f.key==="vehicle_model"?{...f,value:"UNTRAINED"}:f))).eligible,false);
});
test("handoff source fill allows independent additional NIA only after all checks",()=>{
 const section=handoff.split("const standardCommercialVerifiedFill=")[1].split("const productVariantVerifiedFill=")[0];
 assert.ok(section.includes("assessNiaNamedAuthorityUnregisteredConversion"));
 assert.ok(section.includes("assessNiaAdditionalGcvSource"));
 assert.ok(section.includes("&&fillEmptyFields"));
});
test("draft rebuild cannot downgrade new verified NIA source family",()=>{
 assert.ok(handoff.includes("const niaAdditionalReview=assessNiaAdditionalGcvSource("));
 assert.ok(handoff.includes("||niaReview.eligible||niaAdditionalReview.eligible||uiicReview.eligible"));
 assert.ok(handoff.includes('state:eligibleForVerifiedConversion?"verified":"exception"'));
 assert.ok(handoff.includes("last_error_code:eligibleForVerifiedConversion?null"));
 assert.ok(queue.includes("assessNiaAdditionalGcvSource(niaSourceInput).eligible"));
});
test("canonical draft preserves same source CPA split without generic fallback",()=>{
 assert.ok(handoff.includes('const niaSource=verified?.parserId==="new_india_cv_native_pdf"?'));
 assert.ok(handoff.includes("const niaCertified=Boolean(niaSource&&("));
 assert.ok(handoff.includes("||assessNiaAdditionalGcvSource(niaSource).eligible"));
 assert.ok(handoff.includes("?mapVerifiedNiaCommercialPremium(verified!.commercialPremium!,niaCpa)"));
 assert.ok(handoff.includes('if(sourceCertified&&printedMake==="TATA MOTOR")'));
 assert.ok(convert.includes("if(!originalSource.eligible&&!additionalSource.eligible)"));
 assert.ok(convert.includes("mapVerifiedNiaCommercialPremium(commercial,Number(cpaFields[0].value))"));
});
test("NIA remains fail-closed on wrong source registration and CPA",()=>{
 assert.equal(assessNiaAdditionalGcvSource(input(source.map(f=>f.key==="vehicle_registration_number"?{...f,value:"MP-20"}:f))).eligible,false);
 assert.equal(assessNiaAdditionalGcvSource(input(source.map(f=>f.key==="cpa_premium"?{...f,evidence:"inferred"}:f))).eligible,false);
 assert.equal(assessNiaAdditionalGcvSource({...input(source),checksPassed:15}).eligible,false);
});
