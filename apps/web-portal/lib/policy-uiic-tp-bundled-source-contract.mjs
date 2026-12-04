// Agent B: additive, source-verified United India TP/bundled web contract candidate.
// Coordinator-owned shared router/booking must opt in; this file does NOT authorize booking.
const CHECK_TP=['insurer_source','exact_supported_product','policy_certificate_match','insured_printed','issuance_date_source','receipt_issue_date_agreement','primary_period','liability_period','two_source_registration','engine_two_source','chassis_two_source','manufacturer_two_source','model_two_source','fuel_two_source','year_two_source','capacity_two_source','idv_product_rule','od_tp_product_rule','net_od_tp_reconciled','tax_printed','gross_net_tax_reconciled','stamp_separately_disclosed','tp_receipt_independent','tp_cpa_removed_per_source_and_zero_csi'];
const CHECK_BUNDLED=['insurer_source','exact_supported_product','policy_certificate_match','insured_printed','issuance_date_source','receipt_issue_date_agreement','primary_period','liability_period','cpa_period_and_premium_source','two_source_registration','engine_two_source','chassis_two_source','manufacturer_two_source','model_two_source','fuel_two_source','year_two_source','capacity_two_source','idv_product_rule','od_tp_product_rule','net_od_tp_reconciled','tax_printed','gross_net_tax_reconciled','stamp_separately_disclosed'];
const PARSERS={
 united_india_two_wheeler_tp_native_pdf:{checks:CHECK_TP,product:'Third-Party Only',vehicleClass:'Two Wheeler',isTpOnly:true},
 united_india_private_car_bundled_native_pdf:{checks:CHECK_BUNDLED,product:'Bundled',vehicleClass:'Private Car',isTpOnly:false},
};
const FIELDS=['insurer_name','policy_number','insured_name','policy_issuance_date','policy_start_date','policy_end_date','third_party_start_date','third_party_end_date','vehicle_registration_number','vehicle_registration_status','vehicle_make','vehicle_model','vehicle_engine_number','vehicle_chassis_number','vehicle_fuel_type','vehicle_manufacturing_year','vehicle_capacity','idv','od_premium','tp_premium','cpa_premium','policy_product','vehicle_class'];
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const cents=n=>Math.round(n*100);
const money=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=1e9&&Math.abs(n*100-cents(n))<1e-5;
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!Number.isNaN(new Date(x+'T00:00:00Z').getTime())&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
const fail=reason=>({verified:false,reason,reviewRequired:true,bookingAuthorized:false,canonicalCandidate:null});
const printable=number=>String(cents(number)/100);
export function assessUiicVerifiedSourceForCanonicalReview(payload,requestIds){
 const spec=PARSERS[payload?.parser_id];
 if(!spec)return fail('uiic_unknown_parser');
 if(!requestIds||!['intake_id','document_id','request_id'].every(k=>UUID.test(requestIds[k]||'')&&payload[k]===requestIds[k]))
  return fail('uiic_identity_binding_invalid');
 if(payload.contract_version!=='1'||payload.parser_version!=='agent-b-isolated-source-v1'
   ||payload.extraction_method!=='native_pdf_text'||payload.ok!==true||payload.validation_passed!==true
   ||payload.review_required!==true||payload.auto_finalize_allowed!==false||payload.booking_authorized!==false
   ||!Array.isArray(payload.warnings)||payload.warnings.length
   ||!Array.isArray(payload.failed_checks)||payload.failed_checks.length)
  return fail('uiic_source_flags_invalid');
 if(!payload.checks||typeof payload.checks!=='object'||Array.isArray(payload.checks)
   ||Object.keys(payload.checks).length!==spec.checks.length
   ||spec.checks.some(k=>payload.checks[k]!==true))
  return fail('uiic_product_check_set_invalid');
 if(!Array.isArray(payload.fields)||payload.fields.length!==FIELDS.length)
  return fail('uiic_source_field_count_invalid');
 const map=new Map();
 for(const f of payload.fields){
  if(!f||typeof f.key!=='string'||!FIELDS.includes(f.key)||map.has(f.key)
    ||typeof f.value!=='string'||f.value.trim().length===0||f.value.length>300
    ||typeof f.label!=='string'||f.label.length>100||f.confidence!==null||f.page!==null
    ||typeof f.evidence!=='string'||f.evidence.length<10||f.evidence.length>180)
   return fail('uiic_field_provenance_invalid');
  if(f.key==='cpa_premium'&&f.evidence!==(spec.isTpOnly
    ?'UIIC policy: owner-driver CPA removed for no valid DL; CSI 0; TP-only invoice has no CPA charge'
    :'UIIC policy: printed Compulsory PA for Owner Driver charge and CPA cover period'))
   return fail('uiic_cpa_evidence_invalid');
  map.set(f.key,f.value);
 }
 if(map.size!==FIELDS.length)return fail('uiic_missing_source_fields');
 const value=k=>map.get(k)||'';
 if(value('insurer_name')!=='United India Insurance Company Limited'
   ||value('policy_product')!==spec.product||value('vehicle_class')!==spec.vehicleClass
   ||!/^\d{6,12}P\d{9}$/.test(value('policy_number')))
  return fail('uiic_issuer_product_identity_invalid');
 const dateFields=['policy_issuance_date','policy_start_date','policy_end_date','third_party_start_date','third_party_end_date'];
 if(!dateFields.every(k=>day(value(k)))||value('policy_start_date')>value('policy_end_date')
   ||value('policy_start_date')!==value('third_party_start_date')
   ||(spec.isTpOnly?value('third_party_end_date')!==value('policy_end_date'):
     value('third_party_end_date')<=value('policy_end_date')))
  return fail('uiic_coverage_period_invalid');
 const reg=value('vehicle_registration_status'),plate=value('vehicle_registration_number');
 if(spec.isTpOnly?(reg!=='registered'||!/^[A-Z]{2}\d{2}[A-Z]{1,3}\d{3,4}$/.test(plate)):
    (reg!=='registration_pending'||plate!=='NEW'||value('vehicle_chassis_number').length<12))
  return fail('uiic_vehicle_registration_status_invalid');
 const p=payload.premium_components;
 if(!p||!['od','tp','net','gst','gross','stampDuty','cpa'].every(k=>money(p[k]))
   ||p.source_accounting_verified!==true
   ||cents(p.od)+cents(p.tp)!==cents(p.net)
   ||cents(p.net)+cents(p.gst)!==cents(p.gross)
   ||cents(Number(value('od_premium')))!==cents(p.od)
   ||cents(Number(value('tp_premium')))!==cents(p.tp)
   ||cents(Number(value('cpa_premium')))!==cents(p.cpa))
  return fail('uiic_printed_premium_reconciliation_invalid');
 if(spec.isTpOnly
      ?p.cpaCoverageStart!==null||p.cpaCoverageEnd!==null
      :!day(p.cpaCoverageStart)||!day(p.cpaCoverageEnd)
       ||p.cpaCoverageStart!==value('policy_start_date')
       ||p.cpaCoverageEnd!==value('policy_end_date')
       ||p.cpaCoverageEnd>=value('third_party_end_date'))
   return fail('uiic_cpa_policy_term_source_invalid');
 if(spec.isTpOnly?
     (value('idv')!=='0'||p.od!==0||p.tp<=0||p.cpa!==0
       ||p.cpaSourceDisposition!=='removed_no_valid_driving_license'):
     (!(Number(value('idv'))>0)||p.od<=0||p.tp<=0||p.cpa<=0||p.tp<p.cpa
       ||p.cpaSourceDisposition!=='charged_per_policy_schedule'))
  return fail('uiic_product_specific_financial_evidence_invalid');
 // Printed bundled TP includes CPA already. Canonical TP must exclude the separately
 // represented owner-driver CPA to avoid double counting in onboardPolicy.
 const canonicalTp=spec.isTpOnly?p.tp:p.tp-p.cpa;
 if(canonicalTp<0||cents(p.od)+cents(canonicalTp)+cents(p.cpa)!==cents(p.net))
  return fail('uiic_canonical_premium_split_invalid');
 return {verified:true,reason:'verified_source_review_only',reviewRequired:true,
   bookingAuthorized:false,sourceParserId:payload.parser_id,
   checksPassed:spec.checks.length,fields:payload.fields,
   premium:{od:p.od,tp:p.tp,net:p.net,gst:p.gst,gross:p.gross,cpa:p.cpa},
   candidateCanonicalPremium:{od:printable(p.od),tp:printable(canonicalTp),addOnPremium:'0',
     cpa:printable(p.cpa),cpaOpted:p.cpa>0?'Yes':'No'},
   vehicleRegistration:{status:reg,plate:reg==='registered'?plate:null,
     chassis:value('vehicle_chassis_number'),engine:value('vehicle_engine_number')},
   coverage:{odStart:value('policy_start_date'),odEnd:value('policy_end_date'),
      tpStart:value('third_party_start_date'),tpEnd:value('third_party_end_date'),
      cpaStart:p.cpaCoverageStart,cpaEnd:p.cpaCoverageEnd},
   blockers:spec.isTpOnly?['shared_parser_admission_pending','canonical_identity_and_duplicate_checks_pending']:
     ['new_unregistered_chassis_canonical_mapping_pending','canonical_cpa_validity_trigger_conflict',
      'shared_parser_admission_pending',
      'canonical_identity_and_duplicate_checks_pending']};
}
