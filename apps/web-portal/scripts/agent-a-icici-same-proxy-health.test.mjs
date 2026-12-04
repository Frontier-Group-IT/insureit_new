import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import {ICICI_ALLOWED_HEALTH_URL,probeAgentAIciciSameHostHealth} from "../lib/agent-a-icici-same-proxy-health.mjs";
const route=readFileSync(new URL("../app/api/internal/ai-policy-onboarding/agent-a-icici-transport-health/route.ts",import.meta.url),"utf8");
const resp=(status,content)=>({
 status,ok:status===200,
 headers:{get:()=>String(Buffer.byteLength(content))},
 body:{getReader:()=>{let delivered=false;return{
 read:async()=>{if(delivered)return{done:true};delivered=true;return{done:false,value:Buffer.from(content)}},
 cancel:async()=>{},
 }}},
});
test("the actual remote host is hardcoded GET health-only without policy payload",()=>{
 assert.equal(ICICI_ALLOWED_HEALTH_URL,"https://n8n.nishant.uk/healthz");
 assert.ok(route.includes("authorized(request)")&&route.includes('VERCEL_ENV!=="production"'));
 assert.ok(route.includes("AGENT_A_ICICI_SAFE_HEALTH_CANARY"));
 assert.ok(!route.includes("export async function POST("));
 assert.ok(!route.includes("auto-book"));
});
test("observes status/timing/body completion through same host, no response-body content returned",async()=>{
 let called=0;
 const r=await probeAgentAIciciSameHostHealth({fetchImpl:async(url,opts)=>{
  called++;assert.equal(url,ICICI_ALLOWED_HEALTH_URL);
  assert.equal(opts.method,"GET");
  assert.equal(opts.redirect,"error");
  assert.deepEqual(Object.keys(opts.headers).sort(),["Accept","Cache-Control"]);
  return resp(200,'{"status":"ok"}');
 }});
 assert.equal(called,1);assert.equal(r.status,200);
 assert.equal(r.reachable,true);assert.equal(r.bodyCompleted,true);
 assert.equal(r.webhookPostProven,false);assert.ok(!JSON.stringify(r).includes('"status":"ok"'));
});
test("actual Cloudflare 502 is observable without retrying a webhook",async()=>{
 let calls=0;
 const r=await probeAgentAIciciSameHostHealth({fetchImpl:async()=>{
  calls++;return resp(502,"bad gateway");
 }});
 assert.equal(r.status,502);assert.equal(r.reachable,false);assert.equal(calls,1);
});
test("large response and unapproved timeout fail closed",async()=>{
 await assert.rejects(probeAgentAIciciSameHostHealth({timeoutMs:60000}),/timeout_out_of_bounds/);
 await assert.rejects(probeAgentAIciciSameHostHealth({fetchImpl:async()=>resp(200,"x".repeat(3000))}),/response_too_large/);
});
