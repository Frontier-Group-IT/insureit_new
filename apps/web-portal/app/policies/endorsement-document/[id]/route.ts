import { NextResponse } from "next/server";
import { requireCapability } from "@/lib/master-data-server";
import { canAccessPolicy } from "@/lib/policy-access-scope";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 if(process.env.POLICY_ENDORSEMENT_ENABLED!=="true")return new NextResponse("Not found",{status:404});
 const {id}=await params;const profile=await requireCapability("view_policies");const admin=createSupabaseAdminClient();
 const {data}=await admin.from("policy_endorsements").select("policy_id,document_id,source_document_id").eq("id",id).maybeSingle();
 if(!profile?.id||!data||!await canAccessPolicy(profile.id,profile.role,data.policy_id,"view_policies"))return new NextResponse("Not found",{status:404});
 if(new URL(request.url).searchParams.get("source")==="1"){
  const {data:source}=await admin.from("policy_intake_documents").select("storage_bucket,storage_path").eq("id",data.source_document_id).maybeSingle();
  if(!source)return new NextResponse("Not found",{status:404});
  const {data:signed}=await admin.storage.from(source.storage_bucket).createSignedUrl(source.storage_path,300);
  return signed?.signedUrl?NextResponse.redirect(signed.signedUrl):new NextResponse("Unavailable",{status:404});
 }
 const {data:doc}=await admin.from("policy_documents").select("storage_bucket,storage_path").eq("id",data.document_id).eq("policy_id",data.policy_id).eq("document_type","endorsement_copy").maybeSingle();
 if(!doc)return new NextResponse("Not found",{status:404});
 const {data:signed}=await admin.storage.from(doc.storage_bucket).createSignedUrl(doc.storage_path,300);
 return signed?.signedUrl?NextResponse.redirect(signed.signedUrl):new NextResponse("Unavailable",{status:404});
}
