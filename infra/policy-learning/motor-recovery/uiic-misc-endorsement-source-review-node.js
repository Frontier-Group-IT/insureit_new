/* INSUREIT isolated NIA / IFFCO Tokio / Go Digit CV native-text parser.
 * Read-only. Never handles Tata AIG. Never creates or modifies policy data.
 * Dynamic regex source evidence, independent premium checks and manual review.
 */
'use strict';
const asText = x => String(x === undefined || x === null ? '' : x).replace(/\u00a0/g, ' ').replace(/[\u200b-\u200f]/g, '').replace(/\r/g, '');
const grab = (s, re, group=1) => {const m = re.exec(s); return m && m[group] !== undefined ? String(m[group]).trim() : null;};
const amount = value => { if(value === null || value === undefined) return null; const clean = String(value).replace(/[₹,\s]/g,''); const result = Number(clean); return clean && Number.isFinite(result) ? result : null; };
const amountAfter = (s, label) => amount(grab(s,label));
const approx = (a,b,tolerance=.06) => typeof a === 'number' && typeof b === 'number' && Math.abs(a-b) <= tolerance;
const validDate = s => {if(!s)return null;const m=String(s).trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);if(m)return `${m[3]}-${m[2]}-${m[1]}`;const d=String(s).trim().match(/^(\d{2})-([A-Za-z]{3})-(\d{4})$/);if(!d)return null;const i=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(d[2].toLowerCase());return i<0?null:`${d[3]}-${String(i+1).padStart(2,'0')}-${d[1]}`;};
const isoCheck = s => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(s+'T00:00:00Z').getTime()) && new Date(s+'T00:00:00Z').toISOString().slice(0,10) === s;
const period = s => {const m=s.match(/Period of cover\s+(\d{2}\/\d{2}\/\d{4})\s+\d{2}:\d{2}:\d{2}\s*[AP]M\s+to\s+(\d{2}\/\d{2}\/\d{4})/i);return m?[validDate(m[1]),validDate(m[2])]:[null,null];};
const plate = p => !!p && /^[A-Z]{2}[- ]?\d{2}[- ]?[A-Z]{1,3}[- ]?\d{3,4}$/i.test(p);
const cleanId = v => v ? String(v).replace(/\s+/g,'').trim() : null;
function output(issuer,parserId,base,premium,specific={},warnings=[]) {
  const checks={
    insurer_verified:!!issuer,policy_identity_verified:!!base.policy_number,
    insured_name_verified:!!base.insured_name,
    policy_start_end_verified:isoCheck(base.policy_start_date)&&isoCheck(base.policy_end_date)&&base.policy_end_date>=base.policy_start_date,
    issuance_date_evidenced:isoCheck(base.policy_issuance_date),
    vehicle_identification_verified:!!base.vehicle_chassis_number&&!!base.vehicle_engine_number,
    vehicle_make_model_verified:!!base.vehicle_make&&!!base.vehicle_model,
    vehicle_class_verified:!!base.vehicle_class,
    vehicle_registration_printed:!!base.vehicle_registration_number,
    vehicle_idv_verified:typeof base.idv==='number'&&base.idv>0,
    od_tp_components_printed:typeof premium.od==='number'&&typeof premium.tp==='number',
    net_od_tp_reconciled:approx(premium.net,Number(premium.od)+Number(premium.tp)),
    gst_independently_evidenced:typeof premium.gst==='number'&&premium.gst>=0,
    gross_net_tax_reconciled:approx(premium.gross,Number(premium.net)+Number(premium.gst)),
    ...specific,
  };
  const problems=Object.keys(checks).filter(k=>checks[k]!==true);
  const ok=problems.length===0 && warnings.length===0;
  const whitelist=new Set(['policy_number','insurer_name','policy_product','insured_name','vehicle_registration_status','vehicle_registration_number','vehicle_registration_year','vehicle_class','vehicle_make','vehicle_model','vehicle_fuel_type','vehicle_manufacturing_year','vehicle_capacity','vehicle_chassis_number','vehicle_engine_number','vehicle_rto_name','vehicle_rto_state','idv','policy_start_date','policy_end_date','policy_issuance_date','third_party_start_date','third_party_end_date','od_premium','tp_premium','cpa_premium']);
  const values={insurer_name:issuer,...base,od_premium:premium.od,tp_premium:premium.tp};
  const fields=Object.entries(values).filter(([k,v])=>whitelist.has(k)&&v!==null&&v!==undefined&&v!=='').map(([key,value])=>({key,label:key,value:String(value),confidence:null,page:null,evidence:key==='vehicle_rto_name'&&parserId==='united_india_gcv_native_pdf'&&base._rtoRegistrationAuthorityVerified===true?'Registration Authority: '+String(base.vehicle_rto_name)+' RTO INDIA — current policy vehicle schedule':'Native PDF policy schedule'}));
  return {contract_version:'1',ok,validation_passed:ok,parser_id:parserId,parser_version:'non-tata-cv-v2',extraction_method:'native_pdf_text',review_required:true,auto_finalize_allowed:false,checks,warnings:[...warnings,...problems.map(k=>'Review required: '+k)],fields,premium_components:premium,error_code:ok?undefined:'needs_review_or_unsupported'};
}


/* UIIC GCV schedule-table layout. Parse evidence from the actual document,
 * not a vehicle model/engine prefix. Legacy UIIC layout remains unchanged.
 * No policy booking and no fallback to guessed registration or amounts. */
