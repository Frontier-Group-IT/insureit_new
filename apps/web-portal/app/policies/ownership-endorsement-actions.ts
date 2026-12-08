"use server";
import { requirePolicyIntakeFinalizer } from "@/lib/policy-intake-server";
import { canAccessPolicy } from "@/lib/policy-access-scope";
import { getPartnerEmployeeIntakeReadScope } from "@/lib/partner-policy-intake-read-access";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { normalizePolicyNumber } from "@/lib/policy-intake-duplicate";
import { loadEndorsementContext } from "@/lib/policy-endorsement-server";

export type OwnershipEndorsementCandidate={id:string;policyNumber:string;product:string;startDate:string;endDate:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function findOwnershipEndorsementCandidates(intakeId:string,vehicleId:string):Promise<{ok:true;candidates:OwnershipEndorsementCandidate[]}|{ok:false;error:string}>{
 if(process.env.POLICY_ENDORSEMENT_ENABLED!=="true"||!uuid.test(intakeId)||!uuid.test(vehicleId))return {ok:false,error:"Endorsement is not available for this intake."};
 const profile=await requirePolicyIntakeFinalizer(intakeId);
 const admin=createSupabaseAdminClient();
 const scope=await getPartnerEmployeeIntakeReadScope({actor_kind:"employee",profile_id:profile.id});
 if(scope.mode==="none")return {ok:false,error:"Endorsement access denied."};
 let intakeQuery=admin.from("policy_intake_requests").select("status,policy_type,final_policy_id,assigned_to_profile_id,ocr_fields").eq("id",intakeId);
 if(scope.mode==="or")intakeQuery=intakeQuery.or(scope.predicates);
 if(scope.mode==="submitter")intakeQuery=intakeQuery.eq("submitted_by_profile_id",scope.profileId);
 const {data:intake,error:intakeError}=await intakeQuery.maybeSingle();
 if(intakeError||!intake||intake.final_policy_id||intake.policy_type!=="motor"||!["processing","ready_for_review","in_review","needs_attention"].includes(intake.status)||intake.assigned_to_profile_id&&intake.assigned_to_profile_id!==profile.id)return {ok:false,error:"This intake is not eligible for endorsement."};
 const fields=Array.isArray(intake.ocr_fields)?intake.ocr_fields as Array<{key:string;value:string}>:[];
 const field=(key:string)=>normalizePolicyNumber(String(fields.find(f=>f.key===key)?.value??""));
 const incoming=field("policy_number");
 const registration=field("vehicle_registration_number"),chassis=field("vehicle_chassis_number");
 if(!incoming)return {ok:false,error:"The uploaded copy does not have a verified policy number."};
 const [vehicle,exact,alias,policies]=await Promise.all([
   admin.from("vehicles").select("id,vehicle_no,chassis_no").eq("id",vehicleId).maybeSingle(),
   admin.from("policies").select("id").eq("policy_no_normalized",incoming).limit(2),
   admin.from("policy_endorsement_numbers").select("policy_id").eq("normalized_number",incoming).maybeSingle(),
   admin.from("policies").select("id,policy_no,policy_type,start_date,end_date").eq("vehicle_id",vehicleId).eq("business_line","Motor").order("start_date",{ascending:false}).limit(101)
 ]);
 if(vehicle.error||exact.error||alias.error||policies.error||!vehicle.data)return {ok:false,error:"Could not verify the original policy. Please retry."};
 const matchedVehicle=(registration.length>=6&&registration===normalizePolicyNumber(vehicle.data.vehicle_no??""))||(chassis.length>=6&&chassis===normalizePolicyNumber(vehicle.data.chassis_no??""));
 const exactIds=new Set([...(exact.data??[]).map(p=>p.id),...(alias.data?[alias.data.policy_id]:[])]);
 if(exactIds.size>1)return {ok:false,error:"The incoming policy number has conflicting matches. Resolve those matches before processing an endorsement."};
 if(!matchedVehicle&&!exactIds.size)return {ok:false,error:"The uploaded copy does not match this vehicle registration or chassis."};
 const rows=(policies.data??[]).filter(p=>!exactIds.size||exactIds.has(p.id));
 if(rows.length>100)return {ok:false,error:"Too many linked policies. Identify the original policy in the Policy Register first."};
 const candidates:OwnershipEndorsementCandidate[]=[];
 for(const row of rows){
   if(!await canAccessPolicy(profile.id,profile.role,row.id,"view_policies",true))continue;
   // Reuse the same complete authorization, source-document and relationship checks
   // as the existing editor. Never start a booking or transfer from this action.
   try{await loadEndorsementContext(row.id,intakeId);}catch{continue;}
   candidates.push({id:row.id,policyNumber:row.policy_no??"",product:row.policy_type??"",startDate:row.start_date??"",endDate:row.end_date??""});
 }
 if(!candidates.length)return {ok:false,error:"No eligible original policy was found for this vehicle and uploaded copy."};
 return {ok:true,candidates};
}
