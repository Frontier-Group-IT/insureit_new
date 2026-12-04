'use strict';
// Agent B — read-only UIIC product source verification candidate.
// Not a booking parser. Keep review_required=true and auto_finalize_allowed=false.
const normalize=s=>String(s??'').replace(/\u00a0/g,' ').replace(/\r/g,'');
const one=(s,re)=>(re.exec(s)?.[1]||'').trim();
const compact=s=>normalize(s).replace(/[\s-]/g,'').toUpperCase();
const date=s=>{const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s||'');if(!m)return null;const v=m[3]+'-'+m[2]+'-'+m[1],d=new Date(v+'T00:00:00Z');return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v?v:null};
const money=(s,re)=>{const v=one(s,re);return v&&/^[\d,]+(?:\.\d{2})?$/.test(v)?Number(v.replace(/,/g,'')):null};
const eq=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<.011;
function inspectUiicProductSource(raw){
 const text=normalize(raw),h=text.slice(0,2100).replace(/\s+/g,' ');
 const tp=/MOTORCYCLE\s*\/\s*SCOOTER\s*-\s*LIABILITY ONLY/i.test(h);
 const bundled=/PRIVATE CAR\s*-\s*1 YEAR OWN DAMAGE COVER BUNDLED WITH 3 YEARS LIABILITY COVER/i.test(h);
 const family=tp?'two_wheeler_liability_only':bundled?'private_car_bundled':null;
 const checks={};
 const put=(key,v)=>{checks[key]=Boolean(v)};
 put('insurer_source',/UNITED INDIA INSURANCE COMPANY LIMITED/i.test(h));
 put('exact_supported_product',!!family&&!(tp&&bundled));
 const policy=one(text,/\bPolicy No\.\s*(\d{6,12}P\d{9})\b/i);
 const cert=one(text,/\bCertificate Number\s*(\d{6,12}P\d{9})\b/i);
 put('policy_certificate_match',!!policy&&policy===cert);
 const insured=one(text,/\bName of the Insured\s+((?:M\/S|MR|MRS|MS)\.?\s+[^\n]{3,100})\s*\nAddress of the Insured/i);
 put('insured_printed',!!insured&&insured.length<105);
 const issue=date(one(text,/\bDate of Issue\s*:\s*(\d{2}\/\d{2}\/\d{4})/i));
 put('issuance_date_source',!!issue);
 const printedReceiptDates=[...text.matchAll(/\bReceipt Date\s*:\s*(\d{2}\/\d{2}\/\d{4})/gi),...text.matchAll(/\bReceipt Date\s+(\d{2}\/\d{2}\/\d{4})/gi)].map(m=>date(m[1]));
 put('receipt_issue_date_agreement',!!issue&&printedReceiptDates.length>=1&&printedReceiptDates.every(d=>d===issue));
 const period=tp?text.match(/Period of Insurance From\s+\d{2}:\d{2}\s+Hrs\s+of\s+(\d{2}\/\d{2}\/\d{4})\s+To\s+Midnight\s+of\s+(\d{2}\/\d{2}\/\d{4})/i)
 :text.match(/Own Damage From\s+\d{2}:\d{2}\s+Hrs\s+of\s+(\d{2}\/\d{2}\/\d{4})\s+To\s+Midnight\s+of\s+(\d{2}\/\d{2}\/\d{4})/i);
 const start=date(period?.[1]),end=date(period?.[2]);
 put('primary_period',!!start&&!!end&&end>=start);
 const liability=bundled?text.match(/Liability From\s+\d{2}:\d{2}\s+Hrs\s+of\s+(\d{2}\/\d{2}\/\d{4})\s+To\s+Midnight\s+of\s+(\d{2}\/\d{2}\/\d{4})/i):null;
 const tpStart=bundled?date(liability?.[1]):start,tpEnd=bundled?date(liability?.[2]):end;
 put('liability_period',!!tpStart&&!!tpEnd&&tpEnd>=tpStart&&(!bundled||tpStart===start&&tpEnd>end));
 let documentedCpaStart=null,documentedCpaEnd=null;
 if(bundled){
  const cpa=text.match(/CPA Cover From\s+\d{2}:\d{2}\s+Hrs\s+of\s+(\d{2}\/\d{2}\/\d{4})\s+To\s+Midnight\s+of\s+(\d{2}\/\d{2}\/\d{4})/i);
  const premium=text.match(/Compulsory PA for Owner Driver\s*\(From\s+(\d{2}\/\d{2}\/\d{4})\s+To\s+(\d{2}\/\d{2}\/\d{4})\)\s*([\d,]+\.\d{2})/i);
  documentedCpaStart=cpa?date(cpa[1]):null;
  documentedCpaEnd=cpa?date(cpa[2]):null;
  put('cpa_period_and_premium_source',!!cpa&&!!premium&&date(cpa[1])===start&&date(cpa[2])===end
   &&date(premium[1])===start&&date(premium[2])===end&&Number(premium[3].replace(/,/g,''))>0);
 }
 const ix=text.indexOf('Particulars of Vehicle Insured'),stop=text.indexOf('Registration Authority',ix);
 const sched=ix<0?'':text.slice(ix,stop>ix?stop:ix+1800);
 const di=text.indexOf('VEHICLE DETAILS'),detail=di<0?'':text.slice(di,di+1200);
 const plate=one(sched,/\b(NEW|HR\s*-\s*\d{2}\s*-\s*[A-Z]{1,3}\s*-\s*\d{4})\s+No\b/i);
 const secondPlate=one(detail,/\bRegistration Number\s+(NEW|[A-Z]{2}\s*-\s*\d{1,2}\s*-\s*[A-Z]{1,3}\s*-\s*\d{3,4})\b/i);
 put('two_source_registration',!!plate&&!!secondPlate&&compact(plate)===compact(secondPlate));
 const engine=one(detail,/\bNo\s*&\s*([A-Z0-9 ]{5,32})\s+Year\s+Of/i).replace(/\s+/g,'');
 const chassis=one(detail,/\bChassis Number\s+([A-Z0-9]{12,28})\b/i);
 put('engine_two_source',engine.length>=8&&compact(sched).includes(compact(engine)));
 put('chassis_two_source',chassis.length>=12&&compact(sched).includes(compact(chassis)));
 const maker=tp?one(sched,/\b(BAJAJ AUTO LTD|HERO MOTOCORP LTD)\s*\//i):one(sched,/\b(VOLKSWAGEN)\s*\//i);
 const detailsModel=one(detail,/\bVehicle Make\s*&\s*Model\s+([\s\S]{3,170}?)\s+Type Of Body\s*\/\s*Fuel/i).replace(/\s+/g,' ');
 put('manufacturer_two_source',!!maker&&detailsModel.toUpperCase().startsWith(maker.toUpperCase()));
 const model=detailsModel.slice(maker.length).replace(/^[\s&/]+/,'').trim();
 put('model_two_source',!!model && compact(sched).includes(compact(model)) );
 const body=tp?'SOLO WITH\\s+PILLION':'Sedan';
 const sFuel=one(sched,new RegExp('(?:'+body+')\\s*\\/\\s*(Petrol|Diesel)\\b','i'));
 const dFuel=one(detail,new RegExp('Type Of Body\\s*\\/\\s*Fuel\\s*Type\\s+(?:'+body+')\\s*\\/\\s*(Petrol|Diesel)\\b','i'));
 put('fuel_two_source',!!sFuel&&!!dFuel&&sFuel.toUpperCase()===dFuel.toUpperCase());
 const year=one(sched,/\b(?:Petrol|Diesel)\s+(20\d{2})\s+\d{2,4}\s+\d\b/i);
 const year2=one(detail,/\bYear Of\s*Manufacture(?:\s*Vehicle Weight\(Kg\.\))?\s+(20\d{2})\b/i);
 put('year_two_source',!!year&&year===year2);
 const capacity=one(sched,/\b(?:Petrol|Diesel)\s+20\d{2}\s+(\d{2,4})\s+\d\b/i);
 const capacity2=one(detail,/\bCubic Capacity\/KW\s+(\d{2,4})\b/i);
 put('capacity_two_source',!!capacity&&capacity===capacity2);
 const idv=money(text,/\bInsured's Declared Value\s+([\d,]+(?:\.\d{2})?)\b/i);
 put('idv_product_rule',tp?eq(idv,0):idv!==null&&idv>0);
 const invoice=text.match(/Gross OD\(A\)[\s\S]{0,950}?TOTAL PAYABLE PREMIUM\s*[\d,]+\.\d{2}[\s\S]{0,100}?Stamp Duty\s*[\d,]+\.\d{2}/i)?.[0]||'';
 const od=money(invoice,/\bGross OD\(A\)\s*([\d,]+\.\d{2})\b/i);
 const liabilityPremium=money(invoice,/\bGross TP\(B\)\s*([\d,]+\.\d{2})\b/i);
 const net=money(invoice,/\bPremium\(A\+B\)\s*([\d,]+\.\d{2})\b/i);
 const gst=money(invoice,tp?/\bCGST\(9%\)\s*([\d,]+\.\d{2})\b/i:/\bIGST\(18%\)\s*([\d,]+\.\d{2})\b/i);
 const sgst=tp?money(invoice,/\bSGST\(9%\)\s*([\d,]+\.\d{2})\b/i):0;
 const gross=money(invoice,/\bTOTAL PAYABLE PREMIUM\s*([\d,]+\.\d{2})\b/i);
 const stamp=money(invoice,/\bStamp Duty\s*([\d,]+\.\d{2})\b/i);
 const cpaPremium=bundled?money(text,/Compulsory PA for Owner Driver\s*\(From\s*\d{2}\/\d{2}\/\d{4}\s+To\s*\d{2}\/\d{2}\/\d{4}\)\s*([\d,]+\.\d{2})/i):null;
 put('od_tp_product_rule',Number.isFinite(od)&&Number.isFinite(liabilityPremium)&&(tp?eq(od,0)&&liabilityPremium>0:od>0&&liabilityPremium>0));
 put('net_od_tp_reconciled',eq(net,(od??NaN)+(liabilityPremium??NaN)));
 put('tax_printed',gst!==null&&sgst!==null);
 put('gross_net_tax_reconciled',eq(gross,(net??NaN)+(gst??NaN)+(sgst??NaN)));
 put('stamp_separately_disclosed',stamp!==null);
 const cpaRemoval=/as\s+per\s+the\s+declaration\s+given\s+in\s+the\s+proposal\s+form\s+by\s+owner\s+driver\s+Compulsory\s+Personal\s+Accident\s*\(CPA\)\s+cover\s+is\s+removed,?\s+since\s+he\/she\s+is\s+not\s+holding\s+a\s+valid\s+driving\s+license/i.test(text);
 const paSchedule=one(text,/PA Cover CSI\s*\(\s*\)\s*DEDUCTIBLES[\s\S]{0,145}?Owner Driver CSI[\s\S]{0,50}?\(Under Section III\)\s*(\d+)\s+Compulsory/i);
 const tpPaVerified=tp&&cpaRemoval&&paSchedule==='0'&&liabilityPremium>0&&eq(net,liabilityPremium)
   &&eq(od,0)&&!/Compulsory PA for Owner Driver\s+[1-9][\d,]*\.\d{2}/i.test(invoice);
 if(tp)put('tp_cpa_removed_per_source_and_zero_csi',tpPaVerified);
 const receipt=text.match(/Premium:\s*[\d,]+\.\d{2}[\s\S]{0,220}?Total\s*\(Rounded Off\)\s*:\s*[\d,]+\.\d{2}/i)?.[0]||'';
 if(tp)put('tp_receipt_independent',eq(money(receipt,/\bPremium\s*:\s*([\d,]+\.\d{2})/i),net)
   &&eq(money(receipt,/\bCGST\(9%\)\s*:\s*([\d,]+\.\d{2})/i),gst)
   &&eq(money(receipt,/\bSGST\(9%\)\s*:\s*([\d,]+\.\d{2})/i),sgst)
   &&eq(money(receipt,/\bTotal\s*\(Rounded Off\)\s*:\s*([\d,]+\.\d{2})/i),gross));
 const failed=Object.entries(checks).filter(([,v])=>!v).map(([k])=>k);
 return {family,checks,failed_checks:failed,source_checks_passed:failed.length===0,
   evidence: {insurer_name:'United India Insurance Company Limited',policy_number:policy||null,insured_name:insured||null,
    policy_issuance_date:issue,policy_start_date:start,policy_end_date:end,third_party_start_date:tpStart,third_party_end_date:tpEnd,
    vehicle_registration_number:plate?compact(plate):null,vehicle_registration_status:plate?compact(plate)==='NEW'?'registration_pending':'registered':null,
    vehicle_make:maker||null,vehicle_model:model||null,vehicle_engine_number:engine||null,vehicle_chassis_number:chassis||null,
    vehicle_fuel_type:sFuel||null,vehicle_manufacturing_year:year||null,vehicle_capacity:capacity||null,
    idv,od_premium:od,tp_premium:liabilityPremium,
    net_premium:net,gst_premium:(gst!==null&&sgst!==null?gst+sgst:null),gross_premium:gross,stamp_duty:stamp,cpa_premium:tp?(tpPaVerified?0:null):cpaPremium,
    cpa_disposition:tp?(tpPaVerified?'removed_no_valid_driving_license':null):'charged_per_policy_schedule',
    cpa_start_date:documentedCpaStart,cpa_end_date:documentedCpaEnd},
   review_required:true,auto_finalize_allowed:false,booking_allowed:false};
}
module.exports={inspectUiicProductSource};
