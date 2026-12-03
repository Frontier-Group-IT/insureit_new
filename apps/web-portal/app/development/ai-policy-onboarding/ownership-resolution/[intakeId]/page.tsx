import {redirect} from "next/navigation";
import {requirePolicyIntakeReviewer} from "@/lib/policy-intake-server";
import {createSupabaseAdminClient} from "@/lib/supabase-admin";
import {recordAgentAOwnerReview} from "../../ownership-resolution-actions";
import {resumeAgentAVerifiedOwner8E1C54} from "../../../ownership-resume-actions";

export const dynamic="force-dynamic";
type Dossier={
 intakeNumber:string;sourceInsuredName:string;sourceChassis:string;
 registeredOwnerName:string|null;registeredOwnerCustomerId:string|null;
 vehicleId:string;sourceAndMasterOwnerMatch:boolean;
};
export default async function AgentAOwnerResolutionPage({
 params,searchParams,
}:{params:Promise<{intakeId:string}>;searchParams:Promise<{result?:string}>}){
 const {intakeId}=await params;
 const viewer=await requirePolicyIntakeReviewer(intakeId);
 const db=createSupabaseAdminClient();
 const result=await db.rpc("agent_a_owner_resolution_dossier_v1",{
   p_intake:intakeId,p_actor:viewer.id,
 });
 if(result.error||!result.data||typeof result.data!=="object")
   return <main className="mx-auto max-w-3xl p-6"><h1 className="text-xl font-semibold">Ownership review unavailable</h1>
   <p className="mt-3 text-sm">Current source or reviewer authorization was not verified. No policy or vehicle was changed.</p></main>;
 const d=result.data as Dossier;
 const proof=d.intakeNumber==="PIR-261202-8E1C54"
  ?await db.from("policy_intake_ai_verified_owner_resolutions")
   .select("event_id").eq("intake_id",intakeId).maybeSingle<{event_id:string}>()
  :null;
 const resumeReady=d.sourceAndMasterOwnerMatch&&Boolean(proof?.data?.event_id);
 const query=await searchParams;
 async function submit(form:FormData){
   "use server";
   const kind=form.get("resolutionAction");
   const resolutionAction=kind==="verify_existing_owner"?"verify_existing_owner":"hold_conflict";
   const outcome=await recordAgentAOwnerReview({
     intakeId,vehicleId:d.vehicleId,selectedCustomerId:d.registeredOwnerCustomerId??"",
     action:resolutionAction,evidenceReference:String(form.get("evidenceReference")??""),
   });
   redirect("/development/ai-policy-onboarding/ownership-resolution/"
     +encodeURIComponent(intakeId)+"?result="+(outcome.ok?outcome.state:outcome.code));
 }
 async function resume(){
   "use server";
   const result=await resumeAgentAVerifiedOwner8E1C54(intakeId,true);
   redirect("/development/ai-policy-onboarding/ownership-resolution/"
     +encodeURIComponent(intakeId)+"?result="+(result.ok?"canonical_policy_booked":result.code));
 }
 return <main className="mx-auto max-w-3xl space-y-5 p-6">
  <header><h1 className="text-xl font-semibold">Verified vehicle ownership review</h1>
   <p className="text-sm text-slate-600">Intake {d.intakeNumber} · Reviewer-only · No automatic ownership transfer</p>
  </header>
  {query.result?<p role="status" className="rounded-lg border p-3 text-sm">{query.result.replaceAll("_"," ")}</p>:null}
  <section className="grid gap-3 md:grid-cols-2">
   <div className="rounded-xl border p-4"><h2 className="font-medium">Verified source PDF</h2>
    <dl className="mt-3 space-y-2 text-sm"><dt>Insured</dt><dd className="font-medium">{d.sourceInsuredName}</dd>
     <dt>Chassis (normalized)</dt><dd>{d.sourceChassis}</dd></dl>
   </div>
   <div className="rounded-xl border p-4"><h2 className="font-medium">Existing vehicle master</h2>
    <dl className="mt-3 space-y-2 text-sm"><dt>Registered owner</dt>
     <dd className="font-medium">{d.registeredOwnerName??"Unknown"}</dd>
     <dt>Evidence status</dt><dd>{d.sourceAndMasterOwnerMatch?"Owner name matches":"Ownership mismatch — hold for proof"}</dd></dl>
   </div>
  </section>
  <form action={submit} className="space-y-4 rounded-xl border p-4">
   <label htmlFor="evidenceReference" className="block text-sm font-medium">Auditable internal evidence reference</label>
   <input id="evidenceReference" name="evidenceReference" required minLength={8} maxLength={120}
    pattern="[A-Za-z0-9][A-Za-z0-9_:/.-]{7,119}" autoComplete="off"
    className="w-full rounded-lg border px-3 py-2" placeholder="CASE-REVIEW-REFERENCE-0001"/>
   <p className="text-xs text-slate-600">Enter a reference, not customer ID documents or policy PDF content. The original terminal booking attempt stays unchanged.</p>
   <div className="flex flex-wrap gap-3">
    <button type="submit" name="resolutionAction" value="hold_conflict"
     className="rounded-lg border px-4 py-2 text-sm font-semibold">Record hold for ownership proof</button>
    <button type="submit" name="resolutionAction" value="verify_existing_owner"
     disabled={!d.sourceAndMasterOwnerMatch||!d.registeredOwnerCustomerId}
     className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
     Verify matching existing owner
    </button>
   </div>
   {!d.sourceAndMasterOwnerMatch?<p className="text-sm text-amber-700">
    Proof-backed correction through the existing authorized vehicle-master process is required before verification can continue.
   </p>:null}
  </form>
  {d.intakeNumber==="PIR-261202-8E1C54"
    ?<section className="rounded-xl border p-4">
      <h2 className="font-medium">Authorized once-only canonical resume</h2>
      <p className="my-2 text-sm">This becomes available only after a human has verified the corrected existing owner and the evidence has been recorded. The original failed booking attempt cannot be retried.</p>
      <form action={resume}>
       <button type="submit" disabled={!resumeReady}
        className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
         Resume canonical onboarding once
       </button>
      </form>
    </section>:null}
 </main>;
}
