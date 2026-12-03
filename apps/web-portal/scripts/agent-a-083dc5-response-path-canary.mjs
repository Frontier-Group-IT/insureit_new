#!/usr/bin/env node
/**
 * Nonbooking synthetic HTTPS echo canary. Default DRY RUN.
 * Agent B must independently create/verify the echo-only webhook on the
 * SAME proxy host before any --execute. Never target active parsing endpoint.
 * This has no DB, Supabase, intake, PDF or policy-writing code.
 */
import { randomUUID, createHash } from "node:crypto";
import { performance } from "node:perf_hooks";

export const CANARY_ENDPOINT = "https://n8n.nishant.uk/webhook/insureit-agent-a-http-canary-v1";
export const ACTIVE_EXTRACTION_ENDPOINT = "/webhook/insureit-policy-intake-icici-v1";
const HEADER = "x-insureit-policy-intake-secret";
const BODY_TAG = "insureit_http_canary_v1";
const MAX_BODY = 1024;

export function makeSyntheticRequest(id) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id))
    throw new Error("invalid_synthetic_canary_id");
  // Strict schema: no customer, policy number, intake reference, document or signed URL.
  return Object.freeze({ kind: BODY_TAG, request_id: id, test_only: true, value: "synthetic-echo" });
}
export async function testEcho({ fetchImpl, url=CANARY_ENDPOINT, secret, id, timeoutMs=15000 }) {
  const endpoint = new URL(url);
  if (url !== CANARY_ENDPOINT || endpoint.pathname === ACTIVE_EXTRACTION_ENDPOINT ||
      endpoint.username || endpoint.password || endpoint.search || endpoint.hash)
    throw new Error("canary_endpoint_not_allowlisted");
  if (typeof secret !== "string" || secret.length < 32) throw new Error("canary_secret_invalid");
  const payload = makeSyntheticRequest(id);
  const canonical = JSON.stringify(payload);
  const hash = createHash("sha256").update(canonical).digest("hex");
  const started=performance.now();
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  try {
    const response=await fetchImpl(url,{
      method:"POST",redirect:"error",cache:"no-store",signal:controller.signal,
      headers:{"content-type":"application/json",[HEADER]:secret},
      body:canonical,
    });
    const durationMs=Math.round(performance.now()-started);
    const body=await response.text();
    if(body.length>MAX_BODY)throw new Error("canary_response_too_large");
    let parsed;
    try{parsed=JSON.parse(body);}catch{throw new Error("canary_response_not_json");}
    if(!response.ok||response.status!==200) throw new Error("canary_http_"+response.status);
    if(parsed?.kind!==BODY_TAG||parsed?.test_only!==true||parsed?.request_id!==id
       ||parsed?.payload_sha256!==hash||parsed?.completed!==true)
      throw new Error("canary_echo_mismatch");
    return {status:response.status,durationMs,body:{kind:parsed.kind,request_id:parsed.request_id,
      payload_sha256:parsed.payload_sha256,test_only:true,completed:true}};
  }finally{clearTimeout(timer);}
}

if (process.argv[1] && import.meta.url === new URL("file://"+process.argv[1]).href) {
  const execute=process.argv.includes("--execute");
  const id=randomUUID();
  if(!execute){
    console.log(JSON.stringify({mode:"dry-run",endpoint:CANARY_ENDPOINT,
      request:makeSyntheticRequest(id),safety:"NO NETWORK OR DB WRITE"}));
  }else {
    if(process.env.INSUREIT_AGENT_A_CANARY_B_APPROVED!=="1"
      ||process.env.INSUREIT_AGENT_A_CANARY_COORDINATOR_APPROVED!=="1")
      throw new Error("canary_requires_agent_b_route_attestation_and_coordinator_approval");
    const result=await testEcho({fetchImpl:fetch,secret:process.env.INSUREIT_N8N_OCR_HEADER_SECRET,id});
    console.log(JSON.stringify({mode:"executed",...result}));
  }
}
