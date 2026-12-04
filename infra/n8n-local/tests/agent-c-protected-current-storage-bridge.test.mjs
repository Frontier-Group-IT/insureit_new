import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readCurrentAgentCNonMotorDRequest as read} from "../../../apps/web-portal/lib/agent-c-protected-current-pdf-bridge.mjs";
const hash=b=>createHash("sha256").update(b).digest("hex");
const I="592bff34-6517-4510-9db3-69cc479728b4",D="dc6788e3-2381-455f-b8e2-b8c9bf3b85ff";
const bytes=Buffer.concat([Buffer.from("%PDF-1.7\n"),Buffer.alloc(1400,32),Buffer.from("%%EOF")]);
const page=[
 "IFFCO - TOKIO GENERAL INSURANCE CO. LTD",
 "Contractors Plant and Machinery - Policy Schedule",
 "Insured's name: SYNTHETIC CUSTOMER .","Policy No…………: 98765432",
 "Date of Issuance…………: 25/11/2026","Policy effective from 0 hrs 25/11/2026",
 "To MidNight 24/11/2027","Premises/Project Site:","States: ALL",
 "Risk Location: ALL OVER INDIA","MACHINE Excavator",
 "Year of Manufacture 2026","Model: JCB EXCAVATOR JCB215FM",
 "Machine Type: NEW","Engine No: SYNTHENGINE1234",
 "Serial No: SYNTHCHASSIS12345",
 "Amount 14830.00 0.00 0.00 2669.40 0.00",
 "Total Tax ₹2669.4 Total Value ₹17499.4","Total Sum Insured 6850000",
 "Chassis Number SYNTHCHASSIS12345"
].join("\n");
const flexi=[
 "IFFCO-TOKIO GENERAL INSURANCE CO. LTD",
 "IFFCO TOKIO Flexi Property Protector Policy - Schedule Cum Tax Invoice",
 "Insured SYNTHETIC ORGANISATION PRIVATE LIMITED","Policy Number 12345678",
 "Policy Issuance Date 20/11/2026",
 "Period of Insurance: From: 20/11/2026 To: 19/11/2027",
 "Plot No 123 Synthetic Street, New Delhi Location address",
 "Occupancy Contractors Plant and Machinery - At one location only",
 "Plant & Machinery 784,700.00","Total Sum Insured 784,700.00",
 "Net Premium (Rs.) /Taxable Value 816.49",
 "Total GST Amount (Rs.) 146.97 Total Premium Payable (Rs.) 963"
].join("\n");
const records=id=>({
 policy_intake_requests:{
  id:I,intake_number:id,policy_type:"non_motor",
  processing_lane:"automation",status:"processing",
  final_policy_id:null,assigned_to_profile_id:null,
  storage_bucket:"policy-documents",storage_path:"intakes/"+I+"/source.pdf"
 },
 policy_intake_documents:{
  id:D,intake_id:I,is_current:true,storage_bucket:"policy-documents",
  storage_path:"intakes/"+I+"/source.pdf",mime_type:"application/pdf",
  file_size:bytes.length
 },
 policy_intake_ai_processing_queue:{
  intake_id:I,document_id:D,state:"unsupported",
  parser_id:null,parser_revision:"agent_c_source_20261203",
  extraction_fingerprint:null,lease_id:null,leased_until:null,
  exception_codes:["unsupported_layout"]
 }
});
const stub=(data,change=()=>{})=>{
 let readCount=0,writes=0;
 const q=(table)=>{
  const query={
   select(){return this;},eq(){return this;},
   then(resolve,reject){
    readCount++;change(data,table,readCount);
    return Promise.resolve({data:[structuredClone(data[table])],error:null}).then(resolve,reject);
   }
  };return query;
 };
 const admin={
  from:q,
  storage:{from:bucket=>({download:async path=>{
   if(bucket!=="policy-documents")throw Error("wrong bucket");
   return {data:{arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)},error:null};
  }})}
 };
 return {admin,getReads:()=>readCount,getWrites:()=>writes};
};
const original=(id,p)=>({
 workflowId:"Oum88IdV3q25yJwW",intakeNumber:id,documentId:D,
 originalPdfSha256:hash(bytes),parserRevision:"agent_c_source_20261203",
 parserId:id.endsWith("41FF80")?"agent_c_iffco_cpm_native_pdf_v1":"agent_c_iffco_flexi_native_pdf_v1",
 executionId:"9001",workflowInactive:true,pages:[p],pageTextSha256:[hash(Buffer.from(p))]
});
test("backend read-only current Storage to Agent D request covers CPM and Flexi, no writes",async()=>{
 for(const [id,p,net,round] of [
  ["PIR-261202-41FF80",page,1483000,0],
  ["PIR-261202-9A7F7D",flexi,81649,-46]
 ]){
  const m=stub(records(id));
  const v=await read({intakeNumber:id,admin:m.admin,
   loadTrustedInactiveN8nExecution:async()=>original(id,p),
   extractCurrentPdfPages:async buf=>{assert.equal(hash(buf),hash(bytes));return [p]},
   todayISO:"2026-12-03"});
  assert.equal(v.ok,true,JSON.stringify(v));
  assert.equal(v.privateRpcRequest.p_net_paise,net);
  assert.equal(v.privateRpcRequest.p_rounding_paise,round);
  assert.equal(v.privateRpcRequest.p_source_evidence.agentDOriginalN8nProof.documentId,D);
  assert.equal(v.privateRpcRequest.p_operator_id,null);
  assert.equal(v.privateRpcRequest.p_customer_id,null);
  assert.equal(v.privateRpcRequest.p_insurer_id,null);
  assert.equal(v.protectedSourceCertified,false);
  assert.equal(v.queuePromoted,false);
  assert.equal(v.bookingAuthorized,false);
  assert.equal(m.getReads(),9);
  assert.equal(m.getWrites(),0);
 }
});
test("stale current document replacement detected by independent second registry read",async()=>{
 const d=records("PIR-261202-41FF80");
 const m=stub(d,(rows,table,count)=>{
  if(count===5)rows.policy_intake_documents.id="00000000-0000-4000-8000-000000000001";
 });
 const v=await read({intakeNumber:"PIR-261202-41FF80",admin:m.admin,
  loadTrustedInactiveN8nExecution:async()=>original("PIR-261202-41FF80",page),
  extractCurrentPdfPages:async()=>[page],todayISO:"2026-12-03"});
 assert.equal(v.ok,false);
 assert.equal(v.reason,"source_document_or_queue_changed_during_private_download");
 assert.equal(v.autoBookAllowed,false);
});
test("fake n8n pages and wrong current source fingerprint never produce RPC requests",async()=>{
 const id="PIR-261202-41FF80";
 const m=stub(records(id));
 const bogus=original(id,page);bogus.originalPdfSha256="0".repeat(64);
 const r=await read({intakeNumber:id,admin:m.admin,
  loadTrustedInactiveN8nExecution:async()=>bogus,extractCurrentPdfPages:async()=>[page],
  todayISO:"2026-12-03"});
 assert.equal(r.ok,false);
 assert.equal(r.reason,"current_protected_storage_sha_does_not_match_n8n_original");
 assert.equal(Object.hasOwn(r,"privateRpcRequest"),false);
});
test("manual Marine cannot trigger current source download or any queue transition",async()=>{
 const m=stub(records("PIR-261202-26A988"));
 const x=await read({intakeNumber:"PIR-261202-26A988",admin:m.admin,
  loadTrustedInactiveN8nExecution:async()=>original("PIR-261202-26A988",page),
  extractCurrentPdfPages:async()=>[page],todayISO:"2026-12-03"});
 assert.equal(x.ok,false);
 assert.equal(m.getReads(),0);
 assert.equal(x.autoBookAllowed,false);
});


