/** Source-gated preflight for three isolated 2026-11-23 insurer/product layout extensions.
 * This is NOT a booking authorization. Current-PDF/fingerprint/dup/identity/
 * vehicle ownership/overlap/OTP and atomic booking guards remain mandatory.
 * No PDF-mobile equality: the intake operator's supplied contact is the
 * canonical contact source; insured name and customer-master conflicts are
 * independently checked at booking.
 */
export const PRODUCT_VARIANT_PARSERS = new Set([
  "zurich_kotak_private_car_tp_native_pdf",
  "go_digit_two_wheeler_od_native_pdf",
  "united_india_tractor_tp_native_pdf",
  "hdfc_ergo_two_wheeler_tp_native_pdf",
  "sbi_general_private_car_package_native_pdf",
  "royal_sundaram_private_car_package_native_pdf",
  "liberty_two_wheeler_tp_native_pdf",
  "united_india_motorcycle_tp_native_pdf",
]);
type Field={key:string;value:string;evidence?:string};
type Printed={od:number;tp:number;net:number;gst:number;gross:number;cpa?:number;addOn?:number;odBasic?:number;ncbPercent?:number;ncbDiscount?:number;odBasicAfterNcb?:number;cgst?:number;sgst?:number;taxRegime?:string};
type Input={parserId:string;checksPassed:number;warnings:readonly string[];
  fields:readonly Field[];commercialPremium:Printed|null|undefined};
