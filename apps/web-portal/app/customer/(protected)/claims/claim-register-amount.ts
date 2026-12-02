import type { CustomerClaimMilestone } from "@/lib/customer-web-phase2-data";

// Use only customer-visible saved financial evidence; estimates are not settlements.
export function getRegisterClaimAmount(milestones: readonly Pick<CustomerClaimMilestone,"milestone_key"|"milestone_status"|"details">[],settled:boolean):{label:string;value:number|null}{
 const key=settled?"payment_encashment":"claim_intimation";
 const field=settled?"payment_received_amount":"estimate_amount";
 const label=settled?"Received Amount":"Claim Estimate";
 const matching=milestones.filter(m=>m.milestone_key===key&&m.milestone_status==="completed");
 const raw=matching.length===1?matching[0].details?.[field]:null;
 if(typeof raw!=="number"&&typeof raw!=="string")return {label,value:null};
 if(typeof raw==="string"&&!/^\s*(?:₹\s*)?\d[\d,]*(?:\.\d+)?\s*$/.test(raw))return {label,value:null};
 const value=Number(String(raw).replace(/[,₹\s]/g,""));
 return {label,value:Number.isFinite(value)&&value>=0?value:null};
}
