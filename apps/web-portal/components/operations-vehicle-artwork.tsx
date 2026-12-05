"use client";
import {useEffect,useRef,useState} from "react";
import {Bike,CarFront,Truck,Bus} from "lucide-react";
import { FittedVehicleArtwork } from "@/components/customer-portal/fitted-vehicle-artwork";
import { customerExchangeVehicleArt } from "@/lib/customer-exchange-vehicle-art";
type Entry={url:string|null;expires:number};
const cache=new Map<string,Entry>();
const pending=new Map<string,Set<(url:string|null)=>void>>();
let timer:ReturnType<typeof setTimeout>|undefined;
function schedule(){
 if(timer!==undefined)return;
 timer=setTimeout(()=>{timer=undefined;void flush();},30);
}
async function flush(){
 const available=[...pending.keys()].filter(id=>!inFlight.has(id));
 const prefix=available[0]?.split(":")[0];
 const batch=available.filter(id=>id.startsWith(prefix+":")).slice(0,20);
 if(!batch.length)return;
 for(const id of batch)inFlight.add(id);
 try{
  const res=await fetch(prefix==="external-policy"?"/api/policies/external/artwork":prefix==="policy"?"/api/policies/artwork":"/api/vehicles/artwork",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(batch.map(key=>key.slice(key.indexOf(":")+1))),cache:"no-store"});
  const data=res.ok?await res.json() as Record<string,string>:null;
  for(const id of batch){
   const recordId=id.slice(id.indexOf(":")+1);
   const url=typeof data?.[recordId]==="string"?data[recordId]:null;
   if(data)cache.set(id,{url,expires:Date.now()+(url?240000:30000)});
   for(const cb of pending.get(id)??[])cb(url);
  }
 }catch{
  for(const id of batch)for(const cb of pending.get(id)??[])cb(null);
 }finally{
  for(const id of batch){pending.delete(id);inFlight.delete(id);}
  if([...pending.keys()].some(id=>!inFlight.has(id)))schedule();
  if(cache.size>2000){for(const id of cache.keys()){cache.delete(id);if(cache.size<=1500)break;}}
 }
}
const inFlight=new Set<string>();
function subscribe(id:string,cb:(url:string|null)=>void){
 const entry=cache.get(id);
 if(entry&&entry.expires>Date.now()){cb(entry.url);return ()=>{};}
 const set=pending.get(id)??new Set();set.add(cb);pending.set(id,set);schedule();
 return ()=>{set.delete(cb);if(!set.size&&!inFlight.has(id))pending.delete(id);};
}
export function OperationsVehicleArtwork({id,type,scope="vehicle",categoryPlaceholder=false}:{id:string;type:string|null;scope?:"vehicle"|"policy"|"external-policy";categoryPlaceholder?:boolean}){
 const key=scope+":"+id;
 const ref=useRef<HTMLSpanElement>(null);
 const [image,setImage]=useState<{id:string;url:string|null}|null>(null);
 useEffect(()=>{
  let unsubscribe:(()=>void)|undefined;
  let observer:IntersectionObserver|undefined;
  const node=ref.current;
  if(!node)return;
  const load=()=>{if(unsubscribe)return;unsubscribe=subscribe(key,url=>setImage({id:key,url}));observer?.disconnect();};
  if(typeof IntersectionObserver==="undefined")load();
  else{observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))load();},{rootMargin:"120px"});observer.observe(node);}
  return ()=>{observer?.disconnect();unsubscribe?.();};
 },[key]);
 const url=image?.id===key?image.url:null;
 const kind=(type??"").toUpperCase();
 const placeholder=categoryPlaceholder?(/\bTRACTOR\b/.test(kind)?"/assets/exchange-vehicles/tractor-placeholder.svg":customerExchangeVehicleArt(type)):null;
 const Icon=/TWP|2W|TWO|SCOOTER|MOTORCYCLE/.test(kind)?Bike:/BUS|PCV/.test(kind)?Bus:/GCV|TRUCK|COMMERCIAL|TRACTOR|MISC/.test(kind)?Truck:CarFront;
 return <span ref={ref} aria-hidden="true" className="inline-flex h-10 w-16 shrink-0 items-center justify-center overflow-hidden rounded-md bg-transparent text-slate-400">
  {url?<FittedVehicleArtwork src={url} alt="" className="h-full w-full object-contain" onError={()=>{cache.delete(key);setImage({id:key,url:null});}}/>:placeholder?<img src={placeholder} alt="" title="Category placeholder — model artwork unavailable" className="h-full w-full object-contain" loading="lazy" decoding="async" />:<Icon className="h-5 w-5" />}
 </span>;
}
