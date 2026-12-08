"use client";
import { useState } from "react";
import { automaticAdjustment, hasFinancialDifference, validFinancialTotals, type EndorsementFinancialBaseline, type FinancialTotals } from "@/lib/automatic-endorsement-adjustment";
import { AutomaticEndorsementAdjustment } from "@/components/automatic-endorsement-adjustment";
import Link from "next/link";
import { prepareEndorsementCopy } from "@/app/policies/endorsement-upload-actions";
import type { FullEndorsementReference } from "@/lib/full-policy-endorsement-server";
export type FullEndorsementContext={intakeId:string;documentId:string;revision:string;customerRevision:string;originalCopyUrl:string|null;financiallySettled:boolean;financialBaseline?:EndorsementFinancialBaseline|null;fileName:string};
export function useFullEndorsementEditor(policyId:string|undefined,context:FullEndorsementContext|null|undefined,commercialAccess:boolean,pending:boolean,revised:FinancialTotals){
 const [pdf,setPdf]=useState<File|null>(null),[reason,setReason]=useState("");
 const baseline=context?.financialBaseline;
 const request=baseline&&commercialAccess?automaticAdjustment(baseline,revised,reason):null;
 const changed=Boolean(request&&hasFinancialDifference(request.delta));
 async function prepare():Promise<{ok:true;reference:FullEndorsementReference}|{ok:false;error:string}>{
   if(!context||!policyId||!context.originalCopyUrl)return {ok:false,error:"Original policy copy or endorsement context is missing."};
   if(context.intakeId==="direct"&&!pdf)return {ok:false,error:"Upload the insurer-issued endorsement PDF before saving."};
   if(changed&&request&&(!validFinancialTotals(request.delta)||baseline?.previousAdjustment||reason.trim().length<5))return {ok:false,error:baseline?.previousAdjustment?"Accounts must reconcile the earlier adjustment before another financial endorsement.":"Enter a valid reason of at least 5 characters for the calculated financial adjustment."};
   if(!window.confirm("Save these changes as an endorsement? Original policy details and documents will be permanently preserved."))return {ok:false,error:"Endorsement not confirmed."};
   let uploadedCopy:FullEndorsementReference["uploadedCopy"]=null;
   if(pdf){if(pdf.size>15728640||pdf.size<5||!pdf.name.toLowerCase().endsWith(".pdf"))return {ok:false,error:"Choose a PDF up to 15 MB."};try{const prepared=await prepareEndorsementCopy(policyId,context.intakeId,{name:pdf.name,size:pdf.size,type:pdf.type});if(!prepared.ok)return {ok:false,error:prepared.error};const response=await fetch(prepared.signedUrl,{method:"PUT",headers:{"Content-Type":"application/pdf","x-upsert":"false"},body:pdf});if(!response.ok)return {ok:false,error:"Endorsement PDF upload failed."};uploadedCopy={storagePath:prepared.storagePath,fileName:pdf.name};}catch{return {ok:false,error:"Endorsement PDF upload failed."};}}
   return {ok:true,reference:{intakeId:context.intakeId,documentId:context.documentId,revision:context.revision,customerRevision:context.customerRevision,confirmed:true,uploadedCopy,automaticAdjustment:request}};
 }
 const controls=context?<div className="space-y-3 text-xs">
 <div className="flex flex-wrap items-center gap-3 font-semibold text-[#17365D]">{context.originalCopyUrl?<a href={context.originalCopyUrl} target="_blank" rel="noreferrer">View Original Copy</a>:<span>Original policy PDF missing — save blocked</span>}{context.intakeId!=="direct"?<Link href={`/policy-intakes/${encodeURIComponent(context.intakeId)}/document`} target="_blank" rel="noreferrer">View Endorsement Copy</Link>:null}<label className="cursor-pointer rounded-lg border px-3 py-2">Upload Endorsement Copy<input type="file" accept="application/pdf" className="hidden" disabled={pending} onChange={e=>setPdf(e.target.files?.[0]??null)}/></label><span>{pdf?.name??context.fileName}</span></div>
 {changed&&request&&baseline?<AutomaticEndorsementAdjustment request={request} baseline={baseline} revised={revised} onReason={setReason} pending={pending}/>:null}
 </div>:null;
 return {prepare,controls};
}
