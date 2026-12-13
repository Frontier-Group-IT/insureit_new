/**
 * Server-internal read-only current Storage/queue acquisition for Agent C
 * IFFCO CPM/Flexi original-binary -> Agent D source-certifier request.
 *
 * Use ONLY under an authenticated INSUREIT server worker with a trusted
 * admin client and a genuine independently captured B inactive n8n result.
 * Do not expose via a public route. This does not mutate any queue, draft,
 * policy, master, document or financial record. Agent D's EXISTING
 * service-role-only atomic RPC is the ONLY permitted future writer.
 */
import {prepareAgentCOriginalNonMotorDProof} from "../../../infra/n8n-local/extensions/agent-c-protected-original-to-d-certifier.mjs";
const EXACT=new Set(["PIR-261202-41FF80","PIR-261202-9A7F7D"]);
const blocked=(intakeNumber,reason)=>({
 ok:false,intakeNumber,reason,protectedSourceCertified:false,
 queuePromoted:false,bookingAuthorized:false,autoBookAllowed:false
});
const required=(r,label)=>{
 if(r?.error||!r?.data)throw Error("agent_c_"+label+"_unavailable");
 return r.data;
};
const onlyOne=(r,label)=>Array.isArray(r)&&r.length===1?r[0]:
 (()=>{throw Error("agent_c_"+label+"_not_unique")})();
const snapshotKey=(intake,doc,queue)=>JSON.stringify({
 intakeId:intake.id,intakeNumber:intake.intake_number,status:intake.status,
 lane:intake.processing_lane,policy:intake.final_policy_id,owner:intake.assigned_to_profile_id,
 intakeBucket:intake.storage_bucket,intakePath:intake.storage_path,
 doc:doc.id,current:doc.is_current,bucket:doc.storage_bucket,path:doc.storage_path,
 mime:doc.mime_type,
 size:doc.file_size,queueId:queue.intake_id,queueDoc:queue.document_id,
 queueState:queue.state,parserId:queue.parser_id,revision:queue.parser_revision,
 fingerprint:queue.extraction_fingerprint,lease:queue.lease_id,
 leaseUntil:queue.leased_until,exceptions:queue.exception_codes
});
/**
 * Supply a real server-side Supabase admin client (never browser/anon) and
 * a page extractor that reads source PDF bytes independently of n8n.
 * The caller MUST have already authenticated the operator and must
 * independently authorize any future nonproduction finalizer invocation.
 *
 * Return only a private incomplete D RPC request. No DB writes here.
 */
export async function readCurrentAgentCNonMotorDRequest({
 intakeNumber,admin,loadTrustedInactiveN8nExecution,extractCurrentPdfPages,todayISO
}={}){
 if(!EXACT.has(intakeNumber))
  return blocked(intakeNumber,"case_not_in_active_agent_c_nonmotor_scope");
 if(!admin?.from||!admin?.storage?.from||typeof extractCurrentPdfPages!=="function"||
    typeof loadTrustedInactiveN8nExecution!=="function")
  return blocked(intakeNumber,"protected_server_read_capability_missing");
 const load=async()=>{
  const intake=onlyOne(required(await admin.from("policy_intake_requests")
   .select("id,intake_number,policy_type,processing_lane,status,final_policy_id,assigned_to_profile_id,storage_bucket,storage_path")
   .eq("intake_number",intakeNumber),"current_intake"),"current_intake");
  const doc=onlyOne(required(await admin.from("policy_intake_documents")
   .select("id,intake_id,is_current,storage_bucket,storage_path,mime_type,file_size")
   .eq("intake_id",intake.id).eq("is_current",true),"current_document"),"current_document");
  const queue=onlyOne(required(await admin.from("policy_intake_ai_processing_queue")
   .select("intake_id,document_id,state,parser_id,parser_revision,extraction_fingerprint,lease_id,leased_until,exception_codes")
   .eq("intake_id",intake.id),"current_queue"),"current_queue");
  return {intake,doc,queue};
 };
 try{
  const before=await load();
  if(before.doc.intake_id!==before.intake.id||
     before.queue.intake_id!==before.intake.id||
     before.queue.document_id!==before.doc.id)
   return blocked(intakeNumber,"current_source_registry_queue_mismatch");
  // An inconsistent intake/document Storage pointer must never be used even
  // for a read. The certifier also checks this, but only AFTER download.
  if(before.doc.storage_bucket!=="policy-documents"||
     before.intake.storage_bucket!==before.doc.storage_bucket||
     before.intake.storage_path!==before.doc.storage_path||
     before.doc.mime_type!=="application/pdf")
   return blocked(intakeNumber,"current_private_pdf_storage_identity_mismatch");
  const fetch=await admin.storage.from(before.doc.storage_bucket).download(before.doc.storage_path);
  if(fetch.error||!fetch.data||typeof fetch.data.arrayBuffer!=="function")
   return blocked(intakeNumber,"protected_private_pdf_download_failed");
  const bytes=Buffer.from(await fetch.data.arrayBuffer());
  if(bytes.length!==before.doc.file_size)
   return blocked(intakeNumber,"protected_pdf_bytes_length_mismatch");
  // Guard concurrent original PDF replacement, reassignment or queue lease.
  const after=await load();
  if(snapshotKey(before.intake,before.doc,before.queue)!==
     snapshotKey(after.intake,after.doc,after.queue))
   return blocked(intakeNumber,"source_document_or_queue_changed_during_private_download");
  // Never accept copied OCR, n8n text, execution IDs or hash claims as
  // caller parameters. A trusted B server connector MUST fetch the actual
  // saved INACTIVE execution after the current PDF/queue race check.
  const trustedRun=await loadTrustedInactiveN8nExecution({
   intakeNumber,documentId:after.doc.id,
   currentPdfSha256:(await import('node:crypto')).createHash('sha256').update(bytes).digest('hex'),
   parserRevision:after.queue.parser_revision
  });
  // A genuine inactive execution/page extraction can be slow. Recheck the
  // entire authoritative registry AFTER attestation and page extraction,
  // rather than trusting only the pre-execution read. Do not form a D request
  // when another actor has replaced the source, lease, or queue state.
  const proof=await prepareAgentCOriginalNonMotorDProof({
   intakeNumber,todayISO,protectedPageExtractor:extractCurrentPdfPages,
   sourceRecord:{intake:after.intake,document:after.doc,queue:after.queue,
    currentProtectedPdfBytes:bytes,
    // Computed locally from the private object actually downloaded;
    // NEVER copied from caller/n8n upload/Storage ETag metadata.
    independentOriginalPdfSha256:(await import("node:crypto")).createHash("sha256").update(bytes).digest("hex")},
   n8nRun:trustedRun
  });
  if(!proof.ok)return proof;
  const finalSnapshot=await load();
  if(snapshotKey(after.intake,after.doc,after.queue)!==
     snapshotKey(finalSnapshot.intake,finalSnapshot.doc,finalSnapshot.queue))
   return blocked(intakeNumber,"source_document_or_queue_changed_during_attestation");
  return proof;
 }catch{
  // Never leak private Storage paths, names, phone or signed URLs.
  return blocked(intakeNumber,"protected_current_source_read_or_attestation_failed");
 }
}
