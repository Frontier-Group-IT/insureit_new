import "server-only";
import { createHash } from "node:crypto";
import { agentDNonMotorIsolatedDatabase, agentDNonMotorAttestedRuntime } from "@/lib/agent-d-isolated-database";
import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { requireCapability } from "@/lib/master-data-server";
import { requirePolicyCreator } from "@/lib/policy-access-server";
import { requirePolicyIntakeReviewer, requirePolicyIntakeFinalizer } from "@/lib/policy-intake-server";
import { extractNativePdfTextPages } from "@/lib/policy-ocr-native-pdf";
import { agentDSourceFieldDigest,verifyAgentDOriginalN8nExecution } from "@/lib/agent-d-nonmotor-n8n-original-proof";
import { parseAgentCCanonicalSourcePages } from "../../../infra/n8n-local/extensions/agent-c-five-layout-native-source.mjs";
import {verifyAgentDIffcoOriginalCms} from "@/lib/agent-d-iffco-pdf-cms";
import {mapAgentCToAgentDNonMotorEvidence} from "../../../infra/n8n-local/extensions/agent-c-agent-d-nonmotor-evidence.mjs";
import {readCurrentAgentCNonMotorDRequest} from "@/lib/agent-c-protected-current-pdf-bridge.mjs";

/**
 * Inert internal integration, never a browser action or user-data webhook.
 * The server fetches the currently authoritative private PDF and re-parses its
 * OWN bytes. No caller-supplied fields, SHA, signatures or verified booleans.
 *
 * Agent C's additive parser must first be reviewed/landed unchanged; an absent
 * parser is a hard failure. Agent B's independent n8n current-PDF read must
 * agree on document id and fingerprint. This function is NOT scheduled.
 */
type CertifiedResult =
  | { ok:true; policyId:string; policyCode:string }
  | { ok:false; code:string };
const UUID=/^[0-9a-f]{8}-[0-9a-f-]{27}$/i;
const LEGACY_UNSUPPORTED = new Set(["unsupported_layout", "n8n_untrained_layout"]);
const SHA=/^[0-9a-f]{64}$/;
const clean=(v:unknown)=>String(v??"").trim().replace(/\s+/g," ");
const nameKey=(v:unknown)=>clean(v).normalize("NFKC").toUpperCase();
const str=(v:unknown)=>typeof v==="string"?v.trim():"";
const safeInt=(n:unknown)=>Number.isSafeInteger(n);
const DB_DETERMINISTIC_REJECTIONS=new Set([
  "certification_intake_ineligible","certification_product_ineligible",
  "certification_current_source_mismatch","original_n8n_source_admission_missing",
  "certification_current_queue_not_verified","certification_evidence_invalid",
  "certification_actor_invalid","certification_customer_invalid",
  "certification_partner_invalid","certification_insurer_invalid",
  "intake_not_eligible","certified_source_missing_or_stale",
  "queue_source_mismatch","document_source_mismatch",
  "existing_draft_requires_review","operator_not_authorized","insurer_not_verified",
  "partner_source_conflict","rm_not_active","customer_identity_conflict",
  "issuance_date_requires_review","coverage_requires_review",
  "risk_mapping_incomplete","policy_number_missing","duplicate_policy",
]);
function deterministicSqlFailure(error:{code?:string|null;message?:string|null}|null):string|null{
  if(error?.code!=="P0001")return null;
  const value=error.message?.trim()??"";
  return DB_DETERMINISTIC_REJECTIONS.has(value)?value:null;
}
const expected=new Map([
  ["PIR-261202-41FF80","iffco_cpm"],
  ["PIR-261202-9A7F7D","iffco_flexi"],
]);

