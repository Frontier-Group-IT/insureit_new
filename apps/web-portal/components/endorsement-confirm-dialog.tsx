"use client";

import { useEffect, useRef } from "react";
import { ShieldCheck } from "lucide-react";

export function EndorsementConfirmDialog({sameCustomerVehicle,pending,onCancel,onConfirm}:{sameCustomerVehicle:boolean;pending:boolean;onCancel:()=>void;onConfirm:()=>void}){
 const dialogRef=useRef<HTMLDialogElement>(null);
 const cancelRef=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  const dialog=dialogRef.current;
  if(!dialog)return;
  const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
  dialog.showModal();
  cancelRef.current?.focus();
  return ()=>{if(dialog.open)dialog.close();previous?.focus();};
 },[]);
 return <dialog ref={dialogRef} aria-labelledby="endorsement-confirm-title" aria-describedby="endorsement-confirm-question" onCancel={event=>{event.preventDefault();if(!pending)onCancel();}} className="m-auto w-[90vw] max-w-[360px] overflow-hidden rounded-2xl border border-[#DCE5EF] bg-white p-5 text-center shadow-[0_16px_48px_rgba(7,29,73,.22)] backdrop:bg-[#071D49]/50 backdrop:backdrop-blur-sm">
  <div className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded-full bg-[#EDF3FA] text-[#17365D]"><ShieldCheck size={21} aria-hidden="true"/></div>
  <h2 id="endorsement-confirm-title" className="text-[15px] font-bold text-[#17365D]">Confirm endorsement</h2>
  <p id="endorsement-confirm-question" className="mt-1.5 text-xs leading-5 text-[#475467]">{sameCustomerVehicle?"Save this insurer-issued endorsement for the same customer and vehicle (no ownership transfer)?":"Are you sure you want to save this insurer-issued endorsement?"}</p>
  <div className="mt-4 grid grid-cols-2 gap-2">
   <button ref={cancelRef} type="button" disabled={pending} onClick={onCancel} className="min-h-9 rounded-lg border border-[#CBD5E1] bg-white px-3 text-[11px] font-semibold text-[#17365D] hover:bg-slate-50 disabled:opacity-60">Cancel</button>
   <button type="button" disabled={pending} onClick={onConfirm} className="min-h-9 rounded-lg bg-[#17365D] px-3 text-[11px] font-semibold text-white hover:bg-[#23466F] disabled:opacity-60">Confirm &amp; Save</button>
  </div>
 </dialog>;
}
