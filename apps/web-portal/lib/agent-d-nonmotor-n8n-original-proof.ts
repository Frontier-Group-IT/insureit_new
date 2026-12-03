import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

type NonMotorIntake = "PIR-261202-41FF80" | "PIR-261202-9A7F7D";
type N8nDocumentProof = {
  contract: "insureit-agent-d-original-pdf-v1";
  intakeNumber: NonMotorIntake;
  documentId: string;
  originalPdfSha256: string;
  parserId: string;
  parserRevision: string;
  extractionFingerprint: string;
  sourceFieldDigest: string;
  extractedPageCount: number;
  verifiedChecks: string[];
  exceptionCodes: string[];
};
export type AgentDOriginalN8nProof =
 | {ok:true; executionId:string; proof:N8nDocumentProof}
 | {ok:false; code:string};
const HASH=/^[a-f0-9]{64}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const INACTIVE_WORKFLOW="Oum88IdV3q25yJwW";
const allowed=new Set<NonMotorIntake>(["PIR-261202-41FF80","PIR-261202-9A7F7D"]);
const constantEquals=(a:string,b:string)=>HASH.test(a)&&HASH.test(b)&&
  timingSafeEqual(Buffer.from(a,"hex"),Buffer.from(b,"hex"));
const canon=(value:unknown):unknown=>{
  if(Array.isArray(value))return value.map(canon);
  if(value&&typeof value==="object")
    return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b))
      .map(([k,v])=>[k,canon(v)]));
  return value;
};
/** Hash only exact native source fields/financial/risk values, never browser input. */
export function agentDSourceFieldDigest(source:{
  fields:Record<string,unknown>;premium:Record<string,number>;sourceRisk:Record<string,unknown>
}):string{
  return createHash("sha256").update(JSON.stringify(canon({
    fields:source.fields,premium:source.premium,sourceRisk:source.sourceRisk
  }))).digest("hex");
}
function executionConfig(intakeNumber:NonMotorIntake):string|undefined{
  return intakeNumber==="PIR-261202-41FF80"
    ?process.env.INSUREIT_AGENT_D_N8N_EXECUTION_41FF80
    :process.env.INSUREIT_AGENT_D_N8N_EXECUTION_9A7F7D;
}
/**
 * Fetch actual persisted original-binary execution from the INACTIVE local
 * workflow via authenticated n8n REST, not caller-provided attestation.
 * The API response is not trusted until workflow identity, execution status,
 * current PDF SHA, exact document, page and parsed source digest agree.
 *
 * No n8n execution is started/retried here. Never logs PDF content or token.
 */
export async function verifyAgentDOriginalN8nExecution(input:{
  intakeNumber:NonMotorIntake; documentId:string; originalSha256:string;
  sourceFieldDigest:string;
}):Promise<AgentDOriginalN8nProof>{
  const fail=(code:string):AgentDOriginalN8nProof=>({ok:false,code});
  if(!allowed.has(input.intakeNumber)||!UUID.test(input.documentId)
    ||!HASH.test(input.originalSha256)||!HASH.test(input.sourceFieldDigest))
    return fail("n8n_identity_arguments_invalid");
  const executionId=executionConfig(input.intakeNumber);
  if(!executionId||!/^[1-9][0-9]{0,14}$/.test(executionId))
    return fail("n8n_original_binary_execution_not_recorded");
  const key=process.env.INSUREIT_AGENT_D_N8N_API_KEY;
  if(!key||key.length<20)return fail("n8n_original_api_not_configured");
  // Fixed private HTTPS origin. Never use a user-controlled URL or signed PDF
  // endpoint to retrieve arbitrary execution records.
  const url=new URL("/api/v1/executions/"+executionId,"https://n8n.nishant.uk");
  url.searchParams.set("includeData","true");
  let response:Response;
  try{
    response=await fetch(url,{method:"GET",headers:{"X-N8N-API-KEY":key},
      cache:"no-store",signal:AbortSignal.timeout(10000)});
  }catch{return fail("n8n_execution_unavailable");}
  if(!response.ok)return fail("n8n_execution_unavailable");
  const len=Number(response.headers.get("content-length")||0);
  if(len>2*1024*1024)return fail("n8n_execution_response_oversize");
  let raw:unknown;
  try{
    const body=await response.text();
    if(body.length>2*1024*1024)return fail("n8n_execution_response_oversize");
    raw=JSON.parse(body);
  }catch{return fail("n8n_execution_response_invalid");}
  const x=raw as {
    id?:string|number;workflowId?:string;status?:string;mode?:string;
    data?:{resultData?:{runData?:Record<string,Array<{data?:{main?:Array<Array<{json?:unknown}>>}}>>}}
  };
  if(String(x?.id)!==executionId||x.workflowId!==INACTIVE_WORKFLOW
    ||x.status!=="success"||x.mode!=="manual")
    return fail("n8n_workflow_or_execution_identity_invalid");
  // Reserved exact proof-node name: source-only test executor must populate
  // this from independently extracted REAL binary, not a fake fixture.
  const node=x.data?.resultData?.runData?.["Agent D Verified Original Binary Evidence"];
  if(!Array.isArray(node)||node.length!==1)
    return fail("n8n_original_binary_evidence_node_missing");
  const records=node[0]?.data?.main?.[0];
  if(!Array.isArray(records)||records.length!==1)
    return fail("n8n_original_binary_evidence_ambiguous");
  const p=records[0]?.json as N8nDocumentProof|undefined;
  if(!p||p.contract!=="insureit-agent-d-original-pdf-v1"||
    p.intakeNumber!==input.intakeNumber||p.documentId!==input.documentId||
    !constantEquals(p.originalPdfSha256,input.originalSha256)||
    !constantEquals(p.sourceFieldDigest,input.sourceFieldDigest)||
    !HASH.test(p.extractionFingerprint)||!p.parserId||!p.parserRevision||
    !Number.isInteger(p.extractedPageCount)||p.extractedPageCount<1||
    !Array.isArray(p.verifiedChecks)||p.verifiedChecks.length<10||
    !p.verifiedChecks.every(k=>typeof k==="string"&&k.length>0&&k.length<90)||
    !Array.isArray(p.exceptionCodes)||p.exceptionCodes.length)
    return fail("n8n_original_binary_proof_mismatch");
  return {ok:true,executionId,proof:p};
}
