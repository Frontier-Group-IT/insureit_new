import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
const here=path.dirname(fileURLToPath(import.meta.url));
const source=fs.readFileSync(path.resolve(here,"../app/development/ai-policy-onboarding/actions.ts"),"utf8");
const first=source.indexOf("const expectedCommercialClass=");
const last=source.indexOf("if(commercial && (forwarded.draft.policyProduct",first);
assert(first>0&&last>first);
const snippet=source.slice(first,last);
const evaluate=new Function("heldCandidate","pdfField","productVariant","variantParser","uiicPrivateCar",
 snippet+"return {cls:expectedCommercialClass,product:expectedCommercialProduct};");
const scenarios=[
 ["national_private_car_liability_only_native_pdf","Private Car","PCP","Third Party"],
 ["magma_private_car_package_native_pdf","Private Car","PCP","Package"],
 ["oriental_private_car_standalone_od_native_pdf","Private Car","PCP","SAOD"],
 ["oriental_gccv_package_native_pdf","Goods Carrying Vehicle","GCV","Package"],
];
for(const [parser,vehicle,cls,product] of scenarios){
 const actual=evaluate(true,key=>key==="vehicle_class"?vehicle:"",false,parser,false);
 assert.deepEqual(actual,{cls,product},parser+" canonical product/class required");
}
assert.deepEqual(evaluate(false,()=>"Private Car",true,
 "go_digit_two_wheeler_od_native_pdf",false),{cls:"TWP",product:"SAOD"},
 "Legacy Digit variant must not be changed");
for(const claim of [
 'heldFailedSource=process.env.INSUREIT_ENABLE_HELD_INSURER_CANDIDATES==="1"',
 'queued?.state==="exception"&&queued.parser_id===null',
 'queued.checks_passed===0&&queued.exception_codes.length===1',
 'queued.exception_codes[0]==="extraction_failed"',
 'extracted.preview.documentId===queued.document_id',
 'extracted.preview.checksPassed===18',
 'extracted.preview.warnings.length===0',
 'extracted.preview.candidateCanonicalPremium',
 '&& !reverifiedHeldExtraction',
 'verifiedMoney=extracted.preview.candidateCanonicalPremium!',
 'if(confirmed!==true)'
])assert(source.includes(claim),"Held source direct-Convert guard missing: "+claim);
assert(!source.includes("state:eligibleForVerifiedConversion"),"Core conversion must not directly set queue verified");
const legacyStart=source.indexOf("let reverifiedUiicChandigarhLegacyHold=false");
const legacyEnd=source.indexOf("if(extracted.preview.documentId!==queued.document_id",legacyStart);
assert(legacyStart>0&&legacyEnd>legacyStart,"Exact Chandigarh source hold must remain separate");
const legacy=source.slice(legacyStart,legacyEnd);
for(const exact of [
 'queued.last_error_code==="bulk_conversion_review_required"',
 'extracted.preview.documentId===queued.document_id',
 'extracted.preview.checksPassed===18',
 'name?.value==="CHANDIGARH"',
 'make?.value==="Tata Motors"',
 'model?.value==="SIGNA 4832.TK BSVI 10X4 HD 29BX"',
 'previousMap.get("vehicle_make")==="Tata"',
 'freshFields.length===previous.length+1',
 '!previousMap.has("vehicle_rto_name")',
 'previous.every(',
 'freshFields.every(',
 'old?.final_policy_id',
])assert(legacy.includes(exact),"Chandigarh narrowly scoped source recovery missing: "+exact);
assert(source.includes("&& !reverifiedUiicChandigarhLegacyHold"),
 "An unrelated old exception must never bypass the source fingerprint");
// Exact historical Magma failed-source recovery is NOT a general error-code
// bypass: only this original intake/document and zero-attempt/draft state.
const candidateStart=source.indexOf("const magmaTuv300HistoricalSourceHold=");
const candidateEnd=source.indexOf(";\n  if(magmaTuv300HistoricalSourceHold)",candidateStart);
assert.ok(candidateStart>0&&candidateEnd>candidateStart,"Magma historical gate missing");
const onlyThis=source.slice(candidateStart,candidateEnd+1);
const magHold=new Function("id","queued",onlyThis+"return Boolean(magmaTuv300HistoricalSourceHold);");
const originalId="16808652-926e-4502-b4bb-4193398cdd66";
const originalDoc="bfd5c715-a73e-4eb3-87a9-2142e002fc55";
const originalQueue={document_id:originalDoc,state:"exception",parser_id:null,checks_passed:0,
  exception_codes:["extraction_failed"],last_error_code:"held_source_or_identity_unverified"};
assert.equal(magHold(originalId,originalQueue),true,"Known original source hold can be reverified");
for(const [otherId,otherQueue] of [
 ["not-original",originalQueue],
 [originalId,{...originalQueue,document_id:"other"}],
 [originalId,{...originalQueue,state:"verified"}],
 [originalId,{...originalQueue,parser_id:"magma_private_car_package_native_pdf"}],
 [originalId,{...originalQueue,checks_passed:18}],
 [originalId,{...originalQueue,exception_codes:[]}],
 [originalId,{...originalQueue,exception_codes:["extraction_failed","another"]}],
 [originalId,{...originalQueue,last_error_code:"n8n_review_required"}],
 [originalId,{...originalQueue,last_error_code:"held_source_or_identity_unverified_but_different"}],
])assert.equal(magHold(otherId,otherQueue),false,"Wrong historical Magma origin must not enter");
const safety=source.slice(candidateEnd,source.indexOf("const uiicFailedSource=",candidateEnd));
for(const required of [
 'policy_intake_ai_auto_booking_attempts','policy_intake_onboarding_drafts',
 'booking.error||draft.error||booking.data||draft.data',
 '||magmaTuv300HistoricalSourceHold',
])assert.ok(safety.includes(required),"Source recovery missing guard: "+required);
const sourceCheck=source.slice(source.indexOf("const reverifiedHeldExtraction=",candidateEnd),
  source.indexOf("const reverifiedUiicExtraction=",candidateEnd));
for(const required of [
 'extracted.preview.documentId===queued.document_id',
 'extracted.preview.checksPassed===18',
 'extracted.preview.warnings.length===0',
 'extracted.preview.candidateCanonicalPremium',
 'extracted.preview.commercialPremium',
 'extracted.preview.parserId==="magma_private_car_package_native_pdf"',
 'P0027100023/4101/108766','MA1NA2VZEG6L42176','HR30R6830',
])assert.ok(sourceCheck.includes(required),"Magma fresh-proof guard missing: "+required);

console.log("Held insurer explicit Convert: four source-verified canonical products, original recovery, old variants, CPA and document guards passed");
