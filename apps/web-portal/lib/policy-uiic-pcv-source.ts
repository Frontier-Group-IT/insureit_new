/** Strict, isolated United India PCV Magic Express original-PDF financial bridge.
 * n8n's 18 printed source checks are necessary but NOT sufficient:
 * independently reconcile every supplied amount, CPA and canonical handoff.
 */
type Field={key:string;value:string;evidence?:string|null};
type Printed={od:number;tp:number;net:number;gst:number;gross:number;
 cpa?:number;odBasic?:number;odAddOnSubtotal?:number;odTyreCover?:number;
 odNilDep?:number;tpBasic?:number;paidDriver?:number;passengerLiability?:number;stampDuty?:number;
 addOn?:number};
type Canonical={od:string;tp:string;addOnPremium:string;cpa:string;cpaOpted:"Yes"|"No"};
const cents=(n:number)=>Math.round(n*100);
const money=(n:unknown):n is number=>typeof n==="number"&&Number.isFinite(n)
 &&n>=0&&n<=1_000_000_000&&Math.abs(n*100-cents(n))<0.00001;
const cash=(n:number)=>String(cents(n)/100);
const date=(s:string)=>/^\d{4}-\d\d-\d\d$/.test(s)
 &&!Number.isNaN(Date.parse(s+"T00:00:00Z"))
 &&new Date(s+"T00:00:00Z").toISOString().slice(0,10)===s;
