import "server-only";
import {createHash, randomUUID} from "node:crypto";
import { requestIffcoPaSourceBySignedSource } from "@/lib/policy-intake-n8n-bridge";
import { createCurrentIntakePdfSignedSource } from "@/lib/policy-intake-n8n-signed-source";

import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { isN8nWorkbenchPrimary, previewSemiAutoN8nExtraction } from "@/lib/policy-intake-semi-auto-n8n";
import { assessAiPolicyIntake, acceptedTataAigIssuanceDate, hasVerifiedN8nParserEvidence, ICICI_N8N_IDS, NON_TATA_COMMERCIAL_N8N_IDS, type AiPolicyEvidence, type AiPolicyExceptionCode } from "@/lib/ai-policy-onboarding-eligibility";
import { loadPolicyIntakeDuplicateMatches } from "@/lib/policy-intake-duplicate";
import { policyDateDecision } from "@/lib/policy-date-rule";
import { assessIffcoAutoOnboarding } from "@/lib/policy-iffco-auto-eligibility";
import { assessProductVariantDirectConversion } from "@/lib/policy-product-variant-direct-eligibility";
import { assessNiaNamedAuthorityUnregisteredConversion } from "@/lib/policy-commercial-direct-eligibility";
import { assessNiaAdditionalGcvSource } from "@/lib/policy-nia-additional-gcv-source.mjs";
import {MAGMA_HONDA_CPA_WAIVER_SOURCE} from "@/lib/policy-magma-honda-cpa-waiver-source.mjs";
import { verifiedPolicyManufacturerBrand } from "@/lib/policy-trained-make-alias";
import { resolveApprovedPolicyManufacturer } from "@/lib/vehicle-manufacturer-resolution";
import type { PolicyIntakeOcrField } from "@/lib/policy-intake-ocr-service";
import { fetchAllPages } from "@/lib/fetch-all-pages";
import { isPolicyN8nHealthy } from "@/lib/policy-n8n-health-guard.mjs";
import { AiWorkerStageError, aiWorkerDiagnosticCode } from "@/lib/ai-policy-onboarding-queue-error.mjs";

export type AiQueueState =
  | "pending" | "processing" | "exception" | "verified" | "unsupported" | "failed" | "duplicate";

export type AiQueueDisplay = {
  state: AiQueueState;
  exception_codes: AiPolicyExceptionCode[];
  processed_at: string | null;
  document_id: string;
  parser_id: string | null;
  diagnostic_code: string | null;
  /** Source evidence only, never canonical booking authorization. */
  source_verified: boolean;
};

type Claimed = { intake_id: string; document_id: string; lease_id: string };
type QueueIntake = {
  id: string;
  intake_number: string;
  created_at: string;
  policy_type: string | null;
  status: string;
  ocr_status: string;
  ocr_fields: PolicyIntakeOcrField[] | null;
  customer_mobile: string;
  matched_customer_id: string | null;
  assigned_to_profile_id: string | null;
};
type Customer = { id: string; phone: string; contact_name: string; company_name: string | null };
type Draft = { revision: number; draft_payload: {
  issuanceDate?: string; vehicleClass?: string; make?: string; model?: string;
  capacity?: string; insuredName?: string;
} };
type QueueUpdate = {
  state: AiQueueState; exception_codes: AiPolicyExceptionCode[];
  field_keys: string[]; parser_id: string | null; checks_passed: number;
  extraction_fingerprint: string | null; last_error_code: string | null;
  processed_at: string | null; retry_after: string;
};

const MAX_BATCH = 6; // Drain a bounded backlog without overloading n8n Cloud.
const MAX_CONCURRENT = 3; // Each n8n call can take up to 60 seconds.
const UUID = /^[0-9a-f-]{36}$/i;

function normalizedName(v: string) {
  return v.normalize("NFKC").trim().replace(/\s+/g," ").toUpperCase();
}
function normalizedPhone(v: string) {
  return v.replace(/\D/g,"").slice(-10);
}
function safeCodes(codes: string[]): AiPolicyExceptionCode[] {
  // Each code is from the closed internal taxonomy, never a remote n8n error.
  return [...new Set(codes)] as AiPolicyExceptionCode[];
}
function retryAfter(minutes: number) {
  return new Date(Date.now()+minutes*60_000).toISOString();
}

/** Read-only classification must outlive the ingestion feature flag.
 * Never use this display evidence to authorize or retry a booking.
 */
