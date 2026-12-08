// Audit reason is system-generated, not an assertion that a user supplied a reason.
export const AUTOMATIC_ENDORSEMENT_REASON="System-calculated difference between booked and endorsed policy financial amounts.";
export type FinancialTotals={premium:number;payin:number;payout:number};
export type EndorsementFinancialBaseline={recorded:FinancialTotals;calculated:FinancialTotals;protected:boolean;previousAdjustment:boolean};
export type AutomaticAdjustmentRequest={recorded:FinancialTotals;protected:boolean;delta:FinancialTotals;reason:string};
export const financialKeys=["premium","payin","payout"] as const;
export const roundFinancial=(n:number)=>Math.sign(n)*Math.round((Math.abs(n)+Number.EPSILON)*100)/100;
export const roundTotals=(v:FinancialTotals):FinancialTotals=>({premium:roundFinancial(v.premium),payin:roundFinancial(v.payin),payout:roundFinancial(v.payout)});
export function automaticAdjustment(baseline:EndorsementFinancialBaseline,revised:FinancialTotals,reason:string):AutomaticAdjustmentRequest{
 const delta={premium:0,payin:0,payout:0};
 if(baseline.protected)for(const k of financialKeys){
   // Unchanged input calculations must not manufacture an adjustment for legacy rounded totals.
   if(roundFinancial(revised[k])!==roundFinancial(baseline.calculated[k]))delta[k]=roundFinancial(roundFinancial(revised[k])-roundFinancial(baseline.recorded[k]));
 }
 return {recorded:baseline.recorded,protected:baseline.protected,delta,reason};
}
export const hasFinancialDifference=(delta:FinancialTotals)=>financialKeys.some(k=>delta[k]!==0);
export function validFinancialTotals(t:FinancialTotals){return financialKeys.every(k=>Number.isFinite(t[k])&&Math.abs(t[k])<=9999999999.99);}
type MotorInput={vehicleClass:string;product:string;od:number;tp:number;addOn:number;cpa:number;payinOd:number;payinTp:number;scheme:number;partialTp:boolean;partialCpa:boolean;basis:string;payoutOd:number;payoutTp:number;flat:number;payoutPartialTp:boolean;payoutPartialCpa:boolean};
export function motorEndorsementTotals(i:MotorInput):FinancialTotals{
 const tp=i.vehicleClass.toUpperCase()==="CPM"?0:i.tp,cpa=i.vehicleClass.toUpperCase()==="CPM"?0:i.cpa;
 const net=i.od+tp+cpa+i.addOn;
 const gst=i.vehicleClass==="GCV"?(i.od+cpa+i.addOn)*.18+tp*.05:net*.18;
 const bundled=["TWP","PCP"].includes(i.vehicleClass)&&i.product==="Bundled",years=bundled?(i.vehicleClass==="TWP"?5:3):1;
 const payin=(i.od+i.addOn)*i.payinOd/100+((i.partialTp&&bundled?tp/years:tp)+(i.partialCpa&&bundled?cpa/years:cpa))*i.payinTp/100+i.scheme;
 const payout=i.basis==="FLAT"?i.flat:(i.od+i.addOn)*i.payoutOd/100+(i.basis==="OD"?0:((i.basis==="NET"&&bundled&&i.payoutPartialTp?tp/years:tp)+(i.basis==="NET"&&bundled&&i.payoutPartialCpa?cpa/years:cpa))*i.payoutTp/100);
 return roundTotals({premium:net+gst,payin,payout:Math.max(0,payout)});
}
export function confirmAutomaticAdjustment(baseline:EndorsementFinancialBaseline|null,request:AutomaticAdjustmentRequest,proposed:FinancialTotals){
 if(!baseline||!request||typeof request.reason!=="string"||!request.recorded||!request.delta||!validFinancialTotals(request.recorded)||!validFinancialTotals(request.delta)||!validFinancialTotals(proposed)||financialKeys.some(k=>proposed[k]<0))return {ok:false as const,error:"Financial values could not be verified. Reload before saving."};
 const actual=automaticAdjustment(baseline,proposed,request.reason.trim());
 if(request.protected!==baseline.protected||financialKeys.some(k=>request.recorded[k]!==baseline.recorded[k]||request.delta[k]!==actual.delta[k]))return {ok:false as const,error:"Financial records or calculated amounts changed. Reload and review the endorsement."};
 if(hasFinancialDifference(actual.delta)&&baseline.previousAdjustment)return {ok:false as const,error:"Accounts must reconcile the earlier adjustment before another financial endorsement."};
 if(hasFinancialDifference(actual.delta)&&(actual.reason.length<5||actual.reason.length>2000))return {ok:false as const,error:"Enter a reason for the calculated financial adjustment."};
 return {ok:true as const,plan:{...actual,calculated:baseline.calculated,proposed:roundTotals(proposed)}};
}