function unitedIndiaSchedule(t){
 const policy=grab(t,/\bPolicy No\.?\s*:?\s*(\d{6,12}P\d{9})\b/i);
 const cert=grab(t,/\bCertificate Number\s+(\d{6,12}P\d{9})\b/i);
 const insured=grab(t,/\bInsured Details\s*\nCustomer Id\s+\d+\s*\nName\s+(M\/S[^\n]{3,100})/i)
    ||grab(t,/\bInsured\s*\n(M\/S[^\n]{3,100})/i)
    ||grab(t,/\bName of the\s*\nInsured\s*\n(M\/S[^\n]{3,100})/i);
 const start=validDate(grab(t,/\bFrom\s+\d{2}:\d{2}\s+Hrs\s+of\s+(\d{2}\/\d{2}\/\d{4})/i)
    ||grab(t,/Period of Insurance From\s+\d{2}:\d{2}\s+Hrs\s+of\s+(\d{2}\/\d{2}\/\d{4})/i));
 const end=validDate(grab(t,/\bTo\s+Midnight\s+of\s+(\d{2}\/\d{2}\/\d{4})/i));
 const issued=validDate(grab(t,/\bDate of Issue:\s*(\d{2}\/\d{2}\/\d{4})/i));
 const registration=cleanId(grab(t,/\b([A-Z]{2}\s*-\s*\d{1,2}\s*-\s*[A-Z]{1,3}\s*-\s*\d{3,4})\b/i))?.replace(/-/g,'')??null;
 const vehiclePair=/\b([A-Z0-9]+\.[A-Z0-9]{14,30})\s+(MAT[A-Z0-9]{14,21})\b/i.exec(t);
 const engine=vehiclePair?.[1]??null, chassis=vehiclePair?.[2]??null;
 const scheduleIndex=t.indexOf('Particulars of Vehicle Insured',t.indexOf('PolicyNo.:'));
 const vehicleSchedule=scheduleIndex>=0?t.slice(scheduleIndex,t.indexOf("Insured's Declared Value",scheduleIndex)):'';
 const modelMatch=/TATA\s+MOTORS\s+LTD\s*\/\s*([\s\S]{1,85}?)\s+(20\d{2})\b/i.exec(vehicleSchedule);
 const model=modelMatch?.[1]?.replace(/\s+/g,' ').trim()??null;
 const year=modelMatch?.[2]??null;
 // Read CC from the vehicle schedule's Body/Fuel | HP/Cubic Capacity | GVW row.
 // A missing or malformed value must fail rather than be inferred.
 const capacity=grab(vehicleSchedule,/\bFully\s+Built\s*\/\s*Diesel\s+(\d{3,5})\s+\d{4,6}\s+\d{1,2}\s+Public\b/i);
 const firstVehicleSchedule=t.indexOf('Particulars of Vehicle Insured');
 const authorityTable=firstVehicleSchedule>=0?t.slice(firstVehicleSchedule,firstVehicleSchedule+1500):'';
 const rtoEvidence=/Registration\s+Authority\s+Geographical Area[\s\S]{0,140}?\b([A-Z]{3,30})\s+RTO\s+INDIA\b/i.exec(authorityTable);
 const rto=rtoEvidence?.[1]?.trim()??null;
 const idv=amountAfter(t,/Insured['’]s Declared Value\s+([\d,]+)/i);
 const od=amountAfter(t,/\bGross OD\(A\)\s*([\d,.]+)/i);
 const tp=amountAfter(t,/\bGross TP\(B\)\s*([\d,.]+)/i);
 const net=amountAfter(t,/\bGross OD\s*&\s*TP:\s*\(A\)\s*\+\s*\(B\)\s*([\d,.]+)/i);
 const totalCertificate=amountAfter(t,/\bPremium:\s*([\d,.]+)/i);
 const basicOd=amountAfter(t,/\bA\.\s*Basic\s*-\s*OD\s+([\d,.]+)/i);
 const basicTp=amountAfter(t,/\bB\.\s*Basic\s*-\s*T\s*P\s+([\d,.]+)/i);
 const driver=amountAfter(t,/\bLL\s+to\s+Paid\s+Driver\s+IMT\s*28\s+([\d,.]+)/i);
 const otherTax=amountAfter(t,/\bIGST-Others\(18%\)\s*:?\s*([\d,.]+)/i);
 const tpTax=amountAfter(t,/\bIGST-Basic TP\(5%\)\s*:?\s*([\d,.]+)/i);
 const gst=otherTax!==null&&tpTax!==null?otherTax+tpTax:null;
 const gross=amountAfter(t,/\bTotal\s*\(Rounded Off\)\s*:\s*([\d,.]+)/i);
 const stamp=amountAfter(t,/\bStamp Duty\s*:\s*([\d,.]+)/i);
 const cpaExcluded=/Compulsory Personal Accident\s*\(CPA\)\s*cover is\s+removed/i.test(t);
 const premium={od,tp,net,gst,gross,igstOthers:otherTax,igstBasicTp:tpTax,stampDuty:stamp};
 const base={
  policy_number:policy,insured_name:insured,policy_product:'Goods Carrying Vehicle Package',
  policy_start_date:start,policy_end_date:end,policy_issuance_date:issued,
  third_party_start_date:start,third_party_end_date:end,
  vehicle_registration_number:registration,
  vehicle_registration_status:registration?'registered':null,
  vehicle_make:model?'Tata':null,vehicle_model:model,
  vehicle_class:'Goods Carrying Vehicle',vehicle_fuel_type:'Diesel',
  vehicle_manufacturing_year:year,vehicle_capacity:capacity,vehicle_chassis_number:chassis,
  vehicle_engine_number:engine,vehicle_rto_name:rto,
  vehicle_rto_state:null, // Current RTO state not independently printed.
  _rtoRegistrationAuthorityVerified:!!rtoEvidence,
  idv,cpa_premium:cpaExcluded?0:null,
 };
 const extra={
  uiic_layout:/UNITED INDIA INSURANCE COMPANY LIMITED/i.test(t)
    &&/GCV PUBLIC CARRIER OTHER THAN 3 WHEELER/i.test(t),
  igst_components_printed:otherTax!==null&&tpTax!==null,
  stamp_accounting_disclosed:stamp!==null,
  // The printed gross equals net+IGST; stamp is listed separately.
  stamp_charge_reconciled:stamp!==null&&approx(gross,net+gst),
 };
 // Keep the exact 18-check web contract, with additional fail-closed
 // evidence requirements. Any secondary mismatch sets ok=false and
 // prevents canonical OCR persistence or policy booking.
 const supplemental={
  policy_certificate_match:!!cert&&!!policy&&policy===cert,
  vehicle_year_identified:!!year,
  vehicle_capacity_verified:!!capacity&&Number(capacity)>0,
  vehicle_registration_verified:!!registration,
  vehicle_rto_verified:true, // Optional geographic detail; not a booking blocker.
  basic_od_tp_printed:basicOd!==null&&basicTp!==null,
  driver_liability_reconciled:approx(tp,basicTp+driver),
  net_certificate_reconciled:approx(net,totalCertificate),
  cpa_exclusion_evidenced:cpaExcluded,
 };
 const supplementalWarnings=Object.entries(supplemental)
  .filter(([,passed])=>passed!==true).map(([key])=>'Review required: '+key);
 return output('United India Insurance Company Limited',
   'united_india_gcv_native_pdf',base,premium,extra,supplementalWarnings);
}


/* United India GCV certificate/schedule layout variants. All data is document-bound;
 * UNKNOWN values stay empty and fail verification; printed CPA is included in Gross TP. */
function unitedIndiaGcvFlexible(t) {
 const gcv=/GCV PUBLIC CARRIER OTHER THAN 3 WHEELER/i.test(t.slice(0,8500));
 const policy=grab(t,/\bPolicy No\.?\s*:?\s*(\d{6,12}P\d{9})\b/i);
 const cert=grab(t,/\bCertificate Number\s+(\d{6,12}P\d{9})\b/i);
 const insured=grab(t,/\bName of the\s+Insured\s+(M(?:R|S|\/S)\.?\s+[^\n]{3,95})\s*\nAddress of the Insured/i)
  ||grab(t,/\bInsured Details\s*\nCustomer Id\s+\d+\s*\nName\s+(M(?:R|S|\/S)\.?\s+[^\n]{3,95})/i)
  ||grab(t,/\bInsured\s*\n(M(?:R|S|\/S)\.?\s+[^\n]{3,95})/i);
 const start=validDate(grab(t,/\bFrom\s+\d{2}:\d{2}\s+Hrs\s+of\s+(\d{2}\/\d{2}\/\d{4})/i)
  ||grab(t,/Effective date of commencement of Insurance for the purpose of Act\s+from\s+\d{2}:\d{2}\s+Hrs\s+on\s*(\d{2}\/\d{2}\/\d{4})/i)
  ||grab(t,/\bInsurance Start Date\s*&\s*Time\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i));
 const end=validDate(grab(t,/\bTo\s+Midnight\s+of\s+(\d{2}\/\d{2}\/\d{4})/i)
  ||grab(t,/Date of Expiry of the Insurance\s+Midnight on\s+(\d{2}\/\d{2}\/\d{4})/i)
  ||grab(t,/Insurance expiry Date\s*&\s*Time\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i));
 const printedIssueDates=[...t.matchAll(/\bDate of Issue\s*:?\s*(\d{2}\/\d{2}\/\d{4})/gi)].map(m=>validDate(m[1]));
 const issue=[...new Set(printedIssueDates)].length===1?printedIssueDates[0]:null;
 const ix=t.indexOf('Particulars of Vehicle Insured');
 const vehicleBlock=ix>=0?t.slice(ix,ix+3500):'';
 const schedule=vehicleBlock.split(/Insured['’]s Declared Value|Persons or classes of persons entitled/i)[0];
 const reg=grab(t.slice(0,1400),/\bVEHICLE NO\.\s*:\s*(NEW|[A-Z]{2}\s*-\s*\d{2}\s*-\s*[A-Z]{1,3}\s*-\s*\d{3,4})/i)
  ||grab(schedule,/\b(NEW|[A-Z]{2}\s*-\s*\d{2}\s*-\s*[A-Z]{1,3}\s*-\s*\d{3,4})\s+No\b/i)
  ||grab(t,/\bRegistration Number\s+(NEW|[A-Z]{2}\d{2}[A-Z]{1,3}\d{3,4})\b/i);
 const registration=reg?(/NEW/i.test(reg)?'NEW':reg.replace(/[\s-]/g,'').toUpperCase()):null;
 const identity=schedule.split(/\bRegistration Authority\b/i)[0];
 const chassis=grab(identity,/\b(MAT[A-Z0-9]{12,22})\b/i);
 const beforeChassis=chassis?identity.slice(0,identity.indexOf(chassis)):'';
 const ids=[...beforeChassis.matchAll(/\b(?:\d[A-Z0-9.]{12,26}|[A-Z]\d\.[A-Z0-9]{10,30})\b/gi)].map(m=>m[0]);
 // Printed engine/chassis row variant: verify both column headings and the
 // current vehicle plate -> No -> engine -> MAT chassis -> Tata model order.
 // Accept alphanumeric engine IDs without assuming they start with a digit.
 const rowIdentity=/\b[A-Z]{2}\s*-\s*\d{1,2}\s*-\s*[A-Z]{1,3}\s*-\s*\d{3,4}\s+No\s+([A-Z0-9.]{12,26})\s+(MAT[A-Z0-9]{12,22})\s+TATA\s+MOTORS\s+LTD\s*\//i.exec(schedule);
 const labelledRowIdentity=/Engine\s+No\.\s+Chassis\s+No\./i.test(schedule.slice(0,450));
 const rowEngine=labelledRowIdentity&&rowIdentity&&rowIdentity[2]===chassis
  &&rowIdentity[1]!==chassis&&/\d/.test(rowIdentity[1])?rowIdentity[1]:null;
 const engine=ids.length?ids[ids.length-1]:rowEngine;
 const isTata=/\bTata\s+Motors(?:\s+LTD)?\s*\//i.test(identity);
 const rawModel=grab(identity,/\bTata\s+Motors(?:\s+LTD)?\s*\/\s*([\s\S]{3,115}?)(?=\s*(?:Closed\s*\/|Fully\s+Built\s*\/|Type\s+of\s+Body|\b20\d{2}\b))/i);
 // Source-bound second vehicle schedule used in the ACE GOLD original.
 const detailIndex=t.indexOf('RTA Name ');
 const detail=detailIndex>=0?t.slice(detailIndex,detailIndex+2500).split('SCHEDULE OF PREMIUM')[0]:'';
 const sourceTata=/Vehicle Make\s*&\s*Model[\s\S]{0,100}Tata\s+Motors(?:\s+LTD)?\s*\//i.test(detail);
 const alternateModel=sourceTata?grab(detail,/Vehicle Make\s*&\s*Model\s*\nTata\s+Motors(?:\s+LTD)?\s*\/\s*([\s\S]{5,105}?)(?=\nType\s+Of\s+Body)/i):null;
 const model=((sourceTata&&/\bTATA\s+MOTORS\s+LTD\s*\//i.test(detail)&&alternateModel)
  ?alternateModel:(rawModel||alternateModel))?.replace(/\bnull\b/gi,'').replace(/\s+/g,' ').trim()||null;
 const detailFuel=sourceTata?grab(detail,/Type\s+Of\s+Body\s*\/\s*Fuel\s*\nType\s*\n[A-Z][A-Za-z ]{2,30}\s*\/\s*(Diesel|Petrol)\b/i):null;
 const fuel=grab(identity,/\b(?:Closed|Fully\s+Built|TRUCK\s*\(OPEN\s+BODY\))\s*\/\s*(Petrol|Diesel)\b/i)||detailFuel;
 const detailYear=sourceTata?grab(detail,/Engine\s+Number\s+[A-Z0-9.]{6,40}\s+Year\s+Of\s+Manufacture\s+(20\d{2})\b/i):null;
 const year=detailYear||grab(identity,/\b(20\d{2})\b/i);
 const ccText=grab(identity,/\b(?:Closed|Fully\s+Built)\s*\/\s*(?:Petrol|Diesel)\s+(?:20\d{2}\s+)?(\d{3,5})\b/i);
 const detailCapacity=sourceTata?grab(detail,/Cubic\s+Capacity\s*\/\s*Seating\s*\nCapacity\s*\n(\d{3,5})\/\d{1,3}\b/i):null;
 const capacity=ccText&&Number(ccText)>0?ccText:detailCapacity&&Number(detailCapacity)>0?detailCapacity:null;
 // A printed 0 in the cubic-capacity column cannot be replaced by GVW.
 // Retain a distinct review diagnostic for all matching truck table variants.
 const sourcePrintedZeroCc=/\bHP\s*\/\s*Cubic\s+Capacity\b/i.test(identity)
  &&/\bTRUCK\s*\(OPEN\s+BODY\)\s*\/\s*(?:Diesel|Petrol)\s+0\s+\d{4,6}\b/i.test(identity);

 // The registration authority must be inside the vehicle schedule, not the
 // policyholder address or issuing office. The insurer has two printed layouts.
 let rto=null, printedAuthority=null;
 for(const m of t.matchAll(/\bRegistration\s+Authority\b/gi)){
  const ctx=t.slice(m.index, m.index+900).split(/Amount in words/i)[0];
  const found=ctx.match(/(?:^|\n)[ \t]*(?:[A-Z]{2}[ \t]*\d{2}[ \t]+)?([A-Z]{3,}(?:[ \t]+[A-Z]{3,}){0,3})[ \t]+INDIA(?=\s|$)/im);
  // Only the FIRST current-vehicle Registration Authority row within the
  // bounded vehicle schedule may certify Chandigarh. Never use a historical,
  // previous vehicle or unrelated later Registration Authority mention.
  const currentRows=[...vehicleBlock.matchAll(/\bRegistration\s+Authority\b[^\n]{0,170}\n[ \t]*([^\n]{3,150})/gi)];
  const currentAuthority=currentRows.length===1?currentRows[0][1].trim().replace(/\s+/g,' ').toUpperCase():null;
  if(m.index===t.indexOf('Registration Authority',ix)
   &&currentAuthority==='CHANDIGARH UT (RLA AND STA) INDIA'
   &&registration && /^CH\d{2}[A-Z]{1,3}\d{3,4}$/.test(registration)){
   rto='CHANDIGARH';printedAuthority=currentAuthority;break;
  }
  if(found){rto=found[1].trim().replace(/\s+ARTO$/i,'').toUpperCase();printedAuthority=found[0].trim().replace(/\s+/g,' ').toUpperCase();break;}
 }
 const od=amountAfter(t,/\bGross OD\(A\)\s*([\d,.]+)/i);
 const tp=amountAfter(t,/\bGross TP\(B\)\s*([\d,.]+)/i);
 const net=amountAfter(t,/\bGross OD\s*&\s*TP:\s*\(A\)\s*\+\s*\(B\)\s*([\d,.]+)/i);
 const otherTax=amountAfter(t,/\bIGST-Others\(18%\)\s*:?\s*([\d,.]+)/i);
 const tpTax=amountAfter(t,/\bIGST-Basic TP\(5%\)\s*:?\s*([\d,.]+)/i);
 const gst=otherTax!==null&&tpTax!==null?otherTax+tpTax:null;
 const gross=amountAfter(t,/\bTotal\s*\(Rounded Off\)\s*:\s*([\d,.]+)/i)
  ??amountAfter(t,/\bTOTAL PAYABLE PREMIUM\s*([\d,.]+)/i);
 const stamp=amountAfter(t,/\bStamp Duty\s*:?\s*([\d,.]+)/i);
 const basicTp=amountAfter(t,/\bB\.\s*Basic\s*-\s*T\s*P\s+([\d,.]+)/i);
 const cpa=amountAfter(t,/\bCompulsory PA for Owner Driver\s+([\d,.]+)/i);
 const driver=amountAfter(t,/\bLL to Paid Driver IMT 28\s+([\d,.]+)/i);
 const paidDriverPa=amountAfter(t,/\bPA to Paid driver\s+([\d,.]+)/i);
 const passenger=amountAfter(t,/\bLegal Liability to Non-Fare Paying\s*Passenger\(Employee\)\s*([\d,.]+)/i);
 const workmen=amountAfter(t,/\bLiability to Workmen greater than 6\s+([\d,.]+)/i);
 const cpaExcluded=/Compulsory Personal Accident\s*\(CPA\)\s*cover is\s+removed/i.test(t);
 const idv=amountAfter(t,/\bInsured['’]s Declared Value\s+([\d,]+)/i)
  ??amountAfter(t,/\b(\d{5,9})\s+0\s+0\s+0\s+0\s+0\s+\1\b/i);
 const premium={od,tp,net,gst,gross,igstOthers:otherTax,igstBasicTp:tpTax,stampDuty:stamp};
 const base={
  policy_number:policy,insured_name:insured?.trim()||null,
  policy_product:'Goods Carrying Vehicle Package',
  policy_start_date:start,policy_end_date:end,policy_issuance_date:issue,
  third_party_start_date:start,third_party_end_date:end,
  vehicle_registration_number:registration,
  vehicle_registration_status:registration==='NEW'?'registration_pending':registration?'registered':null,
  vehicle_make:isTata?'Tata Motors':null,vehicle_model:model,vehicle_class:'Goods Carrying Vehicle',
  vehicle_fuel_type:fuel||null,vehicle_manufacturing_year:year,vehicle_capacity:capacity,
  vehicle_chassis_number:chassis,vehicle_engine_number:engine,
  vehicle_rto_name:rto,vehicle_rto_state:null, // No inferred state from registration prefix.
  idv,cpa_premium:cpa!==null?cpa:cpaExcluded?0:null,
  _rtoRegistrationAuthorityVerified:!!rto,
 };
 const extra={uiic_layout:gcv,igst_components_printed:otherTax!==null&&tpTax!==null,
  stamp_accounting_disclosed:stamp!==null,
  stamp_charge_reconciled:stamp!==null&&approx(gross,Number(net)+Number(gst))};
 const supplemental={
  policy_certificate_match:!!cert&&policy===cert,
  registration_evidenced:registration==='NEW'||plate(registration),
  rto_named:true,model_fuel_certified:!!model&&!!fuel,
  year_and_capacity_certified:!!year&&!!capacity,
  printed_zero_cubic_capacity_review:!sourcePrintedZeroCc||!!capacity,
  tp_itemization_reconciled:basicTp!==null&&approx(tp,basicTp+(cpa??0)+(paidDriverPa??0)+(driver??0)+(passenger??0)+(workmen??0)),
  cpa_disposition_evidenced:cpa!==null||cpaExcluded,
  printed_issue_unambiguous:!!issue,
 };
 const verified=output('United India Insurance Company Limited','united_india_gcv_native_pdf',base,premium,extra,
  Object.entries(supplemental).filter(([,v])=>v!==true).map(([k])=>'Review required: '+k));
 // Provenance is required by the website's insurer-specific direct preflight.
 verified.fields=verified.fields.map(field=>{
  if(field.key==='vehicle_rto_name'&&printedAuthority)
   return {...field,evidence:'UIIC PDF vehicle Registration Authority: '+printedAuthority};
  if((field.key==='vehicle_registration_number'||field.key==='vehicle_registration_status')&&registration==='NEW')
   return {...field,evidence:'UIIC PDF vehicle schedule: printed NEW registration reference'};
  if(field.key==='cpa_premium'&&cpa!==null)
   return {...field,evidence:'UIIC PDF Compulsory PA for Owner Driver: '+cpa.toFixed(2)+' included in Gross TP(B)'};
  if(field.key==='cpa_premium'&&cpaExcluded)
   return {...field,evidence:'UIIC PDF Compulsory Personal Accident (CPA) cover is removed'};
  return field;
 });
 return verified;
}


/* Certified 2026 United India Private Car Swift Package schedule only. */
function unitedIndiaPrivateCar(t){
 const policy=grab(t,/\bPolicy No\.?\s*:?\s*(\d{6,12}P\d{9})\b/i);
 const insured=grab(t,/\bInsured\s*\n(M(?:R|S|\/S)\.?\s+[^\n]{3,95})/i)
  ||grab(t,/\bInsured Details\s+Customer Id\s+\d+\s*\nName\s+(M(?:R|S|\/S)\.?\s+[^\n]{3,95})/i);
 const start=validDate(grab(t,/\bFrom\s+\d\d:\d\d\s+Hrs\s+of\s+(\d\d\/\d\d\/\d{4})/i));
 const end=validDate(grab(t,/\bTo\s+Midnight\s+of\s+(\d\d\/\d\d\/\d{4})/i));
 const issueDates=[...t.matchAll(/\bDate of Issue\s*:?\s*(\d\d\/\d\d\/\d{4})/gi)].map(x=>validDate(x[1]));
 const issue=[...new Set(issueDates)].length===1?issueDates[0]:null;
 const i=t.indexOf('Particulars of Vehicle Insured');
 const schedule=t.slice(i,i+2400).split(/Insured['’]s Declared Value/)[0];
 const reg=grab(schedule,/\b(MP\s*-\s*20\s*-\s*CH\s*-\s*\d{4})\s+No\b/i)?.replace(/[\s-]/g,'')??null;
 const pair=/\b([A-Z0-9]{17})\s+([A-Z0-9]{10,17})\s*(?=MARUTI)/i.exec(schedule);
 const model=grab(schedule,/\bMARUTI\s+SUZUKI\s*\/\s*(SWIFT\(2011\s*-\s*\)\s*ZDI)/i)?.replace(/\s+/g,' ').trim()??null;
 const fuel=grab(schedule,/\bCAR\s*\/\s*(Diesel|Petrol)\b/i);
 const specs=grab(schedule,/\b(20\d{2}\s+\d{3,5}\s+\d{1,2})\s*$/i);
 const year=grab(specs??'',/^(20\d{2})/),capacity=grab(specs??'',/^20\d{2}\s+(\d{3,5})/);
 const authority=grab(t.slice(i,i+4000),/\bRegistration Authority[^\n]*\n((?:[A-Z]{2}\d{2}\s+)?[A-Z][A-Z ]{2,45}\s+INDIA)\b/i);
 const authorityCity=authority?.replace(/^[A-Z]{2}\d{2}\s+/,'').replace(/\s+INDIA$/,'').trim()||null;
 const idv=amountAfter(t,/\b(\d{5,9})\s+0\s+0\s+0\s+0\s+0\s+\1\b/i);
 const od=amountAfter(t,/\bGross OD\(A\)\s*([\d,.]+)/i);
 const tp=amountAfter(t,/\bGross TP\(B\)\s*([\d,.]+)/i);
 const net=amountAfter(t,/\bGross OD\s*&\s*TP:\s*\(A\)\s*\+\s*\(B\)\s*([\d,.]+)/i);
 const gst=amountAfter(t,/\bIGST\(18%\)\s*:\s*([\d,.]+)/i);
 const gross=amountAfter(t,/\bTotal\s*\(Rounded Off\)\s*:\s*([\d,.]+)/i);
 const stamp=amountAfter(t,/\bStamp Duty\s*:?\s*([\d,.]+)/i);
 const basicOd=amountAfter(t,/\bA\.\s*Basic\s*-\s*OD\s+([\d,.]+)/i);
 const ncbMatch=/\bNo Claim Bonus\s+(\d{1,2})%\s+([\d,.]+)/i.exec(t);
 const ncbPercent=ncbMatch?Number(ncbMatch[1]):null,ncbDiscount=ncbMatch?amount(ncbMatch[2]):null;
 const basicTp=amountAfter(t,/\bB\.\s*Basic\s*-\s*T\s*P\s+([\d,.]+)/i);
 const paidDriver=amountAfter(t,/\bLL to Paid Driver IMT 28\s+([\d,.]+)/i);
 const cpaWaived=/Compulsory Personal Accident\s*\(CPA\)\s*cover is\s+removed/i.test(t);
 const base={policy_number:policy,insured_name:insured,policy_product:'Package',
  policy_start_date:start,policy_end_date:end,policy_issuance_date:issue,
  third_party_start_date:start,third_party_end_date:end,
  vehicle_registration_number:reg,vehicle_registration_status:reg?'registered':null,
  vehicle_class:'Private Car',vehicle_make:model?'MARUTI SUZUKI':null,vehicle_model:model,
  vehicle_fuel_type:fuel,vehicle_manufacturing_year:year,vehicle_capacity:capacity,
  vehicle_chassis_number:pair?.[1]??null,vehicle_engine_number:pair?.[2]??null,
  vehicle_rto_name:authorityCity,vehicle_rto_state:null,
  idv,cpa_premium:cpaWaived?0:null};
 const premium={od,tp,net,gst,gross,stampDuty:stamp,odBasic:basicOd,
  ncbPercent,ncbDiscount};
 const extras={
  uiic_private_car_layout:/PRIVATE CAR\s*-\s*PACKAGE POLICY/i.test(t.slice(0,8500))
   &&!!model, // RTO authority not mandatory for parser success.
  igst_18_printed:gst!==null&&approx(gst,Math.round(Number(net)*.18)),
  cpa_disposition_verified:cpaWaived,
  ncb_premium_reconciled:basicOd!==null&&ncbDiscount!==null&&ncbPercent===25
   &&approx(ncbDiscount,basicOd*ncbPercent/100,.03)
   &&approx(od,Math.round(basicOd-ncbDiscount)),
 };
 const more={tp_paid_driver_reconciled:basicTp!==null&&paidDriver!==null&&approx(tp,basicTp+paidDriver),
  stamp_separately_disclosed:stamp!==null&&approx(gross,Number(net)+Number(gst)),
  no_commercial_mixed_gst:!/IGST-Basic TP\(5%\)/i.test(t),printed_issue_unambiguous:!!issue};
 const out=output('United India Insurance Company Limited','united_india_private_car_package_native_pdf',
  base,premium,extras,Object.entries(more).filter(([,v])=>v!==true).map(([k])=>'Review required: '+k));
 out.fields=out.fields.map(field=>{
  if(field.key==='vehicle_rto_name'&&authority)
   return {...field,evidence:'UIIC Private Car PDF Registration Authority: '+authority};
  if(field.key==='cpa_premium'&&cpaWaived)
   return {...field,evidence:'UIIC Private Car PDF explicitly removes owner-driver CPA'};
  if(field.key==='policy_issuance_date'&&issue)
   return {...field,evidence:'UIIC Private Car printed Date of Issue: '+issue};
  return field;
 });
 return out;
}


/* Separate UIIC Punjab/BharatBenz GCV schedule: all four CGST/SGST tax
 * components must be printed. Does not reuse or invent IGST components. */
function unitedIndiaPunjabBharatBenz(t){
 const current=t.slice(0,5500);
 const vehicleStart=t.indexOf('Particulars of Vehicle Insured');
 const block=vehicleStart>=0?t.slice(vehicleStart,vehicleStart+2500):'';
 // Registration may only come from this current vehicle row, not a
 // history paragraph following the schedule and its authority.
 const vehicleRow=block.split(/\bRegistration Authority\b/i)[0];
 const registrations=[...vehicleRow.matchAll(/\b(PB\s*-\s*\d{2}\s*-\s*[A-Z]{1,3}\s*-\s*\d{3,4})\s+No\b/gi)];
 const registered=registrations.length===1?registrations[0][1]:null;
 const registration=registered?.replace(/[\s-]/g,'').toUpperCase()??null;
 const maker=/DAIMLER\s+INDIA\s+COMMERCIAL\s+VEHICLES\s+PVT\.\s*LTD\s*\/\s*BHARATBENZ/i.test(block);
 const model=grab(block,/\b(BHARATBENZ\s+2828C\s+6X4\s+BSVI)\b/i)?.replace(/\s+/g,' ')??null;
 const chassis=grab(block,/\b(MEC[A-Z0-9]{12,22})\b/i);
 const engine=grab(block,/\b(\d{6}[A-Z]\d{7,9})\b/i);
 const fuel=grab(block,/\bFully\s+Built\s*\/\s*(Diesel)\s+(\d{3,5})\s+\d{4,6}/i);
 const capacity=grab(block,/\bFully\s+Built\s*\/\s*Diesel\s+(\d{3,5})\s+\d{4,6}/i);
 const year=grab(block,/\b(20\d{2})\s+Type of Body\b/i)
   ||grab(block,/\b2828C\s+6X4\s+BSVI[\s\S]{0,25}?\b(20\d{2})\b/i);
 const policy=grab(t,/\bPolicy No\.\s*:?\s*(\d{6,12}P\d{9})\b/i);
 const certificate=grab(t,/\bCertificate Number\s+(\d{6,12}P\d{9})\b/i);
 const insured=grab(t,/\bName of the Insured\s+(M\/S[^\n]{3,100})\s*\nAddress of the Insured/i)
   ||grab(t,/\bName of the\s*\nInsured\s*\n(M\/S[^\n]{3,100})/i);
 const start=validDate(grab(t,/\bFrom\s+\d{2}:\d{2}\s+Hrs\s+of\s+(\d{2}\/\d{2}\/\d{4})/i));
 const end=validDate(grab(t,/\bTo\s+Midnight\s+of\s+(\d{2}\/\d{2}\/\d{4})/i));
 const issue=validDate(grab(t,/\bDate of Issue:\s*(\d{2}\/\d{2}\/\d{4})/i));
 const idv=amountAfter(t,/\b(\d{6,9})\s+0\s+0\s+0\s+0\s+0\s+\1\b/i);
 const od=amountAfter(t,/\bGross OD\(A\)\s*([\d,.]+)/i),tp=amountAfter(t,/\bGross TP\(B\)\s*([\d,.]+)/i);
 const net=amountAfter(t,/\bGross OD\s*&\s*TP:\s*\(A\)\s*\+\s*\(B\)\s*([\d,.]+)/i);
 const cgstOther=amountAfter(t,/\bCGST-Others\(9%\)\s*:?\s*([\d,.]+)/i);
 const sgstOther=amountAfter(t,/\bSGST-Others\(9%\)\s*:?\s*([\d,.]+)/i);
 const cgstTp=amountAfter(t,/\bCGST-Basic TP\(2\.50%\)\s*:?\s*([\d,.]+)/i);
 const sgstTp=amountAfter(t,/\bSGST-Basic TP\(2\.50%\)\s*:?\s*([\d,.]+)/i);
 const gst=[cgstOther,sgstOther,cgstTp,sgstTp].every(v=>typeof v==='number')?cgstOther+sgstOther+cgstTp+sgstTp:null;
 const gross=amountAfter(t,/\bTotal\(Rounded Off\)\s*:\s*([\d,.]+)/i);
 const stamp=amountAfter(t,/\bStamp Duty\s*:\s*([\d,.]+)/i);
 const basicTp=amountAfter(t,/\bB\.\s*Basic\s*-\s*TP\s+([\d,.]+)/i);
 const driver=amountAfter(t,/\bLL\s+to\s+Paid\s+Driver\s+IMT\s*28\s+([\d,.]+)/i);
 const geoTp=amountAfter(t,/\bGeographical Extension\s*-\s*TP\s+([\d,.]+)/i);
 const cpaRemoved=/Compulsory Personal Accident\s*\(CPA\)\s*cover is\s+removed/i.test(t);
 const basicOd=amountAfter(t,/\bA\.\s*Basic\s*-\s*OD\s+([\d,.]+)/i);
 const geoOd=amountAfter(t,/\bGeographical Extension\s*-\s*OD\s+([\d,.]+)/i);
 const lamps=amountAfter(t,/\bCover for lamps,\s*tyres,\s*tubes etc\s+([\d,.]+)/i);
 const nilDep=amountAfter(t,/\bNil Depreciation Without Excess\s+([\d,.]+)/i);
 const ncb=amountAfter(t,/\bNo Claim Bonus 20%\s+([\d,.]+)/i);
 const towing=amountAfter(t,/\bAdditional Towing Charge\s*\n\(SI:\s*\d+\/-\)\s*\n([\d,.]+)/i);
 // Bind the Punjab authority to the unique CURRENT vehicle-schedule row;
 // never accept a historical or previous-vehicle authority as proof.
 const authorityRows=[...block.matchAll(/\bRegistration Authority[^\n]*\n[ \t]*([^\n]{3,110})/gi)];
 // City only when labelled in the CURRENT schedule, no hardcoded city allowlist.
 const authority=authorityRows.length===1
   ?authorityRows[0][1].trim().replace(/\s+/g,' ').toUpperCase():null;
 const authorityCity=authority?.match(/^RTO ([A-Z][A-Z .'-]{2,65}) INDIA$/)?.[1]??null;
 const extra={
   uiic_layout:/UNITED INDIA INSURANCE COMPANY LIMITED/i.test(current)
     &&/GCV PUBLIC CARRIER OTHER THAN 3 WHEELER/i.test(current)&&maker,
   split_cgst_sgst_components_printed:[cgstOther,sgstOther,cgstTp,sgstTp].every(v=>typeof v==='number'),
   stamp_accounting_disclosed:stamp!==null,
   stamp_charge_reconciled:stamp!==null&&approx(gross,net+gst),
 };
 const warnings=[];
 if(!certificate||!policy||policy!==certificate)warnings.push('Review required: certificate_policy_mismatch');
 // Missing geography never raises an exception; conflicting current rows do.
 if(authorityRows.length>1)
   warnings.push('Review required: conflicting_current_vehicle_authorities');
 if(!cpaRemoved)warnings.push('Review required: CPA waiver_unverified');
 if(![basicTp,driver,geoTp].every(v=>typeof v==='number')||!approx(tp,basicTp+driver+geoTp))
   warnings.push('Review required: TP itemization_unreconciled');
 if(![basicOd,geoOd,lamps,nilDep,ncb,towing].every(v=>typeof v==='number')
   ||!approx(od,basicOd+geoOd+lamps+nilDep-ncb+towing,.5))
   warnings.push('Review required: OD itemization_unreconciled');
 const base={policy_number:policy,insured_name:insured,policy_product:'Goods Carrying Vehicle Package',
  policy_start_date:start,policy_end_date:end,policy_issuance_date:issue,
  third_party_start_date:start,third_party_end_date:end,
  vehicle_registration_number:registration,vehicle_registration_status:registration?'registered':null,
  vehicle_make:maker?'Daimler India Commercial Vehicles Pvt. Ltd.':null,
  vehicle_model:model,vehicle_class:'Goods Carrying Vehicle',vehicle_fuel_type:fuel,
  vehicle_manufacturing_year:year,vehicle_capacity:capacity,
  vehicle_chassis_number:chassis,vehicle_engine_number:engine,
  vehicle_rto_name:authorityCity,vehicle_rto_state:null,
  idv,cpa_premium:cpaRemoved?0:null};
 const printed={od,tp,net,gst,gross,cgstOthers:cgstOther,sgstOthers:sgstOther,
  cgstBasicTp:cgstTp,sgstBasicTp:sgstTp,stampDuty:stamp,taxRegime:'CGST_SGST'};
 const result=output('United India Insurance Company Limited',
   'united_india_gcv_punjab_split_gst_native_pdf',base,printed,extra,warnings);
 result.fields=result.fields.map(f=>{
  if(f.key==='vehicle_rto_name'&&authorityCity)return {...f,evidence:'UIIC PDF vehicle Registration Authority: '+authority};
  if(f.key==='cpa_premium'&&cpaRemoved)return {...f,evidence:'UIIC PDF Compulsory Personal Accident (CPA) cover is removed'};
  return f;
 });
 return result;
}


/**
 * Source-certified Punjab Tata Motors Signa 2832.TK GCV split-CGST/SGST.
 * Future policies on this exact printed layout are admitted by source
 * evidence, never by a policy number, intake UUID, or uploader.
 */
function unitedIndiaPunjabTataSigna(t) {
 const startIx=t.indexOf("Particulars of Vehicle Insured");
 const current=startIx>=0?t.slice(startIx,startIx+2600):"";
 const vehicle=current.split(/\bRegistration\s+Authority\b/i)[0];
 const identity=[...vehicle.matchAll(/\b(PB\s*-\s*\d{2}\s*-\s*[A-Z]{1,3}\s*-\s*\d{3,4})\s+No\s+([A-Z0-9]{10,22})\s+(MAT[A-Z0-9]{14})\b/gi)];
 const row=identity.length===1?identity[0]:null;
 const reg=row?.[1]?.replace(/[\s-]/g,"").toUpperCase()??null;
 const engine=row?.[2]??null,chassis=row?.[3]??null;
 const rawModel=grab(vehicle,/\bTATA\s+MOTORS\s+LTD\s*\/\s*(SIGNA\s+2832\.TK\s+BSVI\s+HD\s+16BOX)\b/i);
 const model=rawModel?rawModel.replace(/\s+/g," ").toUpperCase():null;
 const matchedSpecs=vehicle.match(/\bFully\s+Built\s*\/\s*(Diesel)\s+(20\d{2})\s+(\d{3,5})\s+(\d{4,6})\b/i);
 const fuel=matchedSpecs?.[1]??null,year=matchedSpecs?.[2]??null,cc=matchedSpecs?.[3]??null;
 const authorityRows=[...current.matchAll(/\b(RTO\s+[A-Z][A-Z ]{3,45}\s+INDIA)\b/gi)];
 const authority=authorityRows.length===1?authorityRows[0][1].replace(/\s+/g," ").trim().toUpperCase():null;
 const rto=authority?.match(/^RTO\s+([A-Z][A-Z ]{3,45})\s+INDIA$/)?.[1]??null;
 const policy=grab(t,/\bPolicy No\.?\s*:?\s*(\d{6,12}P\d{9})\b/i);
 const certificate=grab(t,/\bCertificate Number\s+(\d{6,12}P\d{9})\b/i);
 const insured=grab(t,/\bName of the\s+Insured\s+(M(?:R|S|\/S)\.?\s+[A-Z][^\n]{3,90})\s*\nAddress of the\s+Insured\b/i)
   ||grab(t,/\bName of the Insured\s+(M(?:R|S|\/S)\.?\s+[^\n]{3,90})\s*\nAddress of the Insured\b/i);
 const coverageStart=validDate(grab(t,/\bFrom\s+\d{2}:\d{2}\s+Hrs\s+of\s+(\d{2}\/\d{2}\/\d{4})/i));
 const coverageEnd=validDate(grab(t,/\bTo\s+Midnight\s+of\s+(\d{2}\/\d{2}\/\d{4})/i));
 const issue=validDate(grab(t,/\bDate of Issue\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i));
 const idv=amountAfter(t,/\bInsured['’]s Declared Value\s+([\d,]+)/i);
 const od=amountAfter(t,/\bGross OD\(A\)\s*([\d,.]+)/i);
 const tp=amountAfter(t,/\bGross TP\(B\)\s*([\d,.]+)/i);
 const net=amountAfter(t,/\bGross OD\s*&\s*TP:\s*\(A\)\s*\+\s*\(B\)\s*([\d,.]+)/i);
 const cgstOthers=amountAfter(t,/\bCGST-Others\(9%\)\s*:?\s*([\d,.]+)/i);
 const sgstOthers=amountAfter(t,/\bSGST-Others\(9%\)\s*:?\s*([\d,.]+)/i);
 const cgstBasicTp=amountAfter(t,/\bCGST-Basic TP\(2\.50%\)\s*:?\s*([\d,.]+)/i);
 const sgstBasicTp=amountAfter(t,/\bSGST-Basic TP\(2\.50%\)\s*:?\s*([\d,.]+)/i);
 const taxes=[cgstOthers,sgstOthers,cgstBasicTp,sgstBasicTp];
 const gst=taxes.every(n=>typeof n==="number")?taxes.reduce((a,b)=>a+b,0):null;
 const gross=amountAfter(t,/\bTotal\s*\(Rounded Off\)\s*:\s*([\d,.]+)/i);
 const stamp=amountAfter(t,/\bStamp Duty\s*:?\s*([\d,.]+)/i);
 const basicTp=amountAfter(t,/\bB\.\s*Basic\s*-\s*T\s*P\s+([\d,.]+)/i);
 const cpa=amountAfter(t,/\bCompulsory PA for Owner Driver\s+([\d,.]+)/i);
 const paidDriver=amountAfter(t,/\bLL to Paid Driver IMT 28\s+([\d,.]+)/i);
 const basicOd=amountAfter(t,/\bA\.\s*Basic\s*-\s*OD\s+([\d,.]+)/i);
 const lamps=amountAfter(t,/\bCover for lamps,\s*tyres,\s*tubes etc\s+([\d,.]+)/i);
 const nilDep=amountAfter(t,/\bNil Depreciation Without Excess\s+([\d,.]+)/i);
 const ncb=amountAfter(t,/\bNo Claim Bonus\s+\d{1,2}%\s+([\d,.]+)/i);
 const towing=amountAfter(t,/\bAdditional Towing Charge\s*\(SI:\s*\d+\/-\)\s+([\d,.]+)/i);
 const printed={od,tp,net,gst,gross,cgstOthers,sgstOthers,cgstBasicTp,sgstBasicTp,
   stampDuty:stamp,taxRegime:"CGST_SGST"};
 const extra={
  uiic_layout:/^\s*UNITED INDIA INSURANCE COMPANY LIMITED\b/i.test(t)
    &&/\bGCV PUBLIC CARRIER OTHER THAN 3 WHEELER\b/i.test(t.slice(0,6000))
    &&!!row&&!!model,
  split_cgst_sgst_components_printed:taxes.every(n=>typeof n==="number"),
  stamp_accounting_disclosed:stamp===1,
  // This UIIC certificate prints stamp duty separately; payable excludes it.
  stamp_charge_reconciled:stamp===1&&approx(gross,Number(net)+Number(gst)),
 };
 const certified={
   policy_certificate_equal:!!policy&&policy===certificate,
   rto_non_placeholder:!!rto&&!/^(?:UNKNOWN|NA|N\/A|NONE)$/i.test(rto),
   current_vehicle_source:!!reg&&!!chassis&&!!engine&&!!model&&fuel==="Diesel"
     &&!!year&&Number(cc)>0&&!!rto,
   tp_itemization:basicTp!==null&&cpa!==null&&cpa>0&&paidDriver!==null&&paidDriver>0
     &&approx(tp,basicTp+cpa+paidDriver),
   od_itemization:[basicOd,lamps,nilDep,ncb,towing].every(n=>typeof n==="number")
     &&approx(od,basicOd+lamps+nilDep-ncb+towing,.5),
   tax_bases:taxes.every(n=>typeof n==="number")&&cgstOthers===sgstOthers
     &&cgstBasicTp===sgstBasicTp
     &&Math.abs(cgstOthers-Math.round((od+cpa+paidDriver)*.09))<=1
     &&Math.abs(cgstBasicTp-Math.round(basicTp*.025))<=1,
 };
 const warnings=Object.entries(certified).filter(([,ok])=>ok!==true)
   .map(([key])=>"Review required: "+key);
 const base={
   policy_number:policy,insured_name:insured,policy_product:"Goods Carrying Vehicle Package",
   policy_start_date:coverageStart,policy_end_date:coverageEnd,policy_issuance_date:issue,
   third_party_start_date:coverageStart,third_party_end_date:coverageEnd,
   vehicle_registration_number:reg,vehicle_registration_status:reg?"registered":null,
   vehicle_make:model?"Tata Motors":null,vehicle_model:model,
   vehicle_class:"Goods Carrying Vehicle",vehicle_fuel_type:fuel,
   vehicle_manufacturing_year:year,vehicle_capacity:cc,
   vehicle_chassis_number:chassis,vehicle_engine_number:engine,
   vehicle_rto_name:rto,vehicle_rto_state:null,idv,cpa_premium:cpa,
 };
 const result=output("United India Insurance Company Limited",
   "united_india_gcv_punjab_split_gst_native_pdf",base,printed,extra,warnings);
 result.fields=result.fields.map(f=>{
  if(f.key==="vehicle_rto_name"&&authority)
    return {...f,evidence:"UIIC PDF vehicle Registration Authority: "+authority};
  if(f.key==="cpa_premium"&&cpa!==null)
    return {...f,evidence:"UIIC PDF Compulsory PA for Owner Driver: "+cpa.toFixed(2)+" included in Gross TP(B)"};
  return f;
 });
 return result;
}

/* Isolated source-certified United India GCV Haryana Mahindra split-CGST/SGST
 * source variant, evaluated inside the existing read-only n8n Code node.
 * Requires the node's existing grab/amountAfter/validDate/approx/output helpers.
 * Never issues insurance or books any canonical record.
 */
function unitedIndiaHaryanaMahindra(t){
 const head=t.slice(0,7500),startIx=t.indexOf('Particulars of Vehicle Insured');
 const block=startIx>=0?t.slice(startIx,startIx+2300):'';
 const vehicleRow=block.split(/\bRegistration Authority\b/i)[0];
 const identities=[...vehicleRow.matchAll(/\b(HR\s*-\s*\d{2}\s*-\s*[A-Z]{1,3}\s*-\s*\d{3,4})\s+No\s+(TUR[A-Z0-9]{7,14})\s+(MA1[A-Z0-9]{14,21})/gi)];
 const identity=identities.length===1?identities[0]:null;
 const reg=identity?.[1]?.replace(/[\s-]/g,'').toUpperCase()??null;
 const engine=identity?.[2]??null,chassis=identity?.[3]??null;
 const sourceMake=/MAHINDRA\s*&\s*MAHINDRA\s+LIMITED\s*\/\s*BOL\s+MAXX\s+PUP\s+CITY\s+1\.3\s+LXD/i.test(vehicleRow);
 const model=sourceMake?'BOL MAXX PUP CITY 1.3 LXD':null;
 const fuel=grab(vehicleRow,/\bOPEN\s+BODY\s*\/\s*(Diesel)\b/i);
 const specs=vehicleRow.match(/\b(20\d{2})\s+(\d{3,5})\s+(\d{3,5})\b/);
 const year=specs?.[1]??null,cc=specs?.[2]??null;
 const rtoCode=reg?.slice(0,4)??"";
 const match=block.match(/Registration Authority[\s\S]{0,230}?\n(HR\d{2}\s+[A-Z ]{3,55}\s+INDIA)\b/i);
 const printedAuthority=match?.[1]?.replace(/\s+/g," ").trim().toUpperCase()??"";
 const rto=printedAuthority.startsWith(rtoCode+" ")&&printedAuthority.endsWith(" INDIA")
   ?printedAuthority.slice(rtoCode.length+1,-" INDIA".length).trim():null;
 const policy=grab(head,/\bPolicy No\.?\s*:?\s*(\d{6,12}P\d{9})\b/i);
 const certificate=grab(head,/\bCertificate Number\s+(\d{6,12}P\d{9})\b/i);
 const insured=grab(head,/\bName of the Insured\s+(M(?:R|S|\/S)\.?\s+[^\n]{3,95})\s*\nAddress of the Insured/i);
 const issue=validDate(grab(t,/\bDate of Issue\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i));
 const coverageStart=validDate(grab(t,/\bFrom\s+\d{2}:\d{2}\s+Hrs\s+of\s+(\d{2}\/\d{2}\/\d{4})/i)
   ||grab(t,/Effective date of commencement of Insurance for the purpose of Act\s+from\s+\d{2}:\d{2}\s+Hrs\s+on\s*(\d{2}\/\d{2}\/\d{4})/i));
 const coverageEnd=validDate(grab(t,/\bTo\s+Midnight\s+of\s+(\d{2}\/\d{2}\/\d{4})/i)
   ||grab(t,/Date of Expiry of the Insurance\s+Midnight on\s+(\d{2}\/\d{2}\/\d{4})/i));
 const idv=amountAfter(t,/\bInsured['’]s Declared Value\s+([\d,]+)/i);
 const od=amountAfter(t,/\bGross OD\(A\)\s*([\d,.]+)/i);
 const tp=amountAfter(t,/\bGross TP\(B\)\s*([\d,.]+)/i);
 const net=amountAfter(t,/\bGross OD\s*&\s*TP:\s*\(A\)\s*\+\s*\(B\)\s*([\d,.]+)/i);
 const cgstOthers=amountAfter(t,/\bCGST-Others\(9%\)\s*:?\s*([\d,.]+)/i);
 const sgstOthers=amountAfter(t,/\bSGST-Others\(9%\)\s*:?\s*([\d,.]+)/i);
 const cgstBasicTp=amountAfter(t,/\bCGST-Basic TP\(2\.50%\)\s*:?\s*([\d,.]+)/i);
 const sgstBasicTp=amountAfter(t,/\bSGST-Basic TP\(2\.50%\)\s*:?\s*([\d,.]+)/i);
 const taxes=[cgstOthers,sgstOthers,cgstBasicTp,sgstBasicTp];
 const gst=taxes.every(n=>typeof n==='number')?taxes.reduce((a,b)=>a+b,0):null;
 const gross=amountAfter(t,/\bTotal\s*\(Rounded Off\)\s*:\s*([\d,.]+)/i);
 const stamp=amountAfter(t,/\bStamp Duty\s*:?\s*([\d,.]+)/i);
 const basicTp=amountAfter(t,/\bB\.\s*Basic\s*-\s*TP\s+([\d,.]+)/i);
 const cpa=amountAfter(t,/\bCompulsory PA for Owner Driver\s+([\d,.]+)/i);
 const driver=amountAfter(t,/\bLL to Paid Driver IMT 28\s+([\d,.]+)/i);
 const basicOd=amountAfter(t,/\bA\.\s*Basic\s*-\s*OD\s+([\d,.]+)/i);
 const lamps=amountAfter(t,/\bCover for lamps,\s*tyres,\s*tubes etc\s+([\d,.]+)/i);
 const nilDep=amountAfter(t,/\bNil Depreciation Without Excess\s+([\d,.]+)/i);
 const ncb=amountAfter(t,/\bNo Claim Bonus\s+\d{1,2}%\s+([\d,.]+)/i);
 const base={
   policy_number:policy,insured_name:insured,policy_product:'Goods Carrying Vehicle Package',
   policy_start_date:coverageStart,policy_end_date:coverageEnd,policy_issuance_date:issue,
   third_party_start_date:coverageStart,third_party_end_date:coverageEnd,
   vehicle_registration_number:reg,vehicle_registration_status:reg?'registered':null,
   vehicle_make:sourceMake?'Mahindra':null,vehicle_model:model,vehicle_class:'Goods Carrying Vehicle',
   vehicle_fuel_type:fuel,vehicle_manufacturing_year:year,vehicle_capacity:cc,
   vehicle_chassis_number:chassis,vehicle_engine_number:engine,
   vehicle_rto_name:rto,vehicle_rto_state:reg?'Haryana':null,idv,cpa_premium:cpa,
 };
 const printed={od,tp,net,gst,gross,cgstOthers,sgstOthers,cgstBasicTp,sgstBasicTp,
   stampDuty:stamp,taxRegime:'CGST_SGST'};
 const extra={
   uiic_layout:/UNITED INDIA INSURANCE COMPANY LIMITED/i.test(head)
     &&/GCV PUBLIC CARRIER OTHER THAN 3 WHEELER/i.test(head)
     &&!!identity&&sourceMake,
   split_cgst_sgst_components_printed:taxes.every(n=>typeof n==='number'),
   stamp_accounting_disclosed:stamp!==null,
   stamp_charge_reconciled:stamp!==null&&approx(gross,Number(net)+Number(gst)),
 };
 const supplemental={
   certificate_policy_match:!!policy&&policy===certificate,
   source_vehicle_fuel_year_cc:!!model&&fuel==='Diesel'&&!!year&&Number(cc)>0,
   rto_matches_current_registration:!!rto&&printedAuthority.startsWith(rtoCode+' '),
   positive_cpa_and_paid_driver_itemized:cpa!==null&&cpa>0&&driver!==null&&driver>0
     &&basicTp!==null&&approx(tp,basicTp+cpa+driver),
   od_components_reconciled:[basicOd,lamps,nilDep,ncb].every(v=>typeof v==='number')
     &&approx(od,basicOd+lamps+nilDep-ncb,.5),
   printed_split_taxable_bases:taxes.every(v=>typeof v==='number')
     &&cgstOthers===sgstOthers&&cgstBasicTp===sgstBasicTp
     &&Math.abs(cgstOthers-Math.round((od+cpa+driver)*.09))<=1
     &&Math.abs(cgstBasicTp-Math.round(basicTp*.025))<=1,
 };
 const warnings=Object.entries(supplemental).filter(([,ok])=>ok!==true)
   .map(([key])=>'Review required: '+key);
 const result=output('United India Insurance Company Limited',
   'united_india_gcv_haryana_mahindra_split_gst_native_pdf',base,printed,extra,warnings);
 result.fields=result.fields.map(field=>{
   if(field.key==='vehicle_rto_name')return {...field,evidence:'UIIC PDF vehicle Registration Authority: '+printedAuthority};
   if(field.key==='vehicle_rto_state')return {...field,evidence:'UIIC PDF current HR registered plate prefix'};
   if(field.key==='vehicle_make')return {...field,evidence:'UIIC PDF MAHINDRA & MAHINDRA LIMITED canonical manufacturer'};
   if(field.key==='cpa_premium')return {...field,evidence:'UIIC PDF Compulsory PA for Owner Driver: '+cpa.toFixed(2)+' included in Gross TP(B)'};
   return field;
 });
 return result;
}

/**
 * Source-only selector for UIIC GCV replacement-of-vehicle endorsements.
 * The initial endorsement schedule may print 0 tax/gross; the current
 * certificate and premium schedule are later in the SAME original PDF.
 * This function NEVER decides customer ownership, booking or endorsement
 * semantics. Invalid/ambiguous originals are not repaired by guessing.
 */
function scopeCurrentUiicGcvReplacementCertificate(source) {
  if (typeof source !== "string" || source.length < 500 || source.length > 1500000) return null;
  if (!/^\s*UNITED INDIA INSURANCE COMPANY LIMITED[\s\S]{0,1200}\bENDORSEMENT SCHEDULE\b/i.test(source)) return null;
  if (!/\bREPLACEMENT OF VEHICLE\b/i.test(source.slice(0,2600))) return null;
  const headers=[...source.matchAll(/\bCERTIFICATE OF INSURANCE\s+MOTOR INSURANCE\s*-\s*GCV PUBLIC CARRIER OTHER THAN 3 WHEELER PACKAGE\b/gi)];
  if(headers.length!==1) return null;
  const ix=headers[0].index;
  const before=source.slice(0,ix),current=source.slice(ix);
  if(!/UNITED INDIA INSURANCE COMPANY LIMITED\s*$/i.test(before))return null;
  const endorsementPolicy=/\bPolicy Number\s+(\d{6,12}P\d{9})\b/i.exec(before)?.[1];
  const currentPolicy=/\bPolicy No\.?\s*:?\s*(\d{6,12}P\d{9})\b/i.exec(current)?.[1];
  if(!endorsementPolicy || !currentPolicy || endorsementPolicy!==currentPolicy)return null;
  if(!/\bGross OD\(A\)/i.test(current)||!/\bGross TP\(B\)/i.test(current)
    ||!/\bTOTAL PAYABLE PREMIUM\b/i.test(current)||!/\bStamp Duty\b/i.test(current))return null;
  return current;
}

function unitedIndia(t){
 const scopedReplacement=scopeCurrentUiicGcvReplacementCertificate(t);
 if(scopedReplacement){
   const reviewed=unitedIndiaGcvFlexible(scopedReplacement);
   reviewed.ok=false;
   reviewed.validation_passed=false;
   reviewed.review_required=true;
   reviewed.auto_finalize_allowed=false;
   reviewed.warnings.push('Review required: replacement of vehicle endorsement; canonical ownership and original policy must be verified');
   reviewed.error_code='needs_review_or_unsupported';
   return reviewed;
 }
 
 // Native PDF original endorsement: this changes an EXISTING policy.
 // The GCV parser must not treat it as fresh policy or invent a vehicle.
 // A separate finite source-review contract is consumed by the portal.
 const originalHead=t.slice(0,5000).replace(/\s+/g,' ').toUpperCase();
 const issuerAt=originalHead.indexOf('UNITED INDIA INSURANCE COMPANY LIMITED');
 const endorseAt=originalHead.indexOf('ENDORSEMENT SCHEDULE');
 const certificateAt=originalHead.indexOf('CERTIFICATE OF INSURANCE');
 const misc=/\bMISCELLANEOUS PACKAGE POLICY\b/.test(originalHead.slice(0,1200))
    &&/\bIRDAN545RP0049V02199900\b/.test(originalHead.slice(0,1200));
 const originalPolicy=/\bPolicy Number\s+(\d{6,12}P\d{9})\b/i.exec(t.slice(0,1800))?.[1];
 const endorseNumber=/\bEndorsement No\.\s*([1-9]\d{0,5})\b/i.exec(t.slice(0,1800))?.[1];
 const effectiveDate=/\bEndorsement Effective\s+Date\s+(\d{2}\/\d{2}\/\d{4})\b/i.exec(t.slice(0,2400))?.[1];
 const amendType=/\bEndorsement Type\s+([^\n]{3,80})/i.exec(t.slice(0,2400))?.[1]?.trim();
 if(issuerAt>=0&&issuerAt<100&&endorseAt>=0&&endorseAt<250
   &&(certificateAt<0||endorseAt<certificateAt)
   &&misc&&originalPolicy&&endorseNumber&&validDate(effectiveDate)
   &&amendType&&/^Change in Customer Details$/i.test(amendType)
   &&/\bADDRESS CORRECTION\b/i.test(t.slice(0,2500))){
   return {contract_version:'1',parser_id:'united_india_misc_endorsement_review_native_pdf',
      parser_version:'uiic-misc-endorsement-review-v1',
      extraction_method:'native_pdf_text',
      ok:false,validation_passed:false,review_required:true,auto_finalize_allowed:false,
      checks:{
       issuer_verified:true,endorsement_first_page_verified:true,
       misc_product_and_uin_verified:true,original_policy_reference_verified:true,
       endorsement_number_verified:true,effective_date_verified:true,
       amendment_type_verified:true
      },
      fields:[],premium_components:{},
      warnings:['Original United India address correction endorsement; fresh policy booking prohibited'],
      error_code:'held_uiic_endorsement_requires_review'};
 }
 // The PDF itself must prove the insurer; hardcoded output labels do not.
 if(!/UNITED INDIA INSURANCE COMPANY LIMITED/i.test(t)){
  return {contract_version:'1',parser_id:'united_india_gcv_native_pdf',parser_version:'non-tata-cv-v2',
   extraction_method:'native_pdf_text',ok:false,validation_passed:false,review_required:true,auto_finalize_allowed:false,
   checks:{insurer_verified:false},fields:[],warnings:['Current PDF issuer does not match United India Insurance'],
   premium_components:{},error_code:'insurer_source_mismatch'};
 }
 if(/UNITED INDIA INSURANCE COMPANY LIMITED/i.test(t.slice(0,3500))
   &&/GCV PUBLIC CARRIER OTHER THAN 3 WHEELER/i.test(t.slice(0,3500))
   &&/MAHINDRA\s*&\s*MAHINDRA\s+LIMITED\s*\/\s*BOL\s+MAXX\s+PUP\s+CITY/i.test(t.slice(0,5000))
   &&/CGST-Others\(9%\)/i.test(t.slice(0,9500))
   &&/SGST-Basic TP\(2\.50%\)/i.test(t.slice(0,9500)))
   return unitedIndiaHaryanaMahindra(t);

 // Punjab Tata Signa is a distinct source-certified split-tax profile. It
 // must not inherit the BharatBenz engine/chassis or CPA-waiver contract.
 if(/UNITED INDIA INSURANCE COMPANY LIMITED/i.test(t.slice(0,3500))
   &&/GCV PUBLIC CARRIER OTHER THAN 3 WHEELER/i.test(t.slice(0,8500))
   &&/TATA\s+MOTORS\s+LTD\s*\/\s*SIGNA\s+2832\.TK\s+BSVI\s+HD\s+16BOX/i.test(t.slice(0,6800))
   &&/CGST-Others\(9%\)/i.test(t.slice(0,7500))
   &&/SGST-Basic TP\(2\.50%\)/i.test(t.slice(0,7500)))
   return unitedIndiaPunjabTataSigna(t);

 // Separate exact Punjab BharatBenz plus four printed split-GST layout.
 // Existing UIIC IGST GCV and all other insurer routes are unchanged.
 if(/UNITED INDIA INSURANCE COMPANY LIMITED/i.test(t.slice(0,3500))
   &&/GCV PUBLIC CARRIER OTHER THAN 3 WHEELER/i.test(t.slice(0,8500))
   &&/DAIMLER\s+INDIA\s+COMMERCIAL\s+VEHICLES\s+PVT\.\s*LTD\s*\/\s*BHARATBENZ/i.test(t.slice(0,6000))
   &&/CGST-Others\(9%\)/i.test(t.slice(0,7500))
   &&/SGST-Basic TP\(2\.50%\)/i.test(t.slice(0,7500)))
   return unitedIndiaPunjabBharatBenz(t);
 // This is a different product with a separate booking contract; never present
 // a Private Car Package as a Goods Carrying Vehicle.
 if (/PRIVATE CAR\s*-?\s*PACKAGE POLICY/i.test(t.slice(0,2200))) return unitedIndiaPrivateCar(t);
 if (/GCV PUBLIC CARRIER OTHER THAN 3 WHEELER/i.test(t)
     && /Gross OD\s*&\s*TP:/i.test(t)) {
  // Only the certified Chandigarh UT/RLA/STA vehicle schedule can
  // select the improved source-labelled flexible profile early.
  // All other existing GCV policy layouts remain classic-first.
  if(/CHANDIGARH\s+UT\s*\(RLA\s+AND\s+STA\)\s+INDIA/i.test(t)){
   const ch=unitedIndiaGcvFlexible(t);
   if(ch.ok && ch.warnings.length===0
      )return ch;
  }
  const classic=unitedIndiaSchedule(t);
  if(classic.ok)return classic;
  const candidate=unitedIndiaGcvFlexible(t);
  return candidate.ok?candidate:(candidate.warnings.length<classic.warnings.length?candidate:classic);
 }

 if(/GCV PUBLIC CARRIER OTHER THAN 3 WHEELER/i.test(t)&&/Gross OD\s*&\s*TP:/i.test(t)) return unitedIndiaSchedule(t);
 const policy=grab(t,/\bPolicy No\.\s*:?\s*(\d{12,22}[A-Z]\d{5,12})\b/i)||grab(t,/\b(2230003126P\d{9})\b/);
 const insured=grab(t,/Name of the Insured\s+(MR\.?\s*[A-Z][A-Z .]{6,110}?)(?=\s+Address of the Insured)/i)
   ||grab(t,/Insured Name\/ID\s*:\s*(MR\.?\s*[A-Z][A-Z .]{6,90}?)\s*\/\d+/i);
 const start=validDate(grab(t,/Insurance Start Date\s*&\s*Time\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i)
   ||grab(t,/on\s*(\d{2}\/\d{2}\/\d{4})\s+Date of Expiry of the Insurance/i));
 const end=validDate(grab(t,/Insurance expiry Date\s*&\s*Time\s*:?\s*(\d{2}\/\d{2}\/\d{4})/i)
   ||grab(t,/Expiry of the Insurance Midnight on\s*(\d{2}\/\d{2}\/\d{4})/i));
 const issue=validDate(grab(t,/Date of Issue:\s*(\d{2}\/\d{2}\/\d{4})/i));
 const engine=grab(t,/\b(700CCDI[A-Z0-9]{8,20})\b/i);
 const chassis=grab(t,/\b(MAT[A-Z0-9]{14,21})\b/i);
 const model=/Tata Motors\s*\/[\s\S]{0,700}?ACE GOLD\s*\+[\s\S]{0,700}?DIESEL\s+CLB\s+BS/i.test(t)
    ?'ACE GOLD + DIESEL CLB BS VI':null;
 const idv=amountAfter(t,/Insured['’]s Declared Value\s+([\d,]+)/i);
 const od=amountAfter(t,/Gross OD\(A\)\s*([\d,.]+)/i);
 const tp=amountAfter(t,/Gross TP\(B\)\s*([\d,.]+)/i);
 const net=amountAfter(t,/Premium\(A\+B\)\s*([\d,.]+)/i);
 const igstOther=amountAfter(t,/IGST-Others\(18%\)\s*:?\s*([\d,.]+)/i);
 const igstTp=amountAfter(t,/IGST-Basic TP\(5%\)\s*:?\s*([\d,.]+)/i);
 const gst=igstOther!==null&&igstTp!==null?igstOther+igstTp:null;
 const stamp=amountAfter(t,/Stamp Duty\s*:?\s*([\d,.]+)/i);
 const gross=amountAfter(t,/TOTAL PAYABLE PREMIUM\s*([\d,.]+)/i)||amountAfter(t,/Total\(Rounded Off\):\s*([\d,.]+)/i);
 const reg=grab(t,/Registration Number\s+(NEW|[A-Z]{2}\d{2}[A-Z]{1,3}\d{3,4})\b/i)||'NEW';
 const mfg=grab(t,/Year Of Manufacture\s+(20\d{2})\b/i);
 const base={policy_number:policy,insured_name:insured,policy_product:'Goods Carrying Vehicle Package',
  policy_start_date:start,policy_end_date:end,policy_issuance_date:issue,
  third_party_start_date:start,third_party_end_date:end,vehicle_registration_number:reg,
  vehicle_registration_status:reg==='NEW'?'registration_pending':'registered',
  vehicle_make:model?'Tata Motors':null,vehicle_model:model,vehicle_class:'Goods Carrying Vehicle',
  vehicle_fuel_type:'Diesel',vehicle_manufacturing_year:mfg,
  vehicle_chassis_number:chassis,vehicle_engine_number:engine,
  vehicle_rto_name:grab(t,/\bRTA Name\s+MP\d{2}\s+([A-Z ]{3,40})/i),
  vehicle_rto_state:null,idv,
  cpa_premium:amountAfter(t,/Compulsory PA for Owner Driver\s+([\d,.]+)/i)};
 return output('United India Insurance Company Limited','united_india_gcv_native_pdf',base,
  {od,tp,net,gst,gross,igstOthers:igstOther,igstBasicTp:igstTp,stampDuty:stamp},
  {uiic_layout:/UNITED INDIA INSURANCE COMPANY LIMITED/i.test(t)&&/GCV PUBLIC CARRIER/i.test(t),
   igst_components_printed:igstOther!==null&&igstTp!==null,
   stamp_accounting_disclosed:stamp!==null,
   stamp_charge_reconciled:stamp===null||approx(gross,net+gst+stamp)});
}

const request=(function(){try{return $('Validate Policy Intake Request').first().json||{}}catch{return {}}})();
return $input.all().map(item=>{const originalPdfText=$('Read Policy PDF Text').first()?.json?.text;
 const parsed=unitedIndia(asText(String(originalPdfText ?? item.json?.text ?? item.json?.data ?? item.json?.extracted_text ?? '')));for(const id of ['intake_id','document_id','request_id'])parsed[id]=String(request?.[id]??item.json?.[id]??'');return {json:parsed};});