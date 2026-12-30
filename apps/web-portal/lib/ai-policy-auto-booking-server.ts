import "server-only";

import { createSupabaseAdminClient } from "@/lib/supabase-admin";
import { createSupabaseWithAccessToken } from "@/lib/auth";
import { withVerifiedPartnerApiToken } from "@/lib/partner-ai-studio-api-context";
import { convertVerifiedAiIntake,reassessVerifiedUiicHaryanaReview, type SemiAutoActionResult } from "@/app/development/ai-policy-onboarding/actions";
import { prepareVerifiedN8nIntakeHandoff } from "@/app/policy-intakes/handoff-actions";
import { withAutomaticPolicyBooking } from "@/lib/ai-policy-auto-booking-context";
import { classifyCanonicalHandoffReview } from "@/lib/policy-canonical-handoff-review.mjs";
import { classifyCanonicalBookingReview } from "@/lib/policy-canonical-booking-reason.mjs";
import { requireCapability } from "@/lib/master-data-server";
import { requirePolicyIntakeReviewer,requirePolicyIntakeFinalizer } from "@/lib/policy-intake-server";
import { requirePolicyCreator } from "@/lib/policy-access-server";
import { certifyAndBookAgentDNonMotor } from "@/lib/agent-d-nonmotor-source-producer";
import { agentDNonMotorIsolatedDatabase } from "@/lib/agent-d-isolated-database";

type Claim={intake_id:string;document_id:string;extraction_fingerprint:string;digitB50ee3Once?:boolean;recovery?:boolean;stranded?:boolean;canonicalRecovery?:boolean;iciciRecovery?:boolean;iciciOdSecondStage?:boolean;iciciOdHttp502Retry?:boolean;reconciledDigit?:boolean;reconciledUiicTractor?:boolean;reconciledIciciUncertain?:boolean;uiicHaryanaReview?:boolean;digitUncertain20261126?:boolean;uiicHaryanaAuthRepair?:boolean;tataBhRepair?:boolean;niaHandoffRecovery?:boolean;niaFinalizerAuthRecovery?:boolean;sbiSwiftVariantRecovery?:boolean;royalSundaramRecovery?:boolean;royalSundaramNameRecovery?:boolean;uiicMotorcycleClassRecovery?:boolean;uiicEf9191SecondStage?:boolean;uiicUk14LpkRecovery?:boolean;uiicPbTataRecovery?:boolean};
type FinalState="booked"|"review_required"|"uncertain";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH=/^[a-f0-9]{64}$/i;
const ALLOWED_REVIEW_FIELDS=new Map([
  // Deterministic, pre-commit source and intake guards must be recorded as
  // actionable reviews, never as a possibly committed booking transaction.
  ["Booking reconciliation","reassessment_precommit_review"],
  ["Extraction","extraction_review"],
  ["Missing verified PDF field","missing_verified_field"],
  ["Policy product","product_mismatch"],
  ["Product variant evidence","product_variant_review"],
  ["Product variant premium","premium_review"],
  ["Commercial evidence","commercial_evidence_review"],
  ["Commercial premium","premium_review"],
  ["Verified commercial fields","commercial_identity_review"],
  ["PDF reconciliation","draft_conflict"],
  ["Owner-driver CPA","cpa_evidence_review"],
  ["Vehicle capacity","vehicle_capacity_review"],
  ["Vehicle identity","vehicle_identity_review"],
  ["Vehicle history","vehicle_history_review"],
  ["Customer identity","customer_identity"],
  ["Policy issuance date","issuance_date_review"],
  ["Saved issuance date","draft_conflict"],
  ["Draft revision","draft_conflict"],
  ["Canonical Intake handoff","canonical_handoff_review"],
  ["Go Digit NEW JCB evidence","source_pdf_review"],
  ["New India evidence","source_pdf_review"],
  ["New India CPA","cpa_evidence_review"],
  ["New India premium","premium_review"],
  ["United India Private Car evidence","source_pdf_review"],
  ["United India Private Car premium","premium_review"],
  ["United India GCV evidence","source_pdf_review"],
  ["United India GCV CPA","cpa_evidence_review"],
  ["United India GCV premium","premium_review"],
  ["IFFCO evidence","source_pdf_review"],
  ["IFFCO CPA","cpa_evidence_review"],
  ["IFFCO premium","premium_review"],
  ["Source PDF","source_pdf_review"],
  ["Date approval","date_approval"],["Customer identity","customer_identity"],
  ["Vehicle ownership","vehicle_ownership"],["Policy history","coverage_conflict"],
  ["Existing active policy","coverage_conflict"],["Insured name","insured_name_mismatch"],
  ["Canonical booking","canonical_booking_review"],["Source PDF","source_pdf_review"],
  ["Canonical Intake handoff","canonical_handoff_review"],
  ["Policy issuance date","issuance_date_review"],["Premium","premium_review"],
  ["Product variant evidence","product_variant_review"],
  ["Product variant premium","product_variant_premium_review"],
  ["Verified commercial fields","commercial_identity_review"],
  ["PDF reconciliation","pdf_reconciliation_review"],
  ["Owner-driver CPA","cpa_selection_review"],
  ["Manufacturer","manufacturer_review"],["Automation","automation_disabled"],
]);
export function autoBookingEnabled(){
  return process.env.INSUREIT_AI_AUTO_BOOKING_ENABLED==="true";
}
function configuredCredentials(){
  const email=process.env.INSUREIT_AI_AUTO_BOOKING_OPERATOR_EMAIL;
  const password=process.env.INSUREIT_AI_AUTO_BOOKING_OPERATOR_PASSWORD;
  if(!email||!password||password.length<16)throw Error("auto_booking_operator_not_configured");
  return {email,password};
}

