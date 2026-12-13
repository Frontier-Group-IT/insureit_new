import {timingSafeEqual} from "node:crypto";
import {NextResponse} from "next/server";
import {createSupabaseAdminClient} from "@/lib/supabase-admin";
import {agentDNonMotorIsolatedDatabase,agentDNonMotorAttestedRuntime} from "@/lib/agent-d-isolated-database";
import {runAgentDNonMotorCandidateOnce} from "@/lib/ai-policy-auto-booking-server";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const CASES=new Set(["PIR-261202-41FF80","PIR-261202-9A7F7D"]);
const reject=(code:string,status=403)=>NextResponse.json({ok:false,code},{status,
  headers:{"Cache-Control":"no-store"}});

/**
 * Explicit isolated-only internal POST for a ONE-TIME source-to-canonical
 * end-to-end attempt. The persisted claim makes duplicates unrepeatable.
 * It cannot execute against production Supabase, including shared preview DB.
 * No caller can submit policy, PDF, source, customer or verification fields.
 */
export async function POST(req:Request){
  if(!agentDNonMotorIsolatedDatabase()||
      process.env.INSUREIT_AGENT_D_NONMOTOR_CANDIDATE!=="enabled-in-isolated-test")
    return reject("isolated_database_or_candidate_disabled",503);
  const secret=process.env.INSUREIT_AGENT_D_ISOLATED_RUN_TOKEN;
  const received=req.headers.get("X-INSUREIT-AGENT-D-ISOLATED-TOKEN")??"";
  if(!secret||secret.length<32||Buffer.byteLength(received)!==Buffer.byteLength(secret)||
     !timingSafeEqual(Buffer.from(secret),Buffer.from(received)))
    return reject("isolated_operator_token_invalid");
  if(Number(req.headers.get("content-length")||0)>256)
    return reject("isolated_request_too_large",413);
  let body:unknown;
  try{const raw=await req.text();if(raw.length>256)return reject("isolated_request_too_large",413);
      body=JSON.parse(raw);}catch{return reject("isolated_json_invalid",400);}
  if(!body||typeof body!=="object"||Array.isArray(body)||
      Object.keys(body).length!==1)return reject("isolated_request_contract_invalid",400);
  const number=(body as {intakeNumber?:unknown}).intakeNumber;
  if(typeof number!=="string"||!CASES.has(number))
    return reject("isolated_intake_not_allowlisted",400);
  if(!(await agentDNonMotorAttestedRuntime()))
    return reject("isolated_database_nonce_attestation_failed",503);
  const db=createSupabaseAdminClient();
  const lookup=await db.from("policy_intake_requests").select("id")
    .eq("intake_number",number).limit(2);
  if(lookup.error||lookup.data?.length!==1)
    return reject("isolated_intake_identity_not_unique",409);
  // Sign in an ACTIVE privileged IT operator via the existing worker;
  // source SHA, parser, n8n execution and all master IDs are resolved there.
  const result=await runAgentDNonMotorCandidateOnce(lookup.data[0].id);
  return NextResponse.json(result,{status:result.ok?200:409,
    headers:{"Cache-Control":"no-store"}});
}
