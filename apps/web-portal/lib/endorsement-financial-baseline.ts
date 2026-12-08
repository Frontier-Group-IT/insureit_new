import { resolveNonMotorCommercial } from "./non-motor-commercial-sync";
import { motorEndorsementTotals,roundTotals,type FinancialTotals,type EndorsementFinancialBaseline } from "./automatic-endorsement-adjustment";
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

