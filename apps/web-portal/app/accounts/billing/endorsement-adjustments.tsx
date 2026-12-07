import { revalidatePath } from "next/cache";
import { requireCapability } from "@/lib/master-data-server";
import { canAccessPolicyCommercials } from "@/lib/policy-commercial-access";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";

const reviewers = ["accounts","admin","super_admin","it_super_user"];
async function review(form:FormData){
 "use server";
 const profile=await requireCapability("view_accounts");
 if(!canAccessPolicyCommercials(profile)||!reviewers.includes(profile.role??""))throw Error("Adjustment review forbidden");
 const id=String(form.get("id")??"");
 const decision=String(form.get("decision")??"");
 const note=String(form.get("note")??"").trim();
 if(!/^[0-9a-f-]{36}$/i.test(id)||!["approve","reject"].includes(decision)||note.length<5||note.length>2000)throw Error("Review details invalid");
 const {error}=await createSupabaseAdminClient().rpc("review_endorsement_financial_adjustment_v1",{p_id:id,p_actor:profile.id,p_approve:decision==="approve",p_note:note});
 if(error)throw Error("Adjustment review unavailable. Reload and check the current status.");
 revalidatePath("/accounts/billing");
}
async function post(form:FormData){
 "use server";
 const profile=await requireCapability("view_accounts");
 if(!canAccessPolicyCommercials(profile)||!reviewers.includes(profile.role??""))throw Error("Adjustment posting forbidden");
 const id=String(form.get("id")??"");
 const date=String(form.get("date")??"");
 const reference=String(form.get("reference")??"").trim();
 if(!/^[0-9a-f-]{36}$/i.test(id)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||reference.length<3||reference.length>120)throw Error("Posting details invalid");
 const {error}=await createSupabaseAdminClient().rpc("post_endorsement_financial_adjustment_v1",{p_id:id,p_actor:profile.id,p_date:date,p_reference:reference});
 if(error)throw Error("Posting failed. Verify approval, open accounting period and unique document reference.");
 revalidatePath("/accounts/billing");
 revalidatePath("/accounts/receivables");
}
type Adjustment={id:string;policy_id:string;premium_delta:number;payin_delta:number;payout_delta:number;reason:string;status:string;requested_by:string;review_note:string|null;posting_reference:string|null;posting_date:string|null};
export async function EndorsementAdjustments(){
 const profile=await requireCapability("view_accounts");
 if(!canAccessPolicyCommercials(profile))return null;
 const {data,error}=await createSupabaseAdminClient().from("policy_endorsement_financial_adjustments").select("id,policy_id,premium_delta,payin_delta,payout_delta,reason,status,requested_by,review_note,posting_reference,posting_date").order("requested_at",{ascending:false}).limit(100).returns<Adjustment[]>();
 if(error){if(["42P01","PGRST205"].includes(error.code)&&process.env.POLICY_ENDORSEMENT_ENABLED!=="true")return null;throw Error("Endorsement adjustments unavailable");}
 const money=(v:number)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",signDisplay:"exceptZero"}).format(v);
 return <section className="rounded-xl border bg-white p-4"><h2 className="font-bold">Settled endorsement adjustments</h2><p className="text-xs">Review signed differences separately from historical payments. Approved adjustments must be posted separately. Posting records the insurer note and signed adjustment entries; it does not move cash.</p>{!data?.length?<p className="mt-3 text-sm">No adjustment requests.</p>:null}{data?.map(row=><article key={row.id} className="mt-3 rounded-lg border p-3 text-sm"><div className="flex justify-between"><a className="underline" href={"/policies/"+row.policy_id}>Policy {row.policy_id}</a><strong>{row.status}</strong></div><div className="mt-2 grid gap-2 sm:grid-cols-3"><span>Premium: {money(row.premium_delta)}</span><span>Pay-in: {money(row.payin_delta)}</span><span>Payout: {money(row.payout_delta)}</span></div><p className="mt-2">{row.reason}</p>{row.review_note?<p>Review: {row.review_note}</p>:null}{row.status==='Posted'?<p>Posted: {row.posting_reference} · {row.posting_date}</p>:null}{row.status==='Approved'&&reviewers.includes(profile.role??'')&&row.requested_by!==profile.id?<form action={post} className="mt-2 flex flex-wrap gap-2"><input type="hidden" name="id" value={row.id}/><input type="date" name="date" required className="rounded border p-2"/><input name="reference" required minLength={3} maxLength={120} placeholder="Note document reference" className="rounded border p-2"/><button className="rounded bg-[#17365D] px-3 text-white">Post adjustment</button></form>:null}{row.status==="Pending review"&&reviewers.includes(profile.role??"")&&row.requested_by!==profile.id?<form action={review} className="mt-2 flex flex-wrap gap-2"><input type="hidden" name="id" value={row.id}/><input name="note" required minLength={5} maxLength={2000} placeholder="Review reason" className="rounded border p-2"/><button name="decision" value="approve" className="rounded bg-[#17365D] px-3 text-white">Approve</button><button name="decision" value="reject" className="rounded border px-3">Reject</button></form>:null}</article>)}</section>;
}
