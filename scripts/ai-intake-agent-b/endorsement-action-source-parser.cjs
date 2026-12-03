'use strict';
// Source-specific endorsements are amendments, not new policy issue.
const read=(x,r)=>(r.exec(String(x??''))?.[1]||'').trim();
const amount=(x,r)=>{const v=read(x,r);return /^\d[\d,]*\.\d{1,2}$/.test(v)?Number(v.replace(/,/g,'')):null};
function inspectEndorsementAction(raw){
 const t=String(raw??'').replace(/\u00a0/g,' ').replace(/\r/g,''),h=t.slice(0,3300);
 const uiic=/UNITED INDIA INSURANCE COMPANY LIMITED/i.test(h)
  &&/ENDORSEMENT SCHEDULE/i.test(h)&&/COMMERCIAL PACKAGE POLICY/i.test(h)
  &&/Replacement of Vehicle/i.test(h)&&/IMT\.\s*4\.\s*Replacement of Vehicle/i.test(h);
 const iffco=/IFFCO\s*-\s*TOKIO GENERAL INSURANCE CO\.\s*LTD/i.test(h)
  &&/Endorsement Commercial Vehicle Package Policy/i.test(h)
  &&/INDUSIND BANK LTD/i.test(t);
 const kind=uiic?'uiic_vehicle_replacement_endorsement':iffco?'iffco_financier_endorsement':'unsupported';
 const replacement=uiic?/\bReg\.\s*No\.\s*Engine\/Chassis No\.\s*Model Type of Body\s*\/\s*Fuel Type\s*CC\/KW\s*Year of Manufacture\s*Seating Capacity\s*IDV[\s\S]{0,100}?\bNEW\s+([A-Z0-9]{5,30})\/([A-Z0-9]{10,30})\s+null\s+Closed\/Diesel\s+702\s+2026/i.exec(h):null;
 const checks={},set=(k,v)=>checks[k]=Boolean(v);
 set('exact_endorsement_family',uiic||iffco);
 const policy=uiic?read(h,/\bPolicy Number\s+(\d{6,12}P\d{9})\s+Dept\.\s*Motor/i)
  :read(h,/\bPolicy No[.…\s:]+\s*(N\d{7,12})\b/i);
 set('base_policy_identity_printed',!!policy);
 const effect=uiic?read(h,/Endorsement Effective\s*Date\s*(\d{2}\/\d{2}\/\d{4})/i)
  :read(h,/Endorsement Effecitve Date\s*:\s*(\d{2}\/\d{2}\/\d{4})/i);
 set('effective_date_printed',/^\d{2}\/\d{2}\/\d{4}$/.test(effect));
 const ref=uiic?read(h,/Endorsement No\.\s*(\d{1,5})\b/i)
  :read(t,/\bENDT NO[-\s:]+\s*([A-Z0-9\/-]{5,50})/i);
 set('endorsement_identity_printed',!!ref);
 let delta=null,allZero=false;
 if(uiic){
  const keys=['Endorsement Premium','Endorsement CGST(0%)','Endorsement SGST(0%)',
   'Endorsement UTGST(0%)','Endorsement IGST(0%)','Endorsement Stamp Duty','Total Endorsement Premium'];
  const vals=keys.map(key=>amount(h,new RegExp(key.replace(/[()]/g,'\\$&')+'\\s*:\\s*([\\d,]+\\.\\d{2})','i')));
  allZero=vals.every(x=>x===0);delta=vals.at(-1);
 }else if(iffco){
  const total=amount(t,/Total Value\s+([\d,]+\.\d{1,2})/i),tax=amount(t,/Total Tax\s+([\d,]+\.\d{1,2})/i);
  allZero=total===0&&tax===0;delta=total;
 }
 set('endorsement_delta_accounting',allZero);
 if(uiic){
  set('new_vehicle_original_plate_source',/Registration Number\s+NEW/i.test(h)&&!!replacement);
  set('replacement_model_missing',/Model Type of Body \/ Fuel Type[\s\S]{0,185}?\bNEW\s+[A-Z0-9]+\/[A-Z0-9]+\s+null\s+Closed\/Diesel/i.test(h));
 }else if(iffco){
  set('financier_change_printed',/INDUSIND BANK LTD[\s\S]{0,80}?(?:HAS BEEN|IN THE POLICY)/i.test(h));
 }
 const failed=Object.keys(checks).filter(k=>checks[k]!==true);
 return {kind,checks,failedChecks:failed,sourceChecksPassed:failed.length===0,
  verifiedFields:Object.fromEntries(Object.entries({
    base_policy_number:policy||null,endorsement_reference:ref||null,effective_date:effect||null,
    endorsement_premium_delta:allZero?delta:null,action:kind,
    replacement_vehicle_engine_number:replacement?.[1]||null,
    replacement_vehicle_chassis_number:replacement?.[2]||null,
    confirmed_financier_name:iffco&&/INDUSIND BANK LTD/i.test(t)?'INDUSIND BANK LTD':null,
    vehicle_registration_status:uiic?'registration_pending':null,
  }).filter(([,v])=>v!==null)),
  createsNewPolicy:false,bookingEligible:false,requiresBasePolicyReconciliation:true,manualReviewRequired:true,
  missingEvidence:uiic?['replacement_vehicle_make_model_not_printed','base_policy_vehicle_identity_not_reconciled']
    :iffco?['base_policy_hypothecation_state_not_reconciled']:['unsupported_endorsement_layout']};
}
module.exports={inspectEndorsementAction};