export async function loadAiQueueDuplicateDisplay(ids:readonly string[]):Promise<Set<string>> {
  const result=new Set<string>();
  if(!ids.length)return result;
  const admin=createSupabaseAdminClient();
  for(let offset=0;offset<ids.length;offset+=100){
    const {data,error}=await admin.from("policy_intake_ai_processing_queue")
      .select("intake_id,state,exception_codes")
      .in("intake_id",ids.slice(offset,offset+100))
      .eq("state","duplicate")
      .contains("exception_codes",["duplicate_policy"]);
    if(error)throw new Error("duplicate_classification_unavailable");
    for(const item of data??[]){
      if(UUID.test(item.intake_id) && item.state==="duplicate"
         &&Array.isArray(item.exception_codes)
         &&item.exception_codes.includes("duplicate_policy"))
        result.add(item.intake_id);
    }
  }
  return result;
}
export type AiDuplicateEvidence={
  intake_id:string;document_id:string;normalized_policy_number:string;
  match_kind:"registered_policy"|"earlier_intake";
  matched_policy_id:string|null;matched_intake_id:string|null;
};
/** Keep match provenance out of the OCR fields and any public API. */
export async function loadAiQueueDuplicateEvidence(ids:readonly string[]):Promise<Map<string,AiDuplicateEvidence>>{
  const out=new Map<string,AiDuplicateEvidence>();
  if(!ids.length)return out;
  const admin=createSupabaseAdminClient();
  for(let start=0;start<ids.length;start+=100){
    const {data,error}=await admin.from("policy_intake_ai_duplicate_match_evidence")
      .select("intake_id,document_id,normalized_policy_number,match_kind,matched_policy_id,matched_intake_id")
      .in("intake_id",ids.slice(start,start+100));
    // Older deployments don't have the evidence table; do not fabricate a reference.
    if(error)return new Map();
    for(const item of data??[]){
      if(UUID.test(item.intake_id))out.set(item.intake_id,item as AiDuplicateEvidence);
    }
  }
  return out;
}
async function recordAiQueueDuplicateEvidence(item:Claimed,match:import("@/lib/policy-intake-duplicate").PolicyIntakeDuplicateMatch):Promise<void>{
  if(!match.normalizedPolicyNumber || !/^[A-Z0-9]{5,100}$/.test(match.normalizedPolicyNumber))return;
  const admin=createSupabaseAdminClient();
  const {error}=await admin.from("policy_intake_ai_duplicate_match_evidence").insert({
    intake_id:item.intake_id,document_id:item.document_id,
    normalized_policy_number:match.normalizedPolicyNumber,
    match_kind:match.kind,
    matched_policy_id:match.kind==="registered_policy"?match.policyId:null,
    matched_intake_id:match.kind==="earlier_intake"?match.intakeId:null,
  });
  // The canonical duplicate classification remains terminal even if optional
  // provenance cannot be saved. Never risk a new booking to repair metadata.
  if(error && error.code!=="23505")
    console.warn("[ai-policy] duplicate evidence persistence unavailable",{code:error.code??"unknown"});
}

export function aiQueueEnabled() {
  return process.env.INSUREIT_AI_QUEUE_ENABLED === "true" && isN8nWorkbenchPrimary();
}

/**
 * Browser list never triggers extraction. Reading this table is entirely
 * optional until its migration is deployed. The table is private and only
 * accessed through this authenticated server-side service client.
 */
export async function loadAiQueueDisplay(ids: readonly string[]): Promise<Map<string,AiQueueDisplay>> {
  const result = new Map<string,AiQueueDisplay>();
  if (!aiQueueEnabled() || !ids.length) return result;
  const admin = createSupabaseAdminClient();
  // Fetch every authorized open Intake in bounded batches, not just the
  // first 75/100 visible rows. Partial reads must not invent eligibility.
  for(let offset=0;offset<ids.length;offset+=100){
    const {data,error} = await admin.from("policy_intake_ai_processing_queue")
      .select("intake_id,document_id,state,exception_codes,processed_at,last_error_code,parser_id,checks_passed,extraction_fingerprint")
      .in("intake_id",ids.slice(offset,offset+100));
    if (error) return new Map<string,AiQueueDisplay>(); // Migration not applied.
    for (const r of data??[]) {
      if (!UUID.test(r.intake_id)) continue;
      result.set(r.intake_id,{
        state:r.state as AiQueueState,
        exception_codes:safeCodes(Array.isArray(r.exception_codes)?r.exception_codes:[]),
        processed_at:r.processed_at??null,
        document_id:r.document_id,
        parser_id:typeof r.parser_id==="string"?r.parser_id:null,
        source_verified:typeof r.parser_id==="string"
          &&Boolean(r.extraction_fingerprint)
          &&hasVerifiedN8nParserEvidence(r.parser_id,Number(r.checks_passed),[]),
        diagnostic_code:typeof r.last_error_code==="string" && (/^(?:n8n|worker)_[a-z0-9_]{1,240}$/.test(r.last_error_code) || r.last_error_code==="existing_active_policy_overlap") ? r.last_error_code : null,
      });
    }
  }
  return result;
}

