#!/usr/bin/env node
/**
 * REPRODUCIBLE AGENT A NONPRODUCTION APPLICATION INTEGRATION HARNESS
 *
 * WARNING: not a successful real-source test by itself. Requires an isolated
 * local Supabase/PostgREST, local INSUREIT app, already completed local n8n
 * extraction of approved private test PDF, and a dedicated local IT actor.
 * Can NEVER address the live INSUREIT Supabase host or Vercel domain.
 *
 * This script performs READ-ONLY source/identity preflight. --execute invokes
 * the existing authenticated local automatic booking endpoint only after the
 * exact two-case private PDF/queue/fingerprint/source guarantees are satisfied.
 * No PDF, customer details, bearer token, signed link or webhook response is logged.
 */
import {readFile} from "node:fs/promises";
import {verifyAgentALocalSavedN8nExecutions} from "./agent-a-verified-n8n-execution.mjs";
import {createHash,createHmac,randomUUID,timingSafeEqual} from "node:crypto";
import {isAbsolute,resolve} from "node:path";

const INTAKES=Object.freeze([
  {number:"PIR-261202-797E39",parser:"iffco_tokio_cv_native_pdf",checks:18},
  {number:"PIR-261201-8D0360",parser:"tata_aig_private_car_saod_n8n_native_pdf",checks:18},
]);
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH=/^[a-f0-9]{64}$/;
const LOOPBACK=new Set(["localhost","127.0.0.1","[::1]","::1"]);