/** Code intentionally requires a server-only authenticated automation context. */
export async function certifyAndBookAgentDNonMotor(intakeId:string):Promise<CertifiedResult>{
  if(!UUID.test(intakeId))return {ok:false,code:"invalid_intake_id"};
  if(!agentDNonMotorIsolatedDatabase()||process.env.INSUREIT_AGENT_D_NONMOTOR_CANDIDATE!=="enabled-in-isolated-test")
    return {ok:false,code:"candidate_disabled"};
  const actor=await requireCapability("manage_system","approve");
  if(!["it_super_user","super_admin"].includes(actor.role))
    return {ok:false,code:"actor_role_invalid"};
  await requirePolicyIntakeReviewer();
  await requirePolicyIntakeFinalizer();
  await requirePolicyCreator();
  if(!(await agentDNonMotorAttestedRuntime()))
    return {ok:false,code:"isolated_database_nonce_attestation_failed"};
  const admin=createSupabaseAdminClient();
  const [ir,dr,qr]=await Promise.all([
    admin.from("policy_intake_requests").select("id,intake_number,status,policy_type,processing_lane,assigned_to_profile_id,final_policy_id,storage_bucket,storage_path,customer_mobile,lead_source_id,lead_source_name,lead_source_code,lead_source_type,matched_customer_id").eq("id",intakeId).maybeSingle(),
    admin.from("policy_intake_documents").select("id,is_current,storage_bucket,storage_path,mime_type,file_size").eq("intake_id",intakeId).eq("is_current",true).maybeSingle(),
    admin.from("policy_intake_ai_processing_queue").select("document_id,state,exception_codes,extraction_fingerprint,parser_id,parser_revision,lease_id,leased_until").eq("intake_id",intakeId).maybeSingle(),
  ]);
  const i=ir.data,d=dr.data,q=qr.data;
  if(ir.error||dr.error||qr.error||!i||!d||!q)
    return {ok:false,code:"current_source_unavailable"};
  const product=expected.get(i.intake_number);
  if(!product||i.policy_type!=="non_motor"||i.processing_lane!=="automation"||
     i.final_policy_id||i.assigned_to_profile_id||!["processing","ready_for_review","in_review","needs_attention"].includes(i.status))
    return {ok:false,code:"intake_not_eligible"};
  if(d.id!==q.document_id||d.storage_bucket!==i.storage_bucket||
     d.storage_path!==i.storage_path||d.is_current!==true||
     d.mime_type!=="application/pdf"||!d.storage_path||
     !Number.isSafeInteger(d.file_size)||d.file_size<1024||d.file_size>15*1024*1024||
     !(
       (q.state==="verified"&&q.exception_codes?.length===0&&
         SHA.test(str(q.extraction_fingerprint))&&!!str(q.parser_id))||
       (q.state==="unsupported"&&
         !q.parser_id&&!q.extraction_fingerprint&&!q.lease_id&&!q.leased_until&&
         (q.exception_codes??[]).every((v:string)=>LEGACY_UNSUPPORTED.has(v)))
     ))
    return {ok:false,code:"source_lineage_unverified"};

  // Server downloads original bytes itself. A provided metadata size is not a SHA.
  const downloaded=await admin.storage.from(d.storage_bucket).download(d.storage_path);
  if(downloaded.error||!downloaded.data)return {ok:false,code:"original_pdf_unavailable"};
  const bytes=new Uint8Array(await downloaded.data.arrayBuffer());
  if(bytes.byteLength!==d.file_size||bytes.byteLength<1024||
     Buffer.from(bytes.subarray(0,5)).toString("ascii")!=="%PDF-")
    return {ok:false,code:"original_pdf_mismatch"};
  const sha=createHash("sha256").update(bytes).digest("hex");
  // Expected hash comes from an independent private original-PDF audit.
  // It is not derived from browser data, queue metadata or current Storage.
  const expectedHash=product==="iffco_cpm"
    ?process.env.INSUREIT_AGENT_D_ORIGINAL_PDF_SHA_41FF80
    :process.env.INSUREIT_AGENT_D_ORIGINAL_PDF_SHA_9A7F7D;
  if(!expectedHash||!SHA.test(expectedHash)||sha!==expectedHash)
    return {ok:false,code:"independent_original_pdf_sha_mismatch"};

  const pages=(await extractNativePdfTextPages(bytes,{maxTextPages:20,extendedTimeout:true}))
    .map(page=>page.text);
  if(pages.length<1||pages.some(p=>!p.trim()))
    return {ok:false,code:"native_pdf_source_missing"};

  type Source = {
    ok:boolean;layout:string;businessLine:string;
    fields:Record<string,unknown>;
    premium:Record<string,number>;
    sourceRisk:Record<string,unknown>;
    sourceEvidence:Record<string,unknown>;
    baselineFieldEvidence:Record<string,unknown>;
    extractionIssues:string[];
    canonicalEnrichmentRequired:string[];
    printedSignatureDateEvidence?: {value:string;page:number;label:string}|null;
  };
  const source=parseAgentCCanonicalSourcePages(pages) as Source;
  if(!source?.ok||source.businessLine!=="non_motor"||source.layout!==product||
     !source.fields||!source.premium||!source.sourceRisk)
    return {ok:false,code:"independent_source_parse_rejected"};
  // Agent C also emits non-booking notes (e.g. missing machinery financier,
  // supplementary cover details). Do not reject a source-verified policy
  // merely because optional enrichment is absent; reject all known monetary
  // and identity contradictions and recheck every required field below.
  const fatalSourceIssue=/mismatch|conflict|source_tax_head_unverified|source_tax_total_mismatch|source_taxable_value_mismatch|source_base_addon_net_mismatch/i;
  if((source.extractionIssues??[]).some(issue=>fatalSourceIssue.test(issue)))
    return {ok:false,code:"source_extraction_conflict"};
  if(!source.baselineFieldEvidence?.policyNumber||
     !source.baselineFieldEvidence?.insuredName)
    return {ok:false,code:"printed_identity_unverified"};
  // Agent C normalizes dd/mm/yyyy on the PDF to ISO yyyy-mm-dd. Its generic
  // baseline evidence string lookup only searches for the ISO representation.
  // Check the actual printed date on source page 1, independently of CMS.
  const isoIssue=str(source.fields.issuanceDate);
  const issueParts=/^(\d{4})-(\d{2})-(\d{2})$/.exec(isoIssue);
  if(!issueParts||!pages[0]?.includes(
       issueParts[3]+"/"+issueParts[2]+"/"+issueParts[1]))
    return {ok:false,code:"printed_issuance_date_missing"};
  // Agent C's separately maintained original Non-Motor certifier is a
  // SECOND source-only compatibility gate, not an authorization/bypass.
  // C must agree with the native binary PDF evidence on identity, dates,
  // source risk, individual financial heads and actual signed rounding.
  const ist=new Intl.DateTimeFormat("en-CA",{
    timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"
  }).formatToParts(new Date());
  const datePart=(type:string)=>ist.find(p=>p.type===type)?.value??"";
  const todayISO=[datePart("year"),datePart("month"),datePart("day")].join("-");
  const mapped=mapAgentCToAgentDNonMotorEvidence(i.intake_number,pages,{todayISO});
  const c=mapped.sourceEvidenceCandidate;
  if(!mapped.ok||!mapped.moneySourceReconciled||
      mapped.agentDSqlCompatibilityHolds?.length||!c)
    return {ok:false,code:"agent_c_original_source_sql_compatibility_hold"};
  if(c.product_key!==product||c.policy_number!==str(source.fields.policyNumber)||
     c.insured_name!==str(source.fields.insuredName)||
     c.issuance_date!==str(source.fields.issuanceDate)||
     c.start_date!==str(source.fields.startDate)||
     c.end_date!==str(source.fields.endDate)||
     c.sum_insured_paise!==source.fields.sumInsuredPaise||
     c.net_paise!==source.premium.netPaise||
     c.igst_paise!==source.premium.taxPaise||
     c.rounding_paise!==source.premium.roundingPaise||
     c.gross_paise!==source.premium.grossPaise)
    return {ok:false,code:"agent_c_independent_finance_identity_disagrees"};
  // The insurer broker's external code is NOT INSUREIT's internal POSP/MISP
  // lead-source code. Verify the exact printed IFFCO intermediary identity;
  // independently authorize the submitted lead source against database masters.
  const firstPages=pages.slice(0,2).join("\n");
  if(str(source.sourceRisk.printedBrokerCode)!=="D2000406"||
     !/SANKALP\s+INSURANCE\s+BROKERS\s+PRIV/i.test(firstPages))
    return {ok:false,code:"printed_broker_identity_unverified"};
  const printedSign=source.printedSignatureDateEvidence?.value;
  const signDay=typeof printedSign==="string"
    ?/\b(20\d{2})\.(\d{2})\.(\d{2})\b/.exec(printedSign):null;
  if(!signDay||[signDay[1],signDay[2],signDay[3]].join("-")!==source.fields.issuanceDate)
    return {ok:false,code:"printed_signing_date_disagrees_with_issuance"};
  // Explicit integrity verification of the ACTUAL current private original,
  // not merely the printed signature annotation or an n8n flag.
  const signature=await verifyAgentDIffcoOriginalCms(bytes,str(source.fields.issuanceDate));
  if(!signature||signature.sha256!==sha)
    return {ok:false,code:"original_iffco_cms_integrity_or_date_unverified"};

  const money=source.premium;
  if(![money.netPaise,money.taxPaise,money.roundingPaise,money.stampPaise,money.grossPaise,
       source.fields.sumInsuredPaise].every(safeInt)||
     money.stampPaise!==0||money.roundingPaise< -50||money.roundingPaise>50||
     money.netPaise+money.taxPaise+money.roundingPaise!==money.grossPaise)
    return {ok:false,code:"source_money_mismatch"};
  if(source.sourceRisk.igstPaise!==money.taxPaise ||
     !str(source.sourceRisk.printedBrokerCode))
    return {ok:false,code:"source_tax_or_broker_evidence_unverified"};
  const risk=product==="iffco_cpm"
    ?{
      riskLocation:str(source.fields.riskLocation),
      equipmentSerial:str(source.fields.equipmentSerial),
      machineType:str(source.sourceRisk.machineType),
      equipmentModel:str(source.sourceRisk.equipmentModel),
      sourceRisk:source.sourceRisk,
    }
    :{
      riskLocation:str(source.fields.riskLocation),
      riskPremises:str(source.sourceRisk.riskPremises),
      occupancy:str(source.fields.occupancy),
      sourceRisk:source.sourceRisk,
    };
  if(Object.entries(risk).some(([key,v])=>key!=="sourceRisk"&&!v))
    return {ok:false,code:"source_risk_incomplete"};

  // Read actual INACTIVE n8n execution from the n8n server with a private
  // credential. The original bytes, parsed fields and exact current document
  // must agree; the browser cannot supply execution IDs or verification flags.
  const sourceDigest=agentDSourceFieldDigest({
    fields:source.fields,premium:source.premium,sourceRisk:source.sourceRisk,
  });
  const independent=await verifyAgentDOriginalN8nExecution({
    intakeNumber:i.intake_number as "PIR-261202-41FF80"|"PIR-261202-9A7F7D",
    intakeId:i.id,documentId:d.id,originalSha256:sha,sourceFieldDigest:sourceDigest,
    currentPages:pages,currentQueue:{state:q.state,parserId:q.parser_id,
      parserRevision:q.parser_revision,fingerprint:q.extraction_fingerprint},
  });
  if(!independent.ok)return {ok:false,code:independent.code};
  const originalProof=independent.proof;
  if(q.state==="verified"&&(
    originalProof.extractionFingerprint!==q.extraction_fingerprint||
    originalProof.parserId!==q.parser_id||
    originalProof.parserRevision!==q.parser_revision))
    return {ok:false,code:"n8n_queue_fingerprint_or_parser_mismatch"};
  if(originalProof.parserId!==(product==="iffco_cpm"
      ?"agent_c_iffco_cpm_native_pdf_v1"
      :"agent_c_iffco_flexi_native_pdf_v1"))
    return {ok:false,code:"n8n_product_parser_not_authorized"};
  // Independently invoke Agent C's EXISTING protected Storage bridge,
  // not just C's pure parser. C separately re-reads current intake/doc/queue
  // before and after a SECOND private PDF download, reconstructs individual
  // pages and checks B's authenticated inactive-original proof again.
  // Legacy unsupported queue is never overwritten here: the C versioned
  // revision is derived only in memory, then SQL validates it atomically.
  const cBridge=await readCurrentAgentCNonMotorDRequest({
    intakeNumber:i.intake_number,admin,todayISO,
    loadTrustedInactiveN8nExecution:async claim=>{
      if(claim.intakeNumber!==i.intake_number||claim.documentId!==d.id||
         claim.currentPdfSha256!==sha)
        throw Error("agent_c_original_identity_mismatch");
      return {
        workflowId:"Oum88IdV3q25yJwW",
        executionId:independent.executionId,workflowInactive:true,
        intakeNumber:i.intake_number,documentId:d.id,
        originalPdfSha256:sha,parserId:originalProof.parserId,
        parserRevision:originalProof.parserRevision,
        pages:independent.originalPages,
        pageTextSha256:originalProof.pageTextSha256,
      };
    },
    extractCurrentPdfPages:async original=>{
      const separated=await extractNativePdfTextPages(original,{
        maxTextPages:20,extendedTimeout:true
      });
      return separated.map(page=>page.text);
    }
  });
  const cArgs=cBridge.privateRpcRequest;
  if(!cBridge.ok||!cBridge.verifiedStorageAndN8nByteShaParity||
     !cBridge.independentCurrentPageParity||
     !cBridge.printedFinancialReconciliation||!cArgs)
    return {ok:false,code:"agent_c_protected_storage_bridge_source_hold"};
  if(cArgs.p_intake_id!==i.id||cArgs.p_document_id!==d.id||
     cArgs.p_pdf_sha256!==sha||
     cArgs.p_fingerprint!==originalProof.extractionFingerprint||
     cArgs.p_parser_id!==originalProof.parserId||
     cArgs.p_parser_revision!==originalProof.parserRevision||
     cArgs.p_policy_number!==str(source.fields.policyNumber)||
     cArgs.p_net_paise!==source.premium.netPaise||
     cArgs.p_igst_paise!==source.premium.taxPaise||
     cArgs.p_rounding_paise!==source.premium.roundingPaise||
     cArgs.p_gross_paise!==source.premium.grossPaise)
    return {ok:false,code:"agent_c_protected_certifier_identity_finance_mismatch"};
  // Source-certified identity is resolved ONLY against protected customer master.
  const phone=str(i.customer_mobile);
  if(!/^[6-9][0-9]{9}$/.test(phone))return {ok:false,code:"customer_contact_unverified"};
  const [customers,insurers,partner]=await Promise.all([
    admin.from("customers").select("id,phone,contact_name,company_name").eq("phone",phone).limit(100),
    admin.from("insurance_companies").select("id,name,is_active").eq("is_active",true).ilike("name","%IFFCO%Tokio%"),
    admin.from("intermediaries").select("id,intermediary_code,display_name,intermediary_type,account_status,associate_employee_id").eq("id",i.lead_source_id).maybeSingle(),
  ]);
  if(customers.error||insurers.error||partner.error||!partner.data)
    return {ok:false,code:"protected_master_unavailable"};
  const matching=(customers.data??[]).filter(c=>nameKey(c.company_name||c.contact_name)===nameKey(source.fields.insuredName));
  if(matching.length!==1||(customers.data??[]).length===100||
     (i.matched_customer_id&&i.matched_customer_id!==matching[0].id))
    return {ok:false,code:"customer_identity_ambiguous"};
  if((insurers.data??[]).length!==1)return {ok:false,code:"insurer_master_ambiguous"};
  const p=partner.data;
  if(p.account_status!=="active"||p.intermediary_code!==i.lead_source_code||
     p.intermediary_type!==i.lead_source_type||nameKey(p.display_name)!==nameKey(i.lead_source_name))
    return {ok:false,code:"intermediary_rm_unverified"};
  if(p.associate_employee_id){
    const rm=await admin.from("employees").select("id,department,employment_status").eq("id",p.associate_employee_id).maybeSingle();
    if(rm.error||rm.data?.employment_status!=="active"||rm.data?.department?.toLowerCase()!=="sales")
      return {ok:false,code:"rm_unverified"};
  }

  // Recheck immediately before the guarded SQL certification/finalization.
  // The SQL itself repeats row locks, state/source and identity verification.
  const confirmation=await admin.from("policy_intake_documents").select("id,storage_path").eq("intake_id",intakeId).eq("is_current",true).maybeSingle();
  if(confirmation.error||!confirmation.data||confirmation.data.id!==d.id||confirmation.data.storage_path!==d.storage_path)
    return {ok:false,code:"document_changed_during_certification"};
  const rpcArgs={
    p_intake_id:intakeId,p_document_id:d.id,p_fingerprint:originalProof.extractionFingerprint,
    p_pdf_sha256:sha,p_parser_id:originalProof.parserId,p_parser_revision:originalProof.parserRevision,
    p_operator_id:actor.id,p_customer_id:matching[0].id,p_insurer_id:insurers.data![0].id,
    p_policy_number:str(source.fields.policyNumber),p_product_key:product,
    p_insured_name:str(source.fields.insuredName),
    p_issuance_date:str(source.fields.issuanceDate),
    p_issuance_provenance:"verified_signature_timestamp",
    p_start_date:str(source.fields.startDate),p_end_date:str(source.fields.endDate),
    p_sum_insured_paise:source.fields.sumInsuredPaise,
    p_net_paise:money.netPaise,p_igst_paise:money.taxPaise,
    p_rounding_paise:money.roundingPaise,p_gross_paise:money.grossPaise,
    p_risk:risk,
    p_source_evidence:{
      ...source.sourceEvidence,...source.baselineFieldEvidence,
      pdfSha256:sha,signatureIntegrity:signature.cmsIntegrity,signatureDate:signature.date,
      verifier:"agent-d-private-current-original-v2",
      agentCOriginalSourceEvidence:c.source_evidence,
      agentDOriginalN8nProof:{
        contract:originalProof.contract,workflowId:"Oum88IdV3q25yJwW",
        executionId:independent.executionId,documentId:originalProof.documentId,
        originalPdfSha256:originalProof.originalPdfSha256,
        parserId:originalProof.parserId,parserRevision:originalProof.parserRevision,
        extractionFingerprint:originalProof.extractionFingerprint,
        sourceFieldDigest:originalProof.sourceFieldDigest,
        extractedPageCount:originalProof.extractedPageCount,
        pageTextSha256:originalProof.pageTextSha256,
        verifiedChecks:originalProof.verifiedChecks,
      },
    },
  };
  // One PostgreSQL RPC now owns source certificate, irreversible claim,
  // canonical policy/financial/document writes and final intake status.
  // This avoids a stranded certified-source record on any booking error.
  const booked=await admin.rpc("certify_and_finalize_agent_d_nonmotor_v1",rpcArgs);
  if(booked.error||booked.data?.ok!==true)
    return {ok:false,code:deterministicSqlFailure(booked.error) ??
       "booking_unconfirmed_requires_reconciliation"};
  return {ok:true,policyId:String(booked.data.policyId),policyCode:String(booked.data.policyCode)};
}
