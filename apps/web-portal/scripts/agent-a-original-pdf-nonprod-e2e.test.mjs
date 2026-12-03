import assert from "node:assert/strict";
import {test} from "node:test";
import {createHash,createHmac} from "node:crypto";
import {guardIsolatedTargets,validateManifest,preflight,execute} from "./agent-a-original-pdf-nonprod-e2e.mjs";
const pdf=Buffer.from("%PDF-1.4\nSynthetic data only\n%%EOF");
const sha=createHash("sha256").update(pdf).digest("hex");
const ID1="11111111-1111-4111-8111-111111111111",ID2="22222222-2222-4222-8222-222222222222";
const DOC1="33333333-3333-4333-8333-333333333333",DOC2="44444444-4444-4444-8444-444444444444";
const POL1="55555555-5555-4555-8555-555555555555",POL2="66666666-6666-4666-8666-666666666666";
const entries=[
 {intakeNumber:"PIR-261202-797E39",intakeId:ID1,documentId:DOC1,fingerprint:"a".repeat(64),pdfSha256:sha,localOriginalPdfPath:"/private/nonprod/synthetic-iffco.pdf",originalIssuanceDate:"2026-12-01",n8nExecutionId:"1001"},
 {intakeNumber:"PIR-261201-8D0360",intakeId:ID2,documentId:DOC2,fingerprint:"b".repeat(64),pdfSha256:sha,localOriginalPdfPath:"/private/nonprod/synthetic-tata.pdf",originalIssuanceDate:"2026-11-30",n8nExecutionId:"1002"},
];
const cfg={siteUrl:"http://127.0.0.1:3000/",dbUrl:"http://127.0.0.1:54321/",
 nodeEnv:"test",explicitIsolation:"I_CONFIRM_ISOLATED_LOCAL_DATABASE",
 readOnlyServiceKey:"fake-local-test-only-secret-000000000000",workerToken:"local-worker-secret-00000000000000000000000",
 executionApproval:"ALLOW_EXACT_TWO_NONPROD_CASES",siteAttestSecret:"synthetic-local-app-attestation-1234567890",
 localN8nApiKey:"synthetic-local-n8n-api-key-12345678900123456789",
 localN8nWorkflowId:"0uGscm0WUegvxa6V"};
