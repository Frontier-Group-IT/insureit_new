import {redirect} from "next/navigation";
import {requirePolicyIntakeReviewer,requirePolicyIntakeFinalizer} from "@/lib/policy-intake-server";
import {requirePolicyCreator} from "@/lib/policy-access-server";
import {createSupabaseAdminClient} from "@/lib/supabase-admin";
import {loadPolicyIntakeDuplicateMatches} from "@/lib/policy-intake-duplicate";
import type {PolicyIntakeOcrField} from "@/lib/policy-intake-ocr-service";
import {reconcileAgentAExistingPolicy} from "../../existing-policy-reconciliation-actions";

export const dynamic="force-dynamic";
const CASES=new Set(["PIR-261124-90C2DE","PIR-261121-C4AE25"]);
export default async function ExactExistingPolicyReconciliation({
 params,searchParams,
}:{params:Promise<{intakeId:string}>;searchParams:Promise<{result?:string}>}){
 const {intakeId}=await params;
 const reviewer=await requirePolicyIntakeReviewer(intakeId);
 const finalizer=await requirePolicyIntakeFinalizer(intakeId);
 const creator=await requirePolicyCreator();
 const denied=()=> <main className="mx-auto max-w-3xl p-6">
  <h1 className="text-xl font-semibold">Existing policy reconciliation unavailable</h1>
  <p className="mt-3 text-sm">The assigned reviewer or current canonical match could not be verified. No policy was changed.</p>
 </main>;
 if(reviewer.id!==finalizer.id||creator.id!==reviewer.id)return denied();
 const admin=createSupabaseAdminClient();
 const record=await admin.from("policy_intake_requests")
  .select("id,intake_number,status,assigned_to_profile_id,created_at,ocr_fields")
  .eq("id",intakeId).maybeSingle<{
    id:string;intake_number:string;status:string;assigned_to_profile_id:string|null;
    created_at:string;ocr_fields:PolicyIntakeOcrField[]|null;
  }>();
 const i=record.data;
 if(record.error||!i||!CASES.has(i.intake_number)||i.assigned_to_profile_id!==reviewer.id)
   return denied();
 const matched=await loadPolicyIntakeDuplicateMatches(admin,[i]);
 if(!matched.ok)return denied();
 const found=matched.matches.get(i.id);
 if(!found||found.kind!=="registered_policy")return denied();
 const existingPolicyId=found.policyId;
 const source=(key:string)=>i.ocr_fields?.find(f=>f.key===key)?.value??"";
 const query=await searchParams;
 async function submit(){
   "use server";
   const res=await reconcileAgentAExistingPolicy(intakeId,existingPolicyId);
   redirect("/development/ai-policy-onboarding/existing-policy-reconciliation/"
    +encodeURIComponent(intakeId)+"?result="+(res.ok?"existing_policy_linked":res.code));
 }
 return <main className="mx-auto max-w-3xl space-y-5 p-6">
  <header><h1 className="text-xl font-semibold">Existing canonical policy reconciliation</h1>
  <p className="text-sm text-slate-600">Intake {i.intake_number} · Assigned reviewer only · No new policy or premium records</p></header>
  {query.result?<p role="status" className="rounded-lg border p-3 text-sm">{query.result.replaceAll("_"," ")}</p>:null}
  <div className="grid gap-3 md:grid-cols-2">
   <section className="space-y-2 rounded-xl border p-4">
    <h2 className="font-medium">Original verified source</h2>
    <p className="text-sm">Policy: {source("policy_number")}</p>
    <p className="text-sm">Insurer: {source("insurer_name")}</p>
    <p className="text-sm">Insured: {source("insured_name")}</p>
    <p className="text-sm">Chassis: {source("vehicle_chassis_number")}</p>
    <p className="text-sm">Coverage: {source("policy_start_date")} – {source("policy_end_date")}</p>
    <p className="text-sm">Issuance: {source("policy_issuance_date")}</p>
   </section>
   <section className="space-y-2 rounded-xl border p-4">
    <h2 className="font-medium">Existing Policy Register match</h2>
    <p className="text-sm">Policy: {found.policyNumber}</p>
    <p className="text-sm">Reference: {found.policyCode??"Existing registered policy"}</p>
    <p className="text-sm">Current source, insurer, owner, chassis, issue date, coverage and policy copy are rechecked by PostgreSQL before any link.</p>
   </section>
  </div>
  <form action={submit} className="space-y-3 rounded-xl border p-4">
   <p className="text-sm text-slate-600">This action links the existing active canonical policy to the intake and records an immutable audit. It never books another policy or changes financial records.</p>
   <button type="submit" className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white">
    Verify and link existing policy
   </button>
  </form>
 </main>;
}
