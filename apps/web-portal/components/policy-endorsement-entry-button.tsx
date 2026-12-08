"use client";
import { useState,useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { policyEndorsementHref } from "@/lib/policy-endorsement-route";
import { resolvePolicyEditEndorsementIntake } from "@/app/policies/policy-edit-endorsement-actions";
export function PolicyEndorsementEntryButton({policyId,disabled=false}:{policyId:string;disabled?:boolean}){
 const router=useRouter();
 const [open,setOpen]=useState(false),[reference,setReference]=useState(""),[error,setError]=useState("");
 const [pending,start]=useTransition();
 function proceed(){if(pending||!reference.trim())return;setError("");start(async()=>{try{const result=await resolvePolicyEditEndorsementIntake(policyId,reference);if(!result.ok){setError(result.error);return;}router.push(policyEndorsementHref(policyId,result.intakeId));setOpen(false);}catch{setError("Unable to verify the intake. Please retry.");}});}
 return <><button type="button" disabled={disabled} onClick={()=>{setReference("");setError("");setOpen(true);}} className="min-h-9 rounded-lg border border-white/40 bg-white/10 px-3 py-2 text-[10px] font-semibold text-white hover:bg-white/20 disabled:opacity-60">Process as Endorsement</button>
 {open?<div role="dialog" aria-modal="true" aria-label="Process as Endorsement" className="fixed inset-0 z-[9999] grid place-items-center bg-slate-900/60 p-4"><div className="w-full max-w-md space-y-3 rounded-xl bg-white p-5 text-slate-900"><h2 className="text-sm font-bold">Process as Endorsement</h2><p className="text-xs">Enter the Policy Intake containing the insurer-issued endorsement PDF. Unsaved ordinary edits are not carried over.</p><label htmlFor="life-endorsement-intake" className="block text-xs font-semibold">Policy Intake number</label><input id="life-endorsement-intake" autoFocus value={reference} maxLength={64} disabled={pending} onChange={e=>setReference(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();proceed();}}} placeholder="PIR-YYMMDD-XXXXXX" className="w-full rounded-lg border p-2 text-xs"/><Link href="/policy-intakes" target="_blank" rel="noreferrer" className="text-xs underline">Open Policy Intakes</Link>{error?<p role="alert" className="text-xs text-red-700">{error}</p>:null}<div className="flex justify-end gap-2"><button type="button" disabled={pending} onClick={()=>setOpen(false)} className="rounded-lg border px-3 py-2 text-xs">Cancel</button><button type="button" disabled={pending||!reference.trim()} onClick={proceed} className="rounded-lg bg-[#17365D] px-3 py-2 text-xs text-white disabled:opacity-50">{pending?"Verifying…":"Continue"}</button></div></div></div>:null}</>;
}
