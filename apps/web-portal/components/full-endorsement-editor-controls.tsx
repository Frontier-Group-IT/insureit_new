"use client";
import { useState } from "react";
import Link from "next/link";
import { prepareEndorsementCopy } from "@/app/policies/endorsement-upload-actions";
import type { FullEndorsementReference } from "@/lib/full-policy-endorsement-server";
export type FullEndorsementContext={intakeId:string;documentId:string;revision:string;customerRevision:string;originalCopyUrl:string|null;financiallySettled:boolean;fileName:string};
export function useFullEndorsementEditor(policyId:string|undefined,context:FullEndorsementContext|null|undefined,commercialAccess:boolean,pending:boolean){
 const [pdf,setPdf]=useState<File|null>(null),[adjust,setAdjust]=useState(false),[delta,setDelta]=useState({premiumDelta:"0",payinDelta:"0",payoutDelta:"0",reason:""});
 async function prepare():Promise<{ok:true;reference:FullEndorsementReference}|{ok:false;error:string}>{
   if(!context||!policyId||!context.originalCopyUrl)return {ok:false,error:"Original policy copy or endorsement context is missing."};
   if(context.intakeId==="direct"&&!pdf)return {ok:false,error:"Upload the insurer-issued endorsement PDF before saving."};
   if(adjust&&context.financiallySettled&&commercialAccess&&(delta.reason.trim().length<5||[delta.premiumDelta,delta.payinDelta,delta.payoutDelta].some(v=>!/^-?[0-9]{1,10}([.][0-9]{1,2})?$/.test(v))||[delta.premiumDelta,delta.payinDelta,delta.payoutDelta].every(v=>Number(v)===0)))return {ok:false,error:"Enter valid non-zero signed financial differences and a reason."};
   if(!window.confirm("Save these changes as an endorsement? Original policy details and documents will be permanently preserved."))return {ok:false,error:"Endorsement not confirmed."};
   let uploadedCopy:FullEndorsementReference["uploadedCopy"]=null;
   if(pdf){if(pdf.size>15728640||pdf.size<5||!pdf.name.toLowerCase().endsWith(".pdf"))return {ok:false,error:"Choose a PDF up to 15 MB."};try{const prepared=await prepareEndorsementCopy(policyId,context.intakeId,{name:pdf.name,size:pdf.size,type:pdf.type});if(!prepared.ok)return {ok:false,error:prepared.error};const response=await fetch(prepared.signedUrl,{method:"PUT",headers:{"Content-Type":"application/pdf","x-upsert":"false"},body:pdf});if(!response.ok)return {ok:false,error:"Endorsement PDF upload failed."};uploadedCopy={storagePath:prepared.storagePath,fileName:pdf.name};}catch{return {ok:false,error:"Endorsement PDF upload failed."};}}
   return {ok:true,reference:{intakeId:context.intakeId,documentId:context.documentId,revision:context.revision,customerRevision:context.customerRevision,confirmed:true,uploadedCopy,adjustment:adjust&&context.financiallySettled&&commercialAccess?delta:null}};
 }
 const controls=context?<div className="space-y-3 text-xs">
 <div className="flex flex-wrap items-center gap-3 font-semibold text-[#17365D]">{context.originalCopyUrl?<a href={context.originalCopyUrl} target="_blank" rel="noreferrer">View Original Copy</a>:<span>Original policy PDF missing — save blocked</span>}{context.intakeId!=="direct"?<Link href={`/policy-intakes/${encodeURIComponent(context.intakeId)}/document`} target="_blank" rel="noreferrer">View Endorsement Copy</Link>:null}<label className="cursor-pointer rounded-lg border px-3 py-2">Upload Endorsement Copy<input type="file" accept="application/pdf" className="hidden" disabled={pending} onChange={e=>setPdf(e.target.files?.[0]??null)}/></label><span>{pdf?.name??context.fileName}</span></div>
 {context.financiallySettled&&commercialAccess?<div className="space-y-2 rounded-lg border p-3"><p>Posted financial values cannot be overwritten. Enter signed differences for Accounts review.</p><label><input type="checkbox" checked={adjust} onChange={e=>setAdjust(e.target.checked)} disabled={pending}/> Request financial adjustment</label>{adjust?<div className="grid gap-2 sm:grid-cols-2">{(["premiumDelta","payinDelta","payoutDelta","reason"] as const).map(k=><label key={k}>{k}<input className="block w-full rounded border p-2" value={delta[k]} onChange={e=>setDelta(d=>({...d,[k]:e.target.value}))} disabled={pending}/></label>)}</div>:null}</div>:null}
 </div>:null;
 return {prepare,controls};
}
