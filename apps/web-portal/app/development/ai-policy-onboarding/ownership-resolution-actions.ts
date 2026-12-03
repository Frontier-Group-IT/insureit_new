"use server";
import {requirePolicyIntakeReviewer,requirePolicyIntakeFinalizer} from "@/lib/policy-intake-server";
import {createSupabaseAdminClient} from "@/lib/supabase-admin";
import {revalidatePath} from "next/cache";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{12}$/i;
export type OwnerResolutionOutcome={ok:true;state:"human_ownership_proof_required"|"verified_existing_owner"}
 | {ok:false;code:string};
/** Assigned operator reviews source/master; cannot transfer a vehicle or reopen a terminal claim. */
export async function recordAgentAOwnerReview(input:{
 intakeId:string;vehicleId:string;selectedCustomerId:string;
 action:"hold_conflict"|"verify_existing_owner";evidenceReference:string;
}):Promise<OwnerResolutionOutcome>{
 if(![input.intakeId,input.vehicleId,input.selectedCustomerId].every(v=>UUID.test(v))
   ||!["hold_conflict","verify_existing_owner"].includes(input.action)
   ||!/^\w[\w:/.-]{7,119}$/.test(input.evidenceReference))
   return {ok:false,code:"invalid_review_request"};
 const reviewer=await requirePolicyIntakeReviewer(input.intakeId);
 if(input.action==="verify_existing_owner"){
   const finalizer=await requirePolicyIntakeFinalizer(input.intakeId);
   if(finalizer.id!==reviewer.id)return {ok:false,code:"same_authenticated_actor_required"};
 }
 const admin=createSupabaseAdminClient();
 const intake=await admin.from("policy_intake_requests")
  .select("id,intake_number,assigned_to_profile_id")
  .eq("id",input.intakeId).maybeSingle<{
    id:string;intake_number:string;assigned_to_profile_id:string|null;
  }>();
 if(intake.error||!intake.data||![
  "PIR-261202-8E1C54","PIR-261127-863F68","PIR-261127-7222F7"
 ].includes(intake.data.intake_number)
 ||(intake.data.assigned_to_profile_id!==null
    &&intake.data.assigned_to_profile_id!==reviewer.id))
   return {ok:false,code:"only_assigned_reviewers_can_resolve"};
 const q=await admin.from("policy_intake_ai_processing_queue")
  .select("state,document_id,extraction_fingerprint,checks_passed,exception_codes")
  .eq("intake_id",input.intakeId)
  .maybeSingle<{state:string;document_id:string;extraction_fingerprint:string;
    checks_passed:number;exception_codes:string[]}>();
 if(q.error||!q.data||q.data.state!=="verified"
 ||q.data.checks_passed!==13||q.data.exception_codes?.length!==0
 ||!UUID.test(q.data.document_id)
 ||!/^[a-f0-9]{64}$/.test(q.data.extraction_fingerprint))
    return {ok:false,code:"verified_source_required"};
 const result=await admin.rpc("agent_a_review_existing_vehicle_owner_v1",{
  p_intake:input.intakeId,p_actor:reviewer.id,
  p_document:q.data.document_id,p_fingerprint:q.data.extraction_fingerprint,
  p_vehicle:input.vehicleId,p_selected_customer:input.selectedCustomerId,
  p_action:input.action,p_evidence_reference:input.evidenceReference,
 });
 if(result.error||!result.data||typeof result.data!=="object"
 ||(result.data as {ok?:boolean}).ok!==true)
   return {ok:false,code:"canonical_owner_proof_not_accepted"};
 revalidatePath("/development/ai-policy-onboarding");
 return {ok:true,state:(result.data as {state:string}).state==="verified_existing_owner"
 ? "verified_existing_owner":"human_ownership_proof_required"};
}
