import Link from "next/link";
import type { EndorsementHistory } from "@/lib/policy-endorsement-server";
export function EndorsementHistoryPanel({policyId,history,selected}:{policyId:string;history:EndorsementHistory[];selected?:string}){
 const first=history[0];const version=selected==="original"?first:history.find(h=>h.id===selected);
 if(!first)return null;
 return <section className="mx-auto mb-4 max-w-[1480px] rounded-xl border bg-white p-4">
 <div className="flex flex-wrap items-center gap-4"><div><h3 className="font-bold">Original Policy Copy</h3><Link className="text-green-700 underline" href={`/policies/documents/${first.original_document_id}/open`} target="_blank">{first.original_file_name}</Link></div>
 <div><h3 className="font-bold">Endorsement Policy Copy</h3>{history.map(h=><div key={h.id}><Link className="text-green-700 underline" href={`/policies/endorsement-document/${h.id}`} target="_blank">{h.file_name}</Link><Link className="ml-2 text-xs text-slate-600 underline" href={`/policies/endorsement-document/${h.id}?source=1`} target="_blank">Intake source PDF</Link></div>)}</div>
 <Link className="rounded border px-3 py-2 font-bold" href={selected?`/policies/${policyId}/edit`:`/policies/${policyId}/edit?history=original`}>{selected?"Endorsement Policy Details":"Old Policy Details"}</Link></div>
 {selected?<div className="mt-4"><h2 className="font-bold">Old Policy Details · View only</h2><div className="flex gap-2 flex-wrap">{history.map((h,i)=><Link className="underline" key={h.id} href={`/policies/${policyId}/edit?history=${h.id}`}>Version {i+1}</Link>)}</div>{version?Object.entries(version.before_details).map(([section,value])=><div key={section} className="mt-4"><h3 className="font-bold capitalize">{section}</h3><div className="grid gap-2 sm:grid-cols-3">{value&&typeof value==="object"&&!Array.isArray(value)?Object.entries(value as Record<string,unknown>).map(([key,val])=><div key={key} className="rounded border p-2"><p className="text-xs text-slate-500">{key.replaceAll("_"," ")}</p><p className="break-all text-sm">{val==null?"—":typeof val==="object"?JSON.stringify(val):String(val)}</p></div>):<p>{JSON.stringify(value)}</p>}</div></div>):<p>Version not found.</p>}</div>:null}
 </section>;
}
