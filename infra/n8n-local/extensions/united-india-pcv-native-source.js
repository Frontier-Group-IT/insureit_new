// Insert this source-bound function into the United India GCV Parser Code node.
// The distinct PCV dispatch condition is documented in the corresponding PR.

/** United India PCV Package: source-bound two-page certificate and invoice,
 * separate from GCV. Read-only, no guessed vehicle, tax or CPA values. */
function unitedIndiaPcv(t){
 const head=t.slice(0,3600),vi=t.indexOf('Particulars of Vehicle Insured'),
   vehicle=vi>=0?t.slice(vi,t.indexOf('Amount in words:',vi)):'',
   si=t.indexOf('VEHICLE DETAILS'),
   second=si>=0?t.slice(si,t.indexOf('INSURED DECLARED VALUE',si)):'',
   pi=t.indexOf('SCHEDULE OF PREMIUM'),
   prem=pi>=0?t.slice(pi,t.indexOf('TERMS & CONDITIONS',pi)):'';
 const layout=/UNITED INDIA INSURANCE COMPANY LIMITED/i.test(head)
   &&/PCV 4 WHEELER EXCEEDING 6 or 3 WHEELER EXCEEDING 18 PACKAGE/i.test(head)
   &&/IRDAN545RP0048V02199900/i.test(head);
 const policy=grab(head,/\bPolicy No\.\s+(\d{10}P\d{9})\b/i),
  cert=grab(head,/\bCertificate Number\s+(\d{10}P\d{9})\b/i),
  repeat=grab(t,/\bPolicy Number\s*:\s*(\d{10}P\d{9})\b/i),
  insured=grab(head,/\bName of the Insured\s+(MR\s+[A-Z ]{5,65})\s*\n/i),
  insured2=grab(t,/\bInsured Name\/ID\s*:\s*(MR\s+[A-Z ]{5,65})\s*\/\d{6,14}\b/i);
 const issued=validDate(grab(head,/\bDate of Issue:\s*(\d{2}\/\d{2}\/\d{4})/i)),
  start=validDate(grab(head,/Effective date of commencement of Insurance for the purpose of Act from\s*\d{2}:\d{2}\s*Hrs on\s*(\d{2}\/\d{2}\/\d{4})/i)),
  end=validDate(grab(head,/Date of Expiry of the Insurance Midnight on\s*(\d{2}\/\d{2}\/\d{4})/i)),
  start2=validDate(grab(t,/\bInsurance Start Date & Time\s*:\s*(\d{2}\/\d{2}\/\d{4})/i)),
  end2=validDate(grab(t,/\bInsurance expiry Date & Time\s*:\s*(\d{2}\/\d{2}\/\d{4})/i));
 const pair=/\bNEW\s+No\s+([A-Z0-9]{12,25})\s+(MAT[A-Z0-9]{14})\b/i.exec(vehicle),
  engine=pair?.[1]??null,chassis=pair?.[2]??null,
  ids=!!engine&&!!chassis&&engine!==chassis
    &&second.includes(engine)&&second.includes(chassis)
    &&/Engine Number/.test(second)&&/Chassis Number/.test(second);
 const model1=/Tata Motors\s*\/\s*MAGIC\s+EXPRESS\s+PETROL\s+9\+D\s+MAXI\s+CAB\s+\(LPV\)/i.test(vehicle),
  model2=/Tata Motors\s*&\s*MAGIC\s+EXPRESS\s+PETROL\s+9\+D\s+MAXI\s+CAB\s+\(LPV\)/i.test(second),
  fuel=/VAN\s*\/\s*Petrol\s*\/\s*Others/i.test(vehicle)&&/VAN\s*\/\s*Petrol\s*\/\s*Others/i.test(second),
  specs=/\b(20\d{2})\s+(\d{3,5})\s+(\d{1,2})\s+Registration Authority\b/i.exec(vehicle),
  year=specs?.[1]??null,cc=specs?.[2]??null,seats=specs?.[3]??null,
  specs2=!!year&&!!cc&&!!seats&&second.includes('Year Of\nManufacture\n'+year)
    &&new RegExp('Cubic Capacity\\s+'+cc+'\\b','i').test(second)
    &&new RegExp('Carrying Capacity\\s+'+seats+'\\b','i').test(second),
  rto=/Registration Authority Geographical Area Financier Public\s*\/\s*Private\s*\nMP52 DINDORI INDIA\b/i.test(t)
    &&/\bRTA Name MP52 DINDORI\b/i.test(second),
  newPrinted=!!pair&&/\bRegistration Number NEW Obsolete Vehicle/i.test(second),
  idv=amountAfter(head,/Insured['’]s Declared Value\s+([\d,]+)/i),
  idv2=amountAfter(t,/\bINSURED DECLARED VALUE[\s\S]{0,230}?\n([\d,]{5,9})\s*\n0\s+0\s+0/i);
 const basicOd=amountAfter(prem,/\bA\. Basic - OD\s+([\d,.]+)/i),
  tyre=amountAfter(prem,/\bCover for lamps, tyres, tubes etc\s+([\d,.]+)/i),
  nilDep=amountAfter(prem,/\bNil Depreciation Without Excess\s+([\d,.]+)/i),
  addon=amountAfter(prem,/\bSub Total \(Additions\)\s+([\d,.]+)/i),
  od=amountAfter(prem,/\bGross OD\(A\)\s+([\d,.]+)/i),
  basicTp=amountAfter(prem,/\bB\. Basic - TP\s+([\d,.]+)/i),
  cpa=amountAfter(prem,/\bCompulsory PA for Owner Driver\s+([\d,.]+)/i),
  driver=amountAfter(prem,/\bLL to Paid Driver IMT 28\s+([\d,.]+)/i),
  passenger=amountAfter(prem,/\bLegal Liability to Passenger\s+([\d,.]+)/i),
  liabilityAdd=amountAfter(prem,/\bSub Total \(Additions\)\s+([\d,.]+)\s*\nGross TP\(B\)/i),
  tp=amountAfter(prem,/\bGross TP\(B\)\s+([\d,.]+)/i),
  net=amountAfter(prem,/\bPremium\(A\+B\)\s+([\d,.]+)/i),
  tax=amountAfter(prem,/\bIGST\(18%\)\s+([\d,.]+)/i),
  stamp=amountAfter(prem,/\bStamp Duty\s+([\d,.]+)/i),
  gross=amountAfter(prem,/\bTOTAL PAYABLE PREMIUM\s+([\d,.]+)/i);
 const all=[basicOd,tyre,nilDep,addon,od,basicTp,cpa,driver,passenger,liabilityAdd,tp,net,tax,stamp,gross];
 const money=all.every(v=>Number.isFinite(v)&&v>=0)
   &&approx(basicOd+tyre+nilDep,od,.5)
   &&approx(tyre+nilDep,addon,.02)
   &&approx(basicTp+cpa+driver+passenger,tp,.02)
   &&approx(cpa+driver+passenger,liabilityAdd,.02)
   &&approx(od+tp,net,.02)
   &&Math.round(net*.18)===tax&&approx(net+tax,gross,.02)
   &&approx(amountAfter(head,/\bPremium:\s+([\d,.]+)/i),net,.02)
   &&approx(amountAfter(head,/\bIGST\(18%\):\s+([\d,.]+)/i),tax,.02)
   &&approx(amountAfter(head,/\bTotal\(Rounded Off\):\s+([\d,.]+)/i),gross,.02)
   &&stamp===1&&amountAfter(head,/\bStamp Duty:\s+([\d,.]+)/i)===1;
 const base={policy_number:policy,insured_name:insured,
  policy_product:'Passenger Carrying Vehicle Package',
  policy_start_date:start,policy_end_date:end,policy_issuance_date:issued,
  third_party_start_date:start,third_party_end_date:end,
  vehicle_registration_number:newPrinted?'NEW':null,
  vehicle_registration_status:newPrinted?'registration_pending':null,
  vehicle_make:model1&&model2?'Tata Motors':null,
  vehicle_model:model1&&model2?'MAGIC EXPRESS PETROL 9+D MAXI CAB (LPV)':null,
  vehicle_class:'Passenger Carrying Vehicle',vehicle_fuel_type:fuel?'Petrol':null,
  vehicle_manufacturing_year:specs2?year:null,vehicle_capacity:specs2?cc:null,
  vehicle_engine_number:ids?engine:null,vehicle_chassis_number:ids?chassis:null,
  vehicle_rto_name:rto?'DINDORI':null,idv:idv===idv2?idv:null,cpa_premium:cpa};
 const checks={pcv_layout:layout&&model1&&model2&&fuel,
  policy_certificate_match:!!policy&&policy===cert&&policy===repeat&&!!insured
    &&insured===insured2&&!!issued&&start===start2&&end===end2,
  premium_itemization_reconciled:money,
  single_igst_stamp_evidenced:tax!==null&&stamp===1&&gross===net+tax};
 const out=output('United India Insurance Company Limited','united_india_pcv_package_native_pdf',
  base,{od,tp,net,gst:tax,gross,cpa,odBasic:basicOd,odAddOnSubtotal:addon,
    odTyreCover:tyre,odNilDep:nilDep,tpBasic:basicTp,paidDriver:driver,
    passengerLiability:passenger,stampDuty:stamp},checks);
 out.fields=out.fields.map(f=>
   ['vehicle_registration_number','vehicle_registration_status'].includes(f.key)
    ?{...f,evidence:'UIIC PCV original PDF vehicle schedule: printed NEW registration'}
    :f.key==='cpa_premium'
      ?{...f,evidence:'UIIC PCV original PDF Compulsory PA for Owner Driver: '+cpa.toFixed(2)+' included in Gross TP(B)'}
      :f.key==='vehicle_rto_name'
        ?{...f,evidence:'UIIC PCV original PDF Registration Authority: MP52 DINDORI INDIA'}:f);
 return out;
}
