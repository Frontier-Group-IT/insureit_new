export type NiaAdditionalField={key:string;value:string;evidence?:string|null};
export type NiaAdditionalPremium={od:number;tp:number;net:number;gst:number;gross:number};
export type NiaAdditionalInput={
 parserId:string;checksPassed:number;warnings:readonly string[];
 fields:readonly NiaAdditionalField[];commercialPremium?:NiaAdditionalPremium|null;
};
export declare const NIA_ZERO_CHARGE_EVIDENCE:string;
export declare function assessNiaAdditionalGcvSource(input:NiaAdditionalInput):
 {eligible:boolean;reason:string};
