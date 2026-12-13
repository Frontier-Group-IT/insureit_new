import "server-only";
import {createHash,timingSafeEqual} from "node:crypto";
import {parseAgentCCanonicalSourcePages} from "../../../infra/n8n-local/extensions/agent-c-five-layout-native-source.mjs";
import {agentDNonMotorIsolatedDatabase} from "@/lib/agent-d-isolated-database";

type NonMotorIntake="PIR-261202-41FF80"|"PIR-261202-9A7F7D";
type VerifiedProof={
 contract:"insureit-agent-d-original-pdf-v2";intakeNumber:NonMotorIntake;
 documentId:string;originalPdfSha256:string;parserId:string;
 parserRevision:string;extractionFingerprint:string;sourceFieldDigest:string;
 extractedPageCount:number;pageTextSha256:string[];
 verifiedChecks:string[];exceptionCodes:string[];
};
export type AgentDOriginalN8nProof=
 | {ok:true;executionId:string;proof:VerifiedProof;originalPages:string[]}
 | {ok:false;code:string};
const HASH=/^[a-f0-9]{64}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const WORKFLOW="Oum88IdV3q25yJwW";
const REVISION="agent_c_original_binary_v2";
const PRODUCT:Record<NonMotorIntake,{parserId:string;layout:string}>={
 "PIR-261202-41FF80":{parserId:"agent_c_iffco_cpm_native_pdf_v1",layout:"iffco_cpm"},
 "PIR-261202-9A7F7D":{parserId:"agent_c_iffco_flexi_native_pdf_v1",layout:"iffco_flexi"}
};
const hash=(v:string|Buffer)=>createHash("sha256").update(v).digest("hex");
const same=(a:string,b:string)=>HASH.test(a)&&HASH.test(b)&&
 timingSafeEqual(Buffer.from(a,"hex"),Buffer.from(b,"hex"));
const canon=(value:unknown):unknown=>{
 if(Array.isArray(value))return value.map(canon);
 if(value&&typeof value==="object")return Object.fromEntries(
  Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canon(v)])
 );
 return value;
};
export function agentDSourceFieldDigest(source:{
 fields:Record<string,unknown>;premium:Record<string,number>;sourceRisk:Record<string,unknown>
}):string{
 return hash(JSON.stringify(canon({fields:source.fields,premium:source.premium,
  sourceRisk:source.sourceRisk})));
}
function configuredExecution(n:NonMotorIntake):string|undefined{
 return n==="PIR-261202-41FF80"?process.env.INSUREIT_AGENT_D_N8N_EXECUTION_41FF80:
 process.env.INSUREIT_AGENT_D_N8N_EXECUTION_9A7F7D;
}
function trustedApiOrigin():URL|null{
 const mode=process.env.INSUREIT_AGENT_D_ISOLATED_RUNTIME;
 const value=process.env.INSUREIT_AGENT_D_N8N_ORIGIN;
 if(mode==="local-cli"){
  if(!agentDNonMotorIsolatedDatabase()||value!=="http://127.0.0.1:5678")return null;
  return new URL(value);
 }
 // Never accept a configurable cloud URL in a public deployment.
 if(!value||value==="https://n8n.nishant.uk")return new URL("https://n8n.nishant.uk");
 return null;
}
type SavedItem={json?:unknown};
type SavedNode={data?:{main?:SavedItem[][]}};
type SavedExecution={
 id?:string|number;workflowId?:string;status?:string;mode?:string;
 data?:{resultData?:{runData?:Record<string,SavedNode[]>}}
};
/**
 * STRICT v2 original-binary contract, no invented n8n node:
 * - B's persisted original PDF SHA256 from the real binary input
 * - C's persisted distinct actual source pages, NOT the uncertified preview
 * - independent private current Storage SHA, document, parser and pages
 * - canonical fields digest RECOMPUTED on both independent page sets.
 *
 * A successful manual n8n execution alone never means booking authority.
 */
