"use client";
import { Building2, Check, ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useReportsNavigationPending } from "./reports-navigation-pending";
import { REPORT_BUSINESS_OPTIONS, parseReportBusinessSelection, serializeReportBusinessSelection, selectOverviewBusiness, workspaceBusinessKey, writeWorkspaceBusiness, type ReportBusinessKey } from "@/lib/reports/business-selection";

export function ReportBusinessMultiSelect({ className = "inline-flex h-9 min-w-[148px] items-center justify-between gap-2 rounded-lg border border-[#d9e0e8] bg-white px-3 text-[10.5px] font-bold text-[#344054]" }: { className?: string }) {
 const pathname = usePathname();
 const router = useRouter();
 const params = useSearchParams();
 const { beginReportNavigation } = useReportsNavigationPending();
 const current = workspaceBusinessKey(params.get("businessSelection") ?? params.get("business") ?? undefined);
 const [open,setOpen] = useState(false);
 const [desired,setDesired] = useState<string|null>(null);
 const requested = useRef<string|null>(null);
 const root = useRef<HTMLDivElement>(null);
 const trigger = useRef<HTMLButtonElement>(null);
 const key = desired ?? current;
 const selection = parseReportBusinessSelection(key);
 useEffect(() => { if(requested.current===current){requested.current=null;setDesired(null);} },[current,desired]);
 useEffect(() => {
   const reset = () => { requested.current=null;setDesired(null);setOpen(false); };
   window.addEventListener("popstate",reset);
   return () => window.removeEventListener("popstate",reset);
 },[]);
 useEffect(() => {
   if(!open)return;
   const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))setOpen(false);};
   const escape=(event:KeyboardEvent)=>{if(event.key==="Escape"){setOpen(false);trigger.current?.focus();}};
   document.addEventListener("pointerdown",outside);document.addEventListener("keydown",escape);
   return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape);};
 },[open]);
 function choose(value: ReportBusinessKey|"all") {
   const next=serializeReportBusinessSelection(selectOverviewBusiness(parseReportBusinessSelection(requested.current??key),value));
   if(next===(requested.current??key))return;
   requested.current=next;setDesired(next);
   const query=new URLSearchParams(params.toString());
   writeWorkspaceBusiness(query,next);
   for(const name of Array.from(query.keys()))if(name.toLowerCase().includes("page"))query.delete(name);
   const href=query.size?pathname+"?"+query.toString():pathname;
   beginReportNavigation(href);
   router.push(href);
 }
 const label=key==="all"?"All Business":key==="none"?"No Business":REPORT_BUSINESS_OPTIONS.filter(option=>selection.includes(option.key)).map(option=>option.label).join(", ");
 const options=[{key:"all" as const,label:"All Business"},...REPORT_BUSINESS_OPTIONS];
 return <div ref={root} className="relative">
   <button ref={trigger} type="button" className={className} aria-label="Business type" aria-haspopup="menu" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>
     <Building2 className="h-3.5 w-3.5 shrink-0"/><span className="max-w-[220px] truncate" title={label}>{label}</span><ChevronDown className="h-3.5 w-3.5 shrink-0"/>
   </button>
   {open?<div role="menu" aria-label="Business types" className="absolute right-0 top-[calc(100%+6px)] z-50 min-w-[165px] rounded-lg border border-[#d8e0eb] bg-white p-1.5 shadow-[0_14px_35px_rgba(25,45,78,0.16)]">
     {options.map(option=>{const checked=option.key==="all"?key==="all":key!=="all"&&selection.includes(option.key);return <button key={option.key} type="button" role="menuitemcheckbox" aria-checked={checked} onClick={()=>choose(option.key)} className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-left text-[11px] font-semibold transition hover:bg-[#f1f5fb] ${checked?"bg-[#e7f0fc] text-[#145b9e]":"text-[#344862]"}`}>{option.label}<span className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${checked?"border-[#145b9e] bg-[#145b9e] text-white":"border-[#cbd5e1]"}`}>{checked?<Check className="h-3 w-3"/>:null}</span></button>;})}
   </div>:null}
 </div>;
}
