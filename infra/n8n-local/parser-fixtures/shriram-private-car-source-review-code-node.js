// Exact unpublished n8n Shriram private car source-review parser snapshot.
// Maintains review-only mode; no customer PDF contents.
"use strict";
// Shriram General Private Car Package: original-source extraction for manual
// review. The PDF prints Prop Issue Date N.A. -- this must NOT be replaced
// with policy start, receipt, unsigned CMS timestamp or metadata.
function read(t){
 const find=re=>{const m=t.match(re);return m?String(m[1]||"").trim():""};
 const amt=re=>{const m=find(re).replace(/,/g,"");const v=Number(m);return m&&Number.isFinite(v)?v:null;};
 const day=s=>{const m=/^(\d\d)\/(\d\d)\/(\d{4})$/.exec(s);if(!m)return null;const val=m[3]+"-"+m[2]+"-"+m[1];const d=new Date(val+"T00:00:00Z");return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===val?val:null;};
 const close=(a,b)=>typeof a==="number"&&typeof b==="number"&&Math.abs(a-b)<=.06;
 const issuer=/PRIVATE CAR PACKAGE POLICY - Zone B/i.test(t.slice(0,500))
  &&/IRDAI REGN\. NO\.\s*-\s*137/i.test(t.slice(0,900))
  &&/www\.shriramgi\.com/i.test(t);
 const policy=find(/Policy No\.\s*\n([\d/]{12,32})/i);
 const insured=find(/Insured['’]s Code\/ Name\s*\nIN-\d+\s*\/\s*([^\n]{4,80})/i);
 const start=day(find(/Period of Insurance\s*\nFrom 00:00 Hrs of\s*(\d\d\/\d\d\/\d{4})/i));
 const end=day(find(/Midnight Of\s*(\d\d\/\d\d\/\d{4})/i));
 // Proposal issue date is distinct from official policy issuance date.
 // Accept only an unambiguous, explicitly printed policy issue date.
 const printedPolicyIssueDates=[...t.matchAll(/\b(?:Policy\s+(?:Issue|Issuance)\s+Date|Policy\s+Issued\s+On|Date\s+of\s+Issue)\s*[:\-]?\s*(\d{2}\/\d{2}\/\d{4})\b/gi)]
  .map(m=>day(m[1])).filter(Boolean);
 const uniqueIssueDates=[...new Set(printedPolicyIssueDates)];
 const issue=uniqueIssueDates.length===1?uniqueIssueDates[0]:null;
 const printedIssueConflict=uniqueIssueDates.length>1;
 const printedNA=/Prop Issue Date\s*\nN\.A\.?(?=\s|$)/i.test(t);
 const regParts=t.match(/\b([A-Z]{2})\s*-\s*(\d{2})\s*-\s*([A-Z]{1,3})\s*-\s*\n?(\d{3,4})\s*&\s*RTO/i);
 const plate=regParts?regParts.slice(1).join(""):"";
 const make=/MARUTI SUZUKI\s*-\s*\nBREZZA LXI S-CNG/i.test(t.slice(0,2200))?"Maruti Suzuki":null;
 const model=make?"Brezza LXI S-CNG":null;
 const details=t.match(/SUV\/MUV\s*\/\s*CNG\s+(\d{3,5})\s*\/\s*\d+\s*\/\s*(20\d{2})/i);
 const cc=details?details[1]:null,year=details?details[2]:null;
 const od=amt(/OD TOTAL\s+([\d,.]+)/i),tp=amt(/TP TOTAL\s+([\d,.]+)/i);
 const net=amt(/TOTAL PREMIUM\s+([\d,.]+)/i);
 const cgst=amt(/ADD\s*:\s*CGST\s+9\.00%\s+([\d,.]+)/i);
 const sgst=amt(/ADD\s*:\s*SGST\/UTGST\s+9\.00%\s+([\d,.]+)/i);
 const gross=amt(/PREMIUM AMOUNT\s+([\d,.]+)/i);
 const basicTp=amt(/BASIC TP COVER\s+([\d,.]+)/i);
 const cng=amt(/ADD\s*:\s*InBuilt CNG\/LPG\/LNG Cover\s+([\d,.]+)/i);
 const cpa=amt(/ADD\s*:\s*GR36A-PA FOR OWNER DRIVER\s+([\d,.]+)/i);
 const paidDriver=amt(/ADD\s*:\s*Legal Liability Coverages For Paid Driver\s+([\d,.]+)/i);
 const checks={
  insurer_product_verified:issuer,policy_number_verified:!!policy,
  insured_name_verified:!!insured,coverage_dates_verified:!!start&&!!end&&start<=end,
  printed_issuance_date_verified:!!issue&&!printedIssueConflict,
  vehicle_plate_verified:/^[A-Z]{2}\d{2}[A-Z]{1,3}\d{3,4}$/.test(plate),
  vehicle_make_model_verified:!!make&&!!model,
  vehicle_fuel_verified:!!make&&/SUV\/MUV\s*\/\s*CNG/i.test(t),
  vehicle_year_and_capacity_verified:!!year&&!!cc,
  od_premium_printed:typeof od==="number"&&od>0,
  tp_premium_printed:typeof tp==="number"&&tp>0,
  net_od_tp_reconciled:close((od??NaN)+(tp??NaN),net),
  cgst_sgst_printed:cgst!==null&&sgst!==null&&cgst>0&&sgst>0,
  gross_net_tax_reconciled:close((net??NaN)+(cgst??NaN)+(sgst??NaN),gross),
  cpa_printed:typeof cpa==="number"&&cpa>=0,
  liability_components_reconciled:close((basicTp??NaN)+(cng??NaN)+(cpa??NaN)+(paidDriver??NaN),tp),
  original_issue_source_non_blank:!!issue&&!printedIssueConflict,
  product_not_liability_only:/MOTOR PRIVATE CAR\s*\(PACKAGE POLICY\)/i.test(t.slice(0,500))
 };
 const missing=Object.entries(checks).filter(([,pass])=>pass!==true).map(([key])=>key);
 const entries={
  insurer_name:"Shriram General Insurance Company Limited",
  policy_product:"Private Car Package",policy_number:policy,insured_name:insured,
  policy_issuance_date:issue,
  policy_start_date:start,policy_end_date:end,vehicle_registration_number:plate,
  vehicle_registration_status:plate?"registered":null,
  vehicle_make:make,vehicle_model:model,vehicle_class:"Private Car",
  vehicle_fuel_type:make?"CNG":null,vehicle_manufacturing_year:year,
  vehicle_capacity:cc,od_premium:od,tp_premium:tp,cpa_premium:cpa
 };
 const fields=Object.entries(entries).filter(([,value])=>value!==null&&value!==undefined&&value!=="").map(([key,value])=>({
  key,label:key,value:String(value),page:null,confidence:null,
  evidence:key==="policy_issuance_date"?"Shriram current PDF explicitly printed Policy Issue Date / Date of Issue":
   "Shriram current PDF printed source; independent booking review required"
 }));
 return{contract_version:"1",parser_id:"shriram_private_car_package_review_native_pdf",
  parser_version:"source-review-1",extraction_method:"native_pdf_text",
  review_required:true,auto_finalize_allowed:false,
  ok:false,validation_passed:false,checks,failed_checks:missing,
  warnings:missing.map(key=>"Review required: "+key),fields,
  premium_components:{od,tp,cpa,net,gst:cgst!==null&&sgst!==null?cgst+sgst:null,
   gross,cgst,sgst,taxRegime:"CGST_SGST"},
  error_code:printedIssueConflict?"source_issuance_date_conflict":issue?"source_review_required":"source_issuance_date_unverified",
  issuance_verified:!!issue,issue_source:issue?"printed_policy_issue_date":null};
}
const text=String($input.first()?.json?.text??"");
return[{json:read(text)}];
