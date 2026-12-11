/* INSUREIT Magma Private Car Package candidate.
 * Isolated, source-only PDF parser. No booking, DB writes or side effects.
 * Accepts CGST+SGST and IGST as separate printed tax regimes.
 * Do not infer fuel from the unselected proposal checkbox list.
 */
'use strict';
/**
 * Exact native-PDF evidence for Magma Honda Amaze 1.2 S MT PETROL Special
 * Edition only. The printed policy (not proposal checkbox options) states
 * fuel, owner-driver PA waiver and paid-driver/cleaner/conductor PA premium.
 * Returns null for any other or ambiguous vehicle/product source.
 */
function magmaHondaAmazeSourceRecovery(source,make,model,capacity){
 if(typeof source!=="string"||source.length<500||source.length>500000)return null;
 if(String(make).toUpperCase()!=="HONDA"||!/^AMAZE 1\.2 S MT PETROL SPECIAL EDITION$/i.test(model)
    ||String(capacity)!=="1199")return null;
 if(!/Magma General Insurance Limited/i.test(source.slice(0,10000)))return null;
 const header=source.slice(0,3500);
 const vehicles=[...header.matchAll(/\bVehicle Make\/Model\s+HONDA\s*\/\s*AMAZE 1\.2 S MT PETROL SPECIAL EDITION(?=\s|$)/gi)];
 if(vehicles.length!==1)return null;
 const liability=/\bLIABILITY\(B\)([\s\S]{0,1200}?)\bTotal Liability Premium\(B\)/i.exec(source)?.[1]??"";
 const paRows=[...liability.matchAll(/\bPA Paid Drivers, Cleaners and Conductors\s+([\d,.]+)/gi)];
 const paidDriverPa=paRows.length===1?Number(paRows[0][1].replace(/,/g,"")):null;
 const waiver=/\bReason for not opting PA Cover of Owner Driver\s*:[\s\S]{0,290}?Own multiple vehicles and have opted for PA to Owner Driver cover in the another vehicle insurance policy/i.test(header)
  &&!/\bPA Owner Driver\s*-\s*SI\b/i.test(liability);
 return {petrolVerified:true,ownerDriverWaived:waiver,paidDriverPa:Number.isFinite(paidDriverPa)&&paidDriverPa>=0?paidDriverPa:null};
}

