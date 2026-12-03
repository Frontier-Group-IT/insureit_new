import "server-only";
/**
 * INSUREIT preview deployments historically share the production database,
 * so VERCEL_ENV=preview is NEVER sufficient proof of an isolated database.
 * Require a distinct explicitly selected Supabase project with host equality.
 * Do not fall back to production or allow arbitrary client-provided URLs.
 */
export function agentDNonMotorIsolatedDatabase():boolean{
  if(process.env.VERCEL_ENV==="production")return false;
  const ref=process.env.INSUREIT_AGENT_D_ISOLATED_SUPABASE_REF??"";
  if(!/^[a-z0-9]{20}$/.test(ref)||ref==="ilzhsfqqjyppzzvfscmh")return false;
  const configured=process.env.NEXT_PUBLIC_SUPABASE_URL;
  if(!configured)return false;
  try{
    const u=new URL(configured);
    return u.protocol==="https:"&&u.hostname===ref+".supabase.co"&&
      !u.username&&!u.password&&!u.search&&!u.hash&&
      (u.pathname==="/"||u.pathname==="");
  }catch{return false;}
}
