/** Source-gated legal manufacturer to active marque mapping, queue assessment only.
 * This never mutates PDF-extracted fields, insured identity or onboarding master data.
 */
export function verifiedPolicyManufacturerBrand(input){
 // Isolated 17-check UIIC Motorcycle TP original-PDF legal-manufacturer
 // identities, never an inferred brand for unrelated insurers or products.
 if(input.parserId==="united_india_motorcycle_tp_native_pdf"){
   if(input.checksPassed!==17||!Array.isArray(input.warnings)||input.warnings.length)return null;
   const make=input.make.trim().replace(/\s+/g," ").toUpperCase();
   const model=input.model.trim().replace(/\s+/g," ").toUpperCase();
   if(make==="HERO MOTOCORP LTD"&&model==="HF DELUXE")return "HERO";
   if(make==="BAJAJ AUTO LTD"&&["DISCOVER","PLATINA"].includes(model))return "BAJAJ";
   return null;
 }
 // Royal Sundaram Car Shield: the original schedule prints the legal OEM
 // HONDA MOTORS LTD. for a CITY 5TH GEN V BSVI private car. Only this
 // 19/19 source-verified model family maps to the active Honda brand.
 if(input.parserId==="royal_sundaram_private_car_package_native_pdf"){
   if(input.checksPassed!==19||!Array.isArray(input.warnings)||input.warnings.length)return null;
   const make=String(input.make||"").trim().replace(/\s+/g," ").toUpperCase();
   const model=String(input.model||"").trim().replace(/\s+/g," ").toUpperCase();
   return make==="HONDA MOTORS LTD."&&model==="CITY 5TH GEN V BSVI"?"Honda":null;
 }
 if(input.checksPassed!==18)return null;
 const make=input.make.trim().replace(/\s+/g," ").toUpperCase();
 const model=input.model.trim().replace(/\s+/g," ").toUpperCase();
 if(input.parserId!=="tata_aig_private_car_saod_n8n_native_pdf" && input.warnings.length!==0)return null;
 if((input.parserId==="united_india_gcv_native_pdf"
     ||input.parserId==="united_india_gcv_punjab_split_gst_native_pdf"
     ||input.parserId==="oriental_private_car_standalone_od_native_pdf")
     &&make==="TATA MOTORS"&&model.length>=3)
   return "TATA";
 if(input.parserId==="united_india_gcv_punjab_split_gst_native_pdf"
   &&make==="DAIMLER INDIA COMMERCIAL VEHICLES PVT. LTD."
   &&model==="BHARATBENZ 2828C 6X4 BSVI")
   return "BHARATBENZ";
 // Source-verified National commercial vehicle legal manufacturer name.
 // The active commercial OEM brand is EICHER (VE Commercial Vehicles),
 // not the separate Royal Enfield motorcycle brand in the legacy OEM master.
 if(input.parserId==="national_gcv_package_native_pdf"
   &&make==="EICHER MOTORS LIMITED"
   &&model==="EICHER PRO 1110 EICHER PRO 1110")
   return "EICHER";
 // Tata AIG SAOD original vehicle schedule prints MORRIS GARAGES and
 // ASTOR / SELECT CVT; the active canonical marque is MG.
 // Tata informational warnings are accepted ONLY for this strict 18-check
 // source profile. Untrusted/unknown warning codes still fail closed.
 if(input.parserId==="tata_aig_private_car_saod_n8n_native_pdf"
   &&make==="MORRIS GARAGES"
   &&(model==="AS TOR / SELECT CVT"||model==="ASTOR / SELECT CVT")
   &&input.warnings.every(w=>[
     "tata_aig_human_review_required",
     "tata_aig_receipt_date_as_issuance",
     "tata_aig_printed_net_rounding",
   ].includes(w))) return "MG";
 // Exact native Magma TUV300 T8 2016/1493cc source passed 18/18;
 // the original legal OEM "MAHINDRA & MAHINDRA" is the active "Mahindra"
 // master brand. Never apply to another parser, TUV variant, or failed PDF.
 if(input.parserId==="magma_private_car_package_native_pdf"
    &&make==="MAHINDRA & MAHINDRA"&&model==="TUV300 T8")
   return "MAHINDRA";
 if(input.parserId==="magma_private_car_package_native_pdf"
    &&make==="KIA INDIA PRIVATE LIMITED"
    &&/^(?:KIA INDIA PRIVATE LIMITED\s+)?SELTOS G1\.5 IMT HTK PLUS$/.test(model))
   return "KIA";
 return null;
}
