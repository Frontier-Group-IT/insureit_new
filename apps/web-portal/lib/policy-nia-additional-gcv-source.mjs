/**
 * Source-certified NIA GCV admission ONLY for registered Tata Signa
 * 4832.TK / 5532.S or the unregistered MP-22 Tata T.1921 UTLRA.
 *
 * This is preflight evidence, NEVER booking permission. Caller MUST still
 * enforce canonical customer identity, vehicle ownership, duplicate detection,
 * approval/OTP, atomic policy+ledger writes and current document fingerprint.
 * CPA zero is accepted ONLY with the existing original-PDF mixed-GST proof.
 */
export const NIA_ZERO_CHARGE_EVIDENCE =
  "NIA PDF page 2 Owner Driver PA nominee none; no CPA charged; TP and 18%/5% IGST independently reconciled";
export function assessNiaAdditionalGcvSource(input) {
 const deny=reason=>({eligible:false,reason});
 if(!input||input.parserId!=="new_india_cv_native_pdf"
   ||input.checksPassed!==16||!Array.isArray(input.warnings)||input.warnings.length
   ||!Array.isArray(input.fields))return deny("nia_extended_parser_unverified");
 const fields=new Map();
 for(const field of input.fields){
   if(!field||typeof field.key!=="string"||typeof field.value!=="string"
     ||fields.has(field.key))return deny("nia_extended_fields_ambiguous");
   fields.set(field.key,field);
 }
 const get=k=>fields.get(k)?.value.trim()??"";
 const required=[
   "insured_name","policy_number","insurer_name","policy_issuance_date",
   "policy_start_date","policy_end_date","third_party_start_date","third_party_end_date",
   "policy_product","vehicle_class","vehicle_make","vehicle_model","vehicle_fuel_type",
   "vehicle_manufacturing_year","vehicle_capacity","vehicle_chassis_number",
   "vehicle_engine_number","vehicle_registration_status","idv","cpa_premium",
   "od_premium","tp_premium"
 ];
 for(const k of required)if(!get(k))return deny("nia_extended_missing_"+k);
 if(get("insurer_name")!=="The New India Assurance Company Limited"
   ||!["Commercial Vehicle Package Policy","Commercial Vehicle Package Policy Enhanced Covers"].includes(get("policy_product"))
   ||get("vehicle_class")!=="Commercial Vehicle - Goods Carrying"
   ||get("vehicle_make")!=="TATA MOTOR"
   ||get("vehicle_fuel_type")!=="Diesel")
   return deny("nia_extended_insurer_product_vehicle_conflict");
 const specs={
   "SIGNA 4832.TK":{min:46000,max:49000,mode:"registered"},
   "SIGNA 5532.S":{min:53000,max:57000,mode:"registered"},
   "TATA T.1921 UTLRA":{min:18000,max:20000,mode:"unregistered"}
 };
 const spec=specs[get("vehicle_model")];
 const capacity=Number(get("vehicle_capacity"));
 const year=Number(get("vehicle_manufacturing_year"));
 if(!spec||!Number.isInteger(capacity)||capacity<spec.min||capacity>spec.max
   ||!/^(?:19|20)\d{2}$/.test(get("vehicle_manufacturing_year"))
   ||year>new Date().getUTCFullYear()
   ||!Number.isFinite(Number(get("idv")) )||Number(get("idv"))<=0
   ||!/^[A-Z0-9]{12,35}$/i.test(get("vehicle_chassis_number"))
   ||!/^[A-Z0-9]{8,35}$/i.test(get("vehicle_engine_number")))
   return deny("nia_extended_untrained_vehicle_or_specs");
 const plate=get("vehicle_registration_number").replace(/[\s-]/g,"").toUpperCase();
 if(spec.mode==="registered"){
   if(get("vehicle_registration_status")!=="registered"
     ||!/^MP20[A-Z]{1,3}\d{4}$/.test(plate)
     ||get("vehicle_rto_name")!=="Jabalpur"
     ||fields.get("vehicle_registration_number")?.evidence!=="Native PDF policy schedule")
     return deny("nia_extended_registered_plate_unverified");
 } else {
   if(get("vehicle_registration_status")!=="unregistered"||plate
     ||fields.get("vehicle_registration_status")?.evidence!=="NIA PDF partial registration prefix MP-22; no full plate")
     return deny("nia_extended_partial_prefix_must_remain_unregistered");
 }
 const date=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)
   &&Number.isFinite(new Date(s+"T00:00:00Z").getTime())
   &&new Date(s+"T00:00:00Z").toISOString().slice(0,10)===s;
 const start=get("policy_start_date"),end=get("policy_end_date");
 if(!["policy_issuance_date","policy_start_date","policy_end_date",
   "third_party_start_date","third_party_end_date"].every(k=>date(get(k)))
   ||end<=start||get("third_party_start_date")!==start||get("third_party_end_date")!==end)
   return deny("nia_extended_coverage_dates_not_verified");
 if(get("cpa_premium")!=="0"
   ||fields.get("cpa_premium")?.evidence!==NIA_ZERO_CHARGE_EVIDENCE)
   return deny("nia_extended_cpa_zero_source_not_certified");
 const p=input.commercialPremium;
 if(!p)return deny("nia_extended_premium_missing");
 const nums=[p.od,p.tp,p.net,p.gst,p.gross];
 const cents=n=>Math.round(n*100);
 if(nums.some(n=>typeof n!=="number"||!Number.isFinite(n)||n<0||n>1e9
   ||Math.abs(n*100-cents(n))>1e-6)
   ||p.od<=0||p.tp<=0||p.gross<=0
   ||Math.abs(cents(p.od)+cents(p.tp)-cents(p.net))>6
   ||Math.abs(cents(p.net)+cents(p.gst)-cents(p.gross))>6
   ||cents(Number(get("od_premium")))!==cents(p.od)
   ||cents(Number(get("tp_premium")))!==cents(p.tp))
   return deny("nia_extended_financials_not_reconciled");
 return {eligible:true,reason:""};
}
