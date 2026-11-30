export declare function certifiedDigitNewJcbProduct(input: {
 parserId:string;checksPassed:number;warnings:readonly string[];
 fields:readonly {key:string;value:string;evidence?:string|null}[];
 mappedVehicleClass:string;mappedProduct:string;
 registrationMode:string;eligibleBySource:boolean;
 commercialPremium:{od:number;tp:number;net:number;gst:number;gross:number}|null|undefined;
 candidateCanonicalPremium:{od:string;tp:string;cpa:string;addOnPremium:string;cpaOpted:"Yes"|"No"}|null|undefined;
}): "Package"|"";
