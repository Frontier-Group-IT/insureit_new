"use client";
import { FittedVehicleArtwork } from "@/components/customer-portal/fitted-vehicle-artwork";
import {useEffect,useId,useMemo,useRef,useState,useTransition} from "react";
import {useRouter} from "next/navigation";
import {AlertTriangle} from "lucide-react";
import {modelSearch} from "@/lib/vehicle-image-family";
import type {RegisterRow} from "@/lib/vehicle-image-register";
import {uploadVehicleImage} from "./image-upload-client";
const label=(row:RegisterRow)=>row.make+" "+row.model.toUpperCase();
const PAGE_SIZE=25;
function ActionIcon({kind}:{kind:"upload"|"replace"|"delete"|"image"}){
 return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{kind==="upload"?<path d="M12 16V3m-5 5 5-5 5 5M4 16v4h16v-4"/>:kind==="replace"?<path d="M20 7v5h-5M4 17v-5h5M5 8a8 8 0 0 1 14-2l1 6M4 12l1 6a8 8 0 0 0 14-2"/>:kind==="delete"?<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>:<><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 3-3 6 6"/></>}</svg>;
}
export function VehicleImageRegister({rows,editable,observed,unmatched}:{rows:RegisterRow[];editable:boolean;observed:number;unmatched:number}){
 const router=useRouter(),id=useId(),searchRoot=useRef<HTMLDivElement>(null),file=useRef<HTMLInputElement>(null),target=useRef<RegisterRow|null>(null),locked=useRef(false);
 const [query,setQuery]=useState(""),[filter,setFilter]=useState("all"),[page,setPage]=useState(1),[suggest,setSuggest]=useState(false),[index,setIndex]=useState(0),[busy,setBusy]=useState<string|null>(null),[message,setMessage]=useState(""),[error,setError]=useState(false),[refreshing,startTransition]=useTransition();
 const deleteDialog=useRef<HTMLDialogElement>(null);
 const [deleteTarget,setDeleteTarget]=useState<RegisterRow|null>(null);
 const cleanupStop=useRef(false),cleanupLock=useRef(false);
 const [cleanupReasons,setCleanupReasons]=useState<Record<string,number>>({});
 const [preview,setPreview]=useState<{row:RegisterRow;mapping:RegisterRow["mappings"][number];image:string|null;reason:string;status:"preview"|"skipped"}|null>(null);
 const [previewBusy,setPreviewBusy]=useState(false);
 const [resolveTarget,setResolveTarget]=useState<RegisterRow|null>(null);
 const [selectedImage,setSelectedImage]=useState<string>("");
 const resolveDialog=useRef<HTMLDialogElement>(null);
 const [cleanupProgress,setCleanupProgress]=useState<{done:number;total:number;cleaned:number;skipped:number}|null>(null);
 const disabled=busy!==null||refreshing||cleanupProgress!==null;
 const matching=useMemo(()=>rows.filter(r=>modelSearch(label(r),query)).sort((a,b)=>b.count-a.count||label(a).localeCompare(label(b),"en",{numeric:true,sensitivity:"base"})),[rows,query]);
 const filtered=matching.filter(r=>filter==="all"||r.status===filter);
 const suggestions=matching.slice(0,8),pages=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE)),current=Math.min(page,pages);
 const pageNumbers=[...new Set([1,current-1,current,current+1,pages])].filter(n=>n>=1&&n<=pages).sort((a,b)=>a-b);
 const counts={all:rows.length,uploaded:rows.filter(r=>r.status==="uploaded").length,pending:rows.filter(r=>r.status==="pending").length,review:rows.filter(r=>r.status==="review").length};
 useEffect(()=>{const outside=(e:PointerEvent)=>{if(!searchRoot.current?.contains(e.target as Node))setSuggest(false);};document.addEventListener("pointerdown",outside);return()=>document.removeEventListener("pointerdown",outside);},[]);
 function choose(row:RegisterRow){setQuery(label(row));setPage(1);setSuggest(false);}
 function pick(row:RegisterRow){if(locked.current||disabled)return;target.current=row;file.current?.click();}
 async function run(row:RegisterRow,task:()=>Promise<unknown>,success:string){if(locked.current||disabled)return;locked.current=true;setBusy(row.key);setMessage("");setError(false);try{await task();setMessage(success);}catch(e){setError(true);setMessage(e instanceof Error?e.message:"Action failed. Refresh and retry.");}finally{startTransition(()=>router.refresh());locked.current=false;setBusy(null);}}
 function openResolve(row:RegisterRow){if(!editable||disabled||locked.current||row.status!=="review"||!row.uploadable)return;setResolveTarget(row);setSelectedImage("");resolveDialog.current?.showModal();}
 function closeResolve(){resolveDialog.current?.close();setResolveTarget(null);setSelectedImage("");}
 function confirmResolve(){const row=resolveTarget,mapping=row?.mappings.find(m=>m.id===selectedImage);if(!row||!mapping||!editable||disabled||locked.current)return;closeResolve();void run(row,async()=>{const res=await fetch("/api/master-data/vehicle-images/resolve",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:mapping.id,version:mapping.version,manufacturerId:row.manufacturerId,model:row.model})});const payload=await res.json();if(!res.ok)throw Error(payload.error||"Unable to set default image");},"Default model image saved. Existing images preserved.");}
 function requestDelete(row:RegisterRow){if(!editable||locked.current||disabled||!row.mappings.length||deleteDialog.current?.open)return;setDeleteTarget(row);deleteDialog.current?.showModal();}
 function cancelDelete(){deleteDialog.current?.close();setDeleteTarget(null);}
 function confirmDelete(){if(!editable||!deleteTarget||locked.current||disabled)return;const row=deleteTarget;cancelDelete();void remove(row);}
 async function cleanExisting(){
  if(!editable||disabled||cleanupLock.current)return;
  const mappings=[...new Map(rows.flatMap(row=>row.mappings).map(m=>[m.id,m])).values()];
  if(!mappings.length){setMessage("No uploaded images to clean.");return;}
  cleanupLock.current=true;cleanupStop.current=false;setMessage("");setError(false);
  let done=0,cleaned=0,skipped=0;const reasons:Record<string,number>={};setCleanupReasons({});setCleanupProgress({done,total:mappings.length,cleaned,skipped});
  try{
   for(const mapping of mappings){
    if(cleanupStop.current)break;
    const response=await fetch("/api/master-data/vehicle-images/background-cleanup",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:mapping.id,version:mapping.version})});
    const payload=await response.json().catch(()=>({error:"Background cleanup returned an invalid response"})) as {status?:string;error?:string;reason?:string};
    if(!response.ok)throw Error(payload.error||"Background cleanup failed");
    if(payload.status==="cleaned")cleaned++;else {skipped++;const reason=payload.reason||"Unspecified skip";reasons[reason]=(reasons[reason]||0)+1;setCleanupReasons({...reasons});}
    done++;setCleanupProgress({done,total:mappings.length,cleaned,skipped});
   }
   setMessage(`Background cleanup: ${cleaned} cleaned, ${skipped} unchanged/skipped, ${mappings.length-done} not processed. Originals retained.`);
  }catch(e){setError(true);setMessage(e instanceof Error?e.message:"Background cleanup failed.");}
  finally{cleanupLock.current=false;setCleanupProgress(null);startTransition(()=>router.refresh());}
 }
 async function previewImage(row:RegisterRow,mapping:RegisterRow["mappings"][number]){
  if(disabled||previewBusy)return;
  setPreviewBusy(true);setMessage("");setError(false);
  try{
   const res=await fetch("/api/master-data/vehicle-images/background-cleanup",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:mapping.id,version:mapping.version,mode:"preview"})});
   const payload=await res.json() as {status?:"preview"|"skipped";image?:string;reason?:string;error?:string};
   if(!res.ok)throw Error(payload.error||"Cannot preview cleanup");
   setPreview({row,mapping,image:payload.image??null,reason:payload.reason||"No preview available",status:payload.status==="preview"?"preview":"skipped"});
  }catch(e){setError(true);setMessage(e instanceof Error?e.message:"Cannot preview cleanup");}
  finally{setPreviewBusy(false);}
 }
 async function applyPreview(){
  if(!preview||preview.status!=="preview"||!preview.image||disabled)return;
  const {row,mapping}=preview;setPreview(null);
  await run(row,async()=>{
   const res=await fetch("/api/master-data/vehicle-images/background-cleanup",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:mapping.id,version:mapping.version})});
   const payload=await res.json() as {status?:string;reason?:string;error?:string};
   if(!res.ok)throw Error(payload.error||"Cleanup could not be applied");
   if(payload.status!=="cleaned")throw Error(payload.reason||"Cleanup was not applied");
  },"Background removed. Original image preserved.");
 }
 async function remove(row:RegisterRow){
 await run(row,async()=>{for(const mapping of row.mappings){const res=await fetch("/api/master-data/vehicle-images",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:mapping.id,version:mapping.version})});if(!res.ok)throw new Error("Deletion could not be completed for every mapping. Register refreshed; review remaining images.");}},"Image removed.");}
 return <div className="space-y-4">
 <dialog ref={resolveDialog} aria-labelledby={id+"-resolve-title"} onCancel={e=>{e.preventDefault();closeResolve();}} className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[min(720px,calc(100vw-2rem))] overflow-auto rounded-2xl border bg-white p-5 text-slate-800 shadow-2xl backdrop:bg-slate-900/50">
  <h2 id={id+"-resolve-title"} className="text-lg font-bold">Resolve image — {resolveTarget?label(resolveTarget):""}</h2>
  <p className="mt-1 text-sm text-slate-600">Choose one existing image as the default for this model. All original mappings will be preserved.</p>
  <div role="group" aria-label="Existing model images" className="mt-4 grid gap-3 sm:grid-cols-2">{resolveTarget?.mappings.map(m=><label key={m.id} className={"cursor-pointer rounded-xl border p-3 "+(selectedImage===m.id?"border-indigo-600 ring-2 ring-indigo-200":"border-slate-200")}><img src={"/api/master-data/vehicle-images?id="+encodeURIComponent(m.id)+"&v="+encodeURIComponent(m.version)} alt={m.model_key} className="h-32 w-full object-contain"/><span className="mt-2 flex items-start gap-2 text-sm"><input type="radio" name={id+"-default"} checked={selectedImage===m.id} onChange={()=>setSelectedImage(m.id)}/><span>{m.model_key}{m.variant_key?" · "+m.variant_key:""}{m.model_year?" · "+m.model_year:""}</span></span></label>)}</div>
  <div className="mt-4 flex justify-end gap-2"><button type="button" autoFocus onClick={closeResolve} className="rounded-lg border px-4 py-2 text-sm">Cancel</button><button type="button" disabled={!selectedImage||disabled||!editable} onClick={confirmResolve} className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Set as default image</button></div>
 </dialog>
 {preview&&<dialog open aria-label={"Background cleanup preview for "+label(preview.row)} className="fixed inset-0 z-[90] m-auto max-h-[calc(100dvh-2rem)] w-[min(670px,calc(100vw-2rem))] overflow-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
  <div className="mb-3 flex items-center justify-between gap-3"><h2 className="font-bold">Background cleanup preview — {label(preview.row)}</h2><button type="button" className="rounded border px-3 py-1 text-sm" onClick={()=>setPreview(null)}>Close</button></div>
  <div className="grid gap-3 sm:grid-cols-2">
   <div className="rounded-lg border p-2"><p className="mb-2 text-xs font-bold">Original</p><img className="h-48 w-full object-contain" src={"/api/master-data/vehicle-images?id="+encodeURIComponent(preview.mapping.id)+"&v="+encodeURIComponent(preview.mapping.version)} alt="Original vehicle image"/></div>
   <div className="rounded-lg border p-2"><p className="mb-2 text-xs font-bold">Proposed transparent artwork</p><div className="rounded bg-[repeating-conic-gradient(#e5e7eb_0%_25%,white_0%_50%)] bg-[length:16px_16px]">{preview.image?<img src={preview.image} className="h-48 w-full object-contain" alt="Background cleanup result"/>:<p className="p-4 text-sm">No safe transparent result</p>}</div></div>
  </div>
  <p className="mt-3 text-xs text-slate-600">{preview.reason}. Existing mapping is unchanged until you apply.</p>
  <div className="mt-4 flex justify-end gap-2"><button type="button" className="rounded border px-4 py-2 text-sm" onClick={()=>setPreview(null)}>Cancel</button><button type="button" disabled={!editable||preview.status!=="preview"||!preview.image||disabled} className="rounded bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40" onClick={()=>void applyPreview()}>Apply cleaned image</button></div>
 </dialog>}
 <dialog ref={deleteDialog} role="alertdialog" aria-modal="true" aria-labelledby={id+"-delete-title"} aria-describedby={id+"-delete-description"} onCancel={e=>{e.preventDefault();cancelDelete();}} className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[350px] max-w-[calc(100vw-2rem)] overflow-auto rounded-[18px] border-0 bg-white p-0 text-center shadow-[0_16px_56px_rgba(15,23,42,.22)] backdrop:bg-[#101827]/50">
  <div className="flex flex-col items-center px-[18px] pb-4 pt-[17px]">
   <span className="grid h-14 w-14 place-items-center rounded-full bg-[#F7F4EB] text-[#A67620]"><AlertTriangle className="h-6 w-6" aria-hidden="true"/></span>
   <h2 id={id+"-delete-title"} className="mt-3 text-[16px] font-bold text-[#17191E]">Delete vehicle image?</h2>
   <p className="mt-2 break-words text-[13px] font-semibold text-[#303747]">{deleteTarget?label(deleteTarget):""}</p>
   <p id={id+"-delete-description"} className="mt-1 text-[13px] leading-[18px] text-[#606777]">Only image mappings will be removed. Vehicle and policy records will remain unchanged.</p>
   <div className="mt-4 grid w-full grid-cols-2 gap-2 border-t border-[#E4E4E7] pt-3">
    <button type="button" autoFocus onClick={cancelDelete} className="h-[42px] rounded-[10px] border border-[#DCE1E8] bg-white px-3 text-[12px] font-bold text-[#303747] hover:bg-[#F5F6F8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4130AE]">Cancel</button>
    <button type="button" disabled={disabled||!deleteTarget||!editable} onClick={confirmDelete} className="h-[42px] rounded-[10px] bg-[#4130AE] px-3 text-[12px] font-bold text-white hover:bg-[#362697] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4130AE]">Delete</button>
   </div>
  </div>
 </dialog>
 <div className="flex flex-wrap items-center justify-start gap-x-3 gap-y-2" data-testid="vehicle-image-register-header"><h2 className="shrink-0 whitespace-nowrap text-base font-bold">Vehicle Image Register</h2>
 <div ref={searchRoot} className="relative w-full min-w-0 sm:w-60 sm:shrink-0" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setSuggest(false);}}>
 <input role="combobox" aria-label="Search vehicle image register" aria-autocomplete="list" aria-expanded={suggest&&!!query&&suggestions.length>0} aria-controls={id} aria-activedescendant={suggest&&query&&suggestions[index]?id+"-"+index:undefined} className="w-full rounded-lg border bg-white px-3 py-1.5 pr-9 text-sm text-slate-800" placeholder="Search make or model..." value={query} onFocus={()=>setSuggest(true)} onChange={e=>{setQuery(e.target.value);setPage(1);setIndex(0);setSuggest(true);}} onKeyDown={e=>{if(e.key==="Escape")setSuggest(false);else if(e.key==="ArrowDown"){e.preventDefault();setSuggest(true);setIndex(i=>Math.min(i+1,Math.max(0,suggestions.length-1)));}else if(e.key==="ArrowUp"){e.preventDefault();setIndex(i=>Math.max(0,i-1));}else if(e.key==="Enter"&&suggest&&suggestions[index]){e.preventDefault();choose(suggestions[index]);}}}/>
 {query&&<button type="button" aria-label="Clear search" className="absolute right-2 top-2 px-1" onClick={()=>{setQuery("");setPage(1);setSuggest(false);}}>×</button>}
 {suggest&&query&&suggestions.length>0&&<div role="listbox" id={id} className="absolute left-0 top-full z-50 mt-1 w-full rounded-lg border border-slate-200 bg-white p-1 text-slate-800 shadow-xl">{suggestions.map((row,i)=><button key={row.key} type="button" role="option" aria-selected={i===index} id={id+"-"+i} onMouseDown={e=>e.preventDefault()} onClick={()=>choose(row)} className={"block w-full rounded px-2 py-2 text-left text-sm "+(i===index?"bg-indigo-50":"hover:bg-slate-50")}>{label(row)}</button>)}</div>}
 </div>
 <div className="flex flex-wrap items-center justify-start gap-2" aria-label="Image status filters">{(["all","uploaded","pending","review"] as const).map(f=><button type="button" key={f} aria-pressed={filter===f} onClick={()=>{setFilter(f);setPage(1);}} className={"whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-sm "+(filter===f?"bg-[#6759ff] text-white":"")}>{f==="all"?"All models":f==="review"?"Needs review":f[0].toUpperCase()+f.slice(1)} ({counts[f]})</button>)}</div></div>
 <div className="flex flex-wrap items-center gap-2">
  {editable&&<button type="button" disabled={disabled} onClick={()=>void cleanExisting()} className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800 disabled:opacity-50">Clean uploaded white backgrounds</button>}
  {cleanupProgress&&<><span role="status" className="text-xs text-slate-600">Processing {cleanupProgress.done}/{cleanupProgress.total} · Cleaned {cleanupProgress.cleaned} · Skipped {cleanupProgress.skipped}</span><button type="button" onClick={()=>{cleanupStop.current=true;}} className="rounded border px-2 py-1 text-xs">Stop after current image</button></>}
  <span className="text-xs text-slate-500">Only verified neutral studio backgrounds are processed. Preview individual images first; others are preserved.</span>
 </div>
 {Object.keys(cleanupReasons).length>0&&<div className="rounded-lg border border-slate-200 bg-white p-3 text-xs"><strong>Why images were skipped</strong><div className="mt-2 flex flex-wrap gap-2">{Object.entries(cleanupReasons).sort((a,b)=>b[1]-a[1]).map(([reason,count])=><span key={reason} className="rounded bg-slate-100 px-2 py-1">{reason}: {count}</span>)}</div></div>}
 <p className="text-xs text-slate-500">Observed models: {observed} · Unmatched vehicle records: {unmatched}</p>
 {message&&<p role={error?"alert":"status"} className={error?"text-red-700":"text-emerald-700"}>{message}</p>}
 <input ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/avif" hidden onChange={e=>{const chosen=e.target.files?.[0],row=target.current;e.target.value="";target.current=null;if(chosen&&row)void run(row,()=>uploadVehicleImage(chosen,row.manufacturerId,row.model,row.mappings.length>0),"Image saved.");}}/>
 <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr className="border-b"><th className="px-3 py-2">Preview</th><th className="px-3 py-2">Make &amp; Model</th><th className="px-3 py-2 whitespace-nowrap">Vehicle Count ↓</th><th className="px-3 py-2">Status</th>{editable&&<th className="px-3 py-2">Action</th>}</tr></thead><tbody>
 {filtered.slice((current-1)*PAGE_SIZE,current*PAGE_SIZE).map(row=><tr key={row.key} className="border-b"><td className="px-3 py-2">{row.preview?<FittedVehicleArtwork src={"/api/master-data/vehicle-images?id="+encodeURIComponent(row.preview.id)+"&v="+encodeURIComponent(row.preview.version)} alt={label(row)} className="h-12 w-20 rounded object-contain bg-white"/>:<span className="flex h-12 w-20 items-center justify-center rounded bg-slate-100 text-slate-400"><ActionIcon kind="image"/></span>}</td><td className="px-3 py-2">{label(row)}{!row.uploadable&&<small className="block">Legacy mapping</small>}</td><td className="px-3 py-2 tabular-nums font-semibold">{row.count.toLocaleString("en-IN")}</td><td className="px-3 py-2"><span className={row.status==="uploaded"?"text-emerald-700":"text-amber-700"}>{row.status==="uploaded"?"Uploaded":row.status==="review"?"Needs review":"Pending"}</span>{row.status==="review"&&<small className="block max-w-[180px] text-xs text-slate-500">{row.reviewReason}</small>}</td>{editable&&<td className="px-3 py-2"><div className="flex items-center gap-2">{row.status==="review"&&row.uploadable&&<button type="button" disabled={disabled} onClick={()=>openResolve(row)} className="rounded border border-indigo-300 px-2 py-1 text-xs font-semibold text-indigo-700">Resolve image</button>}{row.mappings.length>0&&editable&&<button type="button" title="Preview background cleanup" aria-label={"Preview cleanup for "+label(row)} disabled={disabled||previewBusy} className="rounded border px-2 py-1 text-xs font-semibold text-indigo-700 disabled:opacity-40" onClick={()=>void previewImage(row,row.preview??row.mappings[0])}>Preview cleanup</button>}<button type="button" title={row.mappings.length?"Replace image":"Upload image"} aria-label={(row.mappings.length?"Replace ":"Upload ")+label(row)} disabled={disabled||!row.uploadable} className="rounded border p-2 text-indigo-600 disabled:opacity-40" onClick={()=>pick(row)}><ActionIcon kind={row.mappings.length?"replace":"upload"}/></button><button type="button" title="Delete image" aria-label={"Delete image for "+label(row)} disabled={disabled||!row.mappings.length} className="rounded border p-2 text-red-600 disabled:opacity-40" onClick={()=>requestDelete(row)}><ActionIcon kind="delete"/></button>{busy===row.key&&<span role="status">Saving…</span>}</div></td>}</tr>)}
 {!filtered.length&&<tr><td colSpan={editable?5:4} className="p-6 text-center">No matching models found.</td></tr>}
 </tbody></table></div>
 <div className="flex flex-wrap items-center justify-between gap-3 text-sm"><span>Showing {filtered.length?(current-1)*PAGE_SIZE+1:0}–{Math.min(current*PAGE_SIZE,filtered.length)} of {filtered.length}</span><nav aria-label="Vehicle register pagination" className="flex flex-wrap items-center gap-2"><button type="button" aria-label="Previous page" disabled={current===1} onClick={()=>setPage(current-1)} className="rounded border px-2 py-1 disabled:opacity-40">‹</button>{pageNumbers.map((n,i)=><span key={n} className="flex items-center gap-2">{i>0&&n-pageNumbers[i-1]>1&&<span aria-hidden="true">…</span>}<button type="button" aria-label={"Page "+n} aria-current={current===n?"page":undefined} onClick={()=>setPage(n)} className={"min-w-8 rounded border px-2 py-1 "+(current===n?"bg-[#6759ff] text-white":"")}>{n}</button></span>)}<button type="button" aria-label="Next page" disabled={current===pages} onClick={()=>setPage(current+1)} className="rounded border px-2 py-1 disabled:opacity-40">›</button></nav></div>
 </div>;
}
