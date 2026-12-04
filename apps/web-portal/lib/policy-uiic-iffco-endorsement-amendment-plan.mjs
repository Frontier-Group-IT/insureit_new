// Agent B source-only endorsement reconciliation: NEVER a new policy creation.
const ref=x=>String(x??'').replace(/[^A-Z0-9]/gi,'').toUpperCase();
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const hold=(reason,fields=[])=>({sourceReady:false,action:'manual_existing_policy_reconciliation',
 reason,insertPolicyAllowed:false,applyAmendmentAllowed:false,fieldKeys:fields});
export function planSourceVerifiedExistingPolicyEndorsement(parsed,trustedBaseRows){
 const f=parsed?.verifiedFields||{};
 const fieldKeys=Object.keys(f).filter(k=>/^[a-z][a-z0-9_]{0,60}$/.test(k));
 if(!['uiic_vehicle_replacement_endorsement','iffco_financier_endorsement'].includes(parsed?.kind)
   ||parsed.sourceChecksPassed!==true ||parsed.bookingEligible!==false ||parsed.createsNewPolicy!==false
   ||parsed.requiresBasePolicyReconciliation!==true ||f.endorsement_premium_delta!==0
   ||!f.base_policy_number||!f.endorsement_reference||!/^\d{2}\/\d{2}\/\d{4}$/.test(f.effective_date||''))
  return hold('endorsement_document_not_certified',fieldKeys);
 // Base master MUST be read from authorized database, never synthesized from PDF.
 if(!Array.isArray(trustedBaseRows))return hold('base_policy_master_not_queried',fieldKeys);
 const matches=trustedBaseRows.filter(row=>row&&uuid.test(row.id||'')&&
   ref(row.policy_no)===ref(f.base_policy_number));
 if(matches.length===0)return hold('base_policy_missing_from_register',fieldKeys);
 if(matches.length!==1)return hold('base_policy_identity_ambiguous',fieldKeys);
 const base=matches[0];
 if(!uuid.test(base.customer_id||'')||!uuid.test(base.vehicle_id||'')||base.status!=='active')
  return hold('base_policy_active_ownership_not_verified',fieldKeys);
 if(parsed.kind==='uiic_vehicle_replacement_endorsement'){
  if(f.vehicle_registration_status!=='registration_pending'
    ||!/^[A-Z0-9]{5,30}$/.test(f.replacement_vehicle_engine_number||'')
    ||!/^[A-Z0-9]{10,30}$/.test(f.replacement_vehicle_chassis_number||''))
   return hold('replacement_chassis_engine_not_source_verified',fieldKeys);
  // The replacement document expressly prints model "null". This cannot be
  // silently overwritten, and the existing vehicle must not be replaced.
  return { ...hold('replacement_vehicle_model_and_identity_missing',fieldKeys),
   action:'review_existing_policy_vehicle_replacement'};
 }
 if(f.confirmed_financier_name!=='INDUSIND BANK LTD')
  return hold('financier_change_not_source_verified',fieldKeys);
 // Finance master field lives in vehicles, not policies; separate auth/overlap
 // checks and audited amendment transaction are required.
 return {sourceReady:true,action:'review_existing_vehicle_financier_amendment',
  reason:'authorized_vehicle_financier_update_required',insertPolicyAllowed:false,
  applyAmendmentAllowed:false,fieldKeys,basePolicyId:base.id,linkedVehicleId:base.vehicle_id,
  proposedFinancier:'INDUSIND BANK LTD'};
}
