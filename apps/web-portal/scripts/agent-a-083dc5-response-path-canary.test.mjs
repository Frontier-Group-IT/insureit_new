import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { makeSyntheticRequest, testEcho, CANARY_ENDPOINT } from "./agent-a-083dc5-response-path-canary.mjs";
const secret="synthetic-not-production-secret-value-0123456789";
test("Only synthetic fields, no policy/intake/customer/document identity",()=>{
  const obj=makeSyntheticRequest(randomUUID());
  assert.deepEqual(Object.keys(obj),["kind","request_id","test_only","value"]);
  for(const banned of ["intake_id","policy_no","signed_pdf_url","customer","document_id","phone","storage_path"])
    assert.equal(JSON.stringify(obj).includes(banned),false);
});
test("Exact allowlisted echo and final response verified",async()=>{
  const id=randomUUID();let called=0;
  const fetchImpl=async(url,opts)=>{
    called++;
    assert.equal(url,CANARY_ENDPOINT);
    assert.equal(opts.method,"POST");
    assert.equal(opts.redirect,"error");
    assert.equal(opts.cache,"no-store");
    assert.equal(opts.headers["x-insureit-policy-intake-secret"],secret);
    const body=JSON.parse(opts.body);
    assert.deepEqual(body,makeSyntheticRequest(id));
    return {ok:true,status:200,text:async()=>JSON.stringify({
      kind:body.kind,request_id:id,test_only:true,completed:true,
      payload_sha256:createHash("sha256").update(opts.body).digest("hex")})};
  };
  const result=await testEcho({fetchImpl,secret,id});
  assert.equal(result.status,200);assert.equal(result.body.completed,true);assert.equal(called,1);
});
test("Active original extraction webhook and alternate hosts strictly rejected",async()=>{
  for(const url of ["https://n8n.nishant.uk/webhook/insureit-policy-intake-icici-v1",
   "https://insureit.app.n8n.cloud/webhook/insureit-agent-a-http-canary-v1",
   "http://n8n.nishant.uk/webhook/insureit-agent-a-http-canary-v1",
   CANARY_ENDPOINT+"?mode=production"]){
    let calls=0;
    await assert.rejects(testEcho({fetchImpl:()=>{calls++;throw Error("must not call")},url,secret,id:randomUUID()}),/canary_endpoint_not_allowlisted/);
    assert.equal(calls,0);
  }
});
test("Bad secret cannot trigger HTTP",async()=>{
  let calls=0;
  await assert.rejects(testEcho({fetchImpl:()=>{calls++;},secret:"short",id:randomUUID()}),/canary_secret_invalid/);
  assert.equal(calls,0);
});
test("Non-200 and wrong echo response never qualify as healthy",async()=>{
  const id=randomUUID();
  await assert.rejects(testEcho({fetchImpl:async()=>({ok:false,status:502,text:async()=>JSON.stringify({error:"bad gateway"})}),secret,id}),/canary_http_502/);
  await assert.rejects(testEcho({fetchImpl:async()=>({ok:true,status:200,text:async()=>JSON.stringify({kind:"insureit_http_canary_v1",request_id:id,test_only:true,completed:true,payload_sha256:"wrong"})}),secret,id}),/canary_echo_mismatch/);
});
test("No internal database, policy finalizer, worker or retry calls",()=>{
  const source=readFileSync(new URL("./agent-a-083dc5-response-path-canary.mjs",import.meta.url),"utf8");
  for(const banned of ["createSupabaseAdminClient","@supabase/","/auto-book","/api/internal/","claim_ai_auto_booking","finish_ai_auto_booking","policy_intake_requests","policy_intake_ai_icici_od_http502_recovery","INSUREIT_ENABLE_ICICI_OD_083DC5_HTTP502_RETRY"])
    assert.equal(source.includes(banned),false,"unexpected live booking dependency: "+banned);
});
