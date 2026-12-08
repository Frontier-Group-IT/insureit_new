"use client";
import { useRouter } from "next/navigation";
import { directPolicyEndorsementHref } from "@/lib/policy-endorsement-route";
export function PolicyEndorsementEntryButton({policyId,disabled=false}:{policyId:string;disabled?:boolean}){
 const router=useRouter();
 return <button type="button" disabled={disabled} onClick={()=>router.push(directPolicyEndorsementHref(policyId))} className="min-h-9 rounded-lg border border-white/40 bg-white/10 px-3 py-2 text-[10px] font-semibold text-white hover:bg-white/20 disabled:opacity-60">Process as Endorsement</button>;
}
