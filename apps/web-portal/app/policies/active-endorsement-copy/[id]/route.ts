import { NextResponse } from "next/server";
import { requireCapability } from "@/lib/master-data-server";
import { canAccessPolicy } from "@/lib/policy-access-scope";
import { canStartPolicyEditEndorsementForRole } from "@/lib/policy-edit-endorsement-role";
import { hasEffectiveCapability } from "@/lib/effective-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 if(process.env.POLICY_ENDORSEMENT_ENABLED!=="true")return new NextResponse("Not found",{status:404});
 const {id}=await params,profile=await requireCapability("view_policies"),admin=createSupabaseAdminClient();
 const {data:doc,error}=await admin.from("policy_documents").select("id,policy_id,storage_bucket,storage_path").eq("id",id).maybeSingle();
 if(error||!doc||!await canAccessPolicy(profile.id,profile.role,doc.policy_id,"view_policies"))return new NextResponse("Not found",{status:404});
 const {data:history,error:historyError}=await admin.from("policy_endorsements").select("id").eq("policy_id",doc.policy_id).or("original_document_id.eq."+id+",document_id.eq."+id).limit(1);
 if(historyError||!history?.length)return new NextResponse("Not found",{status:404});
 const {data:rev,error:revisionError}=await admin.from("policy_endorsement_copy_revisions").select("id,action,storage_path").eq("source_document_id",id).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(1).maybeSingle();
 if(revisionError)return new NextResponse("Unavailable",{status:503});
 const headers={"Cache-Control":"private, no-store"};
 if(new URL(request.url).searchParams.get("status")==="1"){
 const {data:latest,error:latestError}=await admin.from("policy_endorsements").select("document_id").eq("policy_id",doc.policy_id).order("created_at",{ascending:false}).order("id",{ascending:false}).limit(1).maybeSingle();
 const canManage=!latestError&&latest?.document_id===id&&canStartPolicyEditEndorsementForRole(profile.role)&&await hasEffectiveCapability(profile,"finalize_policy_intakes","approve")&&await canAccessPolicy(profile.id,profile.role,doc.policy_id,"view_policies",true);
 return NextResponse.json({revision:rev?.id??null,deleted:rev?.action==="delete",canManage},{headers});
 }
 if(rev?.action==="delete")return new NextResponse("Active copy removed",{status:404,headers});
 const {data:signed}=await admin.storage.from(rev?"policy-documents":doc.storage_bucket).createSignedUrl(rev?rev.storage_path:doc.storage_path,300);
 return signed?.signedUrl?NextResponse.redirect(signed.signedUrl,{headers}):new NextResponse("Unavailable",{status:404,headers});
}
