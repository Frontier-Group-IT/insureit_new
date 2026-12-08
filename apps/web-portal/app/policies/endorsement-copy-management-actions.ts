"use server";
import { revalidatePath } from "next/cache";
import { requirePolicyEditor } from "@/lib/policy-access-server";
import { canAccessPolicy } from "@/lib/policy-access-scope";
import { canStartPolicyEditEndorsementForRole } from "@/lib/policy-edit-endorsement-role";
import { hasEffectiveCapability } from "@/lib/effective-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
type FileMeta={name:string;size:number;type:string};
const bucket="policy-documents";
const valid=(f:FileMeta)=>!!f&&typeof f.name==="string"&&f.name.length>=5&&f.name.length<=250&&/\.pdf$/i.test(f.name)&&["","application/pdf","application/octet-stream"].includes(f.type)&&Number.isSafeInteger(f.size)&&f.size>=5&&f.size<=15728640;
async function target(policyId:string,sourceId:string){
 const profile=await requirePolicyEditor(policyId);
 if(process.env.POLICY_ENDORSEMENT_ENABLED!=="true"||!canStartPolicyEditEndorsementForRole(profile.role)||!await hasEffectiveCapability(profile,"finalize_policy_intakes","approve")||!await canAccessPolicy(profile.id,profile.role,policyId,"view_policies",true))throw Error("Document management access denied.");
 const admin=createSupabaseAdminClient();
 const {data,error}=await admin.from("policy_endorsements").select("document_id").eq("policy_id",policyId).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(1);
 if(error||data?.[0]?.document_id!==sourceId)throw Error("Previous policy copies are view only.");
 return {profile,admin};
}
export async function prepareEndorsedCopyReplacement(policyId:string,sourceId:string,file:FileMeta){
 if(!valid(file))return {ok:false as const,error:"Select a PDF up to 15 MB."};
 try{const {profile,admin}=await target(policyId,sourceId);
 const path="endorsement-copy-revisions/"+policyId+"/"+sourceId+"/"+profile.id+"/"+crypto.randomUUID()+".pdf";
 const {data,error}=await admin.storage.from(bucket).createSignedUploadUrl(path,{upsert:false});
 if(error||!data?.signedUrl)throw Error("Unable to prepare upload.");
 return {ok:true as const,path,url:data.signedUrl};
 }catch(e){return {ok:false as const,error:e instanceof Error?e.message:"Document upload unavailable."};}
}
export async function commitEndorsedCopyChange(policyId:string,sourceId:string,expected:string|null,action:"replace"|"delete",replacement?:{path:string;file:FileMeta}){
 try{const {profile,admin}=await target(policyId,sourceId);
 if(action==="replace"){
 if(!replacement||!valid(replacement.file))throw Error("Invalid PDF.");
 const prefix="endorsement-copy-revisions/"+policyId+"/"+sourceId+"/"+profile.id+"/";
 if(!replacement.path.startsWith(prefix)||!/^[0-9a-f-]{36}\.pdf$/i.test(replacement.path.slice(prefix.length)))throw Error("Invalid upload reference.");
 const {data:blob,error}=await admin.storage.from(bucket).download(replacement.path);
 if(error||!blob||blob.size!==replacement.file.size||await blob.slice(0,5).text()!=="%PDF-")throw Error("Uploaded PDF could not be verified.");
 }else if(action!=="delete"||replacement)throw Error("Invalid document action.");
 const {error}=await admin.rpc("manage_endorsement_copy_v1",{p_policy_id:policyId,p_source_id:sourceId,p_actor:profile.id,p_expected_revision:expected,p_action:action,p_path:replacement?.path??null,p_name:replacement?.file.name??null,p_size:replacement?.file.size??null});
 if(error)throw Error(error.message.includes("ENDORSEMENT_COPY_HISTORICAL")?"Previous policy copies are view only.":error.message.includes("ENDORSEMENT_COPY_CHANGED")?"Document changed. Refresh and retry.":"Document change could not be saved.");
 revalidatePath("/policies/"+policyId);revalidatePath("/policies/"+policyId+"/edit");
 return {ok:true as const};
 }catch(e){return {ok:false as const,error:e instanceof Error?e.message:"Document change failed."};}
}
