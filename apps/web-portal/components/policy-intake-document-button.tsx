"use client";

import { Download, Eye, FileText } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { openPolicyIntakeDocument } from "@/app/policy-intakes/actions";
import { getPolicyIntakeDocumentAvailability } from "@/app/policy-intakes/optional-proposal-actions";
import { getPolicyIntakeOcrRetryState } from "@/app/policy-intakes/retry-actions";
import { PolicyIntakeOcrRetryButton } from "@/components/policy-intake-ocr-retry-button";

export function PolicyIntakeDocumentButton({ id, fileName, withHeader=false }: { id:string;fileName?:string|null;withHeader?:boolean }) {
  const [error,setError]=useState<string|null>(null);
  const [retryable,setRetryable]=useState(false);
  const [hasDocument,setHasDocument]=useState<boolean|null>(null);
  const [proposal,setProposal]=useState(false);
  const [pending,startTransition]=useTransition();

  useEffect(()=>{
    let active=true;
    void Promise.all([getPolicyIntakeOcrRetryState(id),getPolicyIntakeDocumentAvailability(id)])
      .then(([retryResult,documentResult])=>{
        if(!active)return;
        if(retryResult.ok)setRetryable(retryResult.retryable);
        setHasDocument(documentResult.ok?documentResult.hasDocument:false);
        setProposal(documentResult.ok?documentResult.proposal:false);
      })
      .catch(()=>{if(active){setRetryable(false);setHasDocument(false);}});
    return()=>{active=false;};
  },[id]);

  function open(){setError(null);startTransition(async()=>{const result=await openPolicyIntakeDocument(id);if(!result.ok){setError(result.error);return;}window.open(result.url,"_blank","noopener,noreferrer");});}
  if(hasDocument===false&&proposal)return <div className="rounded-xl border border-[#D7E1EC] bg-[#F8FAFC] px-3 py-2.5 text-center text-[8.5px] font-semibold text-[#64748B]">Proposal form not provided · optional for Life/Health</div>;
  return <div className={withHeader?"overflow-hidden rounded-2xl border border-[#D2E1F3] bg-[#F6F9FF] shadow-sm":"space-y-2"}>
    {withHeader?<div className="flex items-center justify-between border-b border-[#DAE5F5] bg-[#E8F1FF] px-3 py-3">
      <div className="flex items-center gap-2 font-bold text-[#17365D]"><FileText className="h-4 w-4 text-[#315B9A]" aria-hidden="true"/><span className="text-[12px]">Policy Copy</span></div>
      <button type="button" onClick={open} disabled={pending||hasDocument===false} aria-label="View policy copy" className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1554A3] underline-offset-2 hover:underline focus-visible:rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1554A3] disabled:cursor-not-allowed disabled:opacity-50"><Eye className="h-4 w-4" aria-hidden="true"/>View</button>
    </div>:null}
    <div className={withHeader?"space-y-2 px-3 py-3":"space-y-2"}>
      <button type="button" onClick={open} disabled={pending||hasDocument===false} className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#D7E1EC] bg-white px-2 text-[9px] font-bold text-[#17365D] disabled:cursor-not-allowed disabled:opacity-50"><FileText className="h-3.5 w-3.5 shrink-0 text-[#9C286A]" aria-hidden="true"/><span className="min-w-0 flex-1 truncate" title={fileName||undefined}>{pending?"Opening…":fileName|| (proposal?"Proposal form":"Policy copy")}</span>{withHeader?<Download className="h-4 w-4 shrink-0 text-[#1554A3]" aria-hidden="true"/>:null}</button>
      {retryable?<PolicyIntakeOcrRetryButton id={id} className="[&>button]:w-full"/>:null}
      {error?<p role="alert" className="mt-1.5 text-[8px] font-semibold text-red-600">{error}</p>:null}
    </div>
  </div>;
}
