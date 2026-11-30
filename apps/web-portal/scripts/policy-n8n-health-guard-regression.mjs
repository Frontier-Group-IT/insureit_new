import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isPolicyN8nHealthy, policyN8nHealthUrl } from "../lib/policy-n8n-health-guard.mjs";
const url="https://n8n.nishant.uk/webhook/insureit-policy-intake-icici-v1";
test("health probe derives only allowed signed-webhook host",()=>{
 assert.equal(policyN8nHealthUrl(url),"https://n8n.nishant.uk/healthz");
 assert.equal(policyN8nHealthUrl("https://n8n.nishant.uk/webhook/insureit-nontata-motor-pdf-candidate-v1"),"https://n8n.nishant.uk/healthz");
 for(const value of ["https://n8n.nishant.uk/api/v1/workflows","http://n8n.nishant.uk/webhook/insureit-policy-intake-icici-v1","https://evil@host.test/webhook/insureit-policy-intake-icici-v1","https://host.test/webhook/insureit-policy-intake-icici-v1?x=1","not-a-url",""])
   assert.equal(policyN8nHealthUrl(value),null);
});
test("only a genuine upstream health JSON response admits new queue claims",async()=>{
 const reply=(status,body)=>async()=>({status,text:async()=>body});
 assert.equal(await isPolicyN8nHealthy(url,reply(200,'{"status":"ok"}')),true);
 for(const [status,body] of [[530,"cloudflare tunnel disconnected"],[502,"bad gateway"],[404,"not found"],[200,"login"],[200,'{"status":"not-ok"}'],[200,'{"status":"ok"}'.repeat(30)]])
   assert.equal(await isPolicyN8nHealthy(url,reply(status,body)),false);
 assert.equal(await isPolicyN8nHealthy(url,async()=>{throw Error("connection refused")}),false);
});
test("health guard precedes database queue claim and remains opt-in",()=>{
 const source=readFileSync(new URL("../lib/ai-policy-onboarding-queue-server.ts",import.meta.url),"utf8");
 const gate=source.indexOf('INSUREIT_AI_N8N_HEALTH_GUARD==="true"');
 const claim=source.indexOf('admin.rpc("claim_policy_intake_ai_queue_v3"');
 assert.ok(gate>0&&claim>gate);
 assert.match(source,/if\(!healthy\)[\s\S]{0,300}return \{enabled:true,claimed:0,processed:0,failed:0\}/);
});
test("nginx health route cannot expose editor/API and uses upstream",()=>{
 const config=readFileSync(new URL("../../../infra/n8n-local/webhook-proxy.conf",import.meta.url),"utf8");
 assert.match(config,/location = \/healthz[\s\S]{0,220}return 404/);
 assert.match(config,/proxy_pass http:\/\/n8n:5678\/healthz/);
 assert.match(config,/location \/ \{\s*return 404;/);
});
