// Strict, review-only IFFCO Tokio PA v2 response validation.
// Never interpret successful extraction as authorization to create a policy.
import { createHash } from "node:crypto";
export const PA_PARSER_ID = "iffco_tokio_individual_pa_native_pdf";
const REQUIRED_CHECKS = [
  "insurer_verified","product_verified","policy_number_verified","insured_verified",
  "issuance_date_verified","coverage_dates_verified","plan_verified","death_cover_verified",
  "net_premium_verified","gross_premium_verified","zero_gst_source_verified","rounding_verified",
];
const REQUIRED_FIELDS = [
  "policy_number","insurer_name","policy_product","insured_name","policy_start_date",
  "policy_end_date","policy_issuance_date","non_motor_category","sum_insured","pa_plan",
];
const obj=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const validDate=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&
  Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const paise=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&Math.abs(x*100-Math.round(x*100))<1e-6?Math.round(x*100):null;
export function validateIffcoPaSource(value, ids, pdfBytes) {
  const reject=()=>{throw Error("iffco_pa_source_contract_invalid");};
  if(!obj(value)||![ids?.intakeId,ids?.documentId,ids?.requestId].every(x=>typeof x==="string"&&uuid.test(x))
    || value.intake_id!==ids.intakeId||value.document_id!==ids.documentId||value.request_id!==ids.requestId
    || value.contract_version!=="1"||value.parser_id!==PA_PARSER_ID||value.parser_version!=="iffco-pa-v2"
    || value.extraction_method!=="native_pdf_text"||value.ok!==true||value.validation_passed!==true
    || value.review_required!==true||value.auto_finalize_allowed!==false
    || !obj(value.checks)||Object.keys(value.checks).length!==REQUIRED_CHECKS.length
    || !REQUIRED_CHECKS.every(k=>value.checks[k]===true)
    || !Array.isArray(value.failed_checks)||value.failed_checks.length!==0
    || !Array.isArray(value.warnings)||value.warnings.length!==0
    || !Array.isArray(value.fields)||value.fields.length!==REQUIRED_FIELDS.length
    || !(pdfBytes instanceof Uint8Array)||pdfBytes.length<5||pdfBytes.length>15*1024*1024
    || Buffer.from(pdfBytes.subarray(0,5)).toString()!=="%PDF-") reject();
  const fields={};
  for(const f of value.fields){
    if(!obj(f)||!REQUIRED_FIELDS.includes(f.key)||Object.hasOwn(fields,f.key)
      ||typeof f.value!=="string"||!f.value.trim()||f.value.length>150||f.page!==1
      ||f.evidence!=="Native PDF policy schedule")reject();
    fields[f.key]=f.value.trim();
  }
  if(!REQUIRED_FIELDS.every(k=>Object.hasOwn(fields,k))
    ||!/^54P[0-9]{5,}$/.test(fields.policy_number)
    ||fields.insurer_name!=="IFFCO Tokio General Insurance"
    ||fields.policy_product!=="Individual Personal Accident"||fields.non_motor_category!=="Personal Accident"
    ||!/^[A-Z0-9]+$/.test(fields.pa_plan)
    ||![fields.policy_issuance_date,fields.policy_start_date,fields.policy_end_date].every(validDate)
    ||fields.policy_issuance_date>fields.policy_start_date||fields.policy_start_date>fields.policy_end_date
    ||!/^\d+(?:\.\d{1,2})?$/.test(fields.sum_insured)||!Number.isFinite(Number(fields.sum_insured))
    ||Number(fields.sum_insured)<=0)reject();
  const p=value.premium_components;
  if(!obj(p)||Object.keys(p).length!==4)reject();
  const net=paise(p.net),gst=paise(p.gst),gross=paise(p.gross);
  if(net===null||net<=0||gst!==0||gross===null||gross<=0||Math.round(net/100)*100!==gross
    ||typeof p.rounding!=="number"||!Number.isFinite(p.rounding)
    ||Math.abs(p.rounding*100-(gross-net))>1e-6||Math.abs(gross-net)>50)reject();
  const sourceSha256=createHash("sha256").update(pdfBytes).digest("hex");
  const payload={fields:Object.fromEntries(REQUIRED_FIELDS.map(k=>[k,fields[k]])),
    premium:{net:net/100,gst:0,gross:gross/100,rounding:(gross-net)/100}};
  const fingerprint=createHash("sha256").update(JSON.stringify({
    intakeId:ids.intakeId,documentId:ids.documentId,sourceSha256,parserId:PA_PARSER_ID,parserVersion:"iffco-pa-v2",payload
  })).digest("hex");
  return {parserId:PA_PARSER_ID,parserVersion:"iffco-pa-v2",checksPassed:REQUIRED_CHECKS.length,sourceSha256,fingerprint,...payload,reviewRequired:true,autoFinalizeAllowed:false};
}
