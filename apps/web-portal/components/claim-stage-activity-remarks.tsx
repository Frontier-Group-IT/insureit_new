"use client";
import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

export function ClaimStageActivityRemarks({stage, activity, remarks}:{stage:string;activity?:ReactNode;remarks?:unknown}) {
  const [open,setOpen]=useState(false);
  const [tab,setTab]=useState<"activity"|"remarks">("activity");
  const value=typeof remarks==="string"?remarks.trim():"";
  const hasRemarks=stage!=="spot_intimation" && Boolean(value);
  const selected=hasRemarks?tab:"activity";
  const style=(active:boolean)=>"rounded-xl px-4 py-2.5 text-[11px] font-semibold "+(active?"bg-[#17365D] text-white":"text-[#64748B] hover:bg-[#EDF3FA]");
  return <section className="overflow-hidden rounded-2xl border border-[#DDE4EE] bg-white">
    <div className="flex items-center gap-2 px-3 py-2">
      <button type="button" className={style(selected==="activity")} aria-pressed={selected==="activity"} onClick={()=>{setTab("activity");setOpen(true);}}>Activity Status</button>
      {hasRemarks?<button type="button" className={style(selected==="remarks")} aria-pressed={selected==="remarks"} onClick={()=>{setTab("remarks");setOpen(true);}}>Remarks</button>:null}
      <button type="button" aria-label={open?"Collapse activity panel":"Expand activity panel"} aria-expanded={open} onClick={()=>setOpen(v=>!v)} className="ml-auto grid h-9 w-10 place-items-center rounded-lg border border-[#DDE4EE] text-[#17365D]"><ChevronDown className={"h-4 w-4 transition "+(open?"rotate-180":"")}/></button>
    </div>
    {open?<div className="border-t border-[#E6EBF1] p-3">{selected==="remarks"?<p className="whitespace-pre-wrap break-words rounded-lg border border-[#DDE4EE] bg-[#F8FAFD] p-3 text-[12px] text-[#17365D]">{value}</p>:activity??<p className="text-[11px] text-[#64748B]">No recorded stage activity available.</p>}</div>:null}
  </section>;
}