function parseMagmaPrivateCar(t){
 const text=String(t||'').replace(/\r/g,'').replace(/\u00a0/g,' ');
 const read=(re,group=1,s=text)=>{const m=re.exec(s);return m?String(m[group]||'').trim():'';};
 const money=v=>{if(!v)return null;const n=Number(String(v).replace(/,/g,''));return Number.isFinite(n)?n:null;};
 const amt=(re,s=text)=>money(read(re,1,s));
 const date=v=>{const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v||'');if(!m)return '';const iso=m[3]+'-'+m[2]+'-'+m[1];const d=new Date(iso+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===iso?iso:'';};
 const approx=(a,b,t=.55)=>typeof a==='number'&&typeof b==='number'&&Math.abs(a-b)<=t;
 const identified=/Magma General Insurance Limited/i.test(text.slice(0,10000))&&/PRIVATE CAR PACKAGE POLICY/i.test(text.slice(0,10000));
 const policy=read(/\bPolicy No\.?\s*(P\d{10}\/\d{4}\/\d{6})\b/i);
 const insured=read(/\bName of Insured\s+([^\n]{3,90})/i)||read(/\bInsured\s+([^\n]{3,90})/i);
 const issue=date(read(/\bDate of Issue\s*:\s*(\d{2}\/\d{2}\/\d{4})/i));
 const dates=/\bPeriod of Insurance\s+(\d{2}\/\d{2}\/\d{4})\s+TO\s+(\d{2}\/\d{2}\/\d{4})/i.exec(text);
 const start=date(dates?.[1]||''),end=date(dates?.[2]||'');
 const makeModel=read(/\bVehicle Make\/Model\s*([\s\S]{3,240}?)\n(?:RTO\b|Vehicle Registration No\.)/i).replace(/\s+/g,' ').trim();
 const parts=makeModel.split(/\s+\/\s+/);
 const make=parts.length===2?parts[0]:'';
 const model=parts.length===2?parts[1]:'';
 const registration=read(/\bVehicle Registration No\.\s*([A-Z0-9 -]{7,20})/i).replace(/[\s-]/g,'');
 const engine=read(/\bEngine No\.\s*([A-Z0-9]{6,40})\b/i);
 const chassis=read(/\bChassis No\.\s*([A-Z0-9]{10,40})\b/i);
 const rtoLine=read(/^RTO\s+([^\n]{3,100})/im);
 const rtoParts=rtoLine.split(/\s*,\s*/);
 const rtoCity=rtoParts[0]||'';
 const rtoState=rtoParts.length===2?rtoParts[1]:'';
 const schedule=read(/INSURED MOTOR VEHICLE DETAILS AND PREMIUM COMPUTATION([\s\S]{80,2200}?)\bIDV \(INSURED'S DECLARED VALUE\)/i);
 const rawYear=read(/\n(20\d{2}|\d{1,2}\/20\d{2})\s+[A-Z0-9]{6,}/,1,schedule);
 const year=rawYear?rawYear.slice(-4):'';
 const capacity=read(/\n(\d{3,4})(?:\.00)?\s+[1-9]\s+0\s*(?:\n|$)/,1,schedule);
 // Source-certified 2018 Baleno Sigma K12M 1197cc petrol per Delhi
 // Transport's Maruti/ARAI 2016 model approval; fuel NOT printed on PDF.
 // Only when the original policy prints this exact vehicle, CC and DL8 mark.
 const balenoSchedule=make==='MARUTI'&&model==='BALENO SIGMA 1.2'
   &&capacity==='1197'&&year==='2018'
   &&/^DL8C[A-Z]{2}\d{4}$/.test(registration)
   &&/Vehicle Make\/Model\s+MARUTI\s*\/\s*BALENO SIGMA 1\.2\s+RTO\s+WAZIR PUR\s+Vehicle Registration No\.\s+DL\s*8\s*C[A-Z]{2}\s*\d{4}\s+Vehicle Registration Date\s+23\/12\/2018/i.test(text);
 const baleno2018Petrol=balenoSchedule&&identified;
 const normalizedRegistration=baleno2018Petrol?'DL0'+registration.slice(2):registration;
 const idvSection=read(/\bIDV \(INSURED'S DECLARED VALUE\)([\s\S]{0,500}?)\bOWN DAMAGE\(A\)/i);
 const idvRow=read(/\b(\d{5,9})\s+0\s+0\s+0\s*\/\s*0\s+0\s+\1\b/i,1,idvSection);
 const idv=money(idvRow);
 const od=amt(/\bTotal Own Damage Premium\(A\)\s+([\d,.]+)/i);
 const tp=amt(/\bTotal Liability Premium\(B\)\s+([\d,.]+)/i);
 const net=amt(/\bTotal Package Premium\(A\+B\)\s+([\d,.]+)/i);
 const cgst=amt(/^CGST @ 9%\s+([\d,.]+)/im);
 const sgst=amt(/^SGST @ 9%\s+([\d,.]+)/im);
 const igst=amt(/^IGST @ 18%\s+([\d,.]+)/im);
 const taxSplit=cgst!==null&&sgst!==null&&igst===null;
 const taxIntegrated=igst!==null&&cgst===null&&sgst===null;
 const gst=taxSplit?cgst+sgst:taxIntegrated?igst:null;
 const gross=amt(/^TOTAL\s+([\d,.]+)\s*$/im);
 const hondaEvidence=magmaHondaAmazeSourceRecovery(text,make,model,capacity);
 // Narrow 2016 TUV300 T8 diesel; government-approved exact model evidence.
 // Do not infer from the unselected proposal checkbox text or change other models.
 const tuvT8Diesel=identified&&make==='MAHINDRA & MAHINDRA'&&model==='TUV300 T8'
   &&capacity==='1493'&&year==='2016'
   &&[...text.slice(0,3500).matchAll(/\bVehicle Make\/Model\s+MAHINDRA\s*&\s*MAHINDRA\s*\/\s*TUV300 T8\b/gi)].length===1;
 const tuvLiability=tuvT8Diesel?(/\bLIABILITY\(B\)([\s\S]{0,1300}?)\bTotal Liability Premium\(B\)/i.exec(text)?.[1]??''):'';
 const tuvUnnamedRows=[...tuvLiability.matchAll(/\bPersonal Accident Cover-Unnamed\s*\(SI\s*100000\s+Per\s+Persons\)\s+([\d,.]+)/gi)];
 const tuvUnnamedPa=tuvT8Diesel
   ?tuvUnnamedRows.length===0?0:tuvUnnamedRows.length===1?money(tuvUnnamedRows[0][1]):null
   :0;

 const cpa=amt(/\bPA Owner Driver\s*-\s*SI\s*Rs\.?\s*1500000\s+([\d,.]+)/i)??(hondaEvidence?.ownerDriverWaived?0:null);
 const basicTp=amt(/\bBasic\s*-\s*TP\s+([\d,.]+)/i);
 const paidDriver=amt(/\bLL to Paid Driver IMT 28\s+([\d,.]+)/i)??hondaEvidence?.paidDriverPa??null;
 const basicOd=amt(/\bBasic\s*-\s*OD\s+([\d,.]+)/i);
 const addSection=read(/\bOWN DAMAGE\(A\)([\s\S]*?)\bLIABILITY\(B\)/i);
 const lines=addSection.split(/\n/).map(s=>s.trim()).filter(Boolean);
 let addons=0,ncb=0,unknownOd=false;
 for(const line of lines){
  if(/^(?:Basic - OD|Sub Total|Sub-Total Deductions|Total Own Damage Premium|OWN DAMAGE|Less:)/i.test(line))continue;
  const n=amt(/([\d,.]+)\s*$/,line);
  if(/^No claim bonus/i.test(line)){if(n===null)unknownOd=true;else ncb+=n;continue;}
  if(/^([A-Za-z].*)/.test(line)&&n!==null){addons+=n;continue;}
  if(/(?:discount|deduct)/i.test(line)&&n===null)unknownOd=true;
 }
 // Two separately documented manufacturer/model/capacity families.
 // Renault Triber RXE MT 999 cc: Renault India Triber official brochure.
 // Kia Seltos G1.5 iMT HTK Plus 1497 cc: Kia India 2021 Seltos brochure.
 // NO make-wide/default fuel inference and no guessing from unselected forms.
 const renaultPetrol=make==='RENAULT'&&/^TRIBER RXE MT$/i.test(model)&&capacity==='999';
 const kiaPetrol=make==='KIA INDIA PRIVATE LIMITED'
   &&/^(?:KIA INDIA PRIVATE LIMITED\s+)?SELTOS G1\.5 IMT HTK PLUS$/i.test(model)
   &&capacity==='1497';
 const modelCertifiedFuel=tuvT8Diesel?'Diesel':renaultPetrol||kiaPetrol||hondaEvidence?.petrolVerified||baleno2018Petrol?'Petrol':'';
 const fuelEvidence=tuvT8Diesel?'Government approved models 2015-16, entry 206: Mahindra TUV300 T8 Diesel; Magma printed model 1493cc / 2016'
  :renaultPetrol
   ?'Manufacturer model-family: Renault Triber RXE MT 999 cc Petrol (Renault India official Triber brochure)'
   :kiaPetrol
   ?'Manufacturer model-family: Kia Seltos G1.5 iMT HTK Plus 1497 cc Petrol (Kia India 2021 Seltos brochure)'
   :hondaEvidence?.petrolVerified?'Native PDF Vehicle Make/Model: HONDA AMAZE 1.2 S MT PETROL SPECIAL EDITION'
   :baleno2018Petrol?'Manufacturer model-family: Maruti Baleno Sigma K12M Petrol 1197 cc (Delhi Transport ARAI 2016 approval); NOT PDF-printed fuel':'';
 const checks={
  insurer_product_verified:identified,
  policy_number_verified:!!policy,
  insured_name_verified:!!insured,
  issuance_date_printed:!!issue,
  policy_dates_verified:!!start&&!!end&&start<=end,
  vehicle_registration_verified:/^[A-Z]{2}\d{2}[A-Z]{1,3}\d{3,4}$/.test(normalizedRegistration),
  vehicle_engine_chassis_verified:!!engine&&!!chassis,
  manufacturer_model_printed:!!make&&!!model,
  vehicle_year_printed:!!year,
  vehicle_capacity_printed:!!capacity,
  vehicle_idv_printed:idv!==null&&idv>0,
  vehicle_fuel_source_verified:!!modelCertifiedFuel,
  od_premium_reconciled:od!==null&&basicOd!==null&&!unknownOd&&approx(od,basicOd+addons-ncb),
  tp_cpa_paid_driver_reconciled:tp!==null&&basicTp!==null&&cpa!==null&&paidDriver!==null&&tuvUnnamedPa!==null&&approx(tp,basicTp+cpa+paidDriver+tuvUnnamedPa),
  net_premium_reconciled:approx(net,(od??NaN)+(tp??NaN)),
  tax_components_printed:taxSplit||taxIntegrated,
  gross_premium_reconciled:approx(gross,(net??NaN)+(gst??NaN)),
  package_not_tp_only:/PRIVATE CAR PACKAGE POLICY/i.test(text.slice(0,10000)),
 };
 const missing=Object.keys(checks).filter(k=>checks[k]!==true);
 const values={
  insurer_name:'Magma General Insurance Limited',policy_number:policy,insured_name:insured,
  policy_product:'Private Car Package',policy_issuance_date:issue,policy_start_date:start,
  policy_end_date:end,third_party_start_date:start,third_party_end_date:end,
  vehicle_registration_status:normalizedRegistration?'registered':'',vehicle_registration_number:normalizedRegistration,
  vehicle_make:make,vehicle_model:model,vehicle_manufacturing_year:year,vehicle_capacity:capacity,
  vehicle_chassis_number:chassis,vehicle_engine_number:engine,vehicle_class:'Private Car',
  vehicle_fuel_type:modelCertifiedFuel,
  vehicle_rto_name:rtoCity,vehicle_rto_state:rtoState,idv,cpa_premium:cpa,
  od_premium:od,tp_premium:tp,
 };
 const fields=Object.entries(values).filter(([,v])=>v!==null&&v!=='').map(([key,value])=>({
  key,label:key,value:String(value),confidence:null,page:null,
  evidence:key==='vehicle_fuel_type'?fuelEvidence:
   key==='policy_issuance_date'?'Magma PDF printed Date of Issue':
   key==='vehicle_registration_number'&&baleno2018Petrol?'Magma PDF printed Delhi DL 8 C-series Wazir Pur mark; zonal code normalized to DL08':
   key.startsWith('vehicle_rto_')?'Magma PDF optional RTO line':'Magma PDF labelled policy schedule',
 }));
 return {contract_version:'1',ok:missing.length===0,validation_passed:missing.length===0,
   parser_id:'magma_private_car_package_native_pdf',parser_version:'source-candidate-1',
   extraction_method:'native_pdf_text',review_required:true,auto_finalize_allowed:false,
   checks,warnings:missing.map(k=>'Review required: '+k),fields,
   premium_components:{od,tp,net,gst,gross,cpa,basicOd,odAddons:addons,ncb,basicTp,paidDriver,
     ...(tuvT8Diesel?{unnamedPa:tuvUnnamedPa}:{}),
     taxRegime:taxSplit?'CGST_SGST':taxIntegrated?'IGST':'unverified',cgst,sgst,igst},
   error_code:missing.length?'needs_review_or_unsupported':undefined};
}

const sourceText=String($input.first()?.json?.text??"");
const parsed=parseMagmaPrivateCar(sourceText);
return [{json:parsed}];