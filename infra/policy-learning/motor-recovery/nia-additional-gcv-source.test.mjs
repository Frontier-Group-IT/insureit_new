import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {assessNiaAdditionalGcvSource as assess, NIA_ZERO_CHARGE_EVIDENCE} from "../../../apps/web-portal/lib/policy-nia-additional-gcv-source.mjs";
const put=(key,value,evidence="Native PDF policy schedule")=>({key,value,evidence});
const basics=[
 put("insured_name","Example Insured"),put("policy_number","123456789P123456789"),
 put("insurer_name","The New India Assurance Company Limited"),
 put("policy_issuance_date","2026-12-04"),put("policy_start_date","2026-12-04"),
 put("policy_end_date","2027-12-03"),put("third_party_start_date","2026-12-04"),
 put("third_party_end_date","2027-12-03"),put("policy_product","Commercial Vehicle Package Policy"),
 put("vehicle_class","Commercial Vehicle - Goods Carrying"),put("vehicle_make","TATA MOTOR"),
 put("vehicle_fuel_type","Diesel"),put("vehicle_manufacturing_year","2025"),
 put("vehicle_chassis_number","MAT12345678901234"),put("vehicle_engine_number","CUMMINS123456"),
 put("vehicle_rto_name","Jabalpur"),put("idv","2000000"),
 put("cpa_premium","0",NIA_ZERO_CHARGE_EVIDENCE),
 put("od_premium","31882"),put("tp_premium","44392"),
];
const premium={od:31882,tp:44392,net:76274,gst:7978,gross:84252};
const registered=(model="SIGNA 4832.TK",capacity="47500")=>[
 ...basics,put("vehicle_model",model),put("vehicle_capacity",capacity),
 put("vehicle_registration_status","registered"),
 put("vehicle_registration_number","MP-20-XB-7749"),
];
const partial=()=>[
 ...basics.filter(f=>f.key!=="vehicle_rto_name"),
 put("vehicle_model","TATA T.1921 UTLRA"),put("vehicle_capacity","18500"),
 put("vehicle_rto_name","Seoni"),
 put("vehicle_registration_status","unregistered",
   "NIA PDF partial registration prefix MP-22; no full plate"),
];
const input=fields=>({parserId:"new_india_cv_native_pdf",checksPassed:16,warnings:[],fields,commercialPremium:premium});
test("registered Signa 4832 and 5532 certified while existing canonical booking is still required",()=>{
 assert.deepEqual(assess(input(registered())),{eligible:true,reason:""});
 assert.equal(assess(input(registered("SIGNA 5532.S","55000"))).eligible,true);
});
test("T.1921 only admitted as CHASSIS-FIRST unregistered MP-22",()=>{
 assert.equal(assess(input(partial())).eligible,true);
 const forged=[...partial(),put("vehicle_registration_number","MP-22")];
 assert.equal(assess(input(forged)).reason,"nia_extended_partial_prefix_must_remain_unregistered");
 const asRegistered=partial().map(f=>f.key==="vehicle_registration_status"?{...f,value:"registered"}:f);
 assert.equal(assess(input(asRegistered)).eligible,false);
});
test("bad registration, unrelated RTO, missing stamped registration are rejected",()=>{
 assert.equal(assess(input(registered().map(f=>f.key==="vehicle_registration_number"?{...f,value:"MP-20"}:f))).eligible,false);
 assert.equal(assess(input(registered().map(f=>f.key==="vehicle_rto_name"?{...f,value:"Bhopal"}:f))).eligible,false);
 assert.equal(assess(input(registered().map(f=>f.key==="vehicle_registration_number"?{...f,evidence:"OCR guess"}:f))).eligible,false);
});
test("trained model/capacity and year cannot be substituted",()=>{
 assert.equal(assess(input(registered("SIGNA 5532.S","47500"))).eligible,false);
 assert.equal(assess(input(registered("SIGNA 4832.X","47500"))).eligible,false);
 assert.equal(assess(input(registered().map(f=>f.key==="vehicle_manufacturing_year"?{...f,value:"2035"}:f))).eligible,false);
});
test("CPA must be zero charged AND independently certified against original PDF",()=>{
 assert.equal(assess(input(registered().filter(f=>f.key!=="cpa_premium"))).eligible,false);
 assert.equal(assess(input(registered().map(f=>f.key==="cpa_premium"?{...f,evidence:"Inferred from insurer"}:f))).eligible,false);
 assert.equal(assess(input(registered().map(f=>f.key==="cpa_premium"?{...f,value:"325"}:f))).eligible,false);
});
test("premium and mandatory identity must reconcile",()=>{
 assert.equal(assess({...input(registered()),commercialPremium:{...premium,gross:84299}}).eligible,false);
 assert.equal(assess({...input(registered()),commercialPremium:{...premium,net:76200}}).eligible,false);
 assert.equal(assess(input([...registered(),put("policy_number","DIFFERENT")])).eligible,false);
 assert.equal(assess({...input(registered()),checksPassed:15}).eligible,false);
 assert.equal(assess({...input(registered()),warnings:["manual check"]}).eligible,false);
});
test("non-NIA, unrelated marque and missing source fields remain excluded",()=>{
 assert.equal(assess({...input(registered()),parserId:"iffco_tokio_cv_native_pdf"}).eligible,false);
 assert.equal(assess(input(registered().map(f=>f.key==="vehicle_make"?{...f,value:"MAHINDRA"}:f))).eligible,false);
 assert.equal(assess(input(registered().filter(f=>f.key!=="vehicle_chassis_number"))).eligible,false);
});


test("same strict NIA source classifier is enforced in queue and final booking action",()=>{
 const queue=readFileSync(new URL("../../../apps/web-portal/lib/ai-policy-onboarding-queue-server.ts",import.meta.url),"utf8");
 const booking=readFileSync(new URL("../../../apps/web-portal/app/development/ai-policy-onboarding/actions.ts",import.meta.url),"utf8");
 assert.ok(queue.includes("assessNiaAdditionalGcvSource(niaSourceInput).eligible"));
 assert.ok(queue.includes("&&!niaReview.eligible&&!niaAdditionalCertified&&!isDuplicate"));
 assert.ok(booking.includes("const additionalSource=assessNiaAdditionalGcvSource(niaEvidence)"));
 assert.ok(booking.includes("if(!originalSource.eligible&&!additionalSource.eligible)"));
 for(const critical of [
   'mapVerifiedNiaCommercialPremium(commercial,Number(cpaFields[0].value))',
   'if(nia){',
   'const chassis=pdfField("vehicle_chassis_number")',
   'Vehicle history',
   'Existing active policy',
   'Customer identity',
   'PDF reconciliation'
 ])assert.ok(booking.includes(critical),"canonical gate was lost: "+critical);
});


test("canonical NIA handoff must preserve PDF and map only a certified Tata OEM",()=>{
 const handoff=readFileSync(new URL("../../../apps/web-portal/app/policy-intakes/handoff-actions.ts",import.meta.url),"utf8");
 assert.ok(handoff.includes('if(verified?.parserId==="new_india_cv_native_pdf")'));
 assert.ok(handoff.includes('assessNiaNamedAuthorityUnregisteredConversion(source).eligible'));
 assert.ok(handoff.includes('assessNiaAdditionalGcvSource(source).eligible'));
 assert.ok(handoff.includes('if(sourceCertified&&printedMake==="TATA MOTOR")'));
 assert.ok(handoff.includes('if(tata)mapped.next.make=tata'));
 assert.ok(handoff.includes('option.trim().toUpperCase()==="TATA"'));
});
