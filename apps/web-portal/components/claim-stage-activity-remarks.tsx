"use client";
import { useState, useRef, type ReactNode } from "react";
import { ChevronDown, Pencil, Check, X } from "lucide-react";

export function ClaimStageActivityRemarks({stage, activity, remarks, onSave, hideActivity=false,showSpotRemarks=false,showOperationsRemarks=false,claimRemark}:{stage:string;showSpotRemarks?:boolean;showOperationsRemarks?:boolean;claimRemark?:string;hideActivity?:boolean;activity?:ReactNode;remarks?:unknown;onSave?:(value:string)=>Promise<{ok:boolean;message:string}>}) {
  const [open,setOpen]=useState(false);
  const [tab,setTab]=useState<"activity"|"remarks">("activity");
  const [saved,setSaved]=useState<string|null>(null);
  const [draft,setDraft]=useState("");
  const [editing,setEditing]=useState(false);
  const [busy,setBusy]=useState(false);
  const lock=useRef(false);
  const [error,setError]=useState("");
  const spotControlled=stage==="spot_intimation" && showSpotRemarks;
  const value=(spotControlled?null:saved)??(typeof remarks==="string"?remarks.trim():"");
  async function commit(){ if(!onSave||lock.current)return; const next=draft.trim();if(!next){setError("Remarks cannot be empty.");return;}lock.current=true;setBusy(true);setError("");try{const result=await onSave(next);if(result.ok){setSaved(next);setEditing(false);}else setError(result.message);}catch{setError("Unable to save remarks.");}finally{lock.current=false;setBusy(false);}}
  const hasRemarks=showOperationsRemarks || ((stage!=="spot_intimation" || showSpotRemarks) && Boolean(value));
  const selected=hideActivity?"remarks":hasRemarks?tab:"activity";
  if(hideActivity&&!hasRemarks)return null;
  const style=(active:boolean)=>"rounded-xl px-4 py-2.5 text-[11px] font-semibold "+(active?"bg-[#17365D] text-white":"text-[#64748B] hover:bg-[#EDF3FA]");
  return <section className="overflow-hidden rounded-2xl border border-[#DDE4EE] bg-white">
    <div className="relative flex items-center gap-2 px-3 py-2">
      <button type="button" aria-label={hideActivity?(open?"Collapse remarks":"Expand remarks"):(open?"Collapse activity panel":"Expand activity panel")} aria-expanded={open} onClick={()=>setOpen(v=>!v)} className="absolute inset-0 w-full cursor-pointer rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1253A7]" />
      {!hideActivity?<button type="button" className={"relative "+style(selected==="activity")} aria-pressed={selected==="activity"} onClick={()=>{setTab("activity");setOpen(v=>selected==="activity"?!v:true);}}>Activity Status</button>:null}
      {hasRemarks?<button type="button" className={"relative "+style(selected==="remarks")} aria-pressed={selected==="remarks"} onClick={()=>{setTab("remarks");setOpen(v=>selected==="remarks"?!v:true);}}>Remarks</button>:null}
      <span aria-hidden="true" className="pointer-events-none relative ml-auto grid h-9 w-10 place-items-center rounded-lg border border-[#DDE4EE] text-[#17365D]"><ChevronDown className={"h-4 w-4 transition "+(open?"rotate-180":"")}/></span>
    </div>
    {open?<div className="border-t border-[#E6EBF1] p-3">{selected==="remarks"?<div><div className="flex items-center gap-2">{editing?<textarea aria-label="Stage remarks" value={draft} onChange={e=>setDraft(e.target.value)} maxLength={2000} rows={2} disabled={busy} className="min-w-0 flex-1 rounded-lg border border-[#DDE4EE] p-3 text-[12px]"/>:<p className={"min-w-0 flex-1 whitespace-pre-wrap break-words text-[12px] text-[#17365D] "+(spotControlled?"py-2":"rounded-lg border border-[#DDE4EE] bg-[#F8FAFD] p-3")}>{value || (showOperationsRemarks ? "No remarks recorded." : "")}</p>}{onSave?(editing?<><button type="button" aria-label="Confirm remarks" disabled={busy} onClick={()=>void commit()} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#1253A7] text-white"><Check size={16}/></button><button type="button" aria-label="Cancel editing" disabled={busy} onClick={()=>{setEditing(false);setError("");}} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border"><X size={16}/></button></>:<button type="button" aria-label="Edit stage remarks" onClick={()=>{setDraft(value);setEditing(true);}} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#DDE4EE] text-[#1253A7]"><Pencil size={16}/></button>):null}</div>{showOperationsRemarks && claimRemark?.trim() && claimRemark.trim()!==value?<div className="mt-2 rounded-lg border border-[#DDE4EE] bg-[#F8FAFD] p-3"><p className="mb-1 text-[11px] font-semibold text-[#64748B]">Spot Intimation Remarks</p><p className="whitespace-pre-wrap break-words text-[12px] text-[#17365D]">{claimRemark}</p></div>:null}{error?<p role="alert" className="mt-1 text-[11px] text-rose-600">{error}</p>:null}</div>:activity??<p className="text-[11px] text-[#64748B]">No recorded stage activity available.</p>}</div>:null}
  </section>;
}