function mock(override={}){
 const state={executed:false,posts:0,gets:0};
 const fetchImpl=async(target,opts)=>{
  const u=new URL(target),table=u.pathname.split("/").pop(),filter=u.searchParams;
  if(opts.method==="GET"&&u.origin==="http://127.0.0.1:3000"){
    if(u.pathname!=="/api/internal/ai-policy-onboarding/agent-a-stage-attestation")
      throw Error("bad_site_probe");
    const nonce=opts.headers["x-agent-a-isolation-nonce"];
    const v={nonce,supabaseOrigin:"http://127.0.0.1:54321",
      n8nOrigin:"http://127.0.0.1:5678",exactCaseFlagsEnabled:true};
    const msg=[nonce,v.supabaseOrigin,v.n8nOrigin,"enabled"].join("\n");
    v.signature=createHmac("sha256",cfg.siteAttestSecret).update(msg).digest("hex");
    return{ok:true,status:200,json:async()=>override.attestation?override.attestation(v):v};
  }
  if(opts.method==="GET"&&u.origin==="http://127.0.0.1:5678"){
    assert.equal(opts.headers["X-N8N-API-KEY"],cfg.localN8nApiKey);
    assert.equal(u.searchParams.get("includeData"),"true");
    const id=u.pathname.split("/").pop();
    const item=entries.find(x=>x.n8nExecutionId===id);
    if(!item)return{ok:false,status:404};
    const orig=item.intakeNumber==="PIR-261202-797E39"?"upload":"signed";
    const resultNode=item.intakeNumber==="PIR-261202-797E39"
     ?"Return Commercial Review-Only JSON":"Return Tata AIG Review-Only JSON";
    const parser=item.intakeNumber==="PIR-261202-797E39"
     ?"iffco_tokio_cv_native_pdf":"tata_aig_private_car_saod_n8n_native_pdf";
    const request_id="77777777-7777-4777-8777-777777777777";
    const node=json=>[{executionStatus:"success",data:{main:[[{json}]]}}];
    const execution={id,workflowId:cfg.localN8nWorkflowId,status:"success",mode:"webhook",
     data:{resultData:{runData:{
      "Validate Policy Intake Request":node({
        intake_id:item.intakeId,document_id:item.documentId,
        request_id,source_mode:orig}),
      [resultNode]:node({
        intake_id:item.intakeId,document_id:item.documentId,request_id,
        parser_id:parser,ok:true,review_required:true,auto_finalize_allowed:false,
        checks:Object.fromEntries(Array.from({length:18},(_,i)=>["verified_"+i,true])),
        fields:[{key:"policy_issuance_date",value:item.originalIssuanceDate}],
      }),
     }}}};
    if(override.n8nExecution)override.n8nExecution(execution,item,resultNode);
    return{ok:true,status:200,text:async()=>JSON.stringify(execution)};
  }
  if(opts.method==="POST"){
   if(u.origin!=="http://127.0.0.1:3000"||u.pathname!=="/api/internal/ai-policy-onboarding/agent-a-stage-exact-book")throw Error("posted_outside_local");
   state.executed=true;state.posts++;return{ok:true,status:200};
  }
  if(u.origin==="http://127.0.0.1:54321"
     &&u.pathname.startsWith("/storage/v1/object/authenticated/")){
    state.gets++;
    assert.equal(opts.method,"GET");
    assert.equal(opts.headers.apikey,cfg.readOnlyServiceKey);
    const bytes=override.storageBytes??pdf;
    return {ok:true,status:200,headers:{get:()=>String(bytes.length)},
      arrayBuffer:async()=>Uint8Array.from(bytes).buffer};
  }
  if(u.origin!=="http://127.0.0.1:54321")throw Error("read_outside_local");
  state.gets++;
  let rows=[];
  const selected=entries.find(e=>e.intakeId===filter.get("id")?.slice(3)
    ||e.intakeId===filter.get("intake_id")?.slice(3)
    ||e.documentId===filter.get("id")?.slice(3));
  if(table==="policy_intake_requests"){
   if(filter.has("status"))rows=entries.map(e=>({intake_number:e.intakeNumber}));
   else if(selected)rows=[{id:selected.intakeId,intake_number:selected.intakeNumber,status:state.executed?"completed":"in_review",
    processing_lane:"automation",assigned_to_profile_id:null,final_policy_id:state.executed?(selected.intakeId===ID1?POL1:POL2):null,
    storage_bucket:"local-test",storage_path:"private/"+selected.intakeNumber+".pdf"}];
  }else if(table==="policy_intake_documents"&&selected){
   rows=[{id:selected.documentId,intake_id:selected.intakeId,is_current:true,mime_type:"application/pdf",
     file_size:pdf.length,storage_bucket:"local-test",storage_path:"private/"+selected.intakeNumber+".pdf"}];
  }else if(table==="policy_intake_ai_processing_queue"&&selected){
   rows=[{intake_id:selected.intakeId,document_id:selected.documentId,state:"verified",
    parser_id:selected.intakeId===ID1?"iffco_tokio_cv_native_pdf":"tata_aig_private_car_saod_n8n_native_pdf",
    checks_passed:18,exception_codes:[],extraction_fingerprint:selected.fingerprint}];
  }else if(table==="policies"){
   const e=entries.find(x=>(x.intakeId===ID1?POL1:POL2)===filter.get("id")?.slice(3));
   if(state.executed&&e)rows=[{id:e.intakeId===ID1?POL1:POL2,issuance_date:e.originalIssuanceDate,
     customer_id:ID1,vehicle_id:ID2}];
  }else if(["policy_documents","policy_premium_details","policy_payin_details","policy_intermediary_payouts"].includes(table)){
   if(state.executed)rows=[{policy_id:filter.get("policy_id")?.slice(3)}];
  }
  if(override[table])rows=override[table](rows,state,filter)||rows;
  return{ok:true,status:200,json:async()=>rows};
 };
 return {state,fetchImpl};
}
const readImpl=async()=>pdf;
const fakeVerifiedSignature=async(_pdf,receiptDate)=>({
 verification:"detached_signature_integrity_verified",proposedDate:receiptDate,
 receiptDate,documentSha256:sha,
});