export function assessProductVariantDirectConversion(input:Input):{eligible:boolean;reason:string}{
 const no=(reason:string)=>({eligible:false,reason});
 if(!PRODUCT_VARIANT_PARSERS.has(input.parserId))return no("untrained_product_parser");
 const expected=input.parserId==="zurich_kotak_private_car_tp_native_pdf"?16
   :input.parserId==="sbi_general_private_car_package_native_pdf"?20
   :input.parserId==="royal_sundaram_private_car_package_native_pdf"?19
   :input.parserId==="united_india_motorcycle_tp_native_pdf"?17:18;
 if(input.checksPassed!==expected||input.warnings.length)return no("missing_product_layout_checks");
 const map=new Map<string,Field>();
 for(const f of input.fields){if(map.has(f.key))return no("duplicate_field");map.set(f.key,f);}
 const field=(key:string)=>map.get(key)?.value.trim()??"";
 for(const key of ["policy_number","insurer_name","insured_name","policy_product",
   "policy_issuance_date","policy_start_date","policy_end_date",
   "vehicle_registration_number","vehicle_registration_status","vehicle_class",
   "vehicle_make","vehicle_model","vehicle_fuel_type","vehicle_capacity",
   "vehicle_chassis_number","vehicle_engine_number",
   "idv","od_premium","tp_premium","cpa_premium"]){
   if(!field(key))return no("missing_"+key);
 }
 // Some HDFC liability schedules print HP RTO registration without an
 // alphabetic series (HP-86-6153). Accept ONLY this certified TVS Jupiter
 // source family; never weaken registration rules for other insurers.
 const sourceHpJupiter=input.parserId==="hdfc_ergo_two_wheeler_tp_native_pdf"
   &&/^HP\d{2}\d{4}$/.test(field("vehicle_registration_number"))
   &&field("vehicle_make")==="TVS"
   &&field("vehicle_model")==="JUPITER-SMW"
   &&field("vehicle_capacity")==="110"
   &&field("vehicle_rto_state")==="Himachal Pradesh"
   &&map.get("vehicle_registration_number")?.evidence==="Native PDF: Registration No."
   &&map.get("vehicle_rto_state")?.evidence==="Printed HP state plate prefix";
 if((! /^[A-Z]{2}\d{2}[A-Z]{1,3}\d{3,4}$/.test(field("vehicle_registration_number"))&&!sourceHpJupiter)
   ||field("vehicle_registration_status")!=="registered")
   return no("registration_plate_not_verified");
 const day=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)
    &&!Number.isNaN(Date.parse(v+"T00:00:00Z"))
    &&new Date(v+"T00:00:00Z").toISOString().slice(0,10)===v;
 if(!["policy_issuance_date","policy_start_date","policy_end_date"].every(k=>day(field(k)))
   ||field("policy_end_date")<field("policy_start_date"))
   return no("unverified_dates");
 const printed=input.commercialPremium;
 if(!printed)return no("printed_premium_missing");
 const cents=(v:number)=>Math.round(v*100);
 const money=(v:number)=>Number.isFinite(v)&&v>=0&&v<=1e9
   &&Math.abs(v*100-Math.round(v*100))<0.00001;
 if(![printed.od,printed.tp,printed.net,printed.gst,printed.gross].every(money)
   ||Math.abs(cents(printed.od)+cents(printed.tp)
   +cents(["sbi_general_private_car_package_native_pdf","liberty_two_wheeler_tp_native_pdf","royal_sundaram_private_car_package_native_pdf"].includes(input.parserId)?(printed.cpa??NaN):0)
   -cents(printed.net))>6
   ||Math.abs(cents(printed.net)+cents(printed.gst)-cents(printed.gross))>50
   ||cents(Number(field("od_premium")))!==cents(printed.od)
   ||cents(Number(field("tp_premium")))!==cents(printed.tp))
   return no("premium_reconciliation_failed");
 // UIIC Motorcycle/Scooter liability-only is an isolated 17-check
 // original-PDF product. CPA is a separately printed ZERO charge, not an
 // inferred legal waiver. The full canonical vehicle, customer, policy
 // overlap, date and duplicate gates still run after this source preflight.
 if(input.parserId==="united_india_motorcycle_tp_native_pdf"){
   if(field("insurer_name")!=="United India Insurance Company Limited"
     ||field("policy_product")!=="Third-Party Only"
     ||field("vehicle_class")!=="Two Wheeler"
     ||!field("vehicle_manufacturing_year")
     ||field("vehicle_fuel_type")!=="Petrol"
     ||!day(field("third_party_end_date"))
     ||field("third_party_end_date")!==field("policy_end_date")
     ||Number(field("idv"))!==0||printed.od!==0||printed.tp<=0
     ||Number(field("cpa_premium"))!==0||printed.cpa!==0
     ||printed.taxRegime!=="CGST_SGST"
     ||!money(printed.cgst??NaN)||!money(printed.sgst??NaN)
     ||Math.abs(cents((printed.cgst??0)+(printed.sgst??0))-cents(printed.gst))>1
     ||Math.abs(cents(printed.net)-cents(printed.tp))>1
     ||Math.abs(cents(printed.gst)-cents(printed.net*.18))>100)
     return no("uiic_motorcycle_tp_original_source_unverified");
   return {eligible:true,reason:""};
 }
 if(input.parserId==="royal_sundaram_private_car_package_native_pdf"){
   const {cpa,addOn,odBasic,ncbPercent,ncbDiscount,odBasicAfterNcb}=printed;
   const make=field("vehicle_make"),model=field("vehicle_model");
   if(field("insurer_name")!=="Royal Sundaram General Insurance Co. Limited"
     ||field("policy_product")!=="Package"||field("vehicle_class")!=="Private Car"
     ||make!=="HONDA MOTORS LTD."||model!=="CITY 5TH GEN V BSVI"
     ||field("vehicle_capacity")!=="1498"||field("vehicle_fuel_type")!=="Petrol"
     ||!field("vehicle_manufacturing_year")||!(Number(field("idv"))>0)
     ||!money(cpa??NaN)||!(cpa!>0)||!money(addOn??NaN)
     ||!money(odBasic??NaN)||!money(ncbDiscount??NaN)
     ||ncbPercent!==45||!money(odBasicAfterNcb??NaN)
     ||cents(Number(field("cpa_premium")))!==cents(cpa??NaN)
     ||Math.abs(cents((odBasic??0)*(ncbPercent??0)/100)-cents(ncbDiscount??0))>2
     ||Math.abs((odBasic??0)-(ncbDiscount??0)-(odBasicAfterNcb??0))>.21
     ||Math.abs(cents((odBasicAfterNcb??0)+(addOn??0))-cents(printed.od))>1
     ||Math.abs(cents(printed.od+printed.tp+(cpa??0))-cents(printed.net))>1
     ||Math.abs(cents(printed.gst)-cents(printed.net*.18))>1)
     return no("royal_sundaram_private_car_source_unverified");
   return {eligible:true,reason:""};
 }
 const digit=input.parserId==="go_digit_two_wheeler_od_native_pdf";
 if(input.parserId==="sbi_general_private_car_package_native_pdf"){
   const {cpa,addOn,odBasic,ncbPercent,ncbDiscount,odBasicAfterNcb}=printed;
   if(field("insurer_name")!=="SBI General Insurance Company Limited"
     ||field("policy_product")!=="Package"||field("vehicle_class")!=="Private Car"
     ||!([
        field("vehicle_make")==="TATA"&&/^PUNCH\s+ADVENTURE$/i.test(field("vehicle_model"))&&field("vehicle_capacity")==="1199",
        field("vehicle_make")==="MAHINDRA"&&/^XUV\s*300\s+W8\s*\(O\)$/i.test(field("vehicle_model"))&&field("vehicle_capacity")==="1197",
        field("vehicle_make")==="MARUTI"&&/^VITARA BREZZA LXI$/i.test(field("vehicle_model"))&&field("vehicle_capacity")==="1462"&&field("vehicle_manufacturing_year")==="2021",
        // Repeatable SBI Swift ZXI+ admission. The isolated 20-check SBI
        // source parser must have verified the original registered policy,
        // and the printed make/model/variant, year, engine CC and fuel labels
        // must agree. No generic MARUTI model or inferred fuel shortcut.
        field("vehicle_make")==="MARUTI"
          &&field("vehicle_model")==="SWIFT ZXI +"
          &&field("vehicle_capacity")==="1197"
          &&Number(field("vehicle_manufacturing_year"))>=2018
          &&Number(field("vehicle_manufacturing_year"))<=new Date().getUTCFullYear()
          &&map.get("vehicle_make")?.evidence==="Native PDF: Vehicle Make Model & Variant"
          &&map.get("vehicle_model")?.evidence==="Native PDF: Vehicle Make Model & Variant"
          &&map.get("vehicle_capacity")?.evidence==="Native PDF: CC"
          &&map.get("vehicle_manufacturing_year")?.evidence==="Native PDF: Year of Manufacture"
          &&map.get("vehicle_fuel_type")?.evidence==="Native PDF: Fuel",
       ].some(Boolean))
     ||field("vehicle_fuel_type")!=="Petrol"
     ||Number(field("idv"))<=0||printed.od<=0||printed.tp<=0
     ||!money(cpa??NaN)||!money(addOn??NaN)||!money(odBasic??NaN)
     ||!money(ncbPercent??NaN)||!money(ncbDiscount??NaN)||!money(odBasicAfterNcb??NaN)
     ||(ncbPercent??100)>65
     ||(cpa??0)<=0||(addOn??0)<=0||(odBasic??0)<=0
     ||cents(Number(field("cpa_premium")))!==cents(cpa??NaN)
     ||Math.abs(cents((odBasic??0)*(ncbPercent??0)/100)-cents(ncbDiscount??0))>2
     ||Math.abs(cents((odBasic??0)-(ncbDiscount??0))-cents(odBasicAfterNcb??0))>1
     ||Math.abs(cents((odBasicAfterNcb??0)+(addOn??0))-cents(printed.od))>1
     ||Math.abs(cents(printed.gst)-cents(printed.net*.18))>3
     ||!field("vehicle_manufacturing_year"))
     return no("sbi_package_variant_unverified");
   return {eligible:true,reason:""};
 }
 if(input.parserId==="liberty_two_wheeler_tp_native_pdf"){
   const cpa=printed.cpa, source=map.get("cpa_premium")?.evidence??"";
   const make=field("vehicle_make"),model=field("vehicle_model"),cc=field("vehicle_capacity");
   const verifiedFamily=make==="Bajaj"&&model==="PLATINA 100 ES"&&cc==="99"
     ||make==="Bajaj"&&model==="DISCOVER 125 T DRUM"&&cc==="125"
     ||make==="TVS"&&model==="JUPITER ZX"&&cc==="110"
     ||make==="ROYAL ENFIELD"&&model==="CLASSIC STD 350 EFI"&&cc==="346";
   if(field("insurer_name")!=="Liberty General Insurance Limited"
     ||field("policy_product")!=="Third-Party Only"||field("vehicle_class")!=="Two Wheeler"
     ||!field("vehicle_manufacturing_year")||!verifiedFamily
     ||field("vehicle_fuel_type")!=="Petrol"
     ||!map.get("vehicle_fuel_type")?.evidence?.startsWith("Manufacturer model-family petrol specification")
     ||Number(field("idv"))!==0||printed.od!==0
     ||!(make==="ROYAL ENFIELD"?printed.tp===1366:printed.tp===714)||!Number.isFinite(cpa)||![0,375].includes(cpa??-1)
     ||Number(field("cpa_premium"))!==cpa
     ||(cpa===0?!source.startsWith("Printed CSI NA and no PA charge")
       :!source.startsWith("Printed PA owner driver"))
     ||Math.abs(cents(printed.net)-cents(printed.tp+(cpa??0)))>1
     ||Math.abs(cents(printed.gst)-cents(printed.net*.18))>1
     ||cents(printed.gross)!==cents(Math.round(printed.net+printed.gst)))
       return no("liberty_two_wheeler_tp_source_unverified");
   return {eligible:true,reason:""};
 }
 if(digit){
   if(field("insurer_name")!=="Go Digit General Insurance Limited"
     ||field("policy_product")!=="Stand-alone Own Damage"
     ||field("vehicle_class")!=="Two Wheeler"
     ||field("vehicle_make")!=="ROYAL ENFIELD"
     ||!/^HUNTER 350\b/i.test(field("vehicle_model"))
     ||field("vehicle_fuel_type")!=="Petrol"
     ||!field("vehicle_registration_year")||field("vehicle_manufacturing_year")
     ||field("idv")==="0"
     ||printed.od<=0||printed.tp!==0
     ||Number(field("cpa_premium"))!==0
     ||!day(field("third_party_end_date"))
     ||field("third_party_end_date")<field("policy_end_date"))
     return no("digit_two_wheeler_od_variant_unverified");
   // Prior TP is a reference, not a newly issued TP premium.
   return {eligible:true,reason:""};
 }
 if(field("policy_product")!=="Third-Party Only"
   ||Number(field("idv"))!==0||printed.od!==0||printed.tp<=0
   ||Number(field("cpa_premium"))!==0
   ||!field("vehicle_manufacturing_year")
   ||!field("third_party_end_date")
   ||field("third_party_end_date")!==field("policy_end_date"))
   return no("tp_only_variant_unverified");
 if(input.parserId==="united_india_tractor_tp_native_pdf"){
   const isMahindra=field("vehicle_make")==="MAHINDRA"
     &&field("vehicle_model")==="575 DI XP PLUS";
   const isPowertrac=field("vehicle_make")==="Escorts Kubota"
     &&field("vehicle_model")==="POWERTRAC 445"
     &&field("vehicle_rto_state")==="Haryana"
     &&field("vehicle_capacity")==="45"
     &&map.get("vehicle_capacity")?.evidence?.includes("Tractor HP 45")
     &&/^HR\d{2}[A-Z]{1,3}\d{3,4}$/.test(field("vehicle_registration_number"));
   if(field("insurer_name")!=="United India Insurance Company Limited"
     ||field("vehicle_class")!=="Agricultural Tractor"
     ||(!isMahindra&&!isPowertrac)
     ||field("vehicle_fuel_type")!=="Diesel"
     ||!map.get("cpa_premium")?.evidence?.includes("removed")
     ||(isPowertrac
       ? Math.abs(cents(printed.gst)-cents(printed.net*.18))>100
         ||Math.abs(cents(printed.net)-cents(printed.tp))>1
       :Math.abs(cents(printed.gst)-cents(Math.round(printed.net*.18)))>100))
     return no("united_tractor_tp_variant_unverified");
 }else if(input.parserId==="hdfc_ergo_two_wheeler_tp_native_pdf"){
   const honda=field("vehicle_make")==="HONDA"
     &&field("vehicle_model")==="ACTIVA-3G"&&field("vehicle_capacity")==="109";
   const jupiter=sourceHpJupiter
     &&field("vehicle_manufacturing_year")==="2021"
     &&(map.get("vehicle_fuel_type")?.evidence??"").includes("not PDF-printed");
   if(field("insurer_name")!=="HDFC ERGO General Insurance Company Limited"
     ||field("vehicle_class")!=="Two Wheeler"||(!honda&&!jupiter)
     ||field("vehicle_fuel_type")!=="Petrol"
     ||!map.get("cpa_premium")?.evidence?.includes("waiver")
     ||Math.abs(cents(printed.gst)-cents(Math.round(printed.net*.18)))>1)
     return no("hdfc_tw_tp_variant_unverified");
 }else if(input.parserId==="zurich_kotak_private_car_tp_native_pdf"){
   if(field("insurer_name")!=="Zurich Kotak General Insurance Company (India) Limited"
     ||field("vehicle_class")!=="Private Car"
     ||!["HYUNDAI","MARUTI","TATA"].includes(field("vehicle_make"))
     ||!["Petrol","Diesel"].includes(field("vehicle_fuel_type"))
     ||Math.abs(cents(printed.gst)-cents(printed.net*.18))>2)
     return no("zurich_kotak_tp_variant_unverified");
 }
 return {eligible:true,reason:""};
}

