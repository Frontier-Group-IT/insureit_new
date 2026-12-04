import {timingSafeEqual} from "node:crypto";
import {NextResponse} from "next/server";
import {createClient} from "@supabase/supabase-js";
import {certifyCurrentOriginalAgainstN8n} from "@/lib/agent-b-original-pdf-independent-source.mjs";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const SOURCE_REF="ilzhsfqqjyppzzvfscmh";
const SOURCE_URL="https://"+SOURCE_REF+".supabase.co";
const WORKFLOW="Oum88IdV3q25yJwW";
const CASES=new Set(["PIR-261202-A76C08","PIR-261202-EF9191",
  "PIR-261202-BC71C0","PIR-261202-0801B5","PIR-261202-D95E82"]);
const fail=(code:string,status=403)=>NextResponse.json({ok:false,code},{status,
 headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});

/** This handler cannot be enabled in a deployment using production DB,
 * even if the deployment is labelled preview. It NEVER writes to Supabase,
 * starts n8n, exports the source PDF or invokes a booking finalizer.
 */
function isolatedSourceReadPermitted(){
 if(process.env.VERCEL_ENV==="production"||
    process.env.INSUREIT_AGENT_B_ISOLATED_ORIGINAL_READ!=="read-only-explicit" )
   return false;
 const ref=process.env.INSUREIT_AGENT_B_ISOLATED_SUPABASE_REF??"";
 if(!/^[a-z0-9]{20}$/.test(ref)||ref===SOURCE_REF)return false;
 try{
  const u=new URL(process.env.NEXT_PUBLIC_SUPABASE_URL??"");
  return u.protocol==="https:"&&u.hostname===ref+".supabase.co"&&
    !u.username&&!u.password&&!u.search&&!u.hash&&
    (u.pathname==="/"||u.pathname==="");
 }catch{return false;}
}
export async function POST(req:Request){
 if(!isolatedSourceReadPermitted())return fail("isolated_nonproduction_environment_required",503);
 const expected=process.env.INSUREIT_AGENT_B_ISOLATED_READ_TOKEN??"";
 const provided=req.headers.get("X-INSUREIT-AGENT-B-ISOLATED-TOKEN")??"";
 if(expected.length<32||provided.length!==expected.length||
    !timingSafeEqual(Buffer.from(provided),Buffer.from(expected)))
   return fail("isolated_internal_authorization_failed",401);
 if(Number(req.headers.get("content-length")||0)>256)
   return fail("invalid_payload_size",413);
 let input:unknown;
 try{const raw=await req.text();if(raw.length>256)return fail("invalid_payload_size",413);
   input=JSON.parse(raw);}catch{return fail("invalid_payload",400);}
 if(!input||typeof input!=="object"||Array.isArray(input)||
   Object.keys(input).length!==1)return fail("invalid_payload",400);
 const intakeNumber=(input as {intakeNumber?:unknown}).intakeNumber;
 if(typeof intakeNumber!=="string"||!CASES.has(intakeNumber))
   return fail("intake_not_approved_for_source_replay",400);
 const key=process.env.INSUREIT_AGENT_B_SOURCE_READ_SERVICE_KEY??"";
 const n8nKey=process.env.INSUREIT_AGENT_B_READ_N8N_API_KEY??"";
 if(key.length<32||n8nKey.length<20)
   return fail("read_only_source_or_n8n_credential_not_available",503);
 const db=createClient(SOURCE_URL,key,{auth:{persistSession:false,
   autoRefreshToken:false,detectSessionInUrl:false}});
 const loadN8nExecution=async(id:string)=>{
  if(!["4166","4167","4168","4169","4170"].includes(id))
   throw Error("inactive_execution_not_allowlisted");
  const u=new URL("https://n8n.nishant.uk/api/v1/executions/"+id);
  u.searchParams.set("includeData","true");
  const resp=await fetch(u,{method:"GET",headers:{"X-N8N-API-KEY":n8nKey},
   cache:"no-store",redirect:"error",signal:AbortSignal.timeout(12000)});
  if(!resp.ok||Number(resp.headers.get("content-length")||0)>4_000_000)
   throw Error("n8n_source_unavailable");
  const body=await resp.text();
  if(body.length>4_000_000)throw Error("n8n_result_too_large");
  return JSON.parse(body) as unknown;
 };
 const proof=await certifyCurrentOriginalAgainstN8n({intakeNumber,sourceDb:db,loadN8nExecution});
 // The caller receives only document identity, digest and page digests, no PDF
 // bytes, printed policy/customer fields, or credentials. No saved side effects.
 return NextResponse.json(proof,{status:proof.ok?200:409,
  headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
}