/** Claims are exclusively service-role RPC with FOR UPDATE SKIP LOCKED. */
export async function processAiQueueBatch(options?: {preferredIntakeId?:string;maxBatch?:number}): Promise<{
  enabled:boolean; claimed:number; processed:number; failed:number;
}> {
  if (!aiQueueEnabled()) return {enabled:false,claimed:0,processed:0,failed:0};
  // The per-minute cron must not consume finite retry attempts during a
  // Cloudflare tunnel outage. Enabled only after the proxy health route is
  // deployed; when unavailable, the queue remains untouched for the next run.
  if(process.env.INSUREIT_AI_N8N_HEALTH_GUARD==="true"){
    const healthy=await isPolicyN8nHealthy(process.env.INSUREIT_N8N_OCR_WEBHOOK_URL);
    if(!healthy) {
      console.warn("[ai-policy] n8n health preflight unavailable; queue claims deferred");
      return {enabled:true,claimed:0,processed:0,failed:0};
    }
  }
  const admin = createSupabaseAdminClient();
  // One coordinated parser revision bumps old exception rows into the bounded
  // recovery worker after deployment, without rewriting OCR/drafts or booking.
  // Include the configured base to preserve operator-controlled versioning;
  // this stable suffix also works when production has a pinned base revision.
  // Parser coverage changes are discovered once per code release. When a
  // NEW insurer/product adapter is added, all previous unsupported/exception
  // rows become eligible for bounded, lease-protected automatic reprocessing.
  // No OCR overwrite or booking is performed by the revision bump itself.
  const registryFingerprint=createHash("sha256")
    .update([...NON_TATA_COMMERCIAL_N8N_IDS,...ICICI_N8N_IDS].sort().join("|"))
    .digest("hex").slice(0,12);
  const parserRevision=((process.env.INSUREIT_AI_QUEUE_PARSER_REVISION||"bridge-v1").trim()
    +"-insured-product-"+registryFingerprint);
  if (parserRevision.length < 1 || parserRevision.length > 80) {
    throw new Error("AI queue parser revision configuration invalid");
  }
  const preferredIntakeId=options?.preferredIntakeId;
  if(preferredIntakeId && !UUID.test(preferredIntakeId)) {
    throw new Error("Invalid immediate policy Intake reference");
  }
  const boundedMax=preferredIntakeId?1:Math.max(1,Math.min(MAX_BATCH,options?.maxBatch??MAX_BATCH));
  // Additive, bounded, revision-keyed replay of source exceptions AFTER an
  // approved parser compatibility rule ships. Never touches successful
  // parsers, verified queues, human drafts, prior booking attempts or PDFs.
  // The migration may be deployed separately; keep the original worker alive.
  if(!preferredIntakeId){
    const replay=await admin.rpc("requeue_ai_policy_rulepack_v1",{p_max:6});
    if(replay.error&&!["42883","PGRST202"].includes(replay.error.code??"")){
      // Fail isolated: a rulepack maintenance fault must not stop proven
      // ICICI/Tata/IFFCO/NIA processing or expend their retry budgets.
      console.warn("[ai-policy] optional source rulepack replay unavailable",{
        code:"source_rulepack_replay_unavailable",
      });
    }
  }
  // Once per current PDF, reassess only old NIA unsupported-model holds
  // after the source-certified V30 release. No global parser revision bump,
  // no booking attempt reset, and no Tata AIG recovery is touched.
  if(!preferredIntakeId){
    const replay=await admin.rpc("requeue_ai_nia_intra_after_rule_v1",{
      p_max:12,
    });
    if(replay.error){
      // Website and migration may release separately. Any other error is
      // operational, never grounds for inventing a verified policy.
      if(!["42883","PGRST202"].includes(replay.error.code??""))
        throw new Error("NIA source-reassessment RPC unavailable");
    }
  }
  const {data,error}=await admin.rpc("claim_policy_intake_ai_queue_v3",{
    p_max:boundedMax,p_parser_revision:parserRevision,
    p_preferred_intake_id:preferredIntakeId??null,
  });
  if (error) throw new Error("AI processing queue is not available; verify its reviewed migration");
  const claimed = (data??[]) as Claimed[];
  let processed=0, failed=0;
  // Bounded concurrency improves throughput while preserving the per-Intake
  // lease and retry budgets. One failed parser cannot fail the whole batch.
  for(let offset=0;offset<claimed.length;offset+=MAX_CONCURRENT){
    const wave=claimed.slice(offset,offset+MAX_CONCURRENT);
    await Promise.all(wave.map(async item=>{
      try {
        await processClaim(item,parserRevision);
        processed++;
      } catch (caught) {
        failed++;
        // Persist only a closed internal stage/kind taxonomy, NEVER raw
        // exceptions or their messages. Old generic worker_retryable_failure
        // concealed the reason even when n8n completed successfully.
        const diagnostic=aiWorkerDiagnosticCode(caught);
        console.warn("[ai-policy] Motor worker failed",{
          intake_id:item.intake_id,document_id:item.document_id,diagnostic
        });
        try {
          await finishClaim(item,{
            state:"failed",exception_codes:["extraction_failed"],field_keys:[],
            parser_id:null,checks_passed:0,extraction_fingerprint:null,
            last_error_code:diagnostic,processed_at:null,retry_after:retryAfter(5),
          });
        } catch {
          // Expired leases remain reclaimable; never forge a successful state.
          console.warn("[ai-policy] Motor worker completion guard unavailable",{
            intake_id:item.intake_id,diagnostic:"worker_queue_finish_unexpected"
          });
        }
      }
    }));
  }
  return {enabled:true,claimed:claimed.length,processed,failed};
}

async function finishClaim(item: Claimed, update: QueueUpdate) {
  const admin=createSupabaseAdminClient();
  // Lease, document and status compare-and-set prevent stale workers from
  // marking a replaced PDF or superseded queue row as verified.
  const {data,error}=await admin.from("policy_intake_ai_processing_queue")
    .update({
      ...update,lease_id:null,leased_until:null,updated_at:new Date().toISOString(),
    }).eq("intake_id",item.intake_id).eq("document_id",item.document_id)
      .eq("lease_id",item.lease_id).eq("state","processing")
      .select("intake_id").maybeSingle<{intake_id:string}>();
  if(error) throw new Error("AI queue completion failed");
  // If no row was updated the claim expired or the current PDF changed.
  return Boolean(data?.intake_id);
}

