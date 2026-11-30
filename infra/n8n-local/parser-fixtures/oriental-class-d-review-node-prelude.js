// Class D original-policy PDF extractor: review-only.
{
"use strict";
// Source-trained Oriental Miscellaneous Class D evidence-only parser.
// Original policy validation and CMS signature evidence belong to separate
// checks. Never authorizes booking or infers vehicle specifications.
function parseOrientalClassDSource(raw){
 const text=String(raw||"").replace(/\r/g,"").replace(/\u00a0/g," ");
 const flat=text.replace(/\s+/g," ");
 if(!/THE ORIENTAL INSURANCE COMPANY LIMITED/i.test(flat)
    ||!/MISCELANEOUS CLASS D VEHICLES PACKAGE POLICY\s*-\s*ZONE C/i.test(flat)
    ||!/MOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE/i.test(flat)) return null;
 const read=re=>{const m=flat.match(re);return m?m[1].trim():null;};
 const cash=s=>{const n=Number(String(s??"").replace(/,/g,""));return s!==null&&Number.isFinite(n)?n:null;};
 const close=(a,b)=>typeof a==="number"&&typeof b==="number"&&Math.abs(a-b)<=.06;
 const date=d=>{const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d||"");if(!m)return null;const v=m[3]+"-"+m[2]+"-"+m[1];const actual=new Date(v+"T00:00:00Z");return !Number.isNaN(actual.getTime())&&actual.toISOString().slice(0,10)===v?v:null;};
 const num=read(/\bPolicy\s+No\s*:\s*(\d{6}\/\d{2}\/20\d{2}\/\d{3,5})/i)
     ||read(/\b(\d{6}\/\d{2}\/20\d{2}\/\d{3,5})\b/);
 const insured=read(/Insured['’]s\s+Name\s*:\s*([A-Z][A-Z .'-]{3,70})\s*\(GSTIN/i);
 const start=date(read(/FROM\s+\d{2}:\d{2}\s+ON\s+(\d{2}\/\d{2}\/\d{4})/i));
 const end=date(read(/TO\s+MIDNIGHT\s+OF\s+(\d{2}\/\d{2}\/\d{4})/i));
 const plate=(()=>{const m=flat.match(/\b([A-Z]{2})\s+(\d{2})\s+([A-Z]{1,3})\s+(\d{3,4})\b/);return m?m.slice(1).join(""):null;})();
 const cc=(()=>{const m=flat.match(/\bCowl Chassis\s+\d{3,5}\s+20\d{2}\s+0\s*\+\s*1\s+(\d{2,4})\b/i);return m?m[1]:null;})();
 const year=read(/\bCowl Chassis\s+\d{3,5}\s+(20\d{2})\s+0\s*\+\s*1\b/i);
 const gvw=read(/\bCowl Chassis\s+(\d{3,5})\s+20\d{2}\b/i);
 const fuel=/\bDIESEL\b/i.test(flat)?"Diesel":null;
 const idv=read(/\b(\d{1,3},\d{2},\d{3})\b/);
 // The original 3-page Class D PDF lays TP values either beside their labels
 // (layout text) or as nine consecutive values after the whole label column.
 const liability=text.match(/B\.\s*LIABILITY[\s\S]{0,1600}?(?:Attached to and forming part|Deductibles under Section-I)/i)?.[0]||"";
 const nearLabel=(label)=>{
    const re=new RegExp("(?:^|\\n)\\s*(?:ADD\\s*:\\s*)?"+label+"\\s*:?\\s*([\\d,]+\\.\\d{2})","im");
    return cash(liability.match(re)?.[1]??null);
 };
 let basic=nearLabel("BASIC TP TOTAL"),pa=nearLabel("PA FOR OWNER DRIVER-GR36A");
 let tp=nearLabel("TP TOTAL"),net=nearLabel("TOTAL PREMIUM");
 let tax=nearLabel("IGST"),stamp=nearLabel("STAMP DUTY"),gross=nearLabel("TOTAL AMOUNT");
 const grouped=liability.match(/TOTAL AMOUNT\s+((?:(?:\d[\d,]*\.\d{2})\s+){8}(?:\d[\d,]*\.\d{2}))/i);
 const vals=grouped?[...grouped[1].matchAll(/\d[\d,]*\.\d{2}/g)].map(m=>cash(m[0])):[];
 if(vals.length===9){[basic,,pa,,tp,net,tax,stamp,gross]=vals;}
 // The OD column may also be rendered as a separate numeric block.
 const odLabel=text.match(/(?:^|\n)\s*OD TOTAL\s+([\d,]+\.\d{2})/im);
 let od=cash(odLabel?.[1]??null);
 if(od===null){
   const odBlock=text.match(/BASIC OD COVER\s+BASIC OD TOTAL[\s\S]{0,250}?OD TOTAL\s+MOTOR TOTAL OD\s+((?:[\d,]+\.\d{2}\s+){5}[\d,]+\.\d{2})/i);
   const arr=odBlock?[...odBlock[1].matchAll(/[\d,]+\.\d{2}/g)].map(m=>cash(m[0])):[];
   if(arr.length===6)od=arr[4];
 }
 const labels=/BASIC TP TOTAL/i.test(liability)&&/PA FOR OWNER DRIVER-GR36A/i.test(liability)
  &&/TP TOTAL/i.test(liability)&&/TOTAL PREMIUM/i.test(liability)
  &&/ADD\s*:\s*IGST/i.test(liability)&&/STAMP DUTY/i.test(liability)
  &&/TOTAL AMOUNT/i.test(liability);
 const checks={
   insurer_name_evidenced:true,
   exact_class_d_product_evidenced:true,
   policy_number_evidenced:!!num,
   insured_name_evidenced:!!insured,
   coverage_period_evidenced:!!start&&!!end&&start<end,
   vehicle_registration_evidenced:!!plate,
   printed_gvw_evidenced:!!gvw&&Number(gvw)>0,
   printed_year_evidenced:!!year,
   printed_fuel_evidenced:!!fuel,
   idv_evidenced:!!idv&&cash(idv)>0,
   tp_tax_labels_evidenced:labels,
   printed_tp_components_evidenced:basic!==null&&pa!==null&&tp!==null,
   net_premium_evidenced:net!==null,
   gross_tax_reconciled:close(net+tax,gross)&&close(od+tp,net),
   stamp_separately_printed:stamp!==null,
   signature_cryptography_verified:false,
 };
 const fields={insurer_name:"The Oriental Insurance Company Limited",
   policy_product:"Miscellaneous Class D Vehicles Package",policy_number:num,
   insured_name:insured,policy_start_date:start,policy_end_date:end,
   vehicle_registration_number:plate,vehicle_registration_status:plate?"registered":null,
   vehicle_class:"Miscellaneous Class D",vehicle_gvw:gvw,
   vehicle_manufacturing_year:year,vehicle_fuel_type:fuel,
   vehicle_capacity_cc:cc,idv:cash(idv)};
 const fieldList=Object.entries(fields).filter(([,v])=>v!==null).map(([key,value])=>({key,label:key,value:String(value),confidence:null,page:null,evidence:"Original Oriental Class D PDF schedule, requires independent CMS verification"}));
 return {contract_version:"1",parser_id:"oriental_misc_class_d_package_native_pdf",
  parser_version:"oriental-class-d-source-review-v1",
  extraction_method:"native_pdf_text",ok:false,validation_passed:false,
  review_required:true,auto_finalize_allowed:false,
  checks,failed_checks:Object.keys(checks).filter(k=>checks[k]!==true),
  warnings:["Review required: canonical_class_d_motor_handoff_not_certified",
   "Review required: signed_issuance_date_must_be_verified_from_original_pdf"],
  fields:fieldList,
  premium_components:{od,tp,net,gst:tax,gross,stampDuty:stamp,cpa:pa},
  signature_date_source:"verified_pdf_signature_required"};
}

const sourceText=String($('Read Policy PDF Text').first()?.json?.text||$input.first()?.json?.text||'');
const classDReview=parseOrientalClassDSource(sourceText);
if(classDReview) return [{json:classDReview}];
}
