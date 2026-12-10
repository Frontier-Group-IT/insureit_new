"use server";
import { requirePolicyEditor } from "@/lib/policy-access-server";
import { EndorsementRelationshipError,loadEndorsementContext } from "@/lib/policy-endorsement-server";
import { canStartPolicyEditEndorsementForRole } from "@/lib/policy-edit-endorsement-role";
import { hasEffectiveCapability } from "@/lib/effective-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { normalizePolicyNumber } from "@/lib/policy-intake-duplicate";

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function verifyManualEndorsement(policyId:string,intakeId:string,documentId:string,objectId:string,objectUpdatedAt:string,form:FormData):Promise<{ok:true}|{ok:false;error:string}>{
 const denied={ok:false as const,error:"Manual verification is unavailable. Check the intake assignment, current PDF and policy permissions."};
 if(process.env.POLICY_ENDORSEMENT_ENABLED!=="true"||![policyId,intakeId,documentId,objectId].every(x=>typeof x==="string"&&uuid.test(x))||typeof objectUpdatedAt!=="string"||objectUpdatedAt.length>64||!Number.isFinite(Date.parse(objectUpdatedAt)))return denied;
 const read=(key:string,max:number)=>{const x=form.get(key);return typeof x==="string"&&x.length<=max?x.trim():null;};
 const number=read("policyNumber",100),registration=read("registration",30),chassis=read("chassis",80);
 if(!number||!normalizePolicyNumber(number)||registration===null||chassis===null||form.get("confirmed")!=="yes")return {ok:false,error:"Enter the identifiers printed on the uploaded PDF and confirm that you checked the document."};
 try{
   const actor=await requirePolicyEditor(policyId);
   if(!canStartPolicyEditEndorsementForRole(actor.role)||!await hasEffectiveCapability(actor,"finalize_policy_intakes","approve"))return denied;
   // The canonical loader must reach the scoped missing-evidence state for this exact document.
   try{await loadEndorsementContext(policyId,intakeId);return denied;}
   catch(e){if(!(e instanceof EndorsementRelationshipError)||!e.missingPolicyNumber||e.manualDocumentId!==documentId||e.manualDocumentVersion?.objectId!==objectId||e.manualDocumentVersion?.updatedAt!==objectUpdatedAt)return {ok:false,error:"The current PDF or its verification state changed. Reload and review the PDF again."};}
   const admin=createSupabaseAdminClient();
   const {error}=await admin.rpc("record_manual_endorsement_verification_v1",{p_policy_id:policyId,p_intake_id:intakeId,p_document_id:documentId,p_actor:actor.id,p_number:number,p_registration:registration,p_chassis:chassis,p_confirmed:true,p_object_id:objectId,p_object_updated_at:objectUpdatedAt});
   if(error){
     if(error.message==="MANUAL_ENDORSEMENT_RELATIONSHIP_UNVERIFIED")return {ok:false,error:"The identifiers do not establish a match to this original policy. Recheck the PDF."};
     if(error.message==="MANUAL_ENDORSEMENT_NUMBER_USED")return {ok:false,error:"This policy number is already linked to another policy."};
     return denied;
   }
   return {ok:true};
 }catch{return denied;}
}