export async function verifyAgentDOriginalN8nExecution(input:{
 intakeNumber:NonMotorIntake;intakeId:string;documentId:string;
 originalSha256:string;sourceFieldDigest:string;
 currentPages:string[];
 currentQueue?:{state:string;parserId?:string|null;parserRevision?:string|null;
  fingerprint?:string|null};
}):Promise<AgentDOriginalN8nProof>{
 const fail=(code:string):AgentDOriginalN8nProof=>({ok:false,code});
 const rule=PRODUCT[input.intakeNumber];
 if(!rule||!UUID.test(input.intakeId)||!UUID.test(input.documentId)||
    !HASH.test(input.originalSha256)||!HASH.test(input.sourceFieldDigest)||
    !Array.isArray(input.currentPages)||input.currentPages.length<1||
    input.currentPages.length>20||input.currentPages.some(x=>typeof x!=="string"||!x.trim()))
   return fail("n8n_identity_arguments_invalid");
 const id=configuredExecution(input.intakeNumber);
 if(!id||!/^[1-9][0-9]{0,14}$/.test(id))
   return fail("n8n_original_binary_execution_not_recorded");
 const key=process.env.INSUREIT_AGENT_D_N8N_API_KEY;
 const origin=trustedApiOrigin();
 if(!origin||!key||key.length<20)return fail("n8n_original_api_not_configured");
 const headers={"X-N8N-API-KEY":key};
 async function read(path:string):Promise<unknown>{
  const u=new URL(path,origin!);
  if(u.origin!==origin!.origin)throw Error("n8n_api_origin_mismatch");
  const response=await fetch(u,{method:"GET",headers,cache:"no-store",
    redirect:"error",signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error("n8n_read_unavailable");
  if(Number(response.headers.get("content-length")||0)>16_000_000)
    throw Error("n8n_oversize");
  const data=await response.text();
  if(data.length>16_000_000)throw Error("n8n_oversize");
  return JSON.parse(data);
 }
 let work:{id?:string;active?:boolean};
 let execution:SavedExecution;
 try{
  [work,execution]=await Promise.all([
   read("/api/v1/workflows/"+WORKFLOW) as Promise<typeof work>,
   read("/api/v1/executions/"+id+"?includeData=true") as Promise<SavedExecution>
  ]);
 }catch{return fail("n8n_read_only_execution_or_workflow_unavailable");}
 if(work?.id!==WORKFLOW||work.active!==false)
  return fail("n8n_original_workflow_must_be_inactive");
 if(String(execution?.id)!==id||execution.workflowId!==WORKFLOW||
    execution.status!=="success"||execution.mode!=="manual")
  return fail("n8n_workflow_or_execution_identity_invalid");
 const data=execution.data?.resultData?.runData;
 const binary=data?.["Agent B Original Binary SHA256 (INACTIVE ONLY)"];
 const pagesNode=data?.["Agent C Collect Real Pages (INACTIVE)"];
 const bj=binary?.length===1?binary[0]?.data?.main?.[0]:null;
 const cj=pagesNode?.length===1?pagesNode[0]?.data?.main?.[0]:null;
 if(!Array.isArray(bj)||bj.length!==1||!Array.isArray(cj)||cj.length!==1)
  return fail("n8n_original_binary_or_individual_pages_missing");
 const b=bj[0]?.json as Record<string,unknown>|undefined;
 const c=cj[0]?.json as Record<string,unknown>|undefined;
 if(!b||!c||b.intake_number!==input.intakeNumber||
    b.intake_id!==input.intakeId||b.document_id!==input.documentId||
    !same(String(b.original_pdf_sha256??""),input.originalSha256)||
    b.source_mode!=="saved_original_binary"||
    c.intakeNumber!==input.intakeNumber||!Array.isArray(c.pages)||
    c.sourceVerified===true||c.currentDocumentMatched===true)
  return fail("n8n_saved_original_sha_or_document_identity_mismatch");
 const originalPages=c.pages;
 if(originalPages.length!==input.currentPages.length||
    originalPages.some((v,i)=>typeof v!=="string"||v!==input.currentPages[i]))
  return fail("n8n_individual_pages_do_not_match_current_original");
 const hashes=originalPages.map((v:string)=>hash(v));
 const currentHashes=input.currentPages.map(v=>hash(v));
 if(!hashes.every((h:string,i:number)=>same(h,currentHashes[i])))
  return fail("n8n_original_page_sha_mismatch");
 const parsed=parseAgentCCanonicalSourcePages(originalPages) as {
  ok?:boolean;layout?:string;businessLine?:string;
  fields?:Record<string,unknown>;premium?:Record<string,number>;
  sourceRisk?:Record<string,unknown>;
 };
 if(!parsed?.ok||parsed.layout!==rule.layout||parsed.businessLine!=="non_motor"||
    !parsed.fields||!parsed.premium||!parsed.sourceRisk)
  return fail("n8n_source_parser_rejected");
 const digest=agentDSourceFieldDigest({
  fields:parsed.fields,premium:parsed.premium,sourceRisk:parsed.sourceRisk
 });
 if(!same(digest,input.sourceFieldDigest))
  return fail("n8n_canonical_source_digest_mismatch");
 const queue=input.currentQueue;
 const revision=queue?.state==="verified"?queue.parserRevision:REVISION;
 if(typeof revision!=="string"||!revision.trim())
  return fail("n8n_parser_revision_missing");
 const fingerprint=hash([
  "insureit-agent-c-original-v1",input.intakeId,input.documentId,
  input.originalSha256,rule.parserId,revision,...hashes
 ].join("|"));
 if(queue?.state==="verified"&&(
  queue.parserId!==rule.parserId||queue.fingerprint!==fingerprint))
  return fail("n8n_current_queue_lineage_mismatch");
 const proof:VerifiedProof={
  contract:"insureit-agent-d-original-pdf-v2",
  intakeNumber:input.intakeNumber,documentId:input.documentId,
  originalPdfSha256:input.originalSha256,
  parserId:rule.parserId,parserRevision:revision,extractionFingerprint:fingerprint,
  sourceFieldDigest:digest,extractedPageCount:hashes.length,pageTextSha256:hashes,
  verifiedChecks:[
   "inactive_workflow_metadata","successful_manual_original_run",
   "real_binary_sha256_node","original_intake_id","current_document_uuid",
   "private_storage_pdf_sha256","original_pdf_page_count",
   "individual_source_page_sha256","independent_private_pdf_page_parity",
   "agent_c_native_parser_product","canonical_source_field_digest",
   "versioned_parser_revision","current_queue_fingerprint"
  ],exceptionCodes:[]
 };
 return {ok:true,executionId:id,proof,originalPages:[...originalPages]};
}
