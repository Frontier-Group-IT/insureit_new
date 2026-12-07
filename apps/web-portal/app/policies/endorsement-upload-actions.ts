"use server";
import { loadEndorsementContext } from "@/lib/policy-endorsement-server";
import { requirePolicyEditor } from "@/lib/policy-access-server";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
const bucket="policy-documents";
export async function prepareEndorsementCopy(policyId:string,intakeId:string,file:{name:string;size:number;type:string}){
 const profile=await requirePolicyEditor(policyId);
 await loadEndorsementContext(policyId,intakeId);
 if(!file || typeof file.name!=="string" || file.name.length>250 || !file.name.toLowerCase().endsWith(".pdf") || !["","application/pdf","application/octet-stream"].includes(file.type) || !Number.isSafeInteger(file.size) || file.size<5 || file.size>15*1024*1024) return {ok:false as const,error:"Select a PDF up to 15 MB."};
 const storagePath=`endorsement-staging/${policyId}/${intakeId}/${profile.id}/${crypto.randomUUID()}.pdf`;
 const {data,error}=await createSupabaseAdminClient().storage.from(bucket).createSignedUploadUrl(storagePath,{upsert:false});
 if(error||!data?.signedUrl)return {ok:false as const,error:"Unable to prepare endorsement upload."};
 return {ok:true as const,storagePath,signedUrl:data.signedUrl};
}
