import {createHmac} from "node:crypto";
import {NextRequest,NextResponse} from "next/server";
import {approvedAgentALocalStageOrigins} from "@/lib/agent-a-local-stage-environment";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Exposes no secrets or PII and cannot exist in a production Next build. */
export async function GET(request:NextRequest){
 const local=approvedAgentALocalStageOrigins(process.env);
 const key=process.env.AGENT_A_NONPROD_SITE_ATTEST_SECRET;
 const nonce=request.headers.get("x-agent-a-isolation-nonce")??"";
 if(!local||!key||key.length<32||!UUID.test(nonce))
   return NextResponse.json({error:"not_found"},{status:404});
 const enabled=process.env.INSUREIT_ENABLE_AGENT_A_IFFCO_797E39_RECOVERY==="1"
   &&process.env.INSUREIT_ENABLE_AGENT_A_TATA_8D0360_RECOVERY==="1";
 const message=[nonce,local.supabaseOrigin,local.n8nOrigin,enabled?"enabled":"disabled"].join("\n");
 const signature=createHmac("sha256",key).update(message).digest("hex");
 return NextResponse.json({nonce,supabaseOrigin:local.supabaseOrigin,
   n8nOrigin:local.n8nOrigin,exactCaseFlagsEnabled:enabled,signature},
   {headers:{"Cache-Control":"no-store"}});
}
