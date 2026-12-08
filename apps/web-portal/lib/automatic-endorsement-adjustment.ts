import { resolveNonMotorCommercial } from "./non-motor-commercial-sync";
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
type Row=Record<string,unknown>;
const row=(v:unknown):Row=>v&&typeof v==="object"&&!Array.isArray(v)?v as Row:{};
const n=(v:unknown)=>Number(v??0);
const optional=(v:unknown)=>v==null?null:n(v);
const str=(v:unknown)=>String(v??"");
export function financialBaselineFromSnapshot(snapshot:unknown,protectedValues:boolean,previousAdjustment:boolean):EndorsementFinancialBaseline{
 const s=row(snapshot),p=row(s.policy),pr=row(s.premium),pi=row(s.payin),po=row(Array.isArray(s.payout)?s.payout.at(-1):null),v=row(s.vehicle);
 const line=str(p.business_line);
 const recorded=roundTotals({premium:n(pr.gross_premium??p.premium_amount),payin:n(pi.total_projected_payin),payout:n(line==="Motor"?po.gross_payout??po.partner_payout_amount:po.partner_payout_amount??po.gross_payout)});
 let calculated:FinancialTotals;
 if(line==="Motor"){
   calculated=motorEndorsementTotals({vehicleClass:str(v.vehicle_class_code||v.vehicle_type||"MISD"),product:str(p.policy_type),od:n(pr.od_premium),tp:n(pr.tp_premium),addOn:n(pr.add_on_premium),cpa:Math.max(0,n(pr.cpa_amount)),payinOd:n(pi.projected_od_percent),payinTp:n(pi.projected_tp_percent),scheme:n(pi.insurer_scheme_amount),partialTp:Boolean(pi.partial_tp),partialCpa:Boolean(pi.partial_cpa),basis:po.payout_basis==="FIXED_AMOUNT"?"FLAT":str(pi.payout_basis??"NET"),payoutOd:n(po.od_payout_percent),payoutTp:n(po.tp_payout_percent),flat:n(po.partner_payout_amount??po.gross_payout),payoutPartialTp:Boolean(po.partial_tp),payoutPartialCpa:Boolean(po.partial_cpa)});
 }else if(line==="Non Motor"){
   const net=n(pr.net_premium);
   const payin=resolveNonMotorCommercial({basis:str(pi.commercial_basis),percent:optional(pi.projected_commission_percent),amount:optional(pi.projected_commission_amount),legacyRate:optional(pi.projected_od_percent),legacyTotal:optional(pi.total_projected_payin),scheme:optional(pi.insurer_scheme_amount),version:str(pi.calculation_version)},net);
   const payout=resolveNonMotorCommercial({basis:str(po.payout_basis),percent:optional(po.partner_payout_percent),amount:optional(po.partner_payout_amount),legacyRate:optional(po.od_payout_percent),legacyTotal:optional(po.gross_payout),version:str(po.calculation_version)},net);
   calculated=roundTotals({premium:recorded.premium,payin:payin.amount+n(pi.insurer_scheme_amount),payout:payout.amount});
 }else{
   const premium=n(p.premium_amount??row(s.life_health_case).premium_amount);
   calculated=roundTotals({premium,payin:(pi.commercial_basis==="NET_PREMIUM_PERCENT"?premium*n(pi.projected_commission_percent)/100:n(pi.projected_commission_amount))+n(pi.insurer_scheme_amount),payout:po.payout_basis==="NET_PREMIUM_PERCENT"?premium*n(po.partner_payout_percent)/100:n(po.partner_payout_amount??po.gross_payout)});
 }
 return {recorded,calculated,protected:protectedValues,previousAdjustment};
}

export function confirmAutomaticAdjustment(baseline:EndorsementFinancialBaseline|null,request:AutomaticAdjustmentRequest,proposed:FinancialTotals){
 if(!baseline||!request||typeof request.reason!=="string"||!request.recorded||!request.delta||!validFinancialTotals(request.recorded)||!validFinancialTotals(request.delta)||!validFinancialTotals(proposed)||financialKeys.some(k=>proposed[k]<0))return {ok:false as const,error:"Financial values could not be verified. Reload before saving."};
 const actual=automaticAdjustment(baseline,proposed,request.reason.trim());
 if(request.protected!==baseline.protected||financialKeys.some(k=>request.recorded[k]!==baseline.recorded[k]||request.delta[k]!==actual.delta[k]))return {ok:false as const,error:"Financial records or calculated amounts changed. Reload and review the endorsement."};
 if(hasFinancialDifference(actual.delta)&&baseline.previousAdjustment)return {ok:false as const,error:"Accounts must reconcile the earlier adjustment before another financial endorsement."};
 if(hasFinancialDifference(actual.delta)&&(actual.reason.length<5||actual.reason.length>2000))return {ok:false as const,error:"Enter a reason for the calculated financial adjustment."};
 return {ok:true as const,plan:{...actual,calculated:baseline.calculated,proposed:roundTotals(proposed)}};
}
