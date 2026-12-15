"use client";
import { useState, useRef, useEffect, useId, type ReactNode } from "react";
import { ChevronDown, Pencil, Check, X, History } from "lucide-react";

export function ClaimStageActivityRemarks({stage, activity, remarks, onSave, hideActivity=false,showSpotRemarks=false,showOperationsRemarks=false,activityPopup=false,claimRemark}:{stage:string;activityPopup?:boolean;showSpotRemarks?:boolean;showOperationsRemarks?:boolean;claimRemark?:string;hideActivity?:boolean;activity?:ReactNode;remarks?:unknown;onSave?:(value:string)=>Promise<{ok:boolean;message:string}>}) {
  const [open,setOpen]=useState(false);
  const [activityOpen,setActivityOpen]=useState(false);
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
    {activityPopup && !hideActivity ? <div className="flex flex-wrap items-center gap-2 px-3 py-2">
      <button type="button" aria-haspopup="dialog" aria-expanded={activityOpen} className={style(selected==="activity")} onClick={()=>setActivityOpen(true)}>Activity Status</button>
      {hasRemarks?<button type="button" className={style(selected==="remarks")} aria-expanded={open && selected==="remarks"} onClick={()=>{setTab("remarks");setOpen(v=>selected==="remarks"?!v:true);}}>Remarks</button>:null}
      <button type="button" aria-haspopup="dialog" aria-expanded={activityOpen} onClick={()=>setActivityOpen(true)} className="ml-auto inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#DDE4EE] px-3 text-[11px] font-semibold text-[#17365D] hover:bg-[#EDF3FA]"><History size={15} aria-hidden="true"/>View history</button>
    </div> : <div className="relative flex items-center gap-2 px-3 py-2">
      <button type="button" aria-label={hideActivity?(open?"Collapse remarks":"Expand remarks"):(open?"Collapse activity panel":"Expand activity panel")} aria-expanded={open} onClick={()=>setOpen(v=>!v)} className="absolute inset-0 w-full cursor-pointer rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1253A7]" />
      {!hideActivity?<button type="button" className={"relative "+style(selected==="activity")} aria-pressed={selected==="activity"} onClick={()=>{setTab("activity");setOpen(v=>selected==="activity"?!v:true);}}>Activity Status</button>:null}
      {hasRemarks?<button type="button" className={"relative "+style(selected==="remarks")} aria-pressed={selected==="remarks"} onClick={()=>{setTab("remarks");setOpen(v=>selected==="remarks"?!v:true);}}>Remarks</button>:null}
      <span aria-hidden="true" className="pointer-events-none relative ml-auto grid h-9 w-10 place-items-center rounded-lg border border-[#DDE4EE] text-[#17365D]"><ChevronDown className={"h-4 w-4 transition "+(open?"rotate-180":"")}/></span>
    </div>}
    {activityPopup && !hideActivity && activityOpen ? <ClaimActivityPopup onClose={()=>setActivityOpen(false)}>{activity}</ClaimActivityPopup> : null}
    {open && (!activityPopup || selected==="remarks")?<div className="border-t border-[#E6EBF1] p-3">{selected==="remarks"?<div><div className="flex items-center gap-2">{editing?<textarea aria-label="Stage remarks" value={draft} onChange={e=>setDraft(e.target.value)} maxLength={2000} rows={2} disabled={busy} className="min-w-0 flex-1 rounded-lg border border-[#DDE4EE] p-3 text-[12px]"/>:<p className={"min-w-0 flex-1 whitespace-pre-wrap break-words text-[12px] text-[#17365D] "+(spotControlled?"py-2":"rounded-lg border border-[#DDE4EE] bg-[#F8FAFD] p-3")}>{value || (showOperationsRemarks ? "No remarks recorded." : "")}</p>}{onSave?(editing?<><button type="button" aria-label="Confirm remarks" disabled={busy} onClick={()=>void commit()} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#1253A7] text-white"><Check size={16}/></button><button type="button" aria-label="Cancel editing" disabled={busy} onClick={()=>{setEditing(false);setError("");}} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border"><X size={16}/></button></>:<button type="button" aria-label="Edit stage remarks" onClick={()=>{setDraft(value);setEditing(true);}} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-[#DDE4EE] text-[#1253A7]"><Pencil size={16}/></button>):null}</div>{showOperationsRemarks && claimRemark?.trim() && claimRemark.trim()!==value?<div className="mt-2 rounded-lg border border-[#DDE4EE] bg-[#F8FAFD] p-3"><p className="mb-1 text-[11px] font-semibold text-[#64748B]">Spot Intimation Remarks</p><p className="whitespace-pre-wrap break-words text-[12px] text-[#17365D]">{claimRemark}</p></div>:null}{error?<p role="alert" className="mt-1 text-[11px] text-rose-600">{error}</p>:null}</div>:activity??<p className="text-[11px] text-[#64748B]">No recorded stage activity available.</p>}</div>:null}
  </section>;
}

/** Native modal provides top-layer placement, keyboard containment and inert background. */
function ClaimActivityPopup({children,onClose}:{children?:ReactNode;onClose:()=>void}) {
  const dialogRef=useRef<HTMLDialogElement>(null);
  const titleId=useId();
  useEffect(()=>{
    const dialog=dialogRef.current;
    if(!dialog)return;
    const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
    if(!dialog.open)dialog.showModal();
    return ()=>{
      if(dialog.open)dialog.close();
      if(previous?.isConnected)previous.focus({preventScroll:true});
    };
  },[]);
  return <dialog ref={dialogRef} aria-labelledby={titleId} onCancel={event=>{event.preventDefault();onClose();}} className="fixed inset-0 m-auto w-[calc(100%_-_2rem)] max-w-[760px] max-h-[70dvh] overflow-hidden rounded-2xl border border-[#DDE4EE] bg-white p-0 text-[#17365D] shadow-2xl backdrop:bg-[#07152F]/60">
    <div className="flex max-h-[70dvh] min-h-0 flex-col">
      <header className="flex shrink-0 items-center gap-3 bg-[#10294E] px-4 py-3 text-white">
        <History size={20} aria-hidden="true"/>
        <div className="min-w-0 flex-1"><h2 id={titleId} className="text-sm font-semibold">Activity Status</h2><p className="text-[11px] text-[#C4D6ED]">Claim activity history</p></div>
        <button type="button" aria-label="Close activity history" onClick={onClose} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"><X size={18}/></button>
      </header>
      <div tabIndex={0} role="region" aria-label="Scrollable claim activity history" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1253A7]">
        {children??<p className="text-[12px] text-[#64748B]">No recorded stage activity available.</p>}
      </div>
      <footer className="flex shrink-0 justify-end border-t border-[#E6EBF1] px-4 py-3"><button type="button" onClick={onClose} className="rounded-lg bg-[#17365D] px-5 py-2 text-[12px] font-semibold text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1253A7]">Close</button></footer>
    </div>
  </dialog>;
}
