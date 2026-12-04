import assert from "node:assert/strict";
import {createHash,randomUUID} from "node:crypto";
import {performance} from "node:perf_hooks";
import {test} from "node:test";
const PROXY="http://127.0.0.1:18787";
const ROUTE="/webhook/insureit-agent-a-http-canary-v1";
const SECRET="synthetic-local-only-echo-secret-1234567890";
const body=(id)=>JSON.stringify({kind:"insureit_http_canary_v1",request_id:id,test_only:true,value:"synthetic-echo"});
test("local nginx proxy delivers synthetic lastNode JSON body and correct status",async()=>{
 const id=randomUUID();const payload=body(id);const t=performance.now();
 const r=await fetch(PROXY+ROUTE,{method:"POST",headers:{"Content-Type":"application/json",
 "x-insureit-policy-intake-secret":SECRET},body:payload});
 const json=await r.json();const elapsed=performance.now()-t;
 assert.equal(r.status,200);assert.equal(json.request_id,id);assert.equal(json.completed,true);
 assert.equal(json.payload_sha256,createHash("sha256").update(payload).digest("hex"));
 assert.ok(elapsed<6000);
});
test("only explicit synthetic echo path, never active policy parser/POST-to-book",async()=>{
 for(const path of ["/webhook/insureit-policy-intake-icici-v1",
 "/api/internal/ai-policy-onboarding/auto-book","/rest/v1/policies","/healthz","/"]){
  const r=await fetch(PROXY+path,{method:"POST",body:"{}"});
  assert.equal(r.status,404,path);
 }
 const noGet=await fetch(PROXY+ROUTE);assert.equal(noGet.status,404);
});
test("missing auth and customer/policy payload strictly rejected with no processing",async()=>{
 const r=await fetch(PROXY+ROUTE,{method:"POST",headers:{"Content-Type":"application/json"},
 body:body(randomUUID())});assert.equal(r.status,401);
 const wrong=await fetch(PROXY+ROUTE,{method:"POST",
 headers:{"Content-Type":"application/json","x-insureit-policy-intake-secret":SECRET},
 body:JSON.stringify({kind:"insureit_http_canary_v1",request_id:randomUUID(),test_only:true,
 value:"synthetic-echo",intake_id:"PIR-261202-083DC5"})});
 assert.equal(wrong.status,422);
});
test("proxy preserves delayed upstream response within its read timeout",async()=>{
 const id=randomUUID(),t=performance.now();
 const r=await fetch(PROXY+ROUTE,{method:"POST",
 headers:{"Content-Type":"application/json","x-insureit-policy-intake-secret":SECRET,
 "x-canary-test-delay-ms":"1200"},body:body(id)});
 assert.equal(r.status,200);const v=await r.json();assert.equal(v.request_id,id);
 assert.ok(performance.now()-t>=1150);
});
