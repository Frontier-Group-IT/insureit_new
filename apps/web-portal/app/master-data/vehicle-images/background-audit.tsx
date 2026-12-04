"use client";
import {useRef,useState} from "react";
import {classifyVehicleAlpha} from "@/lib/vehicle-image-alpha-audit";
import type {RegisterRow} from "@/lib/vehicle-image-register";

export function VehicleBackgroundAudit({rows}:{rows:RegisterRow[]}){
 const [running,setRunning]=useState(false),[progress,setProgress]=useState(0),[affected,setAffected]=useState<string[]>([]),[review,setReview]=useState<string[]>([]),[failed,setFailed]=useState<string[]>([]),[finished,setFinished]=useState(false);
 const lock=useRef(false);
 const jobs=rows.flatMap(row=>row.mappings.map(mapping=>({mapping,name:row.make+" "+row.model.toUpperCase()})));
 async function run(){
  if(lock.current)return;lock.current=true;setRunning(true);setFinished(false);setProgress(0);setAffected([]);setReview([]);setFailed([]);
  const bad=new Set<string>(),uncertain=new Set<string>(),errors=new Set<string>();let next=0,done=0;
  async function worker(){
   for(;;){
    const job=jobs[next++];if(!job)return;
    try{
     const response=await fetch("/api/master-data/vehicle-images?id="+encodeURIComponent(job.mapping.id)+"&v="+encodeURIComponent(job.mapping.version),{cache:"no-store",credentials:"same-origin"});
     if(!response.ok||!response.headers.get("content-type")?.startsWith("image/"))throw new Error("Image unavailable");
     const bitmap=await createImageBitmap(await response.blob());
     try{
      const canvas=document.createElement("canvas");canvas.width=bitmap.width;canvas.height=bitmap.height;
      const ctx=canvas.getContext("2d",{willReadFrequently:true});if(!ctx)throw new Error("Canvas unavailable");
      ctx.drawImage(bitmap,0,0);const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      const status=classifyVehicleAlpha(pixels,canvas.width,canvas.height);
      if(status==="background")bad.add(job.name);else if(status==="review")uncertain.add(job.name);
     }finally{bitmap.close();}
    }catch{errors.add(job.name);}
    setProgress(++done);
   }
  }
  try{await Promise.all(Array.from({length:4},()=>worker()));setAffected([...bad].sort());setReview([...uncertain].filter(n=>!bad.has(n)).sort());setFailed([...errors].sort());setFinished(true);}
  finally{lock.current=false;setRunning(false);}
 }
 function download(){
  const url=URL.createObjectURL(new Blob([affected.join("\n")+"\n"],{type:"text/plain;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="vehicles-with-background.txt";a.click();URL.revokeObjectURL(url);
 }
 return <section className="space-y-2 rounded-lg border p-3">
  <div className="flex flex-wrap items-center gap-3"><button type="button" disabled={running||!jobs.length} onClick={()=>void run()} className="rounded-lg border px-3 py-2 text-sm font-semibold disabled:opacity-50">Check image backgrounds</button>
  <span role="status" className="text-xs">{running||finished?progress+" / "+jobs.length+" images checked":jobs.length+" active images available"}</span></div>
  {finished&&<div className="space-y-2"><div className="flex flex-wrap items-center gap-3"><strong>{affected.length} models with non-transparent images</strong><button type="button" disabled={!affected.length} onClick={download} className="rounded border px-2 py-1 text-xs disabled:opacity-50">Download list</button></div>
  <textarea readOnly aria-label="Models with background" value={affected.join("\n")} rows={Math.min(12,Math.max(2,affected.length))} className="w-full rounded border p-2 text-sm"/>
  {review.length>0&&<details><summary>{review.length} models with ambiguous transparency — visually review</summary><pre className="whitespace-pre-wrap text-xs">{review.join("\n")}</pre></details>}
  {failed.length>0&&<details open><summary>{failed.length} models had unreadable images — audit incomplete</summary><pre className="whitespace-pre-wrap text-xs">{failed.join("\n")}</pre></details>}
  <p className="text-xs">Pixel transparency is checked, not semantic image segmentation. Opaque images are flagged; partial backgrounds may need visual review.</p></div>}
 </section>;
}

