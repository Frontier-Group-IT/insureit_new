/**
 * Exact SBI General Private Car source variant for Maruti Suzuki Swift Zxi+.
 * All other manufacturer/product variants retain their existing parsers.
 * Year, chassis, fuel, registration and premium remain independent checks.
 */
export function hasSbiSwiftZxiPlusSource(text) {
 if(typeof text!=="string" || text.length<100 || text.length>500000)return false;
 if(!/\bSBI General Insurance Company Limited\b/i.test(text))return false;
 if(!/\bYOUR VEHICLE DETAILS\b/i.test(text))return false;
 const sourceRows=[...text.matchAll(/\bVehicle Make\s+Maruti Suzuki\s+Vehicle Model\s+Swift\s+Vehicle Variant\s+Zxi\s*\+(?=\s|$)/gi)];
 return sourceRows.length===1;
}
