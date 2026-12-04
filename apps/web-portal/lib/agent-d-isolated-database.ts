import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";

/**
 * Two explicit isolated modes. A Vercel Preview label is NOT proof of
 * isolation. Local must be the exact loopback Supabase CLI API; cloud must
 * match its non-production project ref. Production and Parts Connect refs
 * are explicitly excluded in either mode.
 */
const FORBIDDEN=new Set(["ilzhsfqqjyppzzvfscmh","ubkwtjyvbdvepzbxoikq"]);
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export function agentDNonMotorIsolatedDatabase():boolean{
  if(process.env.VERCEL_ENV==="production"||process.env.NODE_ENV==="production"&&
      process.env.INSUREIT_AGENT_D_ISOLATED_RUNTIME==="local-cli")
    return false;
  const mode=process.env.INSUREIT_AGENT_D_ISOLATED_RUNTIME;
  const ref=process.env.INSUREIT_AGENT_D_ISOLATED_SUPABASE_REF??"";
  if(FORBIDDEN.has(ref))return false;
  const configured=process.env.NEXT_PUBLIC_SUPABASE_URL;
  if(!configured)return false;
  try{
    const u=new URL(configured);
    if(u.username||u.password||u.search||u.hash||!(u.pathname==="/"||u.pathname===""))return false;
    if(mode==="local-cli"){
      return u.origin==="http://127.0.0.1:54321"&&
        process.env.INSUREIT_AGENT_D_LOCAL_RUNTIME_APPROVED==="isolated-loopback-only"&&
        UUID.test(process.env.INSUREIT_AGENT_D_LOCAL_INSTANCE_NONCE??"")&&
        !process.env.SUPABASE_PROJECT_ID;
    }
    return mode!=="local-cli"&&/^[a-z0-9]{20}$/.test(ref)&&
      u.protocol==="https:"&&u.hostname===ref+".supabase.co";
  }catch{return false;}
}

/** The local DB must itself attest a generated non-production nonce. Missing
 * RPC is a hard reject, so localhost forwarding to a live/proxied backend
 * cannot be mistaken for an isolated Supabase CLI schema.
 */
export async function agentDNonMotorAttestedRuntime():Promise<boolean>{
  if(!agentDNonMotorIsolatedDatabase())return false;
  if(process.env.INSUREIT_AGENT_D_ISOLATED_RUNTIME!=="local-cli")return true;
  const nonce=process.env.INSUREIT_AGENT_D_LOCAL_INSTANCE_NONCE;
  if(!nonce||!UUID.test(nonce))return false;
  try{
    const admin=createSupabaseAdminClient();
    const {data,error}=await admin.rpc("agent_d_local_instance_attested_v1",{p_nonce:nonce});
    return !error&&data===true;
  }catch{return false;}
}
