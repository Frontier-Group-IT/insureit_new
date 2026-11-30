// Independently source-trained Oriental 2W/property review extractor.
// All parsed results are review-only: no issuance inference and no booking.
{
'use strict';
// Original Oriental native-PDF source candidate; no policy writes.
// These layouts are extraction-only until CMS signing-date and product
// handoff are independently certified. Never authorize automatic booking.
function parseOrientalSource(raw) {
  const text=String(raw||'').replace(/\r/g,'').replace(/\u00a0/g,' ');
  const compact=text.replace(/\s+/g,' ');
  const motor=/MOTORISED-TWO WHEELERS PACKAGE POLICY\s*-\s*ZONE\s+[A-C]/i.test(compact);
  const property=/ORIENTAL BHARAT SOOKSHMA UDYAM SURAKSHA POLICY/i.test(compact);
  if(!motor&&!property) return null;
  const capture=(re,s=compact)=>{const m=re.exec(s);return m?m[1].trim():null;};
  const cash=x=>{const n=Number(String(x??'').replace(/,/g,''));return x!=null&&Number.isFinite(n)?n:null;};
  const near=(a,b,tol=1)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tol;
  const date=x=>{const m=/^(\d\d)\/(\d\d)\/(\d{4})$/.exec(x||'');if(!m)return null;const d=m[3]+'-'+m[2]+'-'+m[1];return !Number.isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d?d:null;};
  // Appearance of a PDF signature does not verify its CMS content.
  const issuer=/THE\s+ORIENTAL\s+INSURANCE\s+COMPANY\s+LIMITED/i.test(text.slice(0,2500).replace(/\s+/g,' '));
  const policy=capture(/\b(\d{6}\/\d{2}\/\d{4}\/\d{3,5})\b/);
  const start=date(capture(/FROM\s+\d{2}:\d{2}\s+ON\s+(\d{2}\/\d{2}\/\d{4})/i));
  const end=date(capture(/TO\s+MIDNIGHT\s+OF\s+(\d{2}\/\d{2}\/\d{4})/i));
  const samePolicy=(compact.match(/\b\d{6}\/\d{2}\/\d{4}\/\d{3,5}\b/g)||[]).every(v=>v===policy);
  const base={insurer_name:'The Oriental Insurance Company Limited',policy_number:policy,policy_start_date:start,policy_end_date:end};
  const checks={issuer_evidenced:issuer,product_evidenced:motor!==property,policy_number_evidenced:!!policy&&samePolicy,coverage_period_evidenced:!!start&&!!end&&end>=start};
  const premium={};
  let id,product;
  if(motor){
    id='oriental_two_wheeler_package_native_pdf';product='Two Wheeler Package';
    const plateParts=/\b([A-Z]{2})\s*(\d{2})\s*([A-Z]{1,3})\s*(\d{3,4})\b/.exec(compact.slice(0,4500));
    const plate=plateParts?plateParts.slice(1).join(''):null;
    const engine=capture(/\b([A-Z][A-Z0-9]{8,16})\s*-\s*MD2[A-Z0-9]{10,17}\b/i);
    const chassis=capture(/\b(MD2[A-Z0-9]{10,17})\b/i);
    const make=capture(/(BAJAJ|TVS|HERO|HONDA|SUZUKI|YAMAHA|ROYAL ENFIELD)\s*-\s*[A-Z0-9]/i);
    const model=capture(/(?:BAJAJ|TVS|HERO|HONDA|SUZUKI|YAMAHA|ROYAL ENFIELD)\s*-\s*([A-Z0-9][A-Z0-9 +.-]{3,45}?)\s*\(\d{2,4}\s*CC\)/i);
    const capacity=cash(capture(/\((\d{2,4})\s*CC\)/i));
    const fuel=capture(/\b(PETROL|DIESEL|CNG|ELECTRIC)\b/i);
    const year=capture(/\b(20\d{2})\s+MOTORCYCLE\b/i);
    const idv=cash(capture(/\b(\d{2,3},\d{3})\s+0\s+0\s+0\s+\1\b/));
    const insured=capture(/(?:^|\n)([A-Z][A-Z ]{4,70})\s*\(GSTIN:\s*\)/im,text);
    Object.assign(base,{policy_product:product,insured_name:insured,vehicle_registration_number:plate,vehicle_registration_status:plate?'registered':null,vehicle_engine_number:engine,vehicle_chassis_number:chassis,vehicle_make:make,vehicle_model:model,vehicle_class:'Two Wheeler',vehicle_fuel_type:fuel,vehicle_manufacturing_year:year,vehicle_capacity:capacity,idv});
    const section=text.match(/B\. LIABILITY[\s\S]{0,2200}?SCHEDULE OF PREMIUM/i)?.[0]||'';
    // Labels must accompany amounts; positional numbers alone are insufficient.
    const sourcePremiumLabels=/\bTP TOTAL\s+TOTAL PREMIUM\s+ADD\s*:\s*CGST\s+ADD\s*:\s*SGST\s+STAMP DUTY\s+TOTAL AMOUNT\b/i.test(section)
      && /\bMOTOR TOTAL OD\s+ADD\s*:\s*Add on cover RSA\b/i.test(section)
      && /\bBASIC TP COVER\s+BASIC TP TOTAL\b/i.test(section);
    const numbered=[...section.matchAll(/(?<![A-Za-z\d])\d[\d,]*\.\d{2}(?!\d)/g)].map(m=>cash(m[0]));
    // Exact known 18-amount source layout. Other layouts retain review.
    const tp=numbered.length>=18?numbered[4]:null;
    const net=numbered.length>=18?numbered[5]:null;
    const cgst=numbered.length>=18?numbered[6]:null;
    const sgst=numbered.length>=18?numbered[7]:null;
    const gross=numbered.length>=18?numbered[9]:null;
    const odBase=numbered.length>=18?numbered[16]:null;
    const rsa=numbered.length>=18?numbered[17]:null;
    const od=odBase!==null&&rsa!==null?odBase+rsa:null;
    Object.assign(premium,{od,tp,net,cgst,sgst,gross,stampDuty:numbered[8],cpa:numbered[2],passengerPa:numbered[3],rsa});
    Object.assign(checks,{vehicle_registration_evidenced:!!plate,engine_chassis_evidenced:!!engine&&!!chassis,manufacturer_model_evidenced:!!make&&!!model,vehicle_year_fuel_capacity_evidenced:!!year&&!!fuel&&capacity>0,idv_evidenced:idv>0,premium_line_items_evidenced:numbered.length===18,printed_premium_labels_evidenced:sourcePremiumLabels,od_tp_reconciled:near(net,od+tp),tax_components_reconciled:near(gross,net+cgst+sgst),pa_liability_itemized:near(tp,numbered[1]+numbered[2]+numbered[3]),source_policy_schedule_present:/MOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE/i.test(compact)});
  }else{
    id='oriental_bharat_sookshma_udyam_suraksha_native_pdf';product='Bharat Sookshma Udyam Suraksha';
    const insured=capture(/\b\d{8,10}\s*-\s*([A-Z][A-Z0-9 .&'-]{3,100}?)\s*\(GSTIN:/i);
    const sumInsured=cash(capture(/Sum Insured\s*:?\s*(?:SMI Desc\s*Nature of Stock\s*Sum Insured\s*:\s*)?(\d{1,3}(?:,\d{2})*,\d{3})\b/i))||cash(capture(/\b(\d{1,3},\d{2},\d{3})\b/));
    const p2=text.slice(Math.max(0,text.indexOf('TOTAL PREMIUM\nSTAMP DUTY')));
    const block=p2.match(/TOTAL PREMIUM\s+STAMP DUTY\s+TOTAL AMOUNT\s+([\d,]+)\s+([\d.]+)\s+([\d,]+)\s+ADD:\s*SGST\s+ADD:\s*CGST\s+([\d,]+)\s+([\d,]+)/i);
    const net=block?cash(block[1]):null,stamp=block?cash(block[2]):null,gross=block?cash(block[3]):null,sgst=block?cash(block[4]):null,cgst=block?cash(block[5]):null;
    const stockStart=text.search(/STOCK OF FMCGs/i);
    const stockEnd=stockStart>=0?text.indexOf('DEDUCTIBLE:',stockStart):-1;
    const stockBlock=stockStart>=0?text.slice(stockStart,stockEnd>stockStart?stockEnd:stockStart+1600):'';
    const stockValues=[...stockBlock.matchAll(/\b(\d{1,3}(?:,\d{2})*,\d{3})\b/g)].map(x=>cash(x[1])).filter(Number.isFinite);
    const stock=/Plant & Machinery/i.test(stockBlock)&&stockValues.length>=2
      &&near(stockValues.reduce((a,b)=>a+b,0),sumInsured);
    Object.assign(base,{policy_product:product,insured_name:insured,sum_insured:sumInsured,risk_location_type:/Location of the Risk/i.test(compact)?'Insured premises':null});
    Object.assign(premium,{net,stampDuty:stamp,gross,sgst,cgst});
    Object.assign(checks,{insured_name_evidenced:!!insured,sum_insured_evidenced:sumInsured>0,property_risk_evidenced:/Location of the Risk/i.test(compact)&&/Risk Description/i.test(compact),printed_premium_components:!!block,tax_components_reconciled:near(net+sgst+cgst,gross),stamp_disposition_evidenced:stamp!==null,stock_schedule_evidenced:!!stock,source_policy_schedule_present:/SCHEDULE OF PREMIUM/i.test(compact)});
  }
  const failed=Object.entries(checks).filter(([,pass])=>pass!==true).map(([key])=>key);
  const allowed=new Set(['insurer_name','policy_number','policy_start_date','policy_end_date','policy_product','insured_name','sum_insured','risk_location_type','vehicle_registration_number','vehicle_registration_status','vehicle_engine_number','vehicle_chassis_number','vehicle_make','vehicle_model','vehicle_class','vehicle_fuel_type','vehicle_manufacturing_year','vehicle_capacity','idv']);
  const fields=Object.entries(base).filter(([k,v])=>allowed.has(k)&&v!==null&&v!==undefined).map(([key,value])=>({key,label:key,value:String(value),page:null,confidence:null,evidence:'Original PDF text; signature date requires independent PDF CMS validation'}));
  return {contract_version:'1',parser_id:id,parser_version:'original-source-review-v1',extraction_method:'native_pdf_text',ok:false,validation_passed:false,review_required:true,auto_finalize_allowed:false,checks,failed_checks:failed,warnings:[...failed.map(c=>'Review required: '+c),'Review required: canonical_product_handoff_not_enabled'],error_code:'source_review_required',fields,premium_components:premium};
}
const orientalText=String($('Read Policy PDF Text').first()?.json?.text || $input.first()?.json?.text || '');
const reviewCandidate=parseOrientalSource(orientalText);
if(reviewCandidate) return [{json:reviewCandidate}];
}