/** Always obtain a fresh server-verified session for an actual active IT operator.
 * Never use the service-role key as a replacement for policy authorization.
 */
async function verifiedOperatorToken(){
  const {email,password}=configuredCredentials();
  const client=createSupabaseWithAccessToken();
  const {data,error}=await client.auth.signInWithPassword({email,password});
  if(error||!data.session?.access_token||!data.user)throw Error("auto_booking_operator_auth_failed");
  // Existing finalizer, reviewer, create-policy and manage-system gates are
  // independently enforced by convertVerifiedAiIntake for this JWT.
  return data.session.access_token;
}
function safeReason(fields:readonly {field:string;message?:string}[]):{state:FinalState;code:string}{
  const candidate=fields.map(f=>classifyCanonicalHandoffReview(f) ?? classifyCanonicalBookingReview(f) ?? ALLOWED_REVIEW_FIELDS.get(f.field)).find(Boolean);
  // A controlled validation rejection is review-required; an unclassified
  // result is uncertain and MUST NOT be replayed automatically.
  return candidate?{state:"review_required",code:candidate}:{state:"uncertain",code:"conversion_outcome_unknown"};
}
async function finish(claim:Claim,state:FinalState,code:string|null,policyId:string|null){
  const admin=createSupabaseAdminClient();
  const {data,error}=await admin.rpc(claim.royalSundaramNameRecovery?"finish_ai_auto_booking_royal_sundaram_name_recovery_v1":claim.royalSundaramRecovery?"finish_ai_auto_booking_royal_sundaram_recovery_v1":claim.digitB50ee3Once?"finish_ai_auto_booking_digit_b50ee3_once_v1":claim.uiicPbTataRecovery?"finish_ai_auto_booking_uiic_pb_tata_v1":claim.uiicUk14LpkRecovery?"finish_ai_auto_booking_uiic_uk14_lpk_v1":claim.uiicEf9191SecondStage?"finish_ai_auto_booking_uiic_ef9191_second_stage_v1":claim.uiicMotorcycleClassRecovery?"finish_ai_auto_booking_uiic_motorcycle_tp_class_recovery_v1":claim.sbiSwiftVariantRecovery?"finish_ai_auto_booking_sbi_swift_variant_recovery_v1":claim.niaFinalizerAuthRecovery?"finish_ai_auto_booking_nia_finalizer_auth_recovery_v1":claim.niaHandoffRecovery?"finish_ai_auto_booking_nia_handoff_recovery_v1":claim.tataBhRepair?"finish_ai_auto_booking_tata_bh_repair_v1":claim.uiicHaryanaAuthRepair?"finish_ai_auto_booking_uiic_haryana_auth_repair_v1":claim.digitUncertain20261126?"finish_ai_auto_booking_digit_uncertain_20261126_v1":claim.uiicHaryanaReview?"finish_ai_auto_booking_uiic_haryana_review_v1":claim.reconciledIciciUncertain?"finish_ai_auto_booking_icici_uncertain_v1":claim.reconciledUiicTractor?"finish_ai_auto_booking_uiic_tractor_v1":claim.reconciledDigit?"finish_ai_auto_booking_reconciled_digit_v1":claim.iciciOdHttp502Retry?"finish_ai_auto_booking_icici_od_http502_retry_v1":claim.iciciOdSecondStage?"finish_ai_auto_booking_icici_od_second_stage_v1":claim.iciciRecovery?"finish_ai_auto_booking_icici_recovery_v1":claim.canonicalRecovery
    ?"finish_ai_auto_booking_canonical_recovery_v1":claim.stranded
    ?"finish_ai_auto_booking_stranded_v1":claim.recovery
    ?"finish_ai_auto_booking_liberty_recovery_v1":"finish_ai_auto_booking_v1",{
    p_intake_id:claim.intake_id,p_document_id:claim.document_id,
    p_fingerprint:claim.extraction_fingerprint,p_state:state,
    p_policy_id:policyId,p_failure_code:code,
  });
  if(error||data!==true)throw Error("auto_booking_finish_not_confirmed");
}

/** One isolated bounded batch. Existing verified rows form the old backlog.
 * Insertion into the unique ledger is the irreversible claim; no auto retry.
 * A crash leaves a claimed row for human reconciliation, not double booking.
 */
