"use server";

import { revalidatePath } from "next/cache";
import { requirePolicyEditor } from "@/lib/policy-access-server";
import { requireLifeTeamSalesCaseWrite } from "@/lib/policy-access-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { recordDailyWorkflowActivity } from "@/lib/daily-workflow-audit";

export async function rejectIssuedLifePolicy(policyId: string, caseId: string, submittedReason: string):
  Promise<{ok:true}|{ok:false;error:string}> {
  const reason=submittedReason.trim().replace(/\s+/g," ");
  if(!policyId||!caseId||!reason||reason.length>2000)
    return {ok:false,error:"A valid rejection reason (maximum 2,000 characters) is required."};
  const profile=await requirePolicyEditor(policyId);
  await requireLifeTeamSalesCaseWrite(profile,caseId);
  const admin=createSupabaseAdminClient();
  const {data:policy,error:policyError}=await admin.from("policies").select("id,business_line,status").eq("id",policyId).maybeSingle<{id:string;business_line:string;status:string}>();
  if(policyError||!policy||policy.business_line!=="Life"||policy.status==="rejected")
    return {ok:false,error:"Only an active Life policy can be rejected."};
  const {data:linked,error:linkError}=await admin.from("life_health_cases")
    .select("id,final_policy_id,business_line,status").eq("id",caseId).eq("final_policy_id",policyId)
    .maybeSingle<{id:string;final_policy_id:string|null;business_line:string;status:string}>();
  if(linkError||!linked||linked.business_line!=="Life"||linked.status!=="issued")
    return {ok:false,error:"The linked issued Life case could not be verified."};
  const {data,error}=await admin.rpc("reject_issued_life_policy",{
    p_policy_id:policyId,p_case_id:caseId,p_reason:reason,p_actor_id:profile.id,
  });
  if(error||data!==true) return {ok:false,error:"The policy or case changed, or rejection could not be completed. Refresh and retry."};
  await recordDailyWorkflowActivity(admin,{actorId:profile.id,table:"life_health_cases",recordId:caseId,action:"issued_life_policy_rejected"});
  revalidatePath("/policies");
  revalidatePath(`/policies/${policyId}`);
  revalidatePath(`/policies/${policyId}/edit`);
  revalidatePath("/policies/life-health-cases");
  revalidatePath(`/policies/life-health-cases/${caseId}`);
  return {ok:true};
}
