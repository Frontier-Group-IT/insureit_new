import Link from "next/link";
import { EndorsedCopyActions } from "@/components/endorsed-copy-actions";
import type { ReactNode } from "react";
import { FileText, History, LockKeyhole } from "lucide-react";
import type { EndorsementHistory } from "@/lib/policy-endorsement-server";

const linkClass="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-[10px] font-semibold text-[#17365D] hover:bg-[#F8FAFC]";
const root=(id:string,readOnly=false)=>`/policies/${encodeURIComponent(id)}${readOnly?"":"/edit"}`;
export function endorsementOrdinal(n:number){const mod=n%100;return n+(mod>=11&&mod<=13?"th":n%10===1?"st":n%10===2?"nd":n%10===3?"rd":"th");}
export function EndorsementVersionActions({policyId,history,selected,readOnly=false,processing=false}:{policyId:string;history:EndorsementHistory[];selected?:string;readOnly?:boolean;processing?:boolean}){
 const first=history[0],latest=history.at(-1);
 if(!first||!latest)return null;
 return <div data-endorsement-version-actions className="order-first mr-auto flex min-w-0 flex-wrap items-center gap-2">
   {!processing?<Link className={linkClass} href={`/policies/documents/${first.original_document_id}/open`} target="_blank" rel="noreferrer"><FileText className="h-3.5 w-3.5"/>View Original Copy</Link>:null}
   {history.map((h,i)=>{const label=endorsementOrdinal(i+1)+" Endorsement";const fallback=`/policies/endorsement-document/${h.id}`;return selected||readOnly||processing||h.id!==latest.id?<Link key={h.id} className={linkClass} href={fallback} target="_blank" rel="noreferrer"><FileText className="h-3.5 w-3.5"/>View {label} Copy</Link>:<EndorsedCopyActions key={h.id} policyId={policyId} sourceId={h.document_id} label={label} fallback={fallback}/>;})}
   {!processing?<Link className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl bg-[#17365D] px-5 py-2.5 text-[10px] font-bold text-white hover:bg-[#23466F]" href={selected?root(policyId,readOnly):`${root(policyId,readOnly)}?history=original`}><History className="h-3.5 w-3.5"/>{selected?"Endorsement Policy Details":"Original Policy Details"}</Link>:null}
 </div>;
}
type RecordValue=Record<string,unknown>;
function record(v:unknown):RecordValue{return v&&typeof v==="object"&&!Array.isArray(v)?v as RecordValue:{};}
function value(v:unknown):string{return v==null||v===""?"—":typeof v==="boolean"?v?"Yes":"No":typeof v==="number"||typeof v==="string"?String(v):"—";}
function date(v:unknown){const raw=value(v);return /^\d{4}-\d{2}-\d{2}$/.test(raw)?raw.split("-").reverse().join("/"):raw;}
function money(v:unknown){if(v==null||v==="")return "—";const n=Number(v);return Number.isFinite(n)?new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(n):"—";}
type Entry=[string,unknown];
function Section({number,title,fields}:{number:string;title:string;fields:Entry[]}){
 return <section className="overflow-hidden rounded-2xl border border-[#D9E2F0] bg-white shadow-sm">
 <div className="flex min-h-12 items-center gap-3 border-b bg-[#FBFCFE] px-4 py-2.5"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#17365D] text-[9px] font-bold text-white">{number}</span><h2 className="text-[13px] font-semibold text-[#17365D]">{title}</h2></div>
 <dl className="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-4">{fields.map(([label,val])=><div key={label} className="min-w-0"><dt className="mb-1.5 text-[9px] font-bold uppercase tracking-[.055em] text-[#475467]">{label}</dt><dd className="flex min-h-10 items-center break-words rounded-xl border border-[#D8DEE9] bg-[#F8FAFC] px-3 py-2 text-[11px] font-medium text-[#17203A]">{value(val)}</dd></div>)}</dl>
 </section>;
}
function SummaryRow({label,children}:{label:string;children:ReactNode}){return <div className="flex justify-between gap-3 py-3 text-[11px]"><span className="text-[#64748B]">{label}</span><span className="text-right font-semibold text-[#17365D]">{children}</span></div>;}
export function EndorsementHistoryPanel({policyId,history,selected,insurerName,readOnly=false}:{policyId:string;history:EndorsementHistory[];selected:string;insurerName?:string;readOnly?:boolean}){
 const first=history[0];const index=selected==="original"?0:history.findIndex(h=>h.id===selected);
 const version=history[index];
 if(!first||!version)return <div className="rounded-xl border bg-white p-4 text-sm">Historical version unavailable. <Link className="underline" href={root(policyId,readOnly)}>Endorsement Policy Details</Link></div>;
 // Do not fall back to current policy or master data for historical field values.
 const p=record(version.before_details.policy),c=record(version.before_details.customer),v=record(version.before_details.vehicle),premium=record(version.before_details.premium),payin=record(version.before_details.payin);
 const payouts=Array.isArray(version.before_details.payout)?version.before_details.payout:[],payout=record(payouts.at(-1));
 const nonMotor=record(version.before_details.non_motor),risk=record(nonMotor.risk_details),life=record(version.before_details.life_health),lifeCase=record(version.before_details.life_health_case);
 const business=value(p.business_line),motor=business==="Motor",lifeHealth=business==="Life"||business==="Health";
 const vehicleClass=value(v.vehicle_class_code??v.vehicle_type);
 const capacity=v.capacity??(vehicleClass==="PCP"||vehicleClass==="TWP"?v.engine_capacity_cc:vehicleClass==="PCV"?v.seating_capacity:v.gvw_kg);
 const source:Entry[]=[["Policy issuance date",date(p.issuance_date)],["Policy type",business],["Intermediary type",p.intermediary_type],["Lead source",p.lead_source],["Intermediary code",p.intermediary_code],["Relationship manager",p.rm_name]];
 const identity:Entry[]=motor?[["Registration no.",v.vehicle_no],["Insured name",c.contact_name],["Insured address",c.address],["Phone number",c.phone],["Class",vehicleClass],["Make",v.make],["Model",v.model],["Fuel type",v.fuel_type],["Year of manufacturing",v.year],["RTO state / city",[v.rto_state,v.rto_name].filter(Boolean).join(" / ")],["Capacity",capacity],["Chassis number",v.chassis_no],["Engine number",v.engine_no]]:[["Insured name",c.contact_name],["Insured address",c.address],["Phone number",c.phone],["Email",c.email],["Customer type",c.customer_type]];
 const policy:Entry[]=[["Policy product",p.policy_type],["Policy number",p.policy_no],["Insurance company",insurerName??p.insurance_company_id],[motor?"IDV":"Sum insured",p.insured_declared_value]];
 if(motor)policy.push(["OD premium",premium.od_premium],["Add-on premium",premium.add_on_premium],["TP premium",premium.tp_premium],["CPA opted",premium.cpa_opted],["CPA amount",premium.cpa_amount]);
 if(lifeHealth)policy.push(["Product name",lifeCase.product_name??p.policy_product],["Proposal number",life.proposal_number??lifeCase.proposal_number],["Proposal date",date(lifeCase.sourcing_date)],["Premium paying term",life.premium_paying_term],["Policy duration",life.policy_duration],["Payment frequency",life.payment_frequency],["Payment mode",life.payment_mode]);
 policy.push(["Policy valid from",date(p.start_date)],["Policy valid up to",date(p.end_date)]);
 if(motor&&(p.tp_valid_upto||p.cpa_valid_upto))policy.push(["TP valid up to",date(p.tp_valid_upto)],["CPA valid up to",date(p.cpa_valid_upto)]);
 if(!motor&&!lifeHealth){policy.push(["Risk category",nonMotor.category],["Product name",p.policy_product],["Risk title",nonMotor.risk_title],["Risk location",nonMotor.risk_location],["Occupancy type",nonMotor.occupancy_type],["Cargo description",risk.cargoDescription],["Transit from",nonMotor.transit_from],["Transit to",nonMotor.transit_to],["Transit mode",nonMotor.transit_mode],["Project name",risk.projectName],["Nature of business",nonMotor.nature_of_business],["Liability type",nonMotor.liability_type],["Employee count",nonMotor.employee_count],["Annual wages",nonMotor.annual_wages],["Annual turnover",nonMotor.annual_turnover],["Deductible",nonMotor.deductible],["Proposal number",nonMotor.proposal_number],["Previous insurer",nonMotor.previous_insurer],["Previous policy number",nonMotor.previous_policy_number],["Previous claims",nonMotor.previous_claims],["Add-ons",nonMotor.add_ons],["Warranties",nonMotor.warranties],["Special conditions",nonMotor.special_conditions],["Endorsements",nonMotor.endorsements],["CPM make",risk.cpmMake],["CPM model",risk.cpmModel],["CPM fuel",risk.cpmFuel],["CPM year",risk.cpmYear],["CPM capacity",risk.cpmCapacity],["CPM chassis",risk.cpmChassis],["CPM engine",risk.cpmEngine]);}
 policy.push(["Remarks",p.remarks]);
 return <div className="mx-auto max-w-[1480px] space-y-3" data-policy-historical-view>
   <div className="overflow-hidden rounded-xl border border-[#D9E2F0] bg-white"><div className="flex items-center justify-between gap-2 bg-[#17365D] px-4 py-3 text-white"><h1 className="text-[15px] font-semibold">{index===0?"Original Policy Details":endorsementOrdinal(index)+" Endorsement Detail"}</h1><span className="inline-flex items-center gap-1 text-[10px] font-semibold"><LockKeyhole className="h-3.5 w-3.5"/>View only</span></div><div className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-[10px] text-[#64748B]"><span>Preserved before endorsement {index+1} · {new Date(version.created_at).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})}</span>{history.length>1?history.map((h,i)=><Link key={h.id} href={`${root(policyId,readOnly)}?history=${i===0?"original":h.id}`} aria-current={i===index?"page":undefined} className={`rounded-lg border px-2 py-1 ${i===index?"border-[#17365D] font-bold text-[#17365D]":""}`}>{i===0?"Original":`${endorsementOrdinal(i)} Endorsement`}</Link>):null}</div></div>
   <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_300px]"><div className="space-y-3"><Section number="01" title="Policy source & ownership" fields={source}/><Section number="02" title={motor?"Insured & vehicle identification":"Insured identification"} fields={identity}/><Section number="03" title="Policy product, premium & validity" fields={policy}/></div>
    <aside className="self-start rounded-2xl border border-[#D9E2F0] bg-white shadow-sm"><div className="border-b bg-[#F8FAFC] px-4 py-3"><p className="text-[8px] font-bold uppercase text-[#64748B]">Policy status</p><h3 className="text-[13px] font-semibold text-[#17365D]">Historical summary</h3></div><div className="divide-y px-4"><SummaryRow label="Net premium">{money(premium.net_premium)}</SummaryRow><SummaryRow label="GST">{money(premium.gst_amount)}</SummaryRow><SummaryRow label="Gross premium">{money(premium.gross_premium??p.premium_amount)}</SummaryRow>{Object.keys(payin).length?<SummaryRow label="Insurer Pay-in">{money(payin.total_projected_payin)}</SummaryRow>:null}{Object.keys(payout).length?<SummaryRow label="Partner Payout">{money(payout.gross_payout??payout.partner_payout_amount)}</SummaryRow>:null}</div></aside>
   </div>
   <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#D9E2F0] bg-white px-4 py-3"><EndorsementVersionActions policyId={policyId} history={history} selected={selected} readOnly={readOnly}/>{index>0?<Link className={linkClass} href={`/policies/endorsement-document/${history[index-1].id}`} target="_blank" rel="noreferrer">View This Version Copy</Link>:null}<button type="button" disabled className="cursor-not-allowed rounded-xl bg-[#17365D] px-5 py-2.5 text-[10px] font-bold text-white opacity-40">Save Changes</button></div>
 </div>;
}
