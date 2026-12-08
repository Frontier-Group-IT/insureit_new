"use client";
import { useEffect,useRef,useState } from "react";
import { FileText,RefreshCw,Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { prepareEndorsedCopyReplacement,commitEndorsedCopyChange } from "@/app/policies/endorsement-copy-management-actions";
type State={revision:string|null;deleted:boolean;canManage:boolean};
export function EndorsedCopyActions({policyId,sourceId,label,fallback}:{policyId:string;sourceId:string;label:string;fallback:string}){
 const router=useRouter(),input=useRef<HTMLInputElement>(null);
 const [state,setState]=useState<State|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const url="/policies/active-endorsement-copy/"+encodeURIComponent(sourceId);
 async function refresh(){const res=await fetch(url+"?status=1",{cache:"no-store"});if(!res.ok)throw Error("Document status unavailable.");setState(await res.json() as State);}
 useEffect(()=>{let alive=true;fetch(url+"?status=1",{cache:"no-store"}).then(async res=>{if(res.ok&&alive)setState(await res.json() as State);}).catch(()=>{});return()=>{alive=false;};},[url]);
 async function change(file?:File){
 if(!state||busy)return;
 if(!window.confirm(file?"Replace the active copy? Previous versions are preserved.":"Delete the active copy? Historical evidence will remain preserved."))return;
 setBusy(true);setError("");
 try{
 let replacement:{path:string;file:{name:string;size:number;type:string}}|undefined;
 if(file){const meta={name:file.name,size:file.size,type:file.type};const prep=await prepareEndorsedCopyReplacement(policyId,sourceId,meta);if(!prep.ok)throw Error(prep.error);
 const res=await fetch(prep.url,{method:"PUT",headers:{"Content-Type":"application/pdf","x-upsert":"false"},body:file});if(!res.ok)throw Error("PDF upload failed.");replacement={path:prep.path,file:meta};}
 const result=await commitEndorsedCopyChange(policyId,sourceId,state.revision,file?"replace":"delete",replacement);if(!result.ok)throw Error(result.error);
 await refresh();router.refresh();
 }catch(e){setError(e instanceof Error?e.message:"Document change failed.");}finally{setBusy(false);if(input.current)input.current.value="";}
 }
 return <div className="flex flex-col gap-1"><div className="inline-flex min-h-9 overflow-hidden rounded-xl border border-[#CBD5E1] bg-white">
 {state?.deleted?<button type="button" disabled={busy||!state.canManage} onClick={()=>input.current?.click()} className="px-3 text-[10px] font-semibold text-[#17365D]">Upload {label} Copy</button>:<a href={state?url:fallback} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-3 py-2 text-[10px] font-semibold text-[#17365D]"><FileText className="h-3.5 w-3.5"/>View {label} Copy</a>}
 {state?.canManage&&!state.deleted?<button type="button" disabled={busy} aria-label={"Delete "+label+" Copy"} title={"Delete "+label+" Copy"} onClick={()=>void change()} className="border-l border-[#CBD5E1] bg-red-50 px-2.5 text-red-600 disabled:opacity-50"><Trash2 className="h-4 w-4"/></button>:null}
 {state?.canManage?<button type="button" disabled={busy} aria-label={"Replace "+label+" Copy"} title={"Replace "+label+" Copy"} onClick={()=>input.current?.click()} className="border-l border-[#CBD5E1] bg-blue-50 px-2.5 text-blue-700 disabled:opacity-50"><RefreshCw className="h-4 w-4"/></button>:null}
 <input ref={input} type="file" accept="application/pdf,.pdf" className="hidden" onChange={e=>{const file=e.target.files?.[0];if(file)void change(file);}}/>
 </div>{error?<span role="alert" className="text-[10px] text-red-700">{error}</span>:null}</div>;
}