async function processClaim(item: Claimed, parserRevision: string) {
  // Stage is only used for bounded diagnostics; it has NO effect on booking,
  // leases, current-PDF guards, or downstream eligibility rules.
  let stage="intake_lookup";
  try {
  const admin=createSupabaseAdminClient();
  const {data:intake,error}=await admin.from("policy_intake_requests")
    .select("id,intake_number,created_at,policy_type,status,ocr_status,ocr_fields,customer_mobile,matched_customer_id,assigned_to_profile_id")
    .eq("id",item.intake_id).maybeSingle<QueueIntake>();
  if(error || !intake || !["processing","ready_for_review","in_review","needs_attention"].includes(intake.status)){
    await finishClaim(item,{
      state:"exception",exception_codes:["stale_document"],field_keys:[],
      parser_id:null,checks_passed:0,extraction_fingerprint:null,
      last_error_code:"intake_not_open",processed_at:null,retry_after:retryAfter(60),
    });
    return;
  }

  // A policy number already classified as a duplicate by the canonical
  // Register must be retired from the extraction queue WITHOUT downloading
  // or calling n8n. Never delete the original Intake or its policy copy.
  stage="duplicate_precheck";
  if (intake.ocr_fields?.some(f=>f.key==="policy_number"&&f.value?.trim())) {
    const existingDuplicate=await loadPolicyIntakeDuplicateMatches(admin,[{
      id:intake.id,intake_number:intake.intake_number,status:intake.status,
      created_at:intake.created_at,ocr_fields:intake.ocr_fields,
    }]);
    if(!existingDuplicate.ok)throw new Error("Canonical duplicate lookup unavailable");
    const match=existingDuplicate.matches.get(intake.id);
    if(match){
      const confirmed=await finishClaim(item,{
        state:"duplicate",exception_codes:["duplicate_policy"],field_keys:[],
        parser_id:null,checks_passed:0,extraction_fingerprint:null,
        last_error_code:null,processed_at:new Date().toISOString(),
        retry_after:retryAfter(1440),
      });
      if(confirmed)await recordAiQueueDuplicateEvidence(item,match);
      return;
    }
  }

  // Opt-in PA source review only; never enter the Motor conversion path.
  // Leave the booking hold until the atomic finalizer and release are verified.
  if(intake.policy_type==="non_motor"&&process.env.INSUREIT_AI_IFFCO_PA_SOURCE_REVIEW_ENABLED==="true"){
    stage="n8n_extract";
    if(intake.assigned_to_profile_id){
      await finishClaim(item,{state:"exception",exception_codes:["booking_review_required"],field_keys:[],
        parser_id:null,checks_passed:0,extraction_fingerprint:null,last_error_code:"pa_assigned_review",
        processed_at:new Date().toISOString(),retry_after:retryAfter(1440)});
      return;
    }
    const source=await createCurrentIntakePdfSignedSource(item.intake_id,item.document_id);
    const proof=await requestIffcoPaSourceBySignedSource({intakeId:item.intake_id,documentId:source.documentId,
      requestId:randomUUID(),signedUrl:source.signedUrl});
    if(proof){
      // Recheck current document before recording source evidence; finishClaim
      // separately enforces the original lease/document compare-and-set.
      await createCurrentIntakePdfSignedSource(item.intake_id,item.document_id,source.storagePath);
      const duplicate=await loadPolicyIntakeDuplicateMatches(admin,[{
        id:intake.id,intake_number:intake.intake_number,status:intake.status,created_at:intake.created_at,
        ocr_fields:[{key:"policy_number",label:"Policy number",value:proof.fields.policy_number,confidence:null,page:1,evidence:"Native PDF policy schedule"}],
      }]);
      if(!duplicate.ok)throw Error("Canonical duplicate lookup unavailable");
      const match=duplicate.matches.get(intake.id);
      const completed=await finishClaim(item,{
        state:match?"duplicate":"exception",exception_codes:[match?"duplicate_policy":"booking_review_required"],
        field_keys:Object.keys(proof.fields),parser_id:proof.parserId,checks_passed:proof.checksPassed,
        extraction_fingerprint:proof.fingerprint,last_error_code:match?null:"pa_atomic_booking_pending",
        processed_at:new Date().toISOString(),retry_after:retryAfter(1440),
      });
      if(completed&&match)await recordAiQueueDuplicateEvidence(item,match);
      return;
    }
    // Other non-motor products remain unsupported; no Motor fallback.
  }
  // Only Motor PDFs proceed to the strict independent n8n bridge.
  // The subsequent assessment recognizes trained ICICI and Tata AIG formats;
  // Non-Motor documents remain outside this workflow.
  if (intake.policy_type!==null && intake.policy_type!=="motor") {
    await finishClaim(item,{
      state:"unsupported",exception_codes:["unsupported_layout"],field_keys:[],
      parser_id:null,checks_passed:0,extraction_fingerprint:null,
      last_error_code:null,processed_at:new Date().toISOString(),retry_after:retryAfter(1440),
    });
    return;
  }

  stage="n8n_extract";
  const extraction=await previewSemiAutoN8nExtraction(item.intake_id);
  if (!extraction.ok) {
    const untrained=extraction.reason==="untrained_or_unverified";
    // A recognized parser that rejected the PDF's verification contract is
    // not an untrained layout. Keep its safe diagnostic for the reviewer.
    const safeDiagnostic=extraction.diagnosticCode??"parser_not_trained";
    const bridgeTransportCode=extraction.reason==="unavailable" &&
      /^n8n_(?:bridge_http_failure_(?:401|403|404|405|408|429|500|502|503|504|530)|nontata_http_530)$/.test(safeDiagnostic)
      ? safeDiagnostic : null;
    if(bridgeTransportCode)console.warn("[ai-policy] n8n transient transport",{
      intake_id:item.intake_id,document_id:item.document_id,diagnostic:bridgeTransportCode,
    });
    // Preserve canonical SQL's special 5-to-12-attempt recovery budget,
    // which is keyed to the exact 'n8n_unavailable' string. Only logs gain
    // the HTTP-specific diagnostic; queue state and retry budget do not change.
    // Unknown insurer/product families are a TRAINING gap, not an OCR or PDF
    // integrity failure. Group all same-layout intakes under one actionable
    // product diagnosis and do not burn n8n retries on the same untrained code.
    const layoutNeedsTraining=untrained&&(
      !extraction.diagnosticCode
      || extraction.diagnosticCode.startsWith("n8n_layout_untrained_")
      || extraction.diagnosticCode==="n8n_untrained_layout");
    const validationFailed=untrained&&!layoutNeedsTraining;
    // A timed-out/unavailable n8n call is transient; never call a parser
    // unsupported merely because the service is down. Retry with bounded
    // exponential backoff, and stop conclusively after 12 attempts rather
    // than creating an infinite queue loop or masking it as source evidence.
    const {data:attemptRow}=await admin.from("policy_intake_ai_processing_queue")
      .select("attempts").eq("intake_id",item.intake_id)
      .eq("document_id",item.document_id).eq("lease_id",item.lease_id)
      .maybeSingle<{attempts:number}>();
    const attemptCount=Number(attemptRow?.attempts??1);
    const retryExhausted=!untrained && attemptCount>=12;
    const retryMinutes=untrained||retryExhausted?1440
      :Math.min(360,5*Math.pow(2,Math.max(0,attemptCount-1)));
    await finishClaim(item,{
      state:layoutNeedsTraining?"unsupported":validationFailed||retryExhausted?"exception"
        :untrained?"unsupported":"failed",
      exception_codes:[validationFailed?"extraction_failed":untrained?"unsupported_layout":"extraction_failed"],
      field_keys:[],parser_id:null,checks_passed:0,extraction_fingerprint:null,
      last_error_code:untrained?safeDiagnostic:retryExhausted
        ?"n8n_unavailable_retry_exhausted":"n8n_unavailable",
      processed_at:untrained||retryExhausted?new Date().toISOString():null,
      retry_after:retryAfter(retryMinutes),
    });
    return;
  }
  if (extraction.preview.documentId !== item.document_id) {
    await finishClaim(item,{
      state:"exception",exception_codes:["stale_document"],
      field_keys:[],parser_id:null,checks_passed:0,extraction_fingerprint:null,
      last_error_code:"document_changed",processed_at:null,retry_after:retryAfter(10),
    });
    return;
  }

  const values=new Map(extraction.preview.fields.map(f=>[f.key,f.value]));
  const customerName=normalizedName(values.get("insured_name")??"");
  const phone=normalizedPhone(intake.customer_mobile);
  // All matching is read-only. Never select or create a customer in the worker.
  stage="master_lookup";
  const [{data:matches,error:customerError},{data:draft,error:draftError},
    {data:brands,error:brandsError},{data:related,error:relatedError},
    {data:manufacturers,error:manufacturersError},
    {data:aliases,error:aliasesError},
    {data:manufacturerBrands,error:manufacturerBrandsError},
    {data:segments,error:segmentsError}] = await Promise.all([
    fetchAllPages<Customer,unknown>((from,to)=>admin.from("customers")
      .select("id,phone,contact_name,company_name").ilike("phone","%"+phone)
      .order("id",{ascending:true}).range(from,to).returns<Customer[]>(),200),
    admin.from("policy_intake_onboarding_drafts")
      .select("revision,draft_payload").eq("intake_id",intake.id).maybeSingle<Draft>(),
    admin.from("vehicle_manufacturer_brands")
      .select("brand_name").eq("is_active",true).limit(1000),
    admin.from("policy_intake_requests").select("id,ocr_fields")
      .eq("customer_mobile",intake.customer_mobile).neq("id",intake.id)
      .in("status",["processing","ready_for_review","in_review","needs_attention"])
      .limit(51).returns<Array<{id:string;ocr_fields:PolicyIntakeOcrField[]|null}>>(),
    admin.from("vehicle_manufacturers").select("id,name,display_name,is_active").eq("is_active",true).limit(2000),
    admin.from("vehicle_manufacturer_aliases").select("manufacturer_id,alias,is_active").eq("is_active",true).limit(5000),
    admin.from("vehicle_manufacturer_brands").select("manufacturer_id,brand_name,is_primary,is_active").eq("is_active",true).limit(5000),
    admin.from("vehicle_manufacturer_segments").select("manufacturer_id,segment_code").limit(5000),
  ]);
  if(customerError||draftError||brandsError||relatedError||manufacturersError||aliasesError||manufacturerBrandsError||segmentsError)throw new Error("AI assessment master lookup failed");
  const phoneMatches=(matches??[]).filter(x=>normalizedPhone(x.phone)===phone);
  const exact=phoneMatches.filter(x=>[x.company_name,x.contact_name].some(n=>normalizedName(n??"")===customerName));
  const customerMatch:AiPolicyEvidence["customerMatch"]=((matches?.length??0)>2000) || exact.length>1?"multiple"
    :exact.length===1?"unique_exact":phoneMatches.length?"name_conflict":"none";
  // Multiple distinct customers with the same phone are an exception even if
  // one exact record matches. Never assume a shared phone is unique identity.
  const otherPolicyInsuredDiffers=(related??[]).some(other=>{
    const previousName=normalizedName(other.ocr_fields?.find(f=>f.key==="insured_name")?.value??"");
    return Boolean(previousName&&customerName&&previousName!==customerName);
  });
  const sharedDifferentNames=phoneMatches.some(x=>
    ![x.company_name,x.contact_name].some(n=>normalizedName(n??"")===customerName))
    || otherPolicyInsuredDiffers;
  // The normal register duplicate detector must also run on the NEW n8n
  // policy number. Otherwise a failed Google OCR Intake remains undetectable.
  stage="duplicate_check";
  const duplicate=await loadPolicyIntakeDuplicateMatches(admin,[{
    id:intake.id,intake_number:intake.intake_number,status:intake.status,
    created_at:intake.created_at,ocr_fields:extraction.preview.fields,
  }]);
  if(!duplicate.ok)throw new Error("Canonical duplicate protection unavailable");
  const isDuplicate=duplicate.matches.has(intake.id);
  // Persist independently validated OCR only while this document, lease,
  // empty intake and absent manual draft are atomically confirmed by the DB.
  // Tata AIG TP-only is handled by a separate 16-check RPC. A successful
  // extraction is NOT permission to book or to bypass the canonical preflight.
  const tataTpOnly = extraction.preview.parserId === "tata_aig_private_car_liability_only_n8n_native_pdf"
    || extraction.preview.parserId === "tata_aig_private_car_three_year_tp_n8n_native_pdf";
  // The existing 18-check Tata packages were only assessed in the queue;
  // their verified OCR was never persisted, leaving rows "Processing" despite
  // n8n success. Store the PDF-evidenced fields with a dedicated lease-bound
  // RPC, but do not approve an unverified issuance date or book the policy.
  const tata18 = [
    "tata_aig_private_car_saod_n8n_native_pdf",
    "tata_aig_private_car_package_n8n_native_pdf",
    "tata_aig_private_car_bundled_n8n_native_pdf",
    "tata_aig_two_wheeler_bundled_n8n_native_pdf",
  ].includes(extraction.preview.parserId);
  if((ICICI_N8N_IDS.has(extraction.preview.parserId) || tataTpOnly || tata18)
    && hasVerifiedN8nParserEvidence(extraction.preview.parserId,
      extraction.preview.checksPassed,extraction.preview.warnings)
    && intake.status==="processing"
    && ["pending","processing","failed"].includes(intake.ocr_status)
    && (intake.ocr_fields??[]).length===0
    && !draft) {
    // Each verified parser family uses a lease/document/revision-bound
    // service-only RPC. An existing manual draft or policy never gets replaced.
    const syncName=tataTpOnly
      ? "sync_verified_ai_intake_tata_tp_ocr_v1"
      : tata18
        ? "sync_verified_ai_intake_tata_18_ocr_v1"
        : "sync_verified_ai_intake_ocr_v2";
    stage="verified_ocr_sync";
    const synced=await admin.rpc(syncName,{
      p_intake_id:intake.id,p_document_id:item.document_id,p_lease_id:item.lease_id,
      p_parser_revision:parserRevision,
      p_parser_id:extraction.preview.parserId,
      p_parser_version:extraction.preview.parserVersion,
      p_verified_fields:extraction.preview.fields,p_checks_passed:extraction.preview.checksPassed,
    });
    if(synced.error)throw new Error("Canonical verified OCR synchronization unavailable");
    if(synced.data!==true){
      // Never label unsaved OCR as verified when the transactional guard
      // refused it. Keep the PDF/draft untouched and require fresh review.
      await finishClaim(item,{
        state:"exception",exception_codes:["draft_conflict"],field_keys:[],
        parser_id:extraction.preview.parserId,checks_passed:extraction.preview.checksPassed,
        extraction_fingerprint:extraction.preview.fingerprint,
        last_error_code:"verified_ocr_sync_guard_refused",
        processed_at:null,retry_after:retryAfter(1440),
      });
      return;
    }
  }
  stage="eligibility";
  const model=normalizedName(values.get("vehicle_model")??"");
  const rawMake=normalizedName(values.get("vehicle_make")??"");
  // CHETAK is Bajaj's EV product marque, including BLUE 2903 and
  // 2413 PREMIUM. Independently verified class + fuel allow OEM matching;
  // missing CC/KW still blocks mandatory-field eligibility, never guessed.
  const recognizedChetak=rawMake==="CHETAK"
    && model.length>=2 && model.length<=100
    && ["TWO WHEELER","TWP"].includes(normalizedName(values.get("vehicle_class")??""))
    && normalizedName(values.get("vehicle_fuel_type")??"")==="ELECTRIC";
  // NIA prints TATA MOTOR on its certificate. Accept the canonical
  // TATA brand only under one of TWO independent source-certified contracts:
  // the existing AZURA/Intra family, or exact registered Signa / partial
  // unregistered T.1921 with independently certified zero-CPA tax evidence.
  // Unknown variants remain review-only; never alias the entire NIA insurer.
  const niaSourceInput={
    parserId:extraction.preview.parserId,
    checksPassed:extraction.preview.checksPassed,
    warnings:extraction.preview.warnings,
    fields:extraction.preview.fields,
    commercialPremium:extraction.preview.commercialPremium,
  };
  const niaModelCertified=extraction.preview.parserId==="new_india_cv_native_pdf"
    &&assessNiaNamedAuthorityUnregisteredConversion(niaSourceInput).eligible;
  const niaAdditionalCertified=extraction.preview.parserId==="new_india_cv_native_pdf"
    &&assessNiaAdditionalGcvSource(niaSourceInput).eligible;
  const recognizedNiaTata=(niaModelCertified||niaAdditionalCertified)
    &&rawMake==="TATA MOTOR"
    &&["1918 AZURA","TATA INTRA V30 TRUCK","SIGNA 4832.TK","SIGNA 5532.S","TATA T.1921 UTLRA"].includes(model);
  // The motor master lists marque/brands, not every insurer's legal OEM name.
  // Only exact already-certified insurer/source combinations may use an
  // equivalent brand; a generic unknown make still triggers review.
  const certifiedBrand=verifiedPolicyManufacturerBrand({
    parserId:extraction.preview.parserId,
    checksPassed:extraction.preview.checksPassed,
    warnings:extraction.preview.warnings,make:rawMake,model,
  });
  const make=recognizedChetak?"BAJAJ":recognizedNiaTata?"TATA":certifiedBrand??rawMake;
  const enabledMakes=new Set((brands??[]).map(x=>normalizedName(x.brand_name)));
  // Approved master aliases are shared across insurers. Never infer an OEM from
  // a substring or rewrite PDF fields. An ambiguous alias remains review-only.
  const masterBrand=resolveApprovedPolicyManufacturer({
    make:rawMake,
    vehicleClass:values.get("vehicle_class")??"",
    manufacturers:manufacturers??[],
    aliases:aliases??[],
    brands:manufacturerBrands??[],
    segments:segments??[],
  });
  const matchedManufacturer=enabledMakes.has(make)
    || (recognizedChetak&&[...enabledMakes].some(x=>x.startsWith("BAJAJ AUTO")))
    || Boolean(masterBrand&&enabledMakes.has(normalizedName(masterBrand)));

  const savedDraft=draft?.draft_payload;
  const savedDraftConflictsWithPdf=Boolean(savedDraft && (
    (savedDraft.insuredName && normalizedName(savedDraft.insuredName)!==customerName)
    || (savedDraft.model && normalizedName(savedDraft.model)!==model)
  ));
  // The signed-PDF/printed-receipt Tata rule is a narrowly authorized
  // issuance-date BUSINESS decision, not cryptographic CMS certificate trust.
  // An absent/mismatched signature, untrained parser, failed checks or future
  // date still produces the existing issuance-date exception. No policy is booked.
  const inferredTataDate=acceptedTataAigIssuanceDate({
    parserId:extraction.preview.parserId,checksPassed:extraction.preview.checksPassed,
    warnings:extraction.preview.warnings,fields:extraction.preview.fields,
    issuanceEvidence:extraction.preview.issuanceEvidence,
  });
  const pdfIssuanceDate=values.get("policy_issuance_date")??inferredTataDate??"";
  const issuanceDecision=pdfIssuanceDate?policyDateDecision(pdfIssuanceDate):"invalid";
  const issuanceDateVerified=issuanceDecision!=="invalid"&&issuanceDecision!=="future";
  const bundled=normalizedName(values.get("policy_product")??"")==="BUNDLED";
  // The strict 3005 bridge independently verifies both OD and Third Party
  // dates. Bundled itself is not an exception once both periods were validated.
  // Canonical form derives the associated CPA schedule from verified cover
  // dates; final booking independently validates it through existing rules.
  const verifiedParserEvidence=hasVerifiedN8nParserEvidence(
    extraction.preview.parserId,extraction.preview.checksPassed,extraction.preview.warnings);
  const bundledPeriodsVerified=!bundled||(
    verifiedParserEvidence
    && ["policy_start_date","policy_end_date","third_party_start_date","third_party_end_date"]
      .every(key=>Boolean(values.get(key)))
  );
  const evidence:AiPolicyEvidence = {
    // The strict 3005 parser verifies the Motor business line even for
    // older Intakes lacking the upstream policy_type classification.
    policyType:intake.policy_type??"motor", intakeStatus:intake.status,
    isDuplicate, // Derived from the canonical registered-policy / earlier-Intake detector.
    hasCurrentDocument:true,documentStillCurrent:true,
    parserId:extraction.preview.parserId,
    parserChecksPassed:extraction.preview.checksPassed,
    extractionState:"success" as const,
    extractionWarnings:extraction.preview.warnings,
    fields:extraction.preview.fields.map(f=>({key:f.key,value:f.value})),
    premiumReconciled:verifiedParserEvidence,
    matchedManufacturer,customerMatch,
    sharedPhoneHasDistinctNames:sharedDifferentNames,
    existingCustomerSameIdentity:exact.length>0,
    reviewerAssignedToAnother:false, // A user-specific reviewer check is still mandatory on conversion.
    vehicleOwnerConflict:false,coverageConflict:false, // Preflight must check these, not extraction worker.
    savedDraftConflictsWithPdf,
    issuanceDateVerified,needsDateApproval:issuanceDecision==="otp_required",
    bundledPeriodsVerified,canonicalPreflightPassed:false,
  };
  const assessment=assessAiPolicyIntake(evidence);
  // "Canonical preflight pending" is a future booking step, NOT an error in
  // an extracted PDF. Record correctly extracted Intakes as verified, while
  // never labelling them eligible to book until the real transaction preflight
  // has passed. True duplicate policy numbers remain non-bookable.
  const certifiedIffcoNewVehicle=extraction.preview.parserId==="iffco_tokio_cv_native_pdf"
    &&values.get("vehicle_registration_status")==="registration_pending"
    &&assessIffcoAutoOnboarding({
      parserId:extraction.preview.parserId,
      checksPassed:extraction.preview.checksPassed,
      warnings:extraction.preview.warnings,
      fields:extraction.preview.fields,
      commercialPremium:extraction.preview.commercialPremium,
    }).eligible;
  // A fully validated IFFCO MP/NEW internal reference with independently
  // evidenced provisional state/city does not need manual RTO-prefix
  // confirmation merely to enter canonical booking preflight. Real booking
  // checks, including dates, customer, duplicate, OTP and ownership, remain.
  const niaReview=assessNiaNamedAuthorityUnregisteredConversion({
    parserId:extraction.preview.parserId,checksPassed:extraction.preview.checksPassed,
    warnings:extraction.preview.warnings,fields:extraction.preview.fields,
    commercialPremium:extraction.preview.commercialPremium,
  });
  const codes=assessment.exceptions
    .filter(e=>e.code!=="preflight_pending"
      &&!(certifiedIffcoNewVehicle&&e.code==="registration_pending_review"))
    .map(e=>e.code);
  // The insurer-issued Magma Honda source records no separately charged
  // owner-driver PA after an explicit existing-cover declaration. This
  // describes a printed charge, NOT a legal coverage determination.
  // Never auto-book this new source waiver path before canonical review.
  const magmaSourceWaiver=extraction.preview.parserId==="magma_private_car_package_native_pdf"
    &&extraction.preview.checksPassed===18
    &&extraction.preview.warnings.length===0
    &&extraction.preview.fields.some(f=>f.key==="cpa_premium"&&f.value==="0"
      &&f.evidence===MAGMA_HONDA_CPA_WAIVER_SOURCE);
  if(magmaSourceWaiver&&!isDuplicate&&!codes.includes("booking_review_required"))
    codes.push("booking_review_required");
  // Source-certified UIIC motorcycle TP and bundled car profiles are NOT yet
  // canonical booking authorizations. Retain the exact PDF's verified fields
  // and extraction hash, but always keep these candidates in a review state.
  // No terminal booking attempt or vehicle/customer/policy is created here.
  const uiicMotorcycleTpAdmitted=extraction.preview.parserId==="united_india_motorcycle_tp_native_pdf"
    &&verifiedParserEvidence
    &&assessProductVariantDirectConversion({
      parserId:extraction.preview.parserId,
      checksPassed:extraction.preview.checksPassed,
      warnings:extraction.preview.warnings,
      fields:extraction.preview.fields,
      commercialPremium:extraction.preview.commercialPremium,
    }).eligible;
  // Bundled private-car remains held until its separate OD/TP/CPA mapper
  // is independently certified. Never generalize motorcycle TP admission.
  const uiicSourceOnlyCandidate=[
    "united_india_motorcycle_tp_native_pdf",
    "united_india_private_car_bundled_native_pdf",
  ].includes(extraction.preview.parserId)
    &&verifiedParserEvidence&&!uiicMotorcycleTpAdmitted;
  if(uiicSourceOnlyCandidate&&!isDuplicate&&!codes.includes("booking_review_required"))
    codes.push("booking_review_required");
  // A 16/16 NIA result can be a correct extraction yet still lack the
  // printed CPA/GST or named-authority evidence for direct booking.
  // Do not turn such an intake green just because its generic fields exist.
  if(extraction.preview.parserId==="new_india_cv_native_pdf"
    &&!niaReview.eligible&&!niaAdditionalCertified&&!isDuplicate
    &&!codes.includes("booking_review_required"))
    codes.push("booking_review_required");
  // National GCV record import needs page-6 invoice source evidence.
  // Merely passing 18 extraction checks is insufficient. A zero separate
  // CPA *charge* with full invoice reconciliation may qualify; this does
  // not assert a coverage waiver or bypass any canonical booking check.
  const nationalCpaReview=extraction.preview.parserId==="national_gcv_package_native_pdf"
    &&!extraction.preview.candidateCanonicalPremium;
  if(nationalCpaReview&&!isDuplicate&&!codes.includes("booking_review_required"))
    codes.push("booking_review_required");
  const state:AiQueueState=isDuplicate?"duplicate"
    :assessment.state==="unsupported"?"unsupported"
    :codes.length?"exception":"verified";
  stage="queue_finish";
  const completed=await finishClaim(item,{
    state, exception_codes:codes,field_keys:extraction.preview.fields.map(f=>f.key),
    parser_id:extraction.preview.parserId,
    checks_passed:extraction.preview.checksPassed,
    extraction_fingerprint:extraction.preview.fingerprint,
    last_error_code:magmaSourceWaiver&&!isDuplicate
      ?"magma_owner_driver_pa_waiver_review_required"
      :uiicSourceOnlyCandidate&&!isDuplicate
      ?"uiic_canonical_product_admission_pending"
      :nationalCpaReview&&!isDuplicate
      ?"national_gcv_owner_driver_cpa_unverified"
      :extraction.preview.parserId==="new_india_cv_native_pdf"
      &&!niaReview.eligible&&!niaAdditionalCertified&&!isDuplicate?"nia_"+niaReview.reason:null,
    processed_at:new Date().toISOString(),
    retry_after:retryAfter(1440),
  });
  if(completed && isDuplicate){
    const match=duplicate.matches.get(intake.id);
    if(match)await recordAiQueueDuplicateEvidence(item,match);
  }
  // The same canonical, current-document guard fills only an EMPTY saved
  // n8n issue-date field, never a manual value. A missing PDF-issued date
  // stays blank: do not replace it with today's date or OD/TP start.
  if(completed && (state==="verified" || state==="exception") && !isDuplicate
    && extraction.preview.checksPassed===13 && extraction.preview.warnings.length===0
    && issuanceDateVerified && pdfIssuanceDate){
    stage="issuance_sync";
    const backfill=await admin.rpc("fill_verified_ai_draft_issuance_date_v1",{
      p_intake_id:item.intake_id,p_document_id:item.document_id,
      p_fingerprint:extraction.preview.fingerprint,
      p_issuance_date:pdfIssuanceDate,
    });
    if(backfill.error)console.error("[ai-policy] verified issuance draft sync unavailable");
  }  } catch (error) {
    throw new AiWorkerStageError(stage,error);
  }
}
