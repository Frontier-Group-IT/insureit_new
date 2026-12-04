/**
 * Exact native-PDF evidence for Magma Honda Amaze 1.2 S MT PETROL Special
 * Edition only. The printed policy (not proposal checkbox options) states
 * fuel, owner-driver PA waiver and paid-driver/cleaner/conductor PA premium.
 * Returns null for any other or ambiguous vehicle/product source.
 */
export function magmaHondaAmazeSourceRecovery(source,make,model,capacity){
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
