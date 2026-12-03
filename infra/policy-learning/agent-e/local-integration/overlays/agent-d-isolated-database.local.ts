import "server-only";
/**
 * TEST-ONLY WORKTREE OVERLAY. Do not cherry-pick or deploy this file as
 * production code. Keep Agent D's original hosted-ref guard in their PR.
 * The local branch is independently checked against Docker Supabase status.
 */
const forbidden=new Set(["ilzhsfqqjyppzzvfscmh","ubkwtjyvbdvepzbxoikq"]);
function localUrl(v:string,port:string,protocol:string):boolean{
 try{
  const u=new URL(v);return u.protocol===protocol&&
   (u.hostname==="127.0.0.1"||u.hostname==="localhost")&&u.port===port&&
   !u.username&&!u.password&&!u.search&&!u.hash&&(u.pathname==="/"||u.pathname==="");
 }catch{return false;}
}
export function agentDNonMotorIsolatedDatabase():boolean{
 if(process.env.VERCEL_ENV||process.env.NODE_ENV!=="development")return false;
 if(process.env.INSUREIT_AGENT_D_LOCAL_STACK_ATTESTED!=="docker-supabase-cli")return false;
 if(!localUrl(process.env.NEXT_PUBLIC_SUPABASE_URL??"","54321","http:"))return false;
 const dsn=process.env.INSUREIT_AGENT_E_ISOLATED_PG_DSN;
 if(!dsn)return false;
 try{
  const d=new URL(dsn);
  if(!["postgres:","postgresql:"].includes(d.protocol)||
     !["127.0.0.1","localhost"].includes(d.hostname)||d.port!=="54322"||
     d.pathname!=="/postgres"||!d.username||!d.password)return false;
  const config=(process.env.NEXT_PUBLIC_SUPABASE_URL??"")+" "+dsn+" "+
    (process.env.INSUREIT_AGENT_D_ISOLATED_SUPABASE_REF??"");
  if([...forbidden].some(ref=>config.includes(ref)))return false;
 }catch{return false;}
 return true;
}
