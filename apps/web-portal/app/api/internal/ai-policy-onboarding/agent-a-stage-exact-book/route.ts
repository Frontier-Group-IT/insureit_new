import {timingSafeEqual} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {approvedAgentALocalStageOrigins} from "@/lib/agent-a-local-stage-environment";
import {runAgentAExactTwoLocalStage} from "@/lib/ai-policy-auto-booking-server";

export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=180;

function allowedBearer(request:NextRequest,secret:string){
 if(secret.length<32||secret.length>256)return false;
 const h=request.headers.get("authorization")??"";
 if(!h.startsWith("Bearer "))return false;
 const candidate=Buffer.from(h.slice(7),"utf8"),actual=Buffer.from(secret,"utf8");
 return candidate.length===actual.length&&timingSafeEqual(candidate,actual);
}
/** LOCAL-ONLY, hardcoded IFFCO+Tata. Never calls generic automatic batch. */
export async function POST(request:NextRequest){
 const isolated=approvedAgentALocalStageOrigins(process.env);
 if(!isolated||process.env.AGENT_A_NONPROD_EXACT_EXECUTION!=="ALLOW_EXACT_TWO_NONPROD_CASES")
   return NextResponse.json({error:"not_found"},{status:404});
 if(!allowedBearer(request,process.env.AGENT_A_NONPROD_SITE_WORKER_TOKEN??""))
   return NextResponse.json({error:"unauthorized"},{status:401});
 if(request.headers.get("content-type")?.split(";")[0]!=="application/json"
   ||Number(request.headers.get("content-length")??0)>2)
   return NextResponse.json({error:"empty_json_only"},{status:400});
 let body="";
 try{body=await request.text();}catch{return NextResponse.json({error:"bad_body"},{status:400});}
 if(body!=="{}")return NextResponse.json({error:"empty_json_only"},{status:400});
 try{
   const r=await runAgentAExactTwoLocalStage();
   return NextResponse.json(r,{
     status:r.ok?200:409,
     headers:{"Cache-Control":"private,no-store"},
   });
 }catch{
   // Never expose PDF payloads, n8n tokens, actor credentials or DB errors.
   return NextResponse.json({error:"isolated_exact_stage_unavailable"},
     {status:503,headers:{"Cache-Control":"no-store"}});
 }
}
