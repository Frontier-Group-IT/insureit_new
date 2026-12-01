/**
 * Source-bound canonical policy product for the printed-NEW Go Digit JCB
 * motor layout only. Neither class, OD+TP nor a generic insurer name alone
 * authorizes a Package policy. All identity and premium checks are required.
 */
export function certifiedDigitNewJcbProduct(input) {
 const notCertified="";
 if(!input||input.parserId!=="go_digit_jcb_new_unregistered_native_pdf"
   ||input.checksPassed!==18||!Array.isArray(input.warnings)||input.warnings.length
   ||!Array.isArray(input.fields)
   ||input.mappedVehicleClass!=="MISD"||input.mappedProduct!==""
   ||input.registrationMode!=="unregistered"
   ||!input.eligibleBySource||!input.candidateCanonicalPremium
   ||!input.commercialPremium
   ||!(Number(input.commercialPremium.od)>0)
   ||!(Number(input.commercialPremium.tp)>0))return notCertified;
 const p=input.fields.filter(x=>x?.key==="policy_product");
 if(p.length!==1||p[0].value!=="Digit Commercial Vehicle Insurance"
   ||p[0].evidence!=="Native PDF policy schedule")return notCertified;
 return "Package";
}
