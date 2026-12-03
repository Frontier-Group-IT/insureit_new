"use server";

import {requirePolicyIntakeReviewer,requirePolicyIntakeFinalizer} from "@/lib/policy-intake-server";
import {requirePolicyCreator} from "@/lib/policy-access-server";
import {createSupabaseAdminClient} from "@/lib/supabase-admin";
import {revalidatePath} from "next/cache";

// Never accept a client-selected source fingerprint, document ID or actor.
// These are read afresh from server-side current verification and assigned reviewer.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CASES=new Set(["PIR-261124-90C2DE","PIR-261121-C4AE25"]);

export type ExistingPolicyReconciliationResult =
  | {ok:true;policyId:string;alreadyReconciled:boolean}
  | {ok:false;code:string};

export async function reconcileAgentAExistingPolicy(
  intakeId:string,existingPolicyId:string,
):Promise<ExistingPolicyReconciliationResult>{
  if(!UUID.test(intakeId)||!UUID.test(existingPolicyId))
    return {ok:false,code:"invalid_identifier"};

  // Every permission check uses the actual authenticated website session.
  const reviewer=await requirePolicyIntakeReviewer(intakeId);
  const finalizer=await requirePolicyIntakeFinalizer(intakeId);
  const creator=await requirePolicyCreator();
  if(reviewer.id!==finalizer.id||creator.id!==finalizer.id)
    return {ok:false,code:"authenticated_reviewer_mismatch"};

  const admin=createSupabaseAdminClient();
  const intake=await admin.from("policy_intake_requests")
    .select("id,intake_number,processing_lane,assigned_to_profile_id")
    .eq("id",intakeId).maybeSingle<{
      id:string;intake_number:string;processing_lane:string;
      assigned_to_profile_id:string|null;
    }>();
  if(intake.error||!intake.data||!CASES.has(intake.data.intake_number)
    ||intake.data.processing_lane!=="manual"
    ||intake.data.assigned_to_profile_id!==reviewer.id)
    return {ok:false,code:"assigned_exact_case_only"};

  // Only current verified queue data may authorize the candidate SQL transaction.
  const queue=await admin.from("policy_intake_ai_processing_queue")
    .select("document_id,extraction_fingerprint,state,exception_codes")
    .eq("intake_id",intakeId).maybeSingle<{
      document_id:string;extraction_fingerprint:string;
      state:string;exception_codes:string[];
    }>();
  if(queue.error||!queue.data||queue.data.state!=="verified"
    ||queue.data.exception_codes?.length!==0
    ||!UUID.test(queue.data.document_id)
    ||!/^[a-f0-9]{64}$/.test(queue.data.extraction_fingerprint))
    return {ok:false,code:"current_verified_source_required"};

  // The RPC re-locks and checks the document, full source/canonical identity,
  // insurer, owner, coverage, policy copy, original issuance and duplicate set.
  // It does not insert a second policy or edit premium or financial records.
  const out=await admin.rpc("reconcile_agent_a_existing_policy_v1",{
    p_intake:intakeId,p_actor:reviewer.id,p_policy:existingPolicyId,
    p_document:queue.data.document_id,
    p_fingerprint:queue.data.extraction_fingerprint,
  });
  if(out.error||!out.data||typeof out.data!=="object"
    ||(out.data as {ok?:boolean}).ok!==true)
    return {ok:false,code:"canonical_reconciliation_denied"};

  revalidatePath("/development/ai-policy-onboarding");
  revalidatePath("/policy-intakes");
  return {ok:true,policyId:existingPolicyId,
    alreadyReconciled:(out.data as {alreadyReconciled?:boolean}).alreadyReconciled===true};
}
