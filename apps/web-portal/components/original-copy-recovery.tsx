"use client";
import { useState } from "react";
import { Upload } from "lucide-react";
import { prepareMissingOriginalCopy,finalizeMissingOriginalCopy } from "@/app/policies/original-copy-recovery-actions";
export function OriginalCopyRecovery({policyId,intakeId,disabled,onRecovered}:{policyId:string;intakeId:string;disabled:boolean;onRecovered:(url:string)=>void}){
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState<string|null>(null);
 async function recover(file:File){
  if(!window.confirm("Confirm this is the original insurer-issued policy copy, not the endorsement document. Recover the missing original copy now?"))return;
  setBusy(true);setError(null);
  try{
   const metadata={name:file.name,size:file.size,type:file.type};
   const prepared=await prepareMissingOriginalCopy(policyId,intakeId,metadata);
   if(!prepared.ok){setError(prepared.error);return;}
   const response=await fetch(prepared.signedUrl,{method:"PUT",headers:{"Content-Type":file.type,"x-upsert":"false"},body:file});
   if(!response.ok){setError("Original copy upload failed.");return;}
   const result=await finalizeMissingOriginalCopy(policyId,intakeId,prepared.path,prepared.expectedId,prepared.expectedPath,metadata);
   if(!result.ok){setError(result.error);return;}
   onRecovered(result.url);
  }catch{setError("Original copy recovery failed. Refresh before retrying.");}finally{setBusy(false);}
 }
 return <div className="flex flex-wrap items-center gap-2"><label className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#CBD5E1] px-3 py-2 font-semibold text-[#17365D] focus-within:ring-2 focus-within:ring-blue-500">
 <Upload size={14}/>{busy?"Recovering original…":"Upload Original Copy"}
 <input type="file" className="sr-only" aria-label="Upload Original Copy" accept="application/pdf,image/png,image/jpeg,image/webp" disabled={disabled||busy} onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void recover(file);}}/>
 </label>{error?<span role="alert" className="text-red-600">{error}</span>:null}</div>;
}
