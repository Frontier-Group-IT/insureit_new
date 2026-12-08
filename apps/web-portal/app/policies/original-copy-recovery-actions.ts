"use server";
import { revalidatePath } from "next/cache";
import { requirePolicyEditor } from "@/lib/policy-access-server";
import { loadEndorsementContext } from "@/lib/policy-endorsement-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";

type FileMetadata={name:string;type:string;size:number};
const bucket="policy-documents";
const supported=new Set(["application/pdf","image/jpeg","image/png","image/webp"]);
function valid(file:FileMetadata){
 return !!file&&typeof file.name==="string"&&file.name.trim().length>0&&file.name.length<=250&&supported.has(file.type)&&Number.isSafeInteger(file.size)&&file.size>=5&&file.size<=15728640;
}
async function recoveryTarget(policyId:string,intakeId:string){
 const profile=await requirePolicyEditor(policyId);
 const context=await loadEndorsementContext(policyId,intakeId);
 if(context.originalCopyUrl)throw Error("The original copy is already available.");
 const admin=createSupabaseAdminClient();
 const [original,history]=await Promise.all([
  admin.from("policy_documents").select("id,storage_bucket,storage_path,source_intake_id,source_intake_document_id").eq("policy_id",policyId).eq("document_type","policy_copy").order("created_at",{ascending:true}).order("id",{ascending:true}).limit(1).maybeSingle(),
  admin.from("policy_endorsements").select("id").eq("policy_id",policyId).limit(1)
 ]);
 if(original.error||history.error)throw Error("Could not verify the original document.");
 if(history.data?.length||original.data?.source_intake_id||original.data?.source_intake_document_id)throw Error("This original is linked to historical or intake evidence. Contact IT for protected document recovery.");
 if(original.data){
  const available=await admin.rpc("available_policy_copy_ids_v1",{p_document_ids:[original.data.id]});
  if(available.error||!Array.isArray(available.data))throw Error("Could not verify storage availability.");
  if(available.data.length)throw Error("The original exists in storage. Refresh and retry opening it; do not replace it.");
 }
 return {profile,admin,original:original.data};
}
export async function prepareMissingOriginalCopy(policyId:string,intakeId:string,file:FileMetadata){
 if(!valid(file))return {ok:false as const,error:"Choose a PDF, JPG, PNG or WEBP up to 15 MB."};
 try{
  const {profile,admin,original}=await recoveryTarget(policyId,intakeId);
  const path=`${policyId}/original-recovery-${profile.id}-${crypto.randomUUID()}`;
  const {data,error}=await admin.storage.from(bucket).createSignedUploadUrl(path,{upsert:false});
  if(error||!data?.signedUrl)return {ok:false as const,error:"Unable to prepare original copy upload."};
  return {ok:true as const,path,signedUrl:data.signedUrl,expectedId:original?.id??null,expectedPath:original?.storage_path??null};
 }catch(e){return {ok:false as const,error:e instanceof Error?e.message:"Original copy recovery unavailable."};}
}
export async function finalizeMissingOriginalCopy(policyId:string,intakeId:string,path:string,expectedId:string|null,expectedPath:string|null,file:FileMetadata){
 if(!valid(file))return {ok:false as const,error:"Invalid original copy."};
 try{
  const {profile,admin,original}=await recoveryTarget(policyId,intakeId);
  const prefix=`${policyId}/original-recovery-${profile.id}-`;
  if(!path.startsWith(prefix)||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(path.slice(prefix.length))||(original?.id??null)!==expectedId||(original?.storage_path??null)!==expectedPath)return {ok:false as const,error:"Original copy changed. Refresh before retrying."};
  const {data:info,error:infoError}=await admin.storage.from(bucket).info(path);
  if(infoError||!info||info.size!==file.size||info.contentType!==file.type)return {ok:false as const,error:"Uploaded file metadata could not be verified."};
  const {data:blob,error:downloadError}=await admin.storage.from(bucket).download(path);
  if(downloadError||!blob||blob.size!==file.size||blob.size>15728640)return {ok:false as const,error:"Uploaded original copy could not be verified."};
  const bytes=new Uint8Array(await blob.slice(0,12).arrayBuffer());
  const ascii=(start:number,end:number)=>String.fromCharCode(...bytes.slice(start,end));
  const matches=file.type==="application/pdf"?ascii(0,5)==="%PDF-":file.type==="image/png"?bytes[0]===137&&ascii(1,4)==="PNG"&&bytes[4]===13&&bytes[5]===10&&bytes[6]===26&&bytes[7]===10:file.type==="image/jpeg"?bytes[0]===255&&bytes[1]===216&&bytes[2]===255:ascii(0,4)==="RIFF"&&ascii(8,12)==="WEBP";
  if(!matches)return {ok:false as const,error:"The uploaded file does not match its selected file type."};
  const signed=await admin.storage.from(bucket).createSignedUrl(path,3600);
  if(signed.error||!signed.data?.signedUrl)return {ok:false as const,error:"Unable to verify original copy viewing link."};
  const result=await admin.rpc("recover_missing_original_policy_copy_v1",{p_policy_id:policyId,p_requester:profile.id,p_expected_document_id:expectedId,p_expected_storage_path:expectedPath,p_new_path:path,p_file_name:file.name,p_mime_type:file.type,p_file_size:file.size});
  if(result.error||!result.data)return {ok:false as const,error:"Original copy recovery could not be committed. Refresh before retrying; existing records were preserved."};
  revalidatePath("/policies");revalidatePath(`/policies/${policyId}`);revalidatePath(`/policies/${policyId}/edit`);
  return {ok:true as const,url:signed.data.signedUrl};
 }catch(e){return {ok:false as const,error:e instanceof Error?e.message:"Original copy recovery failed."};}
}
