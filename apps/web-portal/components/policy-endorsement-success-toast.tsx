"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2 } from "lucide-react";

export function PolicyEndorsementSuccessToast(){
 const [visible,setVisible]=useState(false);
 useEffect(()=>{
  // Consume only this one-shot marker; retain other parameters, hash and Next history state.
  const url=new URL(window.location.href);
  if(url.searchParams.get("endorsement_saved")==="1"){
   url.searchParams.delete("endorsement_saved");
   window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);
  }
  const frame=window.requestAnimationFrame(()=>setVisible(true));
  const timer=window.setTimeout(()=>setVisible(false),3500);
  return ()=>{window.cancelAnimationFrame(frame);window.clearTimeout(timer);};
 },[]);
 if(!visible)return null;
 return createPortal(
  <div role="status" aria-live="polite" aria-atomic="true" className="pointer-events-none fixed right-4 top-20 z-[100] flex max-w-[calc(100vw-2rem)] items-center gap-2.5 rounded-xl border border-emerald-200 bg-white px-4 py-3 text-xs font-semibold text-emerald-800 shadow-lg sm:right-6">
   <CheckCircle2 size={18} className="shrink-0 text-emerald-600" aria-hidden="true"/>
   <span>Policy endorsement saved successfully.</span>
  </div>,document.body);
}