export function certifyUiicPcvPremiumSource(p:Printed, fields:readonly Field[]):Canonical {
 const all=[p.od,p.tp,p.net,p.gst,p.gross,p.cpa,p.odBasic,p.odAddOnSubtotal,
 p.odTyreCover,p.odNilDep,p.tpBasic,p.paidDriver,p.passengerLiability,p.stampDuty];
 if(!all.every(money)||!(p.od>0&&p.tp>0&&(p.cpa??0)>0)
   ||p.stampDuty!==1
   ||Math.abs(cents(p.odTyreCover!+p.odNilDep!)-cents(p.odAddOnSubtotal!))>1
   ||Math.abs(p.odBasic!+p.odAddOnSubtotal!-p.od)>.5
   ||cents(p.tpBasic!+p.cpa!+p.paidDriver!+p.passengerLiability!)!==cents(p.tp)
   ||cents(p.od+p.tp)!==cents(p.net)
   ||Math.round(p.net*.18)!==p.gst
   ||cents(p.net+p.gst)!==cents(p.gross))
     throw new Error("uiic_pcv_printed_premium_unreconciled");
 const m=new Map<string,Field>();
 for(const f of fields){if(m.has(f.key))throw new Error("uiic_pcv_duplicate_field");m.set(f.key,f);}
 const get=(k:string)=>m.get(k)?.value.trim()??"";
 if(cents(Number(get("od_premium")))!==cents(p.od)
   ||cents(Number(get("tp_premium")))!==cents(p.tp)
   ||cents(Number(get("cpa_premium")))!==cents(p.cpa!)
   ||m.get("cpa_premium")?.evidence!==
      "UIIC PCV original PDF Compulsory PA for Owner Driver: "+p.cpa!.toFixed(2)+" included in Gross TP(B)")
     throw new Error("uiic_pcv_cpa_or_premium_source_invalid");
 const odBase=cents(p.od)-cents(p.odAddOnSubtotal!),tpNet=cents(p.tp)-cents(p.cpa!);
 if(odBase<0||tpNet<0||odBase+cents(p.odAddOnSubtotal!)+tpNet+cents(p.cpa!)!==cents(p.net))
   throw new Error("uiic_pcv_canonical_premium_split_invalid");
 // The insurer prints gross OD rounded to whole rupees. Preserve the exact
 // printed OD add-ons and put its <=50p adjustment in the canonical OD balance.
 return {od:cash(odBase/100),tp:cash(tpNet/100),
   addOnPremium:cash(p.odAddOnSubtotal!),cpa:cash(p.cpa!),cpaOpted:"Yes"};
}
export function assessUiicPcvDirectConversion(input:{
 parserId:string;checksPassed:number;warnings:readonly string[];
 fields:readonly Field[];commercialPremium?:Printed|null;candidateCanonicalPremium?:Canonical|null;
}):{eligible:boolean;reason:string}{
 const no=(reason:string)=>({eligible:false,reason});
 if(input.parserId!=="united_india_pcv_package_native_pdf"
   ||input.checksPassed!==18||input.warnings.length)return no("uiic_pcv_parser_not_certified");
 const m=new Map<string,Field>();
 for(const f of input.fields){if(m.has(f.key))return no("uiic_pcv_duplicate_field");m.set(f.key,f);}
 const get=(k:string)=>m.get(k)?.value?.trim()??"";
 const required=["policy_number","insured_name","policy_issuance_date","policy_start_date",
 "policy_end_date","third_party_start_date","third_party_end_date","vehicle_make",
 "vehicle_model","vehicle_class","vehicle_fuel_type","vehicle_manufacturing_year",
 "vehicle_capacity","vehicle_chassis_number","vehicle_engine_number","vehicle_registration_number",
 "vehicle_registration_status","idv","cpa_premium","od_premium","tp_premium"];
 if(required.some(k=>!get(k)))return no("uiic_pcv_missing_printed_field");
 if(!/^\d{10}P\d{9}$/.test(get("policy_number"))
   ||get("insurer_name")!=="United India Insurance Company Limited"
   ||get("policy_product")!=="Passenger Carrying Vehicle Package"
   ||get("vehicle_class")!=="Passenger Carrying Vehicle"
   ||get("vehicle_make")!=="Tata Motors"
   ||get("vehicle_model")!=="MAGIC EXPRESS PETROL 9+D MAXI CAB (LPV)"
   ||get("vehicle_fuel_type")!=="Petrol"
   ||get("vehicle_manufacturing_year")!=="2026"
   ||get("vehicle_capacity")!=="694"
   ||!/^[A-Z0-9]{12,25}$/.test(get("vehicle_engine_number"))
   ||!/^MAT[A-Z0-9]{14}$/.test(get("vehicle_chassis_number"))
   ||get("vehicle_engine_number")===get("vehicle_chassis_number")
   ||get("vehicle_registration_number")!=="NEW"
   ||get("vehicle_registration_status")!=="registration_pending"
   ||m.get("vehicle_registration_number")?.evidence!=="UIIC PCV original PDF vehicle schedule: printed NEW registration"
   ||m.get("vehicle_registration_status")?.evidence!=="UIIC PCV original PDF vehicle schedule: printed NEW registration"
   ||(get("vehicle_rto_name")!==""&&(get("vehicle_rto_name")!=="DINDORI"
      ||m.get("vehicle_rto_name")?.evidence!=="UIIC PCV original PDF Registration Authority: MP52 DINDORI INDIA")))
   return no("uiic_pcv_vehicle_source_invalid");
 if(![get("policy_start_date"),get("policy_end_date"),get("policy_issuance_date"),
   get("third_party_start_date"),get("third_party_end_date")].every(date)
   ||get("policy_end_date")<get("policy_start_date")
   ||get("policy_start_date")!==get("third_party_start_date")
   ||get("policy_end_date")!==get("third_party_end_date")
   ||!money(Number(get("idv")))||Number(get("idv"))<=0)
   return no("uiic_pcv_cover_or_idv_invalid");
 if(!input.commercialPremium||!input.candidateCanonicalPremium)
   return no("uiic_pcv_missing_certified_financials");
 try{
   const canonical=certifyUiicPcvPremiumSource(input.commercialPremium,input.fields);
   if(JSON.stringify(canonical)!==JSON.stringify(input.candidateCanonicalPremium))
     return no("uiic_pcv_canonical_mismatch");
 }catch{return no("uiic_pcv_premium_source_unreconciled");}
 return {eligible:true,reason:""};
}
