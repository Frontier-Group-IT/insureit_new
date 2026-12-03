/** Exact local staging override for Agent A source-backed testing ONLY.
 * No override is allowed in builds, Vercel previews or production.
 * Existing live n8n/cloud/Storage origins remain unchanged by default.
 */
export type AgentALocalStageOrigins={supabaseOrigin:string;n8nOrigin:string};
const LOOPBACK=new Set(["127.0.0.1","localhost","[::1]","::1"]);
function loopback(value:string|undefined):URL|null{
 if(!value)return null;
 try{
  const url=new URL(value);
  if(url.protocol!=="http:"||!LOOPBACK.has(url.hostname)||url.username
    ||url.password||url.search||url.hash||url.pathname!=="/")return null;
  return url;
 }catch{return null;}
}
export function approvedAgentALocalStageOrigins(
 env:NodeJS.ProcessEnv,
):AgentALocalStageOrigins|null{
 if(env.VERCEL||env.VERCEL_ENV||env.NODE_ENV!=="development"||env.AGENT_A_LOCAL_E2E_MODE!=="1"
   ||env.AGENT_A_ISOLATED_LOCAL_DB_CONFIRMATION!=="I_CONFIRM_ISOLATED_LOCAL_DATABASE")
   return null;
 const db=loopback(env.NEXT_PUBLIC_SUPABASE_URL);
 let n8n:URL|null=null;
 try{
   const configured=new URL(env.INSUREIT_N8N_OCR_WEBHOOK_URL??"");
   if(configured.pathname!=="/webhook/insureit-policy-intake-icici-v1"
      ||configured.search||configured.hash||configured.username||configured.password)
     return null;
   n8n=loopback(configured.origin+"/");
 }catch{return null;}
 if(!db||!n8n||db.origin===n8n.origin||!env.INSUREIT_N8N_OCR_HEADER_SECRET
    ||env.INSUREIT_N8N_OCR_HEADER_SECRET.length<32)return null;
 return {supabaseOrigin:db.origin,n8nOrigin:n8n.origin};
}
