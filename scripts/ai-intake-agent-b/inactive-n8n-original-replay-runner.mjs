import {createHash} from 'node:crypto';
import {buildPrivateBytesInactiveReplayPin,NONPRODUCTION_TARGET} from './original-pdf-binary-replay-adapter.mjs';
// Connector-backed execution. Never invoke active n8n or public HTTP emulators.
export class AgentBReplayError extends Error { constructor(code) { super('AGENT_B_N8N_INTEGRATION_'+code); this.name='AgentBReplayError'; this.code=code; this.retryable=false; } }
const fail=code=>{throw new AgentBReplayError(code)};
const hex=/^[a-f0-9]{64}$/;
const node=(runs,name)=>runs?.[name]?.[0]?.data?.main?.[0]?.[0]?.json;
export async function runInactiveOriginalPdfIntegration({intakeNumber,loadPrivatePdf,n8n,expectedCurrentSha256,expectedParserRevision,expectedDocumentId,replayLedger}){
  if(typeof loadPrivatePdf!=='function'||!n8n||!['getWorkflowDetails','testWorkflow','getWorkflowExecution'].every(k=>typeof n8n[k]==='function'))fail('EXECUTION_CAPABILITIES_NOT_AVAILABLE');
  if(!hex.test(expectedCurrentSha256||'')||typeof expectedParserRevision!=='string'||!expectedParserRevision.trim()||!/^[a-f0-9-]{36}$/i.test(expectedDocumentId||''))fail('INDEPENDENT_SOURCE_ATTESTATION_REQUIRED');
  const meta=await n8n.getWorkflowDetails({workflowId:NONPRODUCTION_TARGET,detailLevel:'execution'});
  if(meta?.workflow?.id!==NONPRODUCTION_TARGET||meta.workflow.active!==false||meta.workflow.activeVersionId!==null||meta.workflow.canExecute!==true)fail('WORKFLOW_NOT_INACTIVE_OR_UNAUTHORIZED');
  const source=await loadPrivatePdf(intakeNumber);
  if(source?.documentId!==expectedDocumentId||source?.parserRevision!==expectedParserRevision||source?.pdfSha256!==expectedCurrentSha256||source?.sourceDocumentIdentityChecked!==true||source?.autoBookAllowed!==false)fail('CURRENT_DOCUMENT_OR_REVISION_CHANGED');
  // An external nonproduction ledger must atomically claim BEFORE n8n executes.
  // A deterministic digest alone never provides at-most-once semantics.
  if(!replayLedger||typeof replayLedger.claim!=='function'||typeof replayLedger.complete!=='function')fail('ATOMIC_REPLAY_LEDGER_REQUIRED');
  const attemptKey=createHash('sha256').update(['agent-b-n8n-v1',intakeNumber,source.documentId,source.pdfSha256,source.parserRevision].join('|')).digest('hex');
  const claim=await replayLedger.claim({key:attemptKey,intakeNumber,documentId:source.documentId,pdfSha256:source.pdfSha256,parserRevision:source.parserRevision});
  if(claim?.claimed!==true||typeof claim.token!=='string'||claim.token.length<8)fail('DUPLICATE_OR_UNCERTAIN_REPLAY_CLAIM');
  const {pinData}=buildPrivateBytesInactiveReplayPin(source);
  const t=await n8n.testWorkflow({workflowId:NONPRODUCTION_TARGET,triggerNodeName:'Manual Only - No Production',pinData,timeout:90});
  if(t.status!=='success'||!/^\d+$/.test(String(t.executionId||'')))fail('ORIGINAL_BINARY_EXECUTION_FAILED');
  const outcome=await n8n.getWorkflowExecution({workflowId:NONPRODUCTION_TARGET,executionId:String(t.executionId),includeData:true,nodeNames:['Agent B Original Binary SHA256 (INACTIVE ONLY)','Agent C Extract Original PDF Pages (INACTIVE)','Agent B Validate Re-extracted PDF (TEST ONLY)','Agent C Verified Source Preview (INACTIVE)','Agent B UIIC Exact Product Insurer Router (READ ONLY)'],truncateData:1});
  if(outcome?.execution?.status!=='success'||!outcome?.data?.resultData?.runData)fail('EXECUTION_RESULT_UNAVAILABLE');
  const runs=outcome.data.resultData.runData;
  const hash=node(runs,'Agent B Original Binary SHA256 (INACTIVE ONLY)')?.original_pdf_sha256;
  if(hash!==expectedCurrentSha256)fail('INACTIVE_N8N_BINARY_HASH_MISMATCH');
  const pdf=node(runs,'Agent C Extract Original PDF Pages (INACTIVE)');
  if(!Number.isInteger(pdf?.numpages)||pdf.numpages<1||!Array.isArray(pdf.text)||pdf.text.length!==pdf.numpages||pdf.text.some(x=>typeof x!=='string'||!x.trim()))fail('INDIVIDUAL_SOURCE_PAGES_NOT_PROVEN');
  const pages=pdf.text.map((value,i)=>({page:i+1,characters:value.length,textSha256:createHash('sha256').update(value,'utf8').digest('hex')}));
  const c=node(runs,'Agent C Verified Source Preview (INACTIVE)');
  const u=node(runs,'Agent B Validate Re-extracted PDF (TEST ONLY)');
  const route=node(runs,'Agent B UIIC Exact Product Insurer Router (READ ONLY)');
  const agentC=/^PIR-261202-(41FF80|9A7F7D|D95E82|C18AE5|26A988)$/.test(intakeNumber);
  if(agentC){
    if(c?.intakeNumber!==intakeNumber||c.pageLevelProvenanceAvailable!==true||c.pagesSupplied!==pdf.numpages||c.autoBookAllowed!==false||c.canonicalBookingTestAllowed!==false)fail('AGENT_C_REVIEW_CONTRACT_INVALID');
  }else if(u?.bookingEligible===true||route?.autoFinalizeAllowed===true)fail('UIIC_UNAUTHORIZED_FINALIZER_FLAG');
  // If n8n or verification failed, leave claim unresolved; an operator must
  // reconcile the actual execution before permitting a new source-version claim.
  const sealed=await replayLedger.complete({key:attemptKey,token:claim.token,executionId:String(t.executionId),documentId:source.documentId,pdfSha256:hash,parserRevision:source.parserRevision});
  if(sealed?.completed!==true)fail('REPLAY_EVIDENCE_COMMIT_UNCERTAIN');
  return {intakeNumber,idempotencyKey:attemptKey,documentId:source.documentId,processingFingerprint:source.fingerprint||null,parserRevision:source.parserRevision,originalPdfSha256:hash,pages,executionId:String(t.executionId),sourceCheckPassed:agentC?c?.sourceTextChecksPassed===true:u?.sourceChecksPassed===true,sourceChecks:agentC?c?.sourceFieldEvidenceCount??0:u?.checksPassed??0,sourceTotalChecks:agentC?null:u?.checksTotal??0,sourceIssues:agentC?c?.sourceAccountingIssues||[]:u?.failedCheckNames||[],sourceAdmissionPassed:false,protectedCanonicalBookingAllowed:false,currentSourceIdentityChecked:true,independentOriginalPdfShaMatched:true,workflowInactive:true,verifiedN8nExecution:true};
}
