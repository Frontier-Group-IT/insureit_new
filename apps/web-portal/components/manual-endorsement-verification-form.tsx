"use client";
import { useState,type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { verifyManualEndorsement } from "@/app/policies/manual-endorsement-verification-actions";

export function ManualEndorsementVerificationForm({policyId,intakeId,documentId,motor,objectId,objectUpdatedAt}:{policyId:string;intakeId:string;documentId:string;motor:boolean;objectId:string;objectUpdatedAt:string}){
 const router=useRouter();
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const [verified,setVerified]=useState(false);
 async function submit(e:FormEvent<HTMLFormElement>){
   e.preventDefault();
   if(busy||verified)return;
   const form=new FormData(e.currentTarget);
   setBusy(true);setError("");
   try{
     const result=await verifyManualEndorsement(policyId,intakeId,documentId,objectId,objectUpdatedAt,form);
     if(!result.ok){setError(result.error);return;}
     setVerified(true);router.refresh();
   }catch{setError("Verification could not be confirmed. Reload the page before retrying.");}
   finally{setBusy(false);}
 }
 const field="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950";
 return <form onSubmit={submit} className="mt-5 space-y-3 border-t border-slate-200 pt-4 dark:border-slate-700">
   <h3 className="text-sm font-semibold">Verify manually without OCR</h3>
   <p className="text-xs text-slate-600 dark:text-slate-300">Open the uploaded PDF above. Enter the details exactly as printed, not the values from the existing register. Your verification is recorded separately from OCR.</p>
   <label className="block text-xs font-medium">Policy number on uploaded PDF<input name="policyNumber" required maxLength={100} autoComplete="off" className={field}/></label>
   <div className={motor?"grid gap-3 sm:grid-cols-2":"hidden"}>
     <label className="block text-xs font-medium">Vehicle registration<input name="registration" maxLength={30} autoComplete="off" className={field}/></label>
     <label className="block text-xs font-medium">Chassis number<input name="chassis" maxLength={80} autoComplete="off" className={field}/></label>
   </div>
   {motor?<p className="text-xs text-slate-600 dark:text-slate-300">Enter at least one matching vehicle identifier if the policy number matches. If the policy number changed, both vehicle identifiers must match.</p>:null}
   <label className="flex items-start gap-2 text-xs"><input name="confirmed" type="checkbox" value="yes" required className="mt-0.5"/>I have checked the uploaded insurer-issued PDF and confirm these are its actual identifiers and it relates to the selected original policy.</label>
   {error?<p role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>:null}
   {verified?<p role="status" className="text-sm text-emerald-700">Verification recorded. Reloading endorsement editor.</p>:null}
   <button type="submit" disabled={busy||verified} className="rounded-lg bg-[#17365D] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy?"Verifying…":"Verify & Continue"}</button>
 </form>;
}
