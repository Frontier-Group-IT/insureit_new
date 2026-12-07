import { revalidatePath } from "next/cache";
import { requireCapability } from "@/lib/master-data-server";
import { canAccessPolicyCommercials } from "@/lib/policy-commercial-access";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
const roles=["accounts","admin","super_admin","it_super_user"];
async function settle(form:FormData){
 "use server";
 const profile=await requireCapability("view_accounts");
 if(!canAccessPolicyCommercials(profile)||!roles.includes(profile.role??""))throw Error("Settlement forbidden");
 const id=String(form.get("id")??""),date=String(form.get("date")??""),reference=String(form.get("reference")??"").trim();
 if(!/^[0-9a-f-]{36}$/i.test(id)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||reference.length<3||reference.length>120)throw Error("Invalid settlement details");
 const {error}=await createSupabaseAdminClient().rpc("settle_endorsement_partner_adjustment_v1",{p_id:id,p_actor:profile.id,p_date:date,p_reference:reference});
 if(error)throw Error("Settlement failed. Verify open period, reference and adjustment status.");
 revalidatePath("/accounts/partner-payables");revalidatePath("/accounts/billing");
}
type Row={id:string;policy_id:string;partner_code:string;payout_delta:number;requested_by:string;posting_date:string};
type Settlement={adjustment_id:string;amount:number;settlement_date:string;settlement_reference:string};
export async function EndorsementPartnerSettlements(){
 const profile=await requireCapability("view_accounts");
 if(!canAccessPolicyCommercials(profile))return null;
 const db=createSupabaseAdminClient();
 const {data,error}=await db.from("policy_endorsement_financial_adjustments").select("id,policy_id,partner_code,payout_delta,requested_by,posting_date").eq("status","Posted").neq("payout_delta",0).order("posting_date",{ascending:false}).limit(100).returns<Row[]>();
 if(error){if(["42P01","PGRST205"].includes(error.code)&&process.env.POLICY_ENDORSEMENT_ENABLED!=="true")return null;throw Error("Partner adjustments unavailable");}
 const rows=data??[];
 const result=rows.length?await db.from("policy_endorsement_partner_settlements").select("adjustment_id,amount,settlement_date,settlement_reference").in("adjustment_id",rows.map(r=>r.id)).returns<Settlement[]>():{data:[],error:null};
 if(result.error)throw Error("Partner adjustment settlements unavailable");
 const byId=new Map((result.data??[]).map(r=>[r.adjustment_id,r]));
 const money=(v:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR"}).format(Math.abs(v));
 return <section className="mb-4 rounded-xl border bg-white p-4"><h2 className="font-bold">Endorsement partner adjustments</h2><p className="text-xs">Record confirmed additional payments or recoveries using their actual settlement reference. Original payable allocations remain unchanged.</p>{!rows.length?<p className="mt-2 text-sm">No posted partner adjustments.</p>:null}{rows.map(r=>{const done=byId.get(r.id);return <article className="mt-3 rounded border p-3 text-sm" key={r.id}><div className="flex justify-between"><span>{r.partner_code} · <a className="underline" href={"/policies/"+r.policy_id}>Policy</a></span><strong>{done?"Settled":r.payout_delta>0?"Additional payable":"Recovery due"}</strong></div><p>{money(r.payout_delta)}</p>{done?<p>{done.settlement_date} · {done.settlement_reference}</p>:roles.includes(profile.role??"")&&r.requested_by!==profile.id?<form action={settle} className="mt-2 flex flex-wrap gap-2"><input type="hidden" name="id" value={r.id}/><input type="date" name="date" min={r.posting_date} required className="rounded border p-2"/><input name="reference" placeholder="Payment / recovery evidence reference" required minLength={3} maxLength={120} className="rounded border p-2"/><button className="rounded bg-[#17365D] px-3 text-white">Record confirmed settlement</button></form>:null}</article>})}</section>;
}
