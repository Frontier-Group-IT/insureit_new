import {timingSafeEqual} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {probeAgentAIciciSameHostHealth} from "@/lib/agent-a-icici-same-proxy-health.mjs";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=15;
function isApprovedNonproduction(){
 return process.env.AGENT_A_ICICI_SAFE_HEALTH_CANARY==="1"
   &&process.env.VERCEL_ENV!=="production"
   &&(process.env.VERCEL_ENV==="preview"||process.env.NODE_ENV==="development");
}
function authorized(request:NextRequest){
 const secret=process.env.AGENT_A_ICICI_SAFE_HEALTH_CANARY_TOKEN??"";
 if(secret.length<32||secret.length>256)return false;
 const given=request.headers.get("authorization")??"";
 if(!given.startsWith("Bearer "))return false;
 const a=Buffer.from(given.slice(7),"utf8"),b=Buffer.from(secret,"utf8");
 return a.length===b.length&&timingSafeEqual(a,b);
}
/** Only checks /healthz over the actual public Cloudflare hostname. */
export async function GET(request:NextRequest){
 if(!isApprovedNonproduction())return NextResponse.json({error:"not_found"},{status:404});
 if(!authorized(request))return NextResponse.json({error:"unauthorized"},{status:401});
 try{
  const result=await probeAgentAIciciSameHostHealth();
  return NextResponse.json(result,{headers:{"Cache-Control":"private,no-store"}});
 }catch{
  return NextResponse.json({route:"healthz",reachable:false,
   webhookPostProven:false,error:"health_proxy_response_unavailable"},
   {status:503,headers:{"Cache-Control":"private,no-store"}});
 }
}
