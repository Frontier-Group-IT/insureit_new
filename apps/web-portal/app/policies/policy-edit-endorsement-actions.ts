"use server";

import { requirePolicyEditor } from "@/lib/policy-access-server";
import { canAccessPolicy } from "@/lib/policy-access-scope";
import { canStartPolicyEditEndorsementForRole } from "@/lib/policy-edit-endorsement-role";
import { hasEffectiveCapability } from "@/lib/effective-permissions";
import { getPartnerEmployeeIntakeReadScope } from "@/lib/partner-policy-intake-read-access";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { loadEndorsementContext } from "@/lib/policy-endorsement-server";

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const intakeNumber=/^PIR-[A-Z0-9-]{1,60}$/;

export async function resolvePolicyEditEndorsementIntake(policyId:string,reference:string):Promise<{ok:true;intakeId:string}|{ok:false;error:string}>{
  const unavailable={ok:false as const,error:"No eligible matching intake was found. Check the intake number, PDF, assignment and policy relationship."};
  if(process.env.POLICY_ENDORSEMENT_ENABLED!=="true"||typeof policyId!=="string"||!uuid.test(policyId)||typeof reference!=="string"||reference.length>64)return unavailable;
  const normalized=reference.trim().toUpperCase();
  if(!intakeNumber.test(normalized)&&!uuid.test(normalized))return {ok:false,error:"Enter a valid Policy Intake number."};
  try{
    const profile=await requirePolicyEditor(policyId);
    if(!canStartPolicyEditEndorsementForRole(profile.role)||!await hasEffectiveCapability(profile,"finalize_policy_intakes","approve"))return unavailable;
    if(!await canAccessPolicy(profile.id,profile.role,policyId,"view_policies",true))return unavailable;
    const scope=await getPartnerEmployeeIntakeReadScope({actor_kind:"employee",profile_id:profile.id});
    if(scope.mode==="none")return unavailable;
    const admin=createSupabaseAdminClient();
    let query=admin.from("policy_intake_requests").select("id").is("final_policy_id",null).in("status",["processing","ready_for_review","in_review","needs_attention"]);
    query=uuid.test(normalized)?query.eq("id",normalized.toLowerCase()):query.eq("intake_number",normalized);
    if(scope.mode==="or")query=query.or(scope.predicates);
    if(scope.mode==="submitter")query=query.eq("submitted_by_profile_id",scope.profileId);
    const {data,error}=await query.maybeSingle<{id:string}>();
    if(error||!data)return unavailable;
    // The canonical context independently checks finalizer, assignment, current
    // PDF, policy identity, vehicle relationship and financial eligibility.
    await loadEndorsementContext(policyId,data.id);
    return {ok:true,intakeId:data.id};
  }catch{return unavailable;}
}
