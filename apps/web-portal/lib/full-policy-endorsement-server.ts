import "server-only";
import { confirmAutomaticAdjustment,AUTOMATIC_ENDORSEMENT_REASON,type AutomaticAdjustmentRequest } from "@/lib/automatic-endorsement-adjustment";
import { revalidatePath } from "next/cache";
import { loadEndorsementContext } from "@/lib/policy-endorsement-server";
import { requirePolicyEditor } from "@/lib/policy-access-server";
import { canStartPolicyEditEndorsementForRole } from "@/lib/policy-edit-endorsement-role";
import { canAccessPolicyCommercials } from "@/lib/policy-commercial-access";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
export type FullEndorsementReference={intakeId:string;documentId:string;revision:string;customerRevision:string;confirmed:boolean;automaticAdjustment?:AutomaticAdjustmentRequest|null;uploadedCopy?:{storagePath:string;fileName:string}|null;adjustment?:{premiumDelta:string;payinDelta:string;payoutDelta:string;reason:string}|null};
type Patch={policy:Record<string,unknown>;details?:Record<string,unknown>;case?:Record<string,unknown>;premium:Record<string,unknown>;payin?:Record<string,unknown>;payout?:Record<string,unknown>};
export async function saveFullPolicyEndorsement(policyId:string,reference:FullEndorsementReference,line:"Non Motor"|"Life"|"Health",master:{name:string;address:string;phone:string;email:string},patch:Patch,approvalId?:string|null):Promise<{ok:true;policyId:string;policyCode:string}|{ok:false;error:string}>{
 const profile=await requirePolicyEditor(policyId);
 if(!canStartPolicyEditEndorsementForRole(profile.role)||reference?.confirmed!==true)return {ok:false,error:"Endorsement confirmation or access is missing."};
 if(!master.name.trim()||master.name.length>250||master.address.length>2000||!/^([0-9]{10})?$/.test(master.phone)||master.email.length>250||(master.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(master.email)))return {ok:false,error:"Review the insured name, address, mobile number and email."};
 try{
 const ctx=await loadEndorsementContext(policyId,reference.intakeId);
 if(ctx.sourceBusinessLine!==line||ctx.intakePolicyType!==({ "Non Motor":"non_motor",Life:"life",Health:"health"}[line])||ctx.documentId!==reference.documentId||ctx.revision!==reference.revision||ctx.customerRevision!==reference.customerRevision)return {ok:false,error:"Policy, intake or PDF has changed. Reload before saving."};
 if(ctx.manualVerification&&reference.uploadedCopy)return {ok:false,error:"Use the manually verified intake PDF. Replace the intake document and verify it again if needed."};
 const admin=createSupabaseAdminClient();
 const allowed=canAccessPolicyCommercials(profile,profile.role==="operations_head_life");
 const directEndorsement=ctx.intakeId==="direct";
 if(directEndorsement&&!reference.uploadedCopy)return {ok:false,error:"Upload the insurer-issued endorsement PDF before saving."};
 let verifiedCopy:{storagePath:string;fileName:string;size:number}|null=null;
 if(reference.uploadedCopy){const copy=reference.uploadedCopy;const prefix=`endorsement-staging/${policyId}/${ctx.intakeId}/${profile.id}/`;if(!copy.storagePath.startsWith(prefix)||!/^[0-9a-f-]{36}\.pdf$/i.test(copy.storagePath.slice(prefix.length))||!copy.fileName.toLowerCase().endsWith(".pdf")||copy.fileName.length>250)return {ok:false,error:"Invalid endorsement upload reference."};const {data,error}=await admin.storage.from("policy-documents").download(copy.storagePath);if(error||!data||data.size<5||data.size>15728640||await data.slice(0,5).text()!=="%PDF-")return {ok:false,error:"Endorsement PDF could not be verified."};verifiedCopy={...copy,size:data.size};}
 let autoPlan:Record<string,unknown>|null=null;
 if(reference.automaticAdjustment){
   if(!allowed)return {ok:false,error:"Financial adjustment access denied."};
   const proposed={premium:Number(patch.premium.gross_premium??patch.policy.premium_amount??0),payin:Number(patch.payin?.total_projected_payin??ctx.financialBaseline?.calculated.payin??0),payout:Number(patch.payout?.gross_payout??patch.payout?.partner_payout_amount??ctx.financialBaseline?.calculated.payout??0)};
   const checked=confirmAutomaticAdjustment(ctx.financialBaseline,{...reference.automaticAdjustment,reason:AUTOMATIC_ENDORSEMENT_REASON},proposed);
   if(!checked.ok)return {ok:false,error:checked.error};
   autoPlan=checked.plan;
 }
 const endorsementArgs={p_policy_id:policyId,p_intake_id:directEndorsement?null:ctx.intakeId,p_document_id:directEndorsement?null:ctx.documentId,p_expected_revision:ctx.revision,p_requester:profile.id,p_approval_id:approvalId||null,p_payload:{policy:{businessLine:line,policyNumber:String(patch.policy.policy_no??""),remarks:String(patch.policy.remarks??"")},endorsement:{direct:directEndorsement,customerRevision:ctx.customerRevision,vehicleRevision:ctx.vehicleRevision,confirmed:true,financialAuthorized:allowed,master:{name:master.name.trim(),address:master.address,registration:"",chassis:"",engine:"",...(master.phone?{phone:master.phone}:{})},sameLine:{fullEditRequired:"1"},fullEdit:{...patch,payin:allowed?patch.payin:undefined,payout:allowed?patch.payout:undefined,email:master.email},uploadedCopy:verifiedCopy,adjustment:reference.adjustment??null}}};
 const {data,error}=autoPlan?await admin.rpc("save_policy_endorsement_with_auto_adjustment_v1",{...endorsementArgs,p_auto:autoPlan}):await admin.rpc("save_policy_endorsement_v1",endorsementArgs);
 if(error||!data?.ok){const messages:Record<string,string>={ENDORSEMENT_RELATIONSHIP_UNVERIFIED:"Intake must match this policy and business line.",ENDORSEMENT_NUMBER_ALREADY_USED:"This policy number belongs to another policy.",ENDORSEMENT_MASTER_CHANGED:"Policy or linked details changed. Reload before saving.",ENDORSEMENT_ORIGINAL_COPY_REQUIRED:"Original policy PDF is missing.",ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED:"Posted financial/coverage fields must remain unchanged; use a reviewed adjustment.",ENDORSEMENT_POSTED_PREMIUM_EDIT:"Protected premium amounts could not be reconciled. Reload and review.",ENDORSEMENT_AUTO_ADJUSTMENT_CHANGED:"Financial records changed. Reload before saving.",ENDORSEMENT_AUTO_ADJUSTMENT_PREVIOUS:"Accounts must reconcile the previous adjustment before another financial endorsement.",ENDORSEMENT_AUTO_ADJUSTMENT_REQUIRED:"Financial amounts could not be verified. Review the endorsement.",ENDORSEMENT_DATE_APPROVAL_REQUIRED:"Verify the issuance-date OTP again.",ENDORSEMENT_AI_RECONCILIATION_REQUIRED:"Resolve the active AI processing state first.",ENDORSEMENT_ADJUSTMENT_INVALID:"Enter valid signed differences.",ENDORSEMENT_ADJUSTMENT_UNSETTLED:"Use normal commercial fields for an unsettled policy.",ENDORSEMENT_ADJUSTMENT_REASON_REQUIRED:"Enter an adjustment reason.",ENDORSEMENT_FULL_EDIT_INVALID:"Review policy and product details."};return {ok:false,error:messages[error?.message??""]??"Endorsement could not be saved. Check policy history before retrying."};}
 revalidatePath("/policies");revalidatePath(`/policies/${policyId}`);revalidatePath(`/policies/${policyId}/edit`);if(!directEndorsement){revalidatePath("/policy-intakes");revalidatePath(`/policy-intakes/${ctx.intakeId}`);}
 return {ok:true,policyId,policyCode:String(data.policyCode??"")};
 }catch{return {ok:false,error:"Unable to confirm endorsement. Check policy history before retrying."};}
}