export function mapVerifiedProductVariantPremium(
 p:Printed,parserId:string,
):{od:string;tp:string;addOnPremium:string;cpa:string;cpaOpted:"Yes"|"No"}{
 // This routine ONLY translates already certified totals; the independent
 // assessor must pass before it is invoked. Never reassign TP to OD.
 if(!PRODUCT_VARIANT_PARSERS.has(parserId)||
    ![p.od,p.tp,p.net,p.gst,p.gross].every(v=>Number.isFinite(v)&&v>=0)
    ||Math.abs(Math.round((p.od+p.tp+(["sbi_general_private_car_package_native_pdf","liberty_two_wheeler_tp_native_pdf","royal_sundaram_private_car_package_native_pdf"].includes(parserId)?(p.cpa??NaN):0)-p.net)*100))>6
    ||Math.abs(Math.round((p.net+p.gst-p.gross)*100))>50)
   throw new Error("product_variant_printed_premium_unreconciled");
 if(parserId==="go_digit_two_wheeler_od_native_pdf"&&!(p.od>0&&p.tp===0)
   ||parserId!=="go_digit_two_wheeler_od_native_pdf"
      &&parserId!=="sbi_general_private_car_package_native_pdf"
      &&parserId!=="royal_sundaram_private_car_package_native_pdf"&&!(p.od===0&&p.tp>0))
   throw new Error("product_variant_premium_components_invalid");
 const cash=(v:number)=>String(Math.round(v*100)/100);
 if(parserId==="liberty_two_wheeler_tp_native_pdf"){
   if(p.od!==0||![714,1366].includes(p.tp)||![0,375].includes(p.cpa??-1)
     ||Math.abs(Math.round((p.tp+(p.cpa??0)-p.net)*100))>1
     ||Math.abs(Math.round((p.net*.18-p.gst)*100))>1
     ||Math.round(p.gross)!==Math.round(p.net+p.gst))
       throw new Error("liberty_tw_tp_cpa_split_invalid");
   return {od:"0",tp:cash(p.tp),addOnPremium:"0",cpa:cash(p.cpa!),
     cpaOpted:p.cpa!>0?"Yes":"No"};
 }
 if(parserId==="royal_sundaram_private_car_package_native_pdf"){
   if(![p.cpa,p.addOn,p.odBasic,p.ncbPercent,p.ncbDiscount,p.odBasicAfterNcb]
       .every(v=>v!==undefined&&Number.isFinite(v)&&v>=0)
     ||p.ncbPercent!==45||(p.cpa??0)<=0
     ||Math.abs((p.odBasic??0)-(p.ncbDiscount??0)-(p.odBasicAfterNcb??0))>.21
     ||Math.abs(Math.round(((p.odBasicAfterNcb??0)+(p.addOn??0)-p.od)*100))>1
     ||Math.abs(Math.round(((p.odBasic??0)*.45-(p.ncbDiscount??0))*100))>2)
     throw new Error("royal_sundaram_package_cpa_ncb_split_invalid");
   return {od:cash(p.odBasicAfterNcb!),tp:cash(p.tp),addOnPremium:cash(p.addOn!),
      cpa:cash(p.cpa!),cpaOpted:"Yes"};
 }
 if(parserId==="sbi_general_private_car_package_native_pdf"){
   if(![p.cpa,p.addOn,p.odBasic,p.ncbPercent,p.ncbDiscount,p.odBasicAfterNcb].every(v=>v!==undefined&&Number.isFinite(v)&&v>=0)
     ||Math.abs(Math.round(((p.odBasicAfterNcb??0)+(p.addOn??0)-p.od)*100))>1
     ||Math.abs(Math.round(((p.odBasic??0)-(p.ncbDiscount??0)-(p.odBasicAfterNcb??0))*100))>1
      ||Math.abs(Math.round(((((p.odBasic??0)*(p.ncbPercent??0))/100)-(p.ncbDiscount??0))*100))>2
     ||(p.cpa??0)<=0)
     throw new Error("sbi_package_cpa_addon_split_invalid");
   return {od:cash(p.odBasicAfterNcb!),tp:cash(p.tp),addOnPremium:cash(p.addOn!),
     cpa:cash(p.cpa!),cpaOpted:"Yes" as const};
 }
 return {od:cash(p.od),tp:cash(p.tp),addOnPremium:"0",cpa:"0",cpaOpted:"No"};
}
