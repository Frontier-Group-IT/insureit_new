import "server-only";
import type { createSupabaseAdminClient } from "@/lib/supabase-admin";
export async function availablePolicyCopyIds(admin:ReturnType<typeof createSupabaseAdminClient>,ids:string[]){
 const available=new Set<string>();
 const unique=[...new Set(ids)];
 for(let i=0;i<unique.length;i+=500){
  const {data,error}=await admin.rpc("available_policy_copy_ids_v1",{p_document_ids:unique.slice(i,i+500)});
  if(error||!Array.isArray(data))return null;
  for(const row of data)if(typeof row.document_id==="string")available.add(row.document_id);
 }
 return available;
}