test("caller-supplied inactive execution object without trusted server loader cannot be admitted",async()=>{
 const id="PIR-261202-41FF80",m=stub(records(id));
 const x=await read({intakeNumber:id,admin:m.admin,
  originalN8nExecution:original(id,page),
  extractCurrentPdfPages:async()=>[page],todayISO:"2026-12-03"});
 assert.equal(x.ok,false);
 assert.equal(x.reason,"protected_server_read_capability_missing");
 assert.equal(m.getReads(),0);
});

test("mismatched private Storage pointer denied before any binary download",async()=>{
 const id="PIR-261202-41FF80",d=records(id);
 d.policy_intake_documents.storage_path="intakes/another/source.pdf";
 let downloads=0;
 const m=stub(d);
 const originalFrom=m.admin.storage.from;
 m.admin.storage.from=(bucket)=>({
  download:async path=>{downloads++;return originalFrom(bucket).download(path);}
 });
 const v=await read({intakeNumber:id,admin:m.admin,
  loadTrustedInactiveN8nExecution:async()=>original(id,page),
  extractCurrentPdfPages:async()=>[page],todayISO:"2026-12-03"});
 assert.equal(v.ok,false);
 assert.equal(v.reason,"current_private_pdf_storage_identity_mismatch");
 assert.equal(downloads,0);
 assert.equal(m.getReads(),3);
});
test("queue or document changed during trusted inactive n8n evidence rejects D handoff",async()=>{
 const id="PIR-261202-41FF80",d=records(id),m=stub(d);
 const v=await read({intakeNumber:id,admin:m.admin,
  loadTrustedInactiveN8nExecution:async()=>{
   // Simulates a concurrent queue lease after the first and second reads.
   d.policy_intake_ai_processing_queue.lease_id="new-worker-lease";
   return original(id,page);
  },
  extractCurrentPdfPages:async()=>[page],todayISO:"2026-12-03"});
 assert.equal(v.ok,false);
 assert.equal(v.reason,"source_document_or_queue_changed_during_attestation");
 assert.equal(Object.hasOwn(v,"privateRpcRequest"),false);
 assert.equal(m.getReads(),9);
});

test("intake pointer changes after n8n evidence cannot evade final source snapshot",async()=>{
 const id="PIR-261202-41FF80",d=records(id),m=stub(d);
 const v=await read({intakeNumber:id,admin:m.admin,
  loadTrustedInactiveN8nExecution:async()=>{
   d.policy_intake_requests.storage_path="intakes/replaced/source.pdf";
   return original(id,page);
  },
  extractCurrentPdfPages:async()=>[page],todayISO:"2026-12-03"});
 assert.equal(v.ok,false);
 assert.equal(v.reason,"source_document_or_queue_changed_during_attestation");
 assert.equal(Object.hasOwn(v,"privateRpcRequest"),false);
});
