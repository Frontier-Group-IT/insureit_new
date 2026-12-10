"use client";
import { useState } from "react";
import { OriginalCopyRecovery } from "@/components/original-copy-recovery";
import { automaticAdjustment, AUTOMATIC_ENDORSEMENT_REASON, hasFinancialDifference, validFinancialTotals, type EndorsementFinancialBaseline, type FinancialTotals } from "@/lib/automatic-endorsement-adjustment";
import Link from "next/link";
import { RefreshCw, Trash2 } from "lucide-react";
import { prepareEndorsementCopy } from "@/app/policies/endorsement-upload-actions";
import type { FullEndorsementReference } from "@/lib/full-policy-endorsement-server";
export type FullEndorsementContext={manualVerification?:boolean;intakeId:string;documentId:string;revision:string;customerRevision:string;originalCopyUrl:string|null;financiallySettled:boolean;financialBaseline?:EndorsementFinancialBaseline|null;fileName:string};
export function useFullEndorsementEditor(policyId:string|undefined,context:FullEndorsementContext|null|undefined,commercialAccess:boolean,pending:boolean,revised:FinancialTotals,hasHistory=false){
 const [pdf,setPdf]=useState<File|null>(null);
 const [recoveredOriginal,setRecoveredOriginal]=useState<string|null>(null);
 const originalCopyUrl=recoveredOriginal??context?.originalCopyUrl;
 const [pdfError,setPdfError]=useState<string|null>(null);
 const baseline=context?.financialBaseline;
 const request=baseline&&commercialAccess?automaticAdjustment(baseline,revised,AUTOMATIC_ENDORSEMENT_REASON):null;
 const changed=Boolean(request&&hasFinancialDifference(request.delta));
 async function prepare():Promise<{ok:true;reference:FullEndorsementReference}|{ok:false;error:string}>{
   if(!context||!policyId||!originalCopyUrl)return {ok:false,error:"Original policy copy or endorsement context is missing."};
   if(context.manualVerification&&pdf)return {ok:false,error:"Use the manually verified intake PDF. Replace it in the intake and verify it again if needed."};
   if(context.intakeId==="direct"&&!pdf)return {ok:false,error:"Upload the insurer-issued endorsement PDF before saving."};
   if(changed&&request&&(!validFinancialTotals(request.delta)||baseline?.previousAdjustment))return {ok:false,error:baseline?.previousAdjustment?"Accounts must reconcile the earlier adjustment before another financial endorsement.":"Financial values could not be verified. Review the policy amounts before saving."};
   if(!window.confirm("Save these changes as an endorsement? Original policy details and documents will be permanently preserved."))return {ok:false,error:"Endorsement not confirmed."};
   let uploadedCopy:FullEndorsementReference["uploadedCopy"]=null;
   if(pdf){if(pdf.size>15728640||pdf.size<5||!pdf.name.toLowerCase().endsWith(".pdf"))return {ok:false,error:"Choose a PDF up to 15 MB."};try{const prepared=await prepareEndorsementCopy(policyId,context.intakeId,{name:pdf.name,size:pdf.size,type:pdf.type});if(!prepared.ok)return {ok:false,error:prepared.error};const response=await fetch(prepared.signedUrl,{method:"PUT",headers:{"Content-Type":"application/pdf","x-upsert":"false"},body:pdf});if(!response.ok)return {ok:false,error:"Endorsement PDF upload failed."};uploadedCopy={storagePath:prepared.storagePath,fileName:pdf.name};}catch{return {ok:false,error:"Endorsement PDF upload failed."};}}
   return {ok:true,reference:{intakeId:context.intakeId,documentId:context.documentId,revision:context.revision,customerRevision:context.customerRevision,confirmed:true,uploadedCopy,automaticAdjustment:request}};
 }
 const controls=context?<div className="space-y-3 text-xs">
 <div className="flex flex-wrap items-center gap-2 font-semibold text-[#17365D]">
 {hasHistory?null:originalCopyUrl?<a href={originalCopyUrl} target="_blank" rel="noreferrer" className="rounded-xl border border-[#CBD5E1] px-3 py-2">View Original Copy</a>:policyId?<OriginalCopyRecovery policyId={policyId} intakeId={context.intakeId} disabled={pending} onRecovered={setRecoveredOriginal}/>:<span>Original policy copy missing — save blocked</span>}
 {context.intakeId!=="direct"?<Link href={`/policy-intakes/${encodeURIComponent(context.intakeId)}/document`} target="_blank" rel="noreferrer" className="rounded-xl border border-[#CBD5E1] px-3 py-2">View Endorsement Copy</Link>:null}
 {context.manualVerification?<span role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-800">Manually verified PDF</span>:<div className="inline-flex min-w-0 max-w-[280px] items-stretch overflow-hidden rounded-xl border border-[#CBD5E1]">
 {pdf?<><span title={pdf.name} className="min-w-0 truncate px-3 py-2">{pdf.name}</span><button type="button" disabled={pending} title="Remove selected endorsement PDF" aria-label="Remove selected endorsement PDF" className="shrink-0 border-l border-[#CBD5E1] bg-red-50 px-3 text-red-600 disabled:opacity-50" onClick={()=>{setPdf(null);setPdfError(null);}}><Trash2 size={14}/></button></>:null}
 <label className={`inline-flex shrink-0 cursor-pointer items-center px-3 py-2 focus-within:ring-2 focus-within:ring-blue-500 ${pdf?"border-l border-[#CBD5E1] bg-blue-50 text-blue-600":""} ${pending?"cursor-not-allowed opacity-50":""}`} title={pdf?"Replace selected endorsement PDF":"Upload Endorsement Copy"}>
 {pdf?<RefreshCw size={14}/>:<span>Upload Endorsement Copy</span>}
 <input type="file" aria-label={pdf?"Replace selected endorsement PDF":"Upload Endorsement Copy"} accept="application/pdf,.pdf" className="sr-only" disabled={pending} onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(!file)return;if(!file.name.toLowerCase().endsWith(".pdf")||file.size<5||file.size>15728640){setPdfError("Select a PDF up to 15 MB.");return;}setPdfError(null);setPdf(file);}}/>
 </label></div>}
 {pdfError?<span role="alert" className="text-red-600">{pdfError}</span>:null}
 </div>
 </div>:null;
 return {prepare,controls};
}