export function guardIsolatedTargets({siteUrl,dbUrl,nodeEnv,explicitIsolation}){
  if(nodeEnv==="production"||explicitIsolation!=="I_CONFIRM_ISOLATED_LOCAL_DATABASE")
    throw Error("isolated_local_environment_not_attested");
  for(const [label,value] of [["site",siteUrl],["supabase",dbUrl]]){
    const u=new URL(value);
    if(!LOOPBACK.has(u.hostname)||u.protocol!=="http:"||u.username||u.password||u.search||u.hash)
      throw Error(label+"_is_not_local_loopback");
    if(u.pathname!=="/")throw Error(label+"_must_be_origin_only");
  }
  if(new URL(siteUrl).origin===new URL(dbUrl).origin)
    throw Error("application_and_supabase_origins_must_differ");
  return{site:new URL(siteUrl).origin,db:new URL(dbUrl).origin};
}
export function validateManifest(items){
  if(!Array.isArray(items)||items.length!==2)throw Error("two_case_manifest_required");
  const matched=new Set();
  for(const item of items){
    const found=INTAKES.find(x=>x.number===item.intakeNumber);
    if(!found||matched.has(item.intakeNumber))throw Error("manifest_case_not_allowlisted");
    matched.add(item.intakeNumber);
    if(!UUID.test(item.intakeId)||!UUID.test(item.documentId)
      ||!HASH.test(item.fingerprint)||!HASH.test(item.pdfSha256)
      ||!isAbsolute(item.localOriginalPdfPath)||typeof item.originalIssuanceDate!=="string"
      ||!/^\d{4}-\d{2}-\d{2}$/.test(item.originalIssuanceDate))
      throw Error("manifest_source_identity_invalid");
  }
  return items;
}
function noCacheHeaders(key){return{
  apikey:key,Authorization:"Bearer "+key,"Cache-Control":"no-store",
  Accept:"application/json",
};}
async function getOne(fetchImpl,db,key,table,filter,fields){
  const u=new URL("/rest/v1/"+table,db);
  u.searchParams.set("select",fields);
  for(const [field,value] of Object.entries(filter))u.searchParams.set(field,"eq."+value);
  const res=await fetchImpl(u,{headers:noCacheHeaders(key),redirect:"error",cache:"no-store"});
  if(!res.ok)throw Error("isolated_"+table+"_read_failed_"+res.status);
  const rows=await res.json();
  if(!Array.isArray(rows)||rows.length!==1)throw Error("isolated_"+table+"_not_unique");
  return rows[0];
}
async function getMany(fetchImpl,db,key,table,filter,fields){
  const u=new URL("/rest/v1/"+table,db);
  u.searchParams.set("select",fields);
  for(const [field,value] of Object.entries(filter))u.searchParams.set(field,"eq."+value);
  const res=await fetchImpl(u,{headers:noCacheHeaders(key),redirect:"error",cache:"no-store"});
  if(!res.ok)throw Error("isolated_"+table+"_read_failed_"+res.status);
  const rows=await res.json();
  if(!Array.isArray(rows))throw Error("isolated_"+table+"_not_an_array");
  return rows;
}
export async function preflight({config,manifest,fetchImpl=fetch,readImpl=readFile}){
  const {site,db}=guardIsolatedTargets(config);
  validateManifest(manifest);
  const key=config.readOnlyServiceKey;
  if(typeof key!=="string"||key.length<32)throw Error("isolated_read_key_missing");
  const all=await getMany(fetchImpl,db,key,"policy_intake_requests",{status:"in_review"},
    "intake_number");
  if(all.length!==2||!INTAKES.every(x=>all.some(y=>y.intake_number===x.number)))
    throw Error("isolated_database_contains_other_open_intakes");
  for(const item of manifest){
    const meta=INTAKES.find(x=>x.number===item.intakeNumber);
    const i=await getOne(fetchImpl,db,key,"policy_intake_requests",
      {id:item.intakeId},"id,intake_number,status,processing_lane,assigned_to_profile_id,storage_bucket,storage_path,final_policy_id");
    const d=await getOne(fetchImpl,db,key,"policy_intake_documents",
      {id:item.documentId},"id,intake_id,is_current,mime_type,file_size,storage_bucket,storage_path");
    const q=await getOne(fetchImpl,db,key,"policy_intake_ai_processing_queue",
      {intake_id:item.intakeId},"intake_id,document_id,state,parser_id,checks_passed,exception_codes,extraction_fingerprint");
    if(i.intake_number!==meta.number||i.status!=="in_review"||i.processing_lane!=="automation"
      ||i.assigned_to_profile_id||i.final_policy_id
      ||!d.is_current||d.id!==item.documentId||d.intake_id!==i.id
      ||d.mime_type!=="application/pdf"||d.storage_bucket!==i.storage_bucket
      ||d.storage_path!==i.storage_path||q.document_id!==d.id
      ||q.state!=="verified"||q.parser_id!==meta.parser
      ||q.checks_passed!==meta.checks||q.exception_codes?.length!==0
      ||q.extraction_fingerprint!==item.fingerprint)
      throw Error("isolated_current_pdf_queue_or_identity_mismatch_"+meta.number.slice(-6));
    // Original source is an approved local test file, never checked into Git.
    const pdf=await readImpl(resolve(item.localOriginalPdfPath));
    const length=pdf.byteLength,sha=createHash("sha256").update(pdf).digest("hex");
    if(length!==d.file_size||pdf.subarray(0,5).toString()!=="%PDF-"
      ||sha!==item.pdfSha256)
      throw Error("isolated_current_pdf_sha_or_size_mismatch_"+meta.number.slice(-6));
    // The manifest/local copy alone cannot prove which bytes are in Storage.
    // Compare against the CURRENT object in the isolated private Storage API.
    if(!/^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(d.storage_bucket)
       ||typeof d.storage_path!=="string"||!d.storage_path
       ||d.storage_path.split("/").some(s=>!s||s==="."||s===".."))
      throw Error("isolated_storage_object_key_invalid");
    const objectPath=[d.storage_bucket,...d.storage_path.split("/")]
      .map(encodeURIComponent).join("/");
    const storageUrl=new URL("/storage/v1/object/authenticated/"+objectPath,db);
    const stored=await fetchImpl(storageUrl,{
      method:"GET",headers:noCacheHeaders(key),redirect:"error",cache:"no-store",
    });
    if(!stored.ok)throw Error("isolated_current_storage_download_failed_"+stored.status);
    const lengthHeader=stored.headers?.get?.("content-length");
    if(lengthHeader!==null&&lengthHeader!==undefined
       &&(!/^\\d+$/.test(lengthHeader)||Number(lengthHeader)!==length))
      throw Error("isolated_current_storage_length_mismatch");
    const storedBytes=Buffer.from(await stored.arrayBuffer());
    if(storedBytes.length!==length
       ||createHash("sha256").update(storedBytes).digest("hex")!==sha)
      throw Error("isolated_current_storage_sha_mismatch_"+meta.number.slice(-6));
  }
  return{ok:true,caseCount:2,localApp:site,localDb:db,
    source:"approved_original_local_test_pdf",
    n8nProof:"queue_verified_after_local_extraction",
    signedIssuanceProof:"must_be_independently_checked_from_Tata_source"};
}
async function attestIsolatedApplication({site,db,config,fetchImpl}){
  const key=config.siteAttestSecret;
  if(typeof key!=="string"||key.length<32)
    throw Error("isolated_site_attestation_key_required");
  const nonce=randomUUID();
  const response=await fetchImpl(new URL(
    "/api/internal/ai-policy-onboarding/agent-a-stage-attestation",site),{
    method:"GET",redirect:"error",cache:"no-store",
    headers:{"x-agent-a-isolation-nonce":nonce},
  });
  if(!response.ok)throw Error("isolated_website_did_not_attest");
  const v=await response.json();
  const n8n=typeof v.n8nOrigin==="string"?new URL(v.n8nOrigin):null;
  if(v.nonce!==nonce||v.supabaseOrigin!==db||!v.exactCaseFlagsEnabled
    ||!n8n||n8n.protocol!=="http:"||!LOOPBACK.has(n8n.hostname)
    ||n8n.origin===db||!HASH.test(v.signature??""))
    throw Error("isolated_website_or_n8n_configuration_mismatch");
  const message=[nonce,db,v.n8nOrigin,"enabled"].join("\n");
  const expected=createHmac("sha256",key).update(message).digest("hex");
  if(!timingSafeEqual(Buffer.from(v.signature,"hex"),Buffer.from(expected,"hex")))
    throw Error("isolated_website_attestation_invalid");
  return v.n8nOrigin;
}
async function verifyTataEvidenceWithProjectCode(pdf,receiptDate){
  // Uses INSUREIT's real CMS detached-signature integrity verifier. No copies
  // or signing material are logged. Requires local installed dependencies.
  const mod=await import("../lib/policy-issuance-signature-evidence.ts");
  return mod.verifyTataAigSigningDateEvidence(Uint8Array.from(pdf),receiptDate);
}
export async function execute({config,manifest,fetchImpl=fetch,readImpl=readFile,
 verifyTataSignature=verifyTataEvidenceWithProjectCode}){
  const proof=await preflight({config,manifest,fetchImpl,readImpl});
  // Mandatory PRE-BOOKING Tata signature integrity: manifest date alone
  // cannot authorize a repaired BH draft or mutate the issuance date.
  const tata=manifest.find(x=>x.intakeNumber==="PIR-261201-8D0360");
  const signedPdf=await readImpl(resolve(tata.localOriginalPdfPath));
  const signature=await verifyTataSignature(signedPdf,tata.originalIssuanceDate);
  if(!signature||signature.verification!=="detached_signature_integrity_verified"
    ||signature.proposedDate!==tata.originalIssuanceDate
    ||signature.receiptDate!==tata.originalIssuanceDate
    ||signature.documentSha256!==tata.pdfSha256)
    throw Error("isolated_tata_original_pdf_signature_not_verified");
  const n8nOrigin=await attestIsolatedApplication({
   site:proof.localApp,db:proof.localDb,config,fetchImpl,
  });
  // Production n8n executions are NEVER copied or replayed. Isolated
  // website/DB/active local n8n evidence must be bound to these two same
  // source-verified documents in read-only completed execution records.
  await verifyAgentALocalSavedN8nExecutions({
    origin:n8nOrigin,workflowId:config.localN8nWorkflowId,
    apiKey:config.localN8nApiKey,manifest,fetchImpl,
  });
  if(config.executionApproval!=="ALLOW_EXACT_TWO_NONPROD_CASES"
    ||typeof config.workerToken!=="string"||config.workerToken.length<32)
    throw Error("isolated_exact_case_execution_not_authorized");
  const before=manifest.map(x=>x.intakeId);
  // Dedicated LOCAL-only endpoint refuses the generic backlog scheduler.
  // No client-selected intake ID can reach any other policy.
  const response=await fetchImpl(new URL("/api/internal/ai-policy-onboarding/agent-a-stage-exact-book",proof.localApp),{
    method:"POST",redirect:"error",cache:"no-store",
    headers:{Authorization:"Bearer "+config.workerToken,"Content-Type":"application/json"},
    body:"{}",
  });
  if(!response.ok)throw Error("isolated_authenticated_site_worker_http_"+response.status);
  // Do not log response body, which might contain booking metadata.
  const created=[];
  for(const id of before){
    const i=await getOne(fetchImpl,proof.localDb,config.readOnlyServiceKey,"policy_intake_requests",
      {id},"id,status,final_policy_id");
    if(i.status!=="completed"||!UUID.test(i.final_policy_id||""))
      throw Error("isolated_canonical_intake_completion_not_proven");
    const p=await getOne(fetchImpl,proof.localDb,config.readOnlyServiceKey,"policies",
      {id:i.final_policy_id},"id,issuance_date,customer_id,vehicle_id");
    const item=manifest.find(x=>x.intakeId===id);
    if(p.issuance_date!==item.originalIssuanceDate||!p.customer_id||!p.vehicle_id)
      throw Error("isolated_canonical_issue_date_or_identity_mismatch");
    for(const table of ["policy_documents","policy_premium_details","policy_payin_details","policy_intermediary_payouts"]){
      const rows=await getMany(fetchImpl,proof.localDb,config.readOnlyServiceKey,table,
        {policy_id:p.id},"policy_id");
      if(rows.length!==1)throw Error("isolated_canonical_"+table+"_not_confirmed");
    }
    created.push(item.intakeNumber);
  }
  return{ok:true,localOnly:true,canonicalCompleted:created,
    source:"private_local_original_pdf_verified_by_sha",
    note:"Tata detached CMS and local completed n8n extraction checked before authenticated booking"};
}
if(process.argv[1]&&import.meta.url===new URL("file://"+process.argv[1]).href){
 const arg=process.argv.find(v=>v==="--execute");
 const manifestPath=process.env.AGENT_A_NONPROD_MANIFEST_PATH;
 if(!manifestPath)throw Error("set_local_private_manifest_path");
 const manifest=JSON.parse(await readFile(manifestPath,"utf8"));
 const config={
  siteUrl:process.env.AGENT_A_NONPROD_SITE_URL,
  dbUrl:process.env.AGENT_A_NONPROD_SUPABASE_URL,
  nodeEnv:process.env.NODE_ENV,
  explicitIsolation:process.env.AGENT_A_ISOLATED_LOCAL_DB_CONFIRMATION,
  readOnlyServiceKey:process.env.AGENT_A_NONPROD_SUPABASE_SERVICE_KEY,
  workerToken:process.env.AGENT_A_NONPROD_SITE_WORKER_TOKEN,
  siteAttestSecret:process.env.AGENT_A_NONPROD_SITE_ATTEST_SECRET,
  localN8nApiKey:process.env.AGENT_A_LOCAL_N8N_API_KEY,
  localN8nWorkflowId:process.env.AGENT_A_LOCAL_N8N_WORKFLOW_ID,
  executionApproval:process.env.AGENT_A_NONPROD_EXACT_EXECUTION,
 };
 const result=arg?await execute({config,manifest}):await preflight({config,manifest});
 console.log(JSON.stringify(result));
}
