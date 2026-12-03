import {createHash} from 'node:crypto';
/**
 * Nonproduction source-bound action admission candidates, not a policy writer.
 * A coordinator-authorized protected backend must resolve canonical policy
 * and actor, enforce optimistic version/idempotency, and execute SQL atomically.
 * Neither a zero-premium endorsement nor a source-resolved hold is a new policy.
 */
const HEX=/^[0-9a-f]{64}$/i;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const supported={
  'PIR-261202-265C52':'uiic_vehicle_replacement_endorsement',
  'PIR-261202-148AAF':'iffco_financier_endorsement'
};
const held={
  'PIR-261201-4A0A08':'contradictory_bh_registration_year',
  'PIR-261202-90CD57':'vehicle_fuel_source_missing',
  'PIR-261202-075015':'vehicle_fuel_source_missing',
  'PIR-261027-81042D':'assigned_manual_review'
};
const reject=(reason,disposition='manual_review')=>({approved:false,bookingAuthorized:false,requiresReview:true,disposition,reason});
const cert=(s)=>s&&UUID.test(s.documentId||'')&&HEX.test(s.pdfSha256||'')&&
 s.currentDocumentVerified===true&&s.signaturePolicySatisfied===true&&
 typeof s.parserRevision==='string'&&s.parserRevision.length>0&&
 typeof s.processingFingerprint==='string'&&s.processingFingerprint.length>0;
export function assessProtectedEndorsementAmendment({
 intakeNumber,source,existingPolicy,actor,amendmentKeyAlreadyUsed=false
}){
 if(!Object.hasOwn(supported,intakeNumber))return reject('not_supported_endorsement');
 if(!cert(source)||source.intakeNumber!==intakeNumber||
    source.kind!==supported[intakeNumber]||!source.basePolicyNo||
    !source.endorsementNo||!source.effectiveDate||
    source.deltaPaise!==0||source.createsNewPolicy!==false)
   return reject('original_pdf_endorsement_not_fully_certified');
 if(!actor?.authenticated||actor?.canAmendPolicy!==true||
    !UUID.test(actor.profileId||''))return reject('amendment_actor_not_authorized');
 if(!existingPolicy||!UUID.test(existingPolicy.id||'')||
    existingPolicy.policyNo!==source.basePolicyNo||
    existingPolicy.insurer!==source.insurer||
    existingPolicy.active!==true||existingPolicy.locked!==true)
   return reject('base_policy_not_verified_or_locked');
 if(!Number.isSafeInteger(existingPolicy.version)||existingPolicy.version<0)
   return reject('base_policy_version_missing');
 if(amendmentKeyAlreadyUsed)return reject('duplicate_endorsement_already_applied','duplicate_review');
 if(source.kind==='uiic_vehicle_replacement_endorsement'){
   if(!UUID.test(source.newVehicleId||'')||
      source.replacementModelSourceVerified!==true||
      source.previousVehicleSourceVerified!==true||
      existingPolicy.vehicleId!==source.previousVehicleId)
     return reject('replacement_vehicle_source_or_base_identity_unresolved');
 }else if(source.kind==='iffco_financier_endorsement'){
   if(!source.newFinancierId||!UUID.test(source.newFinancierId)||
      source.priorFinancierSourceVerified!==true||
      existingPolicy.financierId!==source.priorFinancierId)
     return reject('financier_source_or_base_identity_unresolved');
 }
 const key=createHash('sha256').update([
  'endorsement-v1',intakeNumber,source.documentId,source.pdfSha256,
  existingPolicy.id,source.endorsementNo,source.effectiveDate
 ].join('|')).digest('hex');
 return {
   approved:false,bookingAuthorized:false,requiresReview:true,
   disposition:'protected_atomic_amendment_candidate',
   idempotencyKey:key,expectedPolicyId:existingPolicy.id,
   expectedVersion:existingPolicy.version,
   expectedSourceDocumentId:source.documentId,
   expectedSourceSha256:source.pdfSha256,
   expectedParserRevision:source.parserRevision,
   expectedFingerprint:source.processingFingerprint,
   requiresAtomicBasePolicyVersionCheck:true,
   requiresAuditHistory:true,createsNewPolicy:false,
   reason:'await_protected_endorsement_writer_and_authorization'
 };
}
export function assessEvidenceBasedHoldResume({intakeNumber,oldSource,newSource,actor,queueState}){
 const kind=held[intakeNumber];
 if(!kind)return reject('not_source_hold_in_scope');
 if(kind==='assigned_manual_review')return reject('existing_manual_assignment_preserved');
 if(!actor?.authenticated||actor?.mayResolveSource!==true||
    !UUID.test(actor.profileId||''))return reject('review_actor_not_authorized');
 if(!cert(newSource)||newSource.intakeNumber!==intakeNumber||
    !cert(oldSource)||oldSource.intakeNumber!==intakeNumber||
    newSource.documentId===oldSource.documentId||
    newSource.pdfSha256===oldSource.pdfSha256)
   return reject('independent_new_document_and_evidence_required');
 if(queueState?.intakeId!==newSource.intakeId||
    queueState?.documentId!==newSource.documentId||
    queueState?.finalPolicyId!==null||
    !['exception','review_required'].includes(queueState?.state))
   return reject('stale_or_terminal_queue_state');
 if(kind==='contradictory_bh_registration_year'){
   if(newSource.bhYearConflictResolved!==true||
      newSource.authoritativeRegistrationEvidence!==true||
      newSource.originalIssueDateVerified!==true)
     return reject('bh_year_date_conflict_unresolved');
 }else if(newSource.fuelSourceVerified!==true||
          !['PETROL','DIESEL','CNG','LPG','ELECTRIC','HYBRID'].includes(newSource.fuel))
   return reject('vehicle_fuel_not_independently_evidenced');
 const key=createHash('sha256').update(['source-resume-v1',intakeNumber,newSource.documentId,newSource.pdfSha256,newSource.parserRevision].join('|')).digest('hex');
 return {
   approved:false,bookingAuthorized:false,requiresReview:true,
   disposition:'protected_source_reassessment_candidate',
   idempotencyKey:key,sourceDocumentId:newSource.documentId,
   parserRevision:newSource.parserRevision,processingFingerprint:newSource.processingFingerprint,
   requiresReparseOfCurrentOriginalPdf:true,
   requiresActorAndQueueCompareAndSwap:true,
   requiresNoBookingBeforeIndependentValidation:true,
   reason:'revalidate_source_then_authorized_resume'
 };
}