export async function runAutoBookingBatch():Promise<{
 enabled:boolean;claimed:number;booked:number;review:number;uncertain:number;
}>{
  if(!autoBookingEnabled())return{enabled:false,claimed:0,booked:0,review:0,uncertain:0};
  // Authenticate BEFORE claiming so missing credentials never strand records.
  const operatorToken=await verifiedOperatorToken();
  // Fail closed BEFORE acquiring any irreversible ledger claims if the
  // dedicated actor's live IT permissions were revoked or misconfigured.
  const operatorId=await withVerifiedPartnerApiToken(operatorToken,async()=>{
    const actor=await requireCapability("manage_system","approve");
    if(actor.role!=="it_super_user"&&actor.role!=="super_admin")
      throw Error("auto_booking_operator_role_invalid");
    await requirePolicyIntakeReviewer();
    await requirePolicyIntakeFinalizer();
    await requirePolicyCreator();
    if(!UUID.test(actor.id))throw Error("auto_booking_operator_id_invalid");
    return actor.id;
  });
  const admin=createSupabaseAdminClient();
  const {data,error}=await admin.rpc("claim_ai_auto_booking_v1",{
    p_operator_profile_id:operatorId,p_limit:3,
  });
  if(error){
    // Supabase error codes are protocol metadata (e.g. 42702), not customer
    // information. Preserve only the bounded SQLSTATE to diagnose a blocked
    // scheduler; never log exception messages, PDFs or credentials.
    const pgCode=typeof error.code==="string" && /^[0-9A-Z]{5}$/.test(error.code)
      ?error.code:"unknown";
    console.error("[ai-auto-booking] claim unavailable",{pgCode});
    throw Error("auto_booking_claim_unavailable");
  }
  const claims=(data??[]) as Claim[];
  let booked=0,review=0,uncertain=0;
  const processClaim=async(claim:Claim):Promise<void>=>{
    if(!UUID.test(claim.intake_id)||!UUID.test(claim.document_id)||!HASH.test(claim.extraction_fingerprint)){
      uncertain++;
      return; // Malformed persisted evidence: no booking and no guessed repair.
    }
    try{
      const result: SemiAutoActionResult=await withAutomaticPolicyBooking(()=>withVerifiedPartnerApiToken(operatorToken,
        async ():Promise<SemiAutoActionResult>=>{
          if(claim.royalSundaramNameRecovery){
            // Exact terminal insured-name incident. Re-read the SAME current
            // source PDF before canonical conversion, because the old queue
            // carries insured_name_mismatch and cannot be booked directly.
            // All normal reviewer/IT permissions, PDF fingerprint, duplicate
            // exclusions, source parsing and revision CAS are enforced here.
            const refreshed=await prepareVerifiedN8nIntakeHandoff(
              claim.intake_id,claim.document_id,claim.extraction_fingerprint,
              true,false,undefined,undefined,true,
            );
            if(!refreshed.ok||refreshed.draftRevision<5
                ||refreshed.draft.insuredName!=="Mrs PRIYANKA KAUSHIK"){
              return {ok:false,ready:false,issues:[{
                section:"Intake",field:"Canonical Intake handoff",
                message:"The exact Royal Sundaram original-PDF insured name could not be restored; no booking was attempted.",
              }]};
            }
          }
          return claim.uiicHaryanaReview||claim.uiicHaryanaAuthRepair
            ?reassessVerifiedUiicHaryanaReview(claim.intake_id,true)
            :convertVerifiedAiIntake(claim.intake_id,true);
        }));
      if(result.ok&&result.policyId&&UUID.test(result.policyId)){
        await finish(claim,"booked",null,result.policyId);
        booked++;
      }else{
        const reason=safeReason(result.issues??[]);
        await finish(claim,reason.state,reason.code,null);
        if(reason.state==="review_required")review++;
        else uncertain++;
      }
    }catch{
      // The canonical transaction MAY have committed. Persist a terminal hold,
      // never retry a transport/error outcome without Policy Register reconciliation.
      try{await finish(claim,"uncertain","conversion_outcome_unknown",null);}
      catch{console.error("[ai-auto-booking] attempt needs ledger reconciliation");}
      uncertain++;
    }
  };
  // Finish every newly claimed policy before attempting the independent
  // Liberty recovery RPC. A broken recovery function must NEVER strand a
  // regular batch in the irreversible "claimed" state.
  for(const claim of claims)await processClaim(claim);
  // Only deterministic pre-commit Liberty failures qualify, as checked in
  // the service-role SQL RPC. Uncertain/booked outcomes remain excluded.
  const recovered=await admin.rpc("claim_ai_auto_booking_liberty_recovery_v1",{
    p_operator_profile_id:operatorId,p_limit:3,
  });
  if(recovered.error){
    // Preserve the database SQLSTATE for fault diagnosis, without leaking
    // customer data, PDF content, or credentials into application logs.
    const pgCode=typeof recovered.error.code==="string"
      && /^[0-9A-Z]{5}$/.test(recovered.error.code)
      ?recovered.error.code:"unknown";
    const missing=["PGRST202","42883"].includes(recovered.error.code??"");
    if(!missing){
      console.error("[ai-auto-booking] recovery claim unavailable",{pgCode});
      throw Error("auto_booking_recovery_claim_unavailable");
    }
  }else{
    for(const item of (recovered.data??[]) as Claim[]){
      const claim={...item,recovery:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // Exactly-once incident recovery for four named deterministic canonical
  // authorization failures. The SQL claim function enforces the four-ID
  // allowlist, current PDF/hash, immutable terminal failure ledgers and a
  // saved draft. It NEVER claims uncertain, booked or assigned intakes.
  const canonicalRecovery=await admin.rpc("claim_ai_auto_booking_canonical_recovery_v1",{
    p_operator_profile_id:operatorId,p_limit:4,
  });
  if(canonicalRecovery.error){
    const missing=["PGRST202","42883"].includes(canonicalRecovery.error.code??"");
    const pgCode=typeof canonicalRecovery.error.code==="string"
      && /^[0-9A-Z]{5}$/.test(canonicalRecovery.error.code)
      ?canonicalRecovery.error.code:"unknown";
    if(!missing){
      console.error("[ai-auto-booking] canonical recovery claim unavailable",{pgCode});
      throw Error("auto_booking_canonical_recovery_unavailable");
    }
  }else{
    for(const item of (canonicalRecovery.data??[]) as Claim[]){
      const claim={...item,canonicalRecovery:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // Royal Sundaram Car Shield: one exact document/fingerprint/revision,
  // service-role SQL claim and an immutable second ledger. Explicit operator
  // opt-in only; DEFAULT OFF. Never replay old review_required rows.
  if(process.env.INSUREIT_AI_ROYAL_SUNDARAM_RECOVERY_ENABLED==="true"){
    const recovered=await admin.rpc("claim_ai_auto_booking_royal_sundaram_recovery_v1",{
      p_operator_profile_id:operatorId,p_limit:1,
    });
    if(recovered.error){
      const pgCode=typeof recovered.error.code==="string"
        && /^[0-9A-Z]{5}$/.test(recovered.error.code)
        ?recovered.error.code:"unknown";
      console.error("[ai-auto-booking] royal sundaram recovery claim unavailable",{pgCode});
      throw Error("auto_booking_royal_sundaram_recovery_unavailable");
    }
    for(const item of (recovered.data??[]) as Claim[]){
      const claim={...item,royalSundaramRecovery:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // Royal Sundaram exact insured-source stage-2: only after the immutable
  // first recovery ended insured_name_mismatch (definitely precommit).
  // The SQL claim checks exact old and current PDF identity, current
  // extraction fingerprint, no duplicate policy, and saved revision 4.
  // DEFAULT OFF; one new unique claim; never reset older terminal attempts.
  if(process.env.INSUREIT_AI_ROYAL_SUNDARAM_NAME_RECOVERY_ENABLED==="true"){
    const eligible=await admin.rpc("claim_ai_auto_booking_royal_sundaram_name_recovery_v1",{
      p_operator_profile_id:operatorId,p_limit:1,
    });
    if(eligible.error){
      const pgCode=typeof eligible.error.code==="string"
        && /^[0-9A-Z]{5}$/.test(eligible.error.code)
        ?eligible.error.code:"unknown";
      console.error("[ai-auto-booking] royal sundaram insured-name recovery unavailable",{pgCode});
      throw Error("auto_booking_royal_sundaram_name_recovery_unavailable");
    }
    for(const item of (eligible.data??[]) as Claim[]){
      const claim={...item,royalSundaramNameRecovery:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // The original Go Digit B50EE3 extraction_review was a deterministic
  // pre-commit hold. This is a *separate, one-time* service-only claim:
  // no reset/deletion of the immutable original booking attempt and no
  // relaxation of any canonical PDF/identity/policy authorization checks.
  // Its SQL strictly pins intake/document/source hash, 18-check parser,
  // exact policy/chassis/premium, active operator and no previous bookings.
  const digitB50ee3Once=await admin.rpc("claim_ai_auto_booking_digit_b50ee3_once_v1",{
    p_operator_profile_id:operatorId,p_limit:1,
  });
  if(digitB50ee3Once.error){
    const missing=["PGRST202","42883"].includes(digitB50ee3Once.error.code??"");
    if(!missing){
      const pgCode=typeof digitB50ee3Once.error.code==="string"
        &&/^[0-9A-Z]{5}$/.test(digitB50ee3Once.error.code)
        ?digitB50ee3Once.error.code:"unknown";
      console.error("[ai-auto-booking] exact Digit recovery claim unavailable",{pgCode});
      throw Error("auto_booking_digit_b50ee3_once_unavailable");
    }
  }else{
    for(const item of (digitB50ee3Once.data??[]) as Claim[]){
      const claim={...item,digitB50ee3Once:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // Strictly one source-certified New India incident which was incorrectly
  // downgraded by the old handoff after a 16/16 queue verification. The
  // service-only SQL requires the exact intake, document, hash, immutable
  // previous review ledger, original audit replay and current saved draft.
  // No global replay and no existing attempt is edited or deleted. This RPC
  // may be absent before its separately deployed migration: fail closed.
  const niaHandoff=await admin.rpc("claim_ai_auto_booking_nia_handoff_recovery_v1",{
    p_operator_profile_id:operatorId,p_limit:1,
  });
  if(niaHandoff.error){
    const missing=["PGRST202","42883"].includes(niaHandoff.error.code??"");
    if(!missing){
      const pgCode=typeof niaHandoff.error.code==="string"
        &&/^[0-9A-Z]{5}$/.test(niaHandoff.error.code)
        ?niaHandoff.error.code:"unknown";
      console.error("[ai-auto-booking] NIA handoff recovery claim unavailable",{pgCode});
      throw Error("auto_booking_nia_handoff_recovery_unavailable");
    }
  }else{
    for(const item of (niaHandoff.data??[]) as Claim[]){
      const claim={...item,niaHandoffRecovery:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // Separate one-time repair for the exact NIA ...5E6746 case after TWO
  // immutable, terminal canonical review audits. Explicitly OFF by default.
  // The new SQL claim proves matching current PDF, operator, certified NIA
  // evidence and absence of a linked/duplicate policy. The canonical booking
  // finalizer independently requires a live claimed row and verified 16/16
  // queue state after its own current-original-PDF handoff.
  if(process.env.INSUREIT_ENABLE_NIA_5E6746_FINALIZER_AUTH_REPAIR==="1"){
    const niaFinalizer=await admin.rpc("claim_ai_auto_booking_nia_finalizer_auth_recovery_v1",{
      p_operator_profile_id:operatorId,p_limit:1,
    });
    if(niaFinalizer.error){
      const pgCode=typeof niaFinalizer.error.code==="string"
        &&/^[0-9A-Z]{5}$/.test(niaFinalizer.error.code)
        ?niaFinalizer.error.code:"unknown";
      console.error("[ai-auto-booking] NIA finalizer repair claim unavailable",{pgCode});
      throw Error("auto_booking_nia_finalizer_repair_unavailable");
    }
    for(const item of (niaFinalizer.data??[]) as Claim[]){
      const claim={...item,niaFinalizerAuthRecovery:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // Single-use SBI Swift ZXI+ original source-variant correction after the
  // old product_variant_review terminal attempt. The SQL claim independently
  // checks exact intake, immutable original audit, current PDF fingerprint,
  // zero previous recoveries, verified 20/20 source and unassigned status.
  // OFF by default; no generalized retry or existing attempt reset.
  if(process.env.INSUREIT_ENABLE_SBI_SWIFT_VARIANT_RECOVERY==="1"){
    const sbiRecovered=await admin.rpc("claim_ai_auto_booking_sbi_swift_variant_recovery_v1",{
      p_operator_profile_id:operatorId,p_limit:1,
    });
    if(sbiRecovered.error){
      const pgCode=typeof sbiRecovered.error.code==="string"
        &&/^[0-9A-Z]{5}$/.test(sbiRecovered.error.code)
        ?sbiRecovered.error.code:"unknown";
      console.error("[ai-auto-booking] SBI Swift variant claim unavailable",{pgCode});
      throw Error("auto_booking_sbi_swift_variant_recovery_unavailable");
    }
    for(const item of (sbiRecovered.data??[]) as Claim[]){
      const claim={...item,sbiSwiftVariantRecovery:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // Exact five-case ICICI 3005 Own Damage once-only recovery. Disabled by
  // default; enable only after the SQL migration and current-source/canonical
  // preflight are independently verified in production. This uses the same
  // canonical authorization recovery ledger and finisher, never mutating the
  // original terminal auto-booking attempt or bypassing the booking service.
  if(process.env.INSUREIT_ENABLE_ICICI_OD_ONCE_RECOVERY==="1"){
    const odRecovered=await admin.rpc("claim_ai_auto_booking_icici_od_once_v1",{
      p_operator_profile_id:operatorId,p_limit:2,
    });
    if(odRecovered.error){
      const pgCode=typeof odRecovered.error.code==="string"
        && /^[0-9A-Z]{5}$/.test(odRecovered.error.code)
        ?odRecovered.error.code:"unknown";
      console.error("[ai-auto-booking] ICICI OD scoped claim unavailable",{pgCode});
      throw Error("auto_booking_icici_od_scoped_claim_unavailable");
    }
    for(const item of (odRecovered.data??[]) as Claim[]){
      const claim={...item,canonicalRecovery:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // Separate, strictly bounded second-stage claim for ONLY the five terminal
  // ICICI 3005 OD incidents. Disabled by default; requires an independently
  // installed, exact-source, service-role-only SQL claim and finalizer clause.
  // A terminal first recovery is never reset or automatically reused.
  if(process.env.INSUREIT_ENABLE_ICICI_OD_SECOND_STAGE_RECOVERY==="1"){
    const odSecondStage=await admin.rpc("claim_ai_auto_booking_icici_od_second_stage_v1",{
      p_operator_profile_id:operatorId,p_limit:1,
    });
    if(odSecondStage.error){
      const pgCode=typeof odSecondStage.error.code==="string"
        && /^[0-9A-Z]{5}$/.test(odSecondStage.error.code)
        ?odSecondStage.error.code:"unknown";
      console.error("[ai-auto-booking] ICICI OD second-stage claim unavailable",{pgCode});
      throw Error("auto_booking_icici_od_second_stage_claim_unavailable");
    }
    for(const item of (odSecondStage.data??[]) as Claim[]){
      const claim={...item,iciciOdSecondStage:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // One new, immutable booking attempt for exactly three UIIC motorcycle TP PDFs
  // held by the historical MISD-vs-TWP canonical class mapping error.
  // The database independently pins current source fingerprints, original review
  // outcomes, source replay acknowledgements and unassigned intake identity.
  // Missing migration is safe: do not affect any other claims or reset a ledger.
  const uiicMotorcycleClass=await admin.rpc("claim_ai_auto_booking_uiic_motorcycle_tp_class_recovery_v1",{
    p_operator_profile_id:operatorId,p_limit:3,
  });
  if(uiicMotorcycleClass.error){
    const missing=["PGRST202","42883"].includes(uiicMotorcycleClass.error.code??"");
    if(!missing){
      const pgCode=typeof uiicMotorcycleClass.error.code==="string"
        &&/^[0-9A-Z]{5}$/.test(uiicMotorcycleClass.error.code)
        ?uiicMotorcycleClass.error.code:"unknown";
      console.error("[ai-auto-booking] UIIC motorcycle class recovery unavailable",{pgCode});
      throw Error("auto_booking_uiic_motorcycle_class_recovery_unavailable");
    }
  }else{
    for(const item of (uiicMotorcycleClass.data??[]) as Claim[]){
      const claim={...item,uiicMotorcycleClassRecovery:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // Second-stage ONE-CASE repair of UIIC EF9191 after the first immutable
  // recovery stopped at a stale insured_name_mismatch queue gate, BEFORE
  // reading the PDF or invoking the canonical booking transaction.
  // Separate one-use ledger; all source, operator, and ownership checks live
  // in the service-role SQL RPC and are repeated by canonical Convert.
  const uiicEf9191SecondStage=await admin.rpc("claim_ai_auto_booking_uiic_ef9191_second_stage_v1",{
    p_operator_profile_id:operatorId,p_limit:1,
  });
  if(uiicEf9191SecondStage.error){
    const missing=["PGRST202","42883"].includes(uiicEf9191SecondStage.error.code??"");
    if(!missing){
      const pgCode=typeof uiicEf9191SecondStage.error.code==="string"
        &&/^[0-9A-Z]{5}$/.test(uiicEf9191SecondStage.error.code)
        ?uiicEf9191SecondStage.error.code:"unknown";
      console.error("[ai-auto-booking] UIIC EF9191 stage-two claim unavailable",{pgCode});
      throw Error("auto_booking_uiic_ef9191_second_stage_unavailable");
    }
  }else{
    for(const item of (uiicEf9191SecondStage.data??[]) as Claim[]){
      const claim={...item,uiicEf9191SecondStage:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // Exactly one 083DC5 retry after a proven pre-commit n8n HTTP 502.
  // Disabled by default and backed by a separate immutable terminal ledger.
  // No first- or second-stage claim is reset; all other policies are excluded.
  if(process.env.INSUREIT_ENABLE_ICICI_OD_083DC5_HTTP502_RETRY==="1"){
    const http502=await admin.rpc("claim_ai_auto_booking_icici_od_http502_retry_v1",{
      p_operator_profile_id:operatorId,p_limit:1,
    });
    if(http502.error){
      const pgCode=typeof http502.error.code==="string"
        && /^[0-9A-Z]{5}$/.test(http502.error.code)
        ?http502.error.code:"unknown";
      console.error("[ai-auto-booking] ICICI OD HTTP502 retry unavailable",{pgCode});
      throw Error("auto_booking_icici_od_http502_claim_unavailable");
    }
    for(const item of (http502.data??[]) as Claim[]){
      const claim={...item,iciciOdHttp502Retry:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // Only three original ICICI 3005 exact-document 13/13 review failures are
  // eligible for an isolated, one-time new claim after handoff correction.
  // Terminal claims are never reset or reused. An uncertain or booked
  // outcome remains excluded by the SQL claim function.
  const iciciRecovered=await admin.rpc("claim_ai_auto_booking_icici_recovery_v1",{
    p_operator_profile_id:operatorId,p_limit:3,
  });
  if(iciciRecovered.error){
    const missing=["PGRST202","42883"].includes(iciciRecovered.error.code??"");
    const pgCode=typeof iciciRecovered.error.code==="string"
      && /^[0-9A-Z]{5}$/.test(iciciRecovered.error.code)
      ?iciciRecovered.error.code:"unknown";
    if(!missing){
      console.error("[ai-auto-booking] ICICI recovery claim unavailable",{pgCode});
      throw Error("auto_booking_icici_recovery_unavailable");
    }
  }else{
    for(const item of (iciciRecovered.data??[]) as Claim[]){
      const claim={...item,iciciRecovery:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // Reusable 13/13 ICICI 3005 PRE-COMMIT recovery only. The SQL RPC
  // atomically proves the previous result was deterministic extraction_review,
  // an empty draft, unchanged current PDF/fingerprint, no registered policy
  // with this number, no existing chassis, no competing intake and no earlier
  // recovery. It inserts into the SAME irreversible ICICI recovery ledger
  // and uses its existing finisher, never resetting the original attempt.
  // Unknown/booked/ownership results and the nine Tata cases are excluded.
  const iciciPrecommit=await admin.rpc("claim_ai_auto_booking_icici_precommit_v1",{
    p_operator_profile_id:operatorId,p_limit:2,
  });
  if(iciciPrecommit.error){
    const missing=["PGRST202","42883"].includes(iciciPrecommit.error.code??"");
    if(!missing){
      const pgCode=typeof iciciPrecommit.error.code==="string"
        &&/^[0-9A-Z]{5}$/.test(iciciPrecommit.error.code)
        ?iciciPrecommit.error.code:"unknown";
      console.error("[ai-auto-booking] ICICI precommit recovery unavailable",{pgCode});
      throw Error("auto_booking_icici_precommit_recovery_unavailable");
    }
  }else{
    for(const item of (iciciPrecommit.data??[]) as Claim[]){
      const claim={...item,iciciRecovery:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // Single exact Go Digit 7A source/transaction reconciliation. The
  // service-role SQL performs atomic Policy Register, vehicle/chassis,
  // document, audit and terminal-ledger proof BEFORE creating one new
  // irreversible claim. Unknown or already-booked outcomes stay excluded.
  const digitReconciliation=await admin.rpc("claim_ai_auto_booking_reconciled_digit_v1",{
    p_operator_profile_id:operatorId,p_limit:1,
  });
  if(digitReconciliation.error){
    const missing=["PGRST202","42883"].includes(digitReconciliation.error.code??"");
    if(!missing){
      const pgCode=typeof digitReconciliation.error.code==="string"
        &&/^[0-9A-Z]{5}$/.test(digitReconciliation.error.code)
        ?digitReconciliation.error.code:"unknown";
      console.error("[ai-auto-booking] Digit reconciliation unavailable",{pgCode});
      throw Error("auto_booking_digit_reconciliation_unavailable");
    }
  }else{
    for(const item of (digitReconciliation.data??[]) as Claim[]){
      const claim={...item,reconciledDigit:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // The original 26 Nov Go Digit JCB claim was UNKNOWN, but its n8n
  // 18-check source execution and current storage ETag have been reconciled
  // against the Policy Register, chassis register, policy-document links and
  // Intake audit. The one-intake SQL claim is irreversible, never overwrites
  // the original uncertain attempt, and blocks duplicates or modified PDFs.
  // Re-download and reparse CURRENT PDF through the normal canonical engine.
  const digit20261126=await admin.rpc("claim_ai_auto_booking_digit_uncertain_20261126_v1",{
    p_operator_profile_id:operatorId,p_limit:1,
  });
  if(digit20261126.error){
    const missing=["PGRST202","42883"].includes(digit20261126.error.code??"");
    if(!missing){
      const pgCode=typeof digit20261126.error.code==="string"
        &&/^[0-9A-Z]{5}$/.test(digit20261126.error.code)
        ?digit20261126.error.code:"unknown";
      console.error("[ai-auto-booking] Digit 20261126 claim unavailable",{pgCode});
      throw Error("auto_booking_digit_20261126_claim_unavailable");
    }
  }else{
    for(const item of (digit20261126.data??[]) as Claim[]){
      const claim={...item,digitUncertain20261126:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // Exact, source-certified United India Powertrac 445 re-entry only after
  // verifying the original uncertain attempt made NO policy/vehicle-policy
  // write, source document link or intake audit. The DB inserts one claim
  // atomically; an uncertain second outcome is terminal with no automatic
  // replay. Original auto-booking ledger remains unchanged.
  const uiicReconciliation=await admin.rpc("claim_ai_auto_booking_uiic_tractor_v1",{
    p_operator_profile_id:operatorId,p_limit:1,
  });
  if(uiicReconciliation.error){
    const missing=["PGRST202","42883"].includes(uiicReconciliation.error.code??"");
    if(!missing){
      const pgCode=typeof uiicReconciliation.error.code==="string"
        &&/^[0-9A-Z]{5}$/.test(uiicReconciliation.error.code)
        ?uiicReconciliation.error.code:"unknown";
      console.error("[ai-auto-booking] UIIC tractor reconciliation unavailable",{pgCode});
      throw Error("auto_booking_uiic_reconciliation_unavailable");
    }
  }else{
    for(const item of (uiicReconciliation.data??[]) as Claim[]){
      const claim={...item,reconciledUiicTractor:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // Exact 1C79A4 ICICI: original terminal unknown with zero Policy Register
  // or source-document writes, current unchanged 13/13 PDF+fingerprint and
  // independently read source policy/chassis. The current PDF will regenerate
  // the missing canonical draft under the existing booking/identity gates.
  // The SQL claim is unique and irreversible: a second unknown is terminal.
  const iciciUncertain=await admin.rpc("claim_ai_auto_booking_icici_uncertain_v1",{
    p_operator_profile_id:operatorId,p_limit:1,
  });
  if(iciciUncertain.error){
    const missing=["PGRST202","42883"].includes(iciciUncertain.error.code??"");
    if(!missing){
      const pgCode=typeof iciciUncertain.error.code==="string"
        &&/^[0-9A-Z]{5}$/.test(iciciUncertain.error.code)
        ?iciciUncertain.error.code:"unknown";
      console.error("[ai-auto-booking] ICICI uncertain recovery unavailable",{pgCode});
      throw Error("auto_booking_icici_uncertain_recovery_unavailable");
    }
  }else{
    for(const item of (iciciUncertain.data??[]) as Claim[]){
      const claim={...item,reconciledIciciUncertain:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // A single source-verified Haryana UIIC policy was previously classified
  // before canonical booking as commercial_evidence_review. Claim a fresh
  // immutable one-time review ledger ONLY after the database proves current
  // document/hash, old deterministic review result and no linked policy.
  // The authenticated reassessment action independently rereads the CURRENT
  // PDF, checks existing policy duplicates, and invokes the canonical engine.
  // Existing uncertain/booked ledgers cannot enter this recovery.
  const haryana=await admin.rpc("claim_ai_auto_booking_uiic_haryana_review_v1",{
    p_operator_profile_id:operatorId,p_limit:1,
  });
  if(haryana.error){
    const missing=["PGRST202","42883"].includes(haryana.error.code??"");
    if(!missing){
      const pgCode=typeof haryana.error.code==="string"
        &&/^[0-9A-Z]{5}$/.test(haryana.error.code)
        ?haryana.error.code:"unknown";
      console.error("[ai-auto-booking] UIIC Haryana claim unavailable",{pgCode});
      throw Error("auto_booking_uiic_haryana_review_unavailable");
    }
  }else{
    for(const item of (haryana.data??[]) as Claim[]){
      const claim={...item,uiicHaryanaReview:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // Exact authenticated Haryana 50714A second-stage authorization repair.
  // Its first one-time review failed BEFORE the canonical write because the
  // finalizer did not recognize the new recovery ledger. The service-role SQL
  // checks the previous deterministic failure, source fingerprint, current
  // PDF, absent policy/chassis/document/audit and a UNIQUE repair claim.
  // Never reset or reuse the original terminal recovery ledger.
  const haryanaAuthRepair=await admin.rpc("claim_ai_auto_booking_uiic_haryana_auth_repair_v1",{
    p_operator_profile_id:operatorId,p_limit:1,
  });
  if(haryanaAuthRepair.error){
    const missing=["PGRST202","42883"].includes(haryanaAuthRepair.error.code??"");
    if(!missing){
      const pgCode=typeof haryanaAuthRepair.error.code==="string"
        &&/^[0-9A-Z]{5}$/.test(haryanaAuthRepair.error.code)
        ?haryanaAuthRepair.error.code:"unknown";
      console.error("[ai-auto-booking] Haryana authorization repair unavailable",{pgCode});
      throw Error("auto_booking_haryana_authorization_repair_unavailable");
    }
  }else{
    for(const item of (haryanaAuthRepair.data??[]) as Claim[]){
      const claim={...item,uiicHaryanaAuthRepair:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // Exactly one Tata AIG BH private-car policy whose original claim ended
  // in deterministic canonical review because the OCR mapper erased the
  // source-verified BH plate. The service-role RPC verifies the current PDF,
  // original 18/18 source fingerprint, missing registration draft and every
  // duplicate/audit source before creating a UNIQUE second-stage claim.
  // Original review remains terminal; no claim reset or blind retry.
  const tataBhRepair=await admin.rpc("claim_ai_auto_booking_tata_bh_repair_v1",{
    p_operator_profile_id:operatorId,p_limit:1,
  });
  if(tataBhRepair.error){
    const missing=["PGRST202","42883"].includes(tataBhRepair.error.code??"");
    if(!missing){
      const pgCode=typeof tataBhRepair.error.code==="string"
        &&/^[0-9A-Z]{5}$/.test(tataBhRepair.error.code)
        ?tataBhRepair.error.code:"unknown";
      console.error("[ai-auto-booking] Tata BH one-time repair unavailable",{pgCode});
      throw Error("auto_booking_tata_bh_repair_unavailable");
    }
  }else{
    for(const item of (tataBhRepair.data??[]) as Claim[]){
      const claim={...item,tataBhRepair:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // The nine Tata AIG historical claims remain excluded from this release.
  // The unrelated stranded-claim recovery is separately opt-in via env flag.
  if(process.env.INSUREIT_AI_STRANDED_RECOVERY_ENABLED==="true"){
  // One incident-limited replay for claims stranded before conversion by
  // the 2026-11-27 PostgreSQL 42702 worker crash. Service-role SQL checks
  // exact intake IDs, minute window, zero drafts, current PDF fingerprint,
  // verified 18/18 Tata source, no assignment/policy and no prior recovery.
  // This is never a generic "retry claimed" capability.
  const stranded=await admin.rpc("claim_ai_auto_booking_stranded_v1",{
    p_operator_profile_id:operatorId,p_limit:1,
  });
  if(stranded.error){
    const missing=["PGRST202","42883"].includes(stranded.error.code??"");
    const pgCode=typeof stranded.error.code==="string"
      && /^[0-9A-Z]{5}$/.test(stranded.error.code)
      ?stranded.error.code:"unknown";
    if(!missing){
      console.error("[ai-auto-booking] stranded-claim recovery unavailable",{pgCode});
      throw Error("auto_booking_stranded_claim_unavailable");
    }
  }else{
    for(const item of (stranded.data??[]) as Claim[]){
      const claim={...item,stranded:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  }
  // One original source-certified UK14 UIIC Tata LPK 909 EX GCV only.
  // The original deterministic source_pdf_review is terminal and retained.
  // After exact-current-PDF re-extraction, SQL authorizes a separate UNIQUE
  // recovery claim only when the printed authority, model, 18/18 checks,
  // original audit, duplicate protection and current fingerprint all agree.
  // This runs LAST so unrelated claims cannot be stranded by its migration.
  const uk14Lpk=await admin.rpc("claim_ai_auto_booking_uiic_uk14_lpk_v1",{
    p_operator_profile_id:operatorId,p_limit:1,
  });
  if(uk14Lpk.error){
    const missing=["PGRST202","42883"].includes(uk14Lpk.error.code??"");
    if(!missing){
      const pgCode=typeof uk14Lpk.error.code==="string"
        &&/^[0-9A-Z]{5}$/.test(uk14Lpk.error.code)
        ?uk14Lpk.error.code:"unknown";
      console.error("[ai-auto-booking] UK14 LPK source recovery unavailable",{pgCode});
      throw Error("auto_booking_uiic_uk14_lpk_unavailable");
    }
  }else{
    for(const item of (uk14Lpk.data??[]) as Claim[]){
      const claim={...item,uiicUk14LpkRecovery:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  // One-use source-pinned recovery for the Punjab Tata Signa split-GST policy.
  // The original source_pdf_review ledger is immutable. The special service
  // claim reuses the canonical Convert action and exact-current-PDF preflight,
  // and never permits a second policy or unrelated insurer to be admitted.
  const pbTata=await admin.rpc("claim_ai_auto_booking_uiic_pb_tata_v1",{
    p_operator_profile_id:operatorId,p_limit:1,
  });
  if(pbTata.error){
    if(!["PGRST202","42883"].includes(pbTata.error.code??"")){
      const pgCode=typeof pbTata.error.code==="string"
        &&/^[0-9A-Z]{5}$/.test(pbTata.error.code)
        ?pbTata.error.code:"unknown";
      console.error("[ai-auto-booking] Punjab Tata source recovery unavailable",{pgCode});
      throw Error("auto_booking_uiic_pb_tata_unavailable");
    }
  }else{
    for(const item of (pbTata.data??[]) as Claim[]){
      const claim={...item,uiicPbTataRecovery:true};
      claims.push(claim);
      await processClaim(claim);
    }
  }
  return{enabled:true,claimed:claims.length,booked,review,uncertain};
}

/**
 * Exact-source, authenticated Non-Motor candidate integration seam.
 * This is NOT scheduled/activated. Called only by an authorized isolated
 * nonproduction test harness under the existing IT operator auth controls.
 * The private producer verifies original PDF bytes and a separate n8n source
 * fingerprint, then the protected SQL finalizer atomically books the policy.
 * Production deployment is categorically excluded even if a flag is set.
 */
export async function runAgentDNonMotorCandidateOnce(intakeId:string){
  if(!agentDNonMotorIsolatedDatabase()
     ||process.env.INSUREIT_AGENT_D_NONMOTOR_CANDIDATE!=="enabled-in-isolated-test"
     ||!autoBookingEnabled())
    return {ok:false as const,code:"isolated_nonmotor_booking_disabled"};
  if(!UUID.test(intakeId))
    return {ok:false as const,code:"invalid_intake_id"};
  const token=await verifiedOperatorToken();
  return withVerifiedPartnerApiToken(token,()=>certifyAndBookAgentDNonMotor(intakeId));
}
