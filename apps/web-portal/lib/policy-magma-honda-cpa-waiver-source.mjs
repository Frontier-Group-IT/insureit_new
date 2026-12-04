/**
 * Source-only Magma Honda Amaze CPA waiver admission.
 * The existing 18-check n8n parser stays untouched. Only an original native
 * issued certificate that DECLARES the selected existing-PA reason and
 * independently reconciles zero charged CPA may receive evidentiary markers.
 * These markers are NOT canonical policy-booking authorization.
 */
const object=x=>x!==null&&typeof x==="object"&&!Array.isArray(x);
const cents=x=>Math.round(Number(x)*100);
const money=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0&&x<=1e9
  &&Math.abs(x*100-Math.round(x*100))<0.00001;
export const MAGMA_HONDA_CPA_WAIVER_SOURCE="Magma original PDF: declared existing owner-driver PA cover in another policy; zero CPA charged";
export const MAGMA_HONDA_FUEL_SOURCE="Manufacturer model-family: Magma original Honda Amaze 1.2 S MT PETROL SPECIAL EDITION schedule";

export function certifyMagmaHondaWaiverSource(payload,originalPdfText){
 if(!object(payload)
   ||payload.parser_id!=="magma_private_car_package_native_pdf"
   ||payload.parser_version!=="source-candidate-1"
   ||payload.extraction_method!=="native_pdf_text"
   ||payload.contract_version!=="1"
   ||payload.review_required!==true||payload.auto_finalize_allowed!==false
   ||payload.ok!==true||payload.validation_passed!==true
   ||!object(payload.checks)||Object.keys(payload.checks).length!==18
   ||Object.values(payload.checks).some(v=>v!==true)
   ||!Array.isArray(payload.warnings)||payload.warnings.length!==0
   ||!Array.isArray(payload.fields)
   ||typeof originalPdfText!=="string"
   ||originalPdfText.length<350||originalPdfText.length>1_000_000)return payload;
 const fields=payload.fields;
 const byKey=new Map();
 for(const f of fields){
   if(!object(f)||typeof f.key!=="string"||typeof f.value!=="string"
     ||byKey.has(f.key))return payload;
   byKey.set(f.key,f);
 }
 const value=k=>byKey.get(k)?.value??"";
 const premium=payload.premium_components;
 if(!object(premium)
   ||value("insurer_name")!=="Magma General Insurance Limited"
   ||value("policy_product")!=="Private Car Package"
   ||value("vehicle_class")!=="Private Car"
   ||value("vehicle_make")!=="HONDA"
   ||value("vehicle_model")!=="AMAZE 1.2 S MT PETROL SPECIAL EDITION"
   ||value("vehicle_fuel_type")!=="Petrol"
   ||value("vehicle_registration_status")!=="registered"
   ||value("cpa_premium")!=="0"
   ||byKey.get("cpa_premium")?.evidence!=="Magma PDF labelled policy schedule"
   ||byKey.get("vehicle_fuel_type")?.evidence!=="Native PDF Vehicle Make/Model: HONDA AMAZE 1.2 S MT PETROL SPECIAL EDITION"
   ||premium.cpa!==0
   ||![premium.od,premium.tp,premium.net,premium.gst,premium.gross,
       premium.basicTp,premium.paidDriver,premium.basicOd,premium.odAddons,premium.ncb]
        .every(money)
   ||premium.od<=0||premium.tp<=0
   ||Math.abs(cents(premium.od)+cents(premium.tp)-cents(premium.net))>6
   // The issued Magma invoice rounds final rupees; retain the existing
   // strict held-insurer 55-paisa bound, never invent an extra PA charge.
   ||Math.abs(cents(premium.net)+cents(premium.gst)-cents(premium.gross))>55
   ||Math.abs(cents(premium.basicTp)+cents(premium.paidDriver)-cents(premium.tp))>6
   ||Math.abs(cents(premium.basicOd)+cents(premium.odAddons)-cents(premium.ncb)-cents(premium.od))>55)
   return payload;

 const source=originalPdfText.replace(/\u00a0/g," ").replace(/\s+/g," ");
 if(!/MAGMA GENERAL INSURANCE LIMITED/i.test(source.slice(0,5000))
   ||!/PRIVATE CAR PACKAGE POLICY/i.test(source.slice(0,6000))
   ||!/Vehicle Make\/Model\s+HONDA\s*\/\s*AMAZE 1\.2 S MT PETROL SPECIAL EDITION/i.test(source)
   ||!/Reason for not opting PA Cover of Owner Driver\s*:\s*1\)\s*Own multiple vehicles and have opted for PA to Owner Driver cover in the another vehicle insurance policy\b/i.test(source)
   ||!value("vehicle_chassis_number")||!value("vehicle_engine_number")
   ||!source.replace(/[^A-Z0-9]/gi,"").toUpperCase()
     .includes(value("vehicle_chassis_number").replace(/[^A-Z0-9]/gi,"").toUpperCase())
   ||!source.replace(/[^A-Z0-9]/gi,"").toUpperCase()
     .includes(value("vehicle_engine_number").replace(/[^A-Z0-9]/gi,"").toUpperCase()))
   return payload;
 return {...payload,fields:fields.map(f=>f.key==="cpa_premium"
   ?{...f,evidence:MAGMA_HONDA_CPA_WAIVER_SOURCE}
   :f.key==="vehicle_fuel_type"
     ?{...f,evidence:MAGMA_HONDA_FUEL_SOURCE}
     :f)};
}
