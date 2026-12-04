import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {prepareAgentCOriginalNonMotorDProof as build,
 sanitizedAgentCDProofReport} from "../extensions/agent-c-protected-original-to-d-certifier.mjs";
const hash=x=>createHash("sha256").update(x).digest("hex");
const cpm=[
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
const I="592bff34-6517-4510-9db3-69cc479728b4",D="dc6788e3-2381-455f-b8e2-b8c9bf3b85ff";
const pdf=Buffer.concat([Buffer.from("%PDF-1.7\n"),Buffer.alloc(1200,32),Buffer.from("%%EOF")]);
const make=(id,pages)=>({
 intakeNumber:id,todayISO:"2026-12-03",
 sourceRecord:{
  currentProtectedPdfBytes:pdf,independentOriginalPdfSha256:hash(pdf),
  intake:{id:I,intake_number:id,policy_type:"non_motor",processing_lane:"automation",
   status:"processing",final_policy_id:null,assigned_to_profile_id:null,
   storage_bucket:"policy-documents",storage_path:"intakes/"+I+"/original.pdf"},
  document:{id:D,intake_id:I,is_current:true,storage_bucket:"policy-documents",
   storage_path:"intakes/"+I+"/original.pdf",mime_type:"application/pdf",file_size:pdf.length},
  queue:{intake_id:I,document_id:D,state:"unsupported",parser_revision:"agent_c_source_20261203",
   parser_id:null,extraction_fingerprint:null,exception_codes:["unsupported_layout"],
   lease_id:null,leased_until:null}
 },
 n8nRun:{intakeNumber:id,documentId:D,workflowId:"Oum88IdV3q25yJwW",
  executionId:"90001",workflowInactive:true,
  parserId:id.endsWith("41FF80")?"agent_c_iffco_cpm_native_pdf_v1":"agent_c_iffco_flexi_native_pdf_v1",
  parserRevision:"agent_c_source_20261203",
  originalPdfSha256:hash(pdf),pages,
  pageTextSha256:pages.map(p=>hash(Buffer.from(p,"utf8")))},
 protectedPageExtractor:async()=>pages
});
test("genuine D args shape from bounded CPM original binary, but no automatic RPC",async()=>{
 const x=await build(make("PIR-261202-41FF80",[cpm]));
 assert.equal(x.ok,true,JSON.stringify(x));
 assert.equal(x.sourcePageCount,1);
 assert.equal(x.dFunction,"certify_and_finalize_agent_d_nonmotor_v1");
 const a=x.privateRpcRequest;
 assert.equal(a.p_product_key,"iffco_cpm");
 assert.equal(a.p_net_paise,1483000);
 assert.equal(a.p_igst_paise,266940);
 assert.equal(a.p_gross_paise,1749940);
 assert.equal(a.p_risk.machineType,"Excavator");
 assert.equal(a.p_risk.projectName,null);
 assert.equal(a.p_source_evidence.agentDOriginalN8nProof.contract,"insureit-agent-d-original-pdf-v1");
 assert.equal(a.p_source_evidence.agentDOriginalN8nProof.executionId,"90001");
 assert.equal(a.p_source_evidence.agentDOriginalN8nProof.originalPdfSha256,hash(pdf));
 assert.equal(a.p_source_evidence.agentDOriginalN8nProof.extractionFingerprint,a.p_fingerprint);
 assert.equal(a.p_operator_id,null);
 assert.equal(a.p_customer_id,null);
 assert.equal(a.p_insurer_id,null);
 assert.equal(x.bookingAuthorized,false);
 assert.equal(x.queuePromoted,false);
 assert.equal(JSON.stringify(sanitizedAgentCDProofReport(x)).includes(hash(pdf)),false);
});
test("Flexi -46 signed rounding reaches D exact SQL function parameters",async()=>{
 const x=await build(make("PIR-261202-9A7F7D",[flexi]));
 assert.equal(x.ok,true,JSON.stringify(x));
 const a=x.privateRpcRequest;
 assert.equal(a.p_product_key,"iffco_flexi");
 assert.equal(a.p_rounding_paise,-46);
 assert.equal(a.p_net_paise,81649);
 assert.equal(a.p_igst_paise,14697);
 assert.equal(a.p_gross_paise,96300);
 assert.equal(a.p_risk.occupancy!==null,true);
 assert.equal(x.protectedSourceCertified,false);
});
test("protected source parity rejects stale original bytes, document, n8n and pages",async()=>{
 const id="PIR-261202-41FF80",base=make(id,[cpm]);
 const cases=[
  {...base,sourceRecord:{...base.sourceRecord,independentOriginalPdfSha256:"0".repeat(64)}},
  {...base,n8nRun:{...base.n8nRun,originalPdfSha256:"b".repeat(64)}},
  {...base,n8nRun:{...base.n8nRun,documentId:"00000000-0000-4000-8000-000000000001"}},
  {...base,n8nRun:{...base.n8nRun,parserRevision:"stale_rev"}},
  {...base,n8nRun:{...base.n8nRun,workflowInactive:false}},
  {...base,n8nRun:{...base.n8nRun,pageTextSha256:["0".repeat(64)]}},
  {...base,protectedPageExtractor:async()=>["different source page text"]},
  {...base,sourceRecord:{...base.sourceRecord,document:{...base.sourceRecord.document,is_current:false}}},
  {...base,sourceRecord:{...base.sourceRecord,queue:{...base.sourceRecord.queue,lease_id:"00000000-0000-4000-8000-000000000001"}}},
  {...base,sourceRecord:{...base.sourceRecord,queue:{...base.sourceRecord.queue,exception_codes:["duplicate_policy"]}}},
  {...base,sourceRecord:{...base.sourceRecord,intake:{...base.sourceRecord.intake,final_policy_id:"00000000-0000-4000-8000-000000000002"}}}
 ];
 for(let i=0;i<cases.length;i++){
  const r=await build(cases[i]);
  assert.equal(r.ok,false,"case "+i);
  assert.equal(r.autoBookAllowed,false);
 }
});
test("source fingerprint cannot be treated as existing queue verified without exact parity",async()=>{
 const base=make("PIR-261202-9A7F7D",[flexi]);
 base.sourceRecord.queue.state="verified";
 base.sourceRecord.queue.parser_id=base.n8nRun.parserId;
 base.sourceRecord.queue.extraction_fingerprint="1".repeat(64);
 const r=await build(base);
 assert.equal(r.ok,false);
 assert.equal(r.reason,"verified_queue_fingerprint_mismatch");
});
test("manual Marine and unassigned products never generate any D RPC args",async()=>{
 for(const id of ["PIR-261202-26A988","PIR-261202-D95E82","PIR-261202-C18AE5"]){
  const x=await build(make(id,[cpm]));
  assert.equal(x.ok,false);
  assert.equal(x.autoBookAllowed,false);
  assert.equal(Object.hasOwn(x,"privateRpcRequest"),false);
 }
});
test("original November issuance outside accepted calendar window cannot yield certified request",async()=>{
 const r=await build({...make("PIR-261202-41FF80",[cpm]),todayISO:"2026-12-16"});
 assert.equal(r.ok,false);
 assert.equal(r.reason,"original_pdf_source_not_agent_d_compatible");
});
