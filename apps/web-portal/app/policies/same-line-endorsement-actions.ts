"use server";
import { revalidatePath } from "next/cache";
import { requirePolicyEditor } from "@/lib/policy-access-server";
import { canStartPolicyEditEndorsementForRole } from "@/lib/policy-edit-endorsement-role";
import { loadEndorsementContext } from "@/lib/policy-endorsement-server";
import { canAccessPolicyCommercials } from "@/lib/policy-commercial-access";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
export type SameLineEndorsementInput={intakeId:string;documentId:string;revision:string;customerRevision:string;policyNumber:string;name:string;address:string;phone:string;remarks:string;details:Record<string,string>;confirmed:boolean;adjustment?:{premiumDelta:string;payinDelta:string;payoutDelta:string;reason:string}|null};
export async function saveSameLineEndorsement(policyId:string,input:SameLineEndorsementInput):Promise<{ok:true}|{ok:false;error:string}>{
 const profile=await requirePolicyEditor(policyId);
 if(!canStartPolicyEditEndorsementForRole(profile.role))return {ok:false,error:"Endorsement access denied."};
 if(!input?.confirmed||typeof input.policyNumber!=="string"||!input.policyNumber.trim()||input.policyNumber.length>250||typeof input.name!=="string"||!input.name.trim()||input.name.length>250||typeof input.address!=="string"||input.address.length>2000||typeof input.remarks!=="string"||input.remarks.length>2000||typeof input.phone!=="string"||!/^([0-9]{10})?$/.test(input.phone))return {ok:false,error:"Review insured details, policy number and confirmation."};
 try{
 const ctx=await loadEndorsementContext(policyId,input.intakeId);
 if(!["Non Motor","Life","Health"].includes(ctx.sourceBusinessLine)||ctx.documentId!==input.documentId||ctx.revision!==input.revision||ctx.customerRevision!==input.customerRevision)return {ok:false,error:"Policy or PDF changed. Reload before saving."};
 const admin=createSupabaseAdminClient();
 const {data,error}=await admin.rpc("save_policy_endorsement_v1",{p_policy_id:policyId,p_intake_id:ctx.intakeId,p_document_id:ctx.documentId,p_expected_revision:ctx.revision,p_requester:profile.id,p_approval_id:null,p_payload:{policy:{businessLine:ctx.sourceBusinessLine,policyNumber:input.policyNumber.trim().toUpperCase(),remarks:input.remarks},endorsement:{customerRevision:ctx.customerRevision,vehicleRevision:ctx.vehicleRevision,confirmed:true,financialAuthorized:canAccessPolicyCommercials(profile,profile.role==="operations_head_life"),master:{name:input.name.trim(),address:input.address,registration:"",chassis:"",engine:"",...(input.phone?{phone:input.phone}:{})},sameLine:input.details,adjustment:input.adjustment??null}}});
 if(error||!data?.ok){const messages:Record<string,string>={ENDORSEMENT_RELATIONSHIP_UNVERIFIED:"The intake must match the original policy number and business line.",ENDORSEMENT_NUMBER_ALREADY_USED:"This policy number belongs to another policy.",ENDORSEMENT_MASTER_CHANGED:"Policy details changed. Reload before saving.",ENDORSEMENT_ORIGINAL_COPY_REQUIRED:"The original policy PDF is missing.",ENDORSEMENT_AI_RECONCILIATION_REQUIRED:"Resolve the active AI processing state first.",ENDORSEMENT_ADJUSTMENT_UNSETTLED:"Unsettled premium changes require separate commercial review.",ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED:"Financial adjustment requires authorized review.",ENDORSEMENT_ADJUSTMENT_INVALID:"Enter valid signed financial differences.",ENDORSEMENT_ADJUSTMENT_REASON_REQUIRED:"Enter an adjustment reason."};return {ok:false,error:messages[error?.message??""]??"Endorsement could not be saved. Verify the intake and migration status before retrying."};}
 revalidatePath("/policies");revalidatePath(`/policies/${policyId}/edit`);revalidatePath(`/policies/${policyId}`);revalidatePath("/policy-intakes");revalidatePath(`/policy-intakes/${ctx.intakeId}`);
 return {ok:true};
 }catch{return {ok:false,error:"Unable to confirm the endorsement. Reload and check policy history before retrying."};}
}
