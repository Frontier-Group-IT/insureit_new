"use server";
import {requireCapability} from "@/lib/master-data-server";
import {requirePolicyIntakeReviewer,requirePolicyIntakeFinalizer} from "@/lib/policy-intake-server";
import {requirePolicyCreator} from "@/lib/policy-access-server";
import {createSupabaseAdminClient} from "@/lib/supabase-admin";
import {convertVerifiedAiIntake} from "@/app/development/ai-policy-onboarding/actions";
import {revalidatePath} from "next/cache";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export type AgentAOwnerResumeResult=
 | {ok:true;policyId:string}
 | {ok:false;code:string};

/**
 * Explicitly authenticated once-only completion after the separate human
 * owner review has matched the source insured to the existing vehicle master.
 * This is NOT an unattended retry of the original terminal claim.
 */
export async function resumeAgentAVerifiedOwner8E1C54(
 intakeId:string,confirmed:boolean,
):Promise<AgentAOwnerResumeResult>{
 if(!UUID.test(intakeId)||confirmed!==true)
   return{ok:false,code:"explicit_approved_resume_required"};
 const actor=await requireCapability("manage_system","approve");
 if(actor.role!=="it_super_user"&&actor.role!=="super_admin")
   return{ok:false,code:"it_reviewer_only"};
 const reviewer=await requirePolicyIntakeReviewer(intakeId);
 const finalizer=await requirePolicyIntakeFinalizer(intakeId);
 const creator=await requirePolicyCreator();
 if(reviewer.id!==actor.id||finalizer.id!==actor.id||creator.id!==actor.id)
   return{ok:false,code:"authenticated_actor_permissions_mismatch"};
 const admin=createSupabaseAdminClient();
 const i=await admin.from("policy_intake_requests")
  .select("intake_number,status,final_policy_id")
  .eq("id",intakeId).maybeSingle<{
    intake_number:string;status:string;final_policy_id:string|null;
  }>();
 if(i.error||i.data?.intake_number!=="PIR-261202-8E1C54"
    ||i.data.status!=="in_review"||i.data.final_policy_id)
   return{ok:false,code:"exact_unbooked_8e1c54_only"};
 const q=await admin.from("policy_intake_ai_processing_queue")
 .select("state,parser_id,checks_passed,exception_codes,document_id,extraction_fingerprint")
 .eq("intake_id",intakeId).maybeSingle<{
  state:string;parser_id:string;checks_passed:number;exception_codes:string[];
  document_id:string;extraction_fingerprint:string;
 }>();
 if(q.error||q.data?.state!=="verified"
   ||q.data.parser_id!=="icici_3005_n8n_native_pdf"
   ||q.data.checks_passed!==13||q.data.exception_codes?.length!==0
   ||!UUID.test(q.data.document_id)||!/^[a-f0-9]{64}$/.test(q.data.extraction_fingerprint))
   return{ok:false,code:"current_verified_source_required"};
 const claim=await admin.rpc("claim_agent_a_verified_owner_8e1c54_resume_v1",{
   p_intake:intakeId,p_operator:actor.id,p_doc:q.data.document_id,
   p_fingerprint:q.data.extraction_fingerprint,
 });
 if(claim.error||claim.data!==true)
   return{ok:false,code:"owner_resume_once_claim_denied"};
 // Once claimed there is NO catch-and-retry. Unknown outcome is terminal.
 let booked=false,policyId="";
 try{
   const converted=await convertVerifiedAiIntake(intakeId,true);
   booked=converted.ok===true&&UUID.test(converted.policyId??"");
   if(booked)policyId=converted.policyId??"";
 }catch{
   // The canonical finalizer might have committed before the HTTP response
   // failed. Finish as uncertain unless committed intake can be reconciled.
 }
 const finish=await admin.rpc("finish_agent_a_verified_owner_8e1c54_resume_v1",{
  p_intake:intakeId,p_operator:actor.id,
  p_state:booked?"booked":"uncertain",
  p_failure:booked?null:"canonical_outcome_unknown",
 });
 if(finish.error||finish.data!==true)
   return{ok:false,code:"terminal_claim_reconciliation_required"};
 if(!booked)return{ok:false,code:"canonical_outcome_unknown_do_not_retry"};
 revalidatePath("/development/ai-policy-onboarding");
 revalidatePath("/policy-intakes");
 return{ok:true,policyId};
}