test("blocks production URL, Vercel, external Supabase host, and NODE_ENV=production",()=>{
 const bad=[{...cfg,dbUrl:"https://ilzhsfqqjyppzzvfscmh.supabase.co"},
  {...cfg,siteUrl:"https://portal.insureit.in"},
  {...cfg,nodeEnv:"production"},{...cfg,explicitIsolation:""},
  {...cfg,siteUrl:"http://localhost:54321/",dbUrl:"http://localhost:54321/"}];
 for(const x of bad)assert.throws(()=>guardIsolatedTargets(x));
});
test("requires exactly two approved intakes and local immutable private PDF manifest",()=>{
 assert.deepEqual(validateManifest(entries),entries);
 assert.throws(()=>validateManifest([entries[0]]));
 assert.throws(()=>validateManifest([entries[0],entries[0]]));
 assert.throws(()=>validateManifest([{...entries[0],intakeNumber:"PIR-261202-083DC5"},entries[1]]));
 assert.throws(()=>validateManifest([{...entries[0],localOriginalPdfPath:"./test.pdf"},entries[1]]));
});
test("preflight performs ONLY read requests, checks both current PDF SHA and verified queue",async()=>{
 const m=mock();const r=await preflight({config:cfg,manifest:entries,fetchImpl:m.fetchImpl,readImpl});
 assert.equal(r.ok,true);assert.equal(r.caseCount,2);assert.equal(m.state.posts,0);
 assert.ok(m.state.gets>4);
});
test("current isolated Storage bytes must match the original local PDF before any booking",async()=>{
 const m=mock({storageBytes:Buffer.from("%PDF-1.4\\nDifferent private object\\n%%EOF")});
 await assert.rejects(execute({config:cfg,manifest:entries,fetchImpl:m.fetchImpl,readImpl,
   verifyTataSignature:fakeVerifiedSignature}),/storage_length_mismatch|storage_sha_mismatch/);
 assert.equal(m.state.posts,0);
});
test("changed PDF blocks site booking before POST",async()=>{
 const m=mock();await assert.rejects(execute({config:cfg,manifest:entries,fetchImpl:m.fetchImpl,
   readImpl:async()=>Buffer.from("%PDF-1.4\nNOT SAME PDF")}),/pdf_sha_or_size/);
 assert.equal(m.state.posts,0);
});
test("wrong queue fingerprint blocks local site booking",async()=>{
 const m=mock({policy_intake_ai_processing_queue:rows=>rows.map(r=>({...r,extraction_fingerprint:"f".repeat(64)}))});
 await assert.rejects(execute({config:cfg,manifest:entries,fetchImpl:m.fetchImpl,readImpl}),/queue_or_identity/);
 assert.equal(m.state.posts,0);
});
test("unsigned or wrong-date Tata PDF blocks authenticated booking, even with correct SHA and queue",async()=>{
 const m=mock();
 await assert.rejects(execute({config:cfg,manifest:entries,fetchImpl:m.fetchImpl,readImpl,
   verifyTataSignature:async()=>null}),/tata_original_pdf_signature_not_verified/);
 await assert.rejects(execute({config:cfg,manifest:entries,fetchImpl:m.fetchImpl,readImpl,
   verifyTataSignature:async()=>fakeVerifiedSignature(pdf,"2026-11-29")}),
   /tata_original_pdf_signature_not_verified/);
 assert.equal(m.state.posts,0);
});
test("site staging DB mismatch and forged attestation stop booking before POST",async()=>{
 const m=mock({attestation:v=>({...v,supabaseOrigin:"https://ilzhsfqqjyppzzvfscmh.supabase.co"})});
 await assert.rejects(execute({config:cfg,manifest:entries,fetchImpl:m.fetchImpl,readImpl,
 verifyTataSignature:fakeVerifiedSignature}),/website_or_n8n_configuration_mismatch/);
 assert.equal(m.state.posts,0);
 const n=mock({attestation:v=>({...v,signature:"f".repeat(64)})});
 await assert.rejects(execute({config:cfg,manifest:entries,fetchImpl:n.fetchImpl,readImpl,
 verifyTataSignature:fakeVerifiedSignature}),/website_attestation_invalid/);
 assert.equal(n.state.posts,0);
});
test("saved n8n execution wrong parser, source document, incomplete checks or wrong issuance denies booking",async()=>{
 const variants=[
  (x,item,node)=>{x.data.resultData.runData[node][0].data.main[0][0].json.parser_id="fake_parser";},
  (x,item,node)=>{x.data.resultData.runData["Validate Policy Intake Request"][0].data.main[0][0].json.document_id="88888888-8888-4888-8888-888888888888";},
  (x,item,node)=>{x.data.resultData.runData[node][0].data.main[0][0].json.checks.verified_0=false;},
  (x,item,node)=>{x.data.resultData.runData[node][0].data.main[0][0].json.fields[0].value="2026-12-31";},
 ];
 for(const corruption of variants){
  const m=mock({n8nExecution:corruption});
  await assert.rejects(execute({config:cfg,manifest:entries,fetchImpl:m.fetchImpl,readImpl,
    verifyTataSignature:fakeVerifiedSignature}),/local_n8n/);
  assert.equal(m.state.posts,0);
 }
});
test("unapproved local booking stays disabled even with valid source",async()=>{
 const m=mock();
 await assert.rejects(execute({config:{...cfg,executionApproval:""},manifest:entries,
 fetchImpl:m.fetchImpl,readImpl,verifyTataSignature:fakeVerifiedSignature}),/execution_not_authorized/);
 assert.equal(m.state.posts,0);
});
test("simulated local full path validates canonical policy and four financial/doc relations",async()=>{
 const m=mock();
 const r=await execute({config:cfg,manifest:entries,fetchImpl:m.fetchImpl,readImpl,verifyTataSignature:fakeVerifiedSignature});
 assert.equal(r.ok,true);assert.equal(r.canonicalCompleted.length,2);assert.equal(m.state.posts,1);
 // This is a MOCK CONTRACT TEST, not a real original PDF/n8n/website test.
});
