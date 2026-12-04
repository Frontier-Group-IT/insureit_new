'use strict';
const assert=require('node:assert/strict');
const {reviewOnlyUiicContract:build,CHECK_TP,CHECK_BUNDLED}=require('./uiic-review-only-integration-contract.cjs');
const ids={intake_id:'00000000-0000-4000-8000-000000000001',document_id:'00000000-0000-4000-8000-000000000002',request_id:'00000000-0000-4000-8000-000000000003'};
function candidate(family){
 const tp=family==='two_wheeler_liability_only',keys=tp?CHECK_TP:CHECK_BUNDLED;
 return {family,source_checks_passed:true,checks:Object.fromEntries(keys.map(k=>[k,true])),evidence:{
 insurer_name:'United India Insurance Company Limited',policy_number:'2230003126P123456789',insured_name:'MR SAMPLE',
 policy_issuance_date:'2026-11-23',policy_start_date:'2026-11-24',policy_end_date:'2027-11-23',
 third_party_start_date:'2026-11-24',third_party_end_date:tp?'2027-11-23':'2029-11-23',
 vehicle_registration_number:'HR44D6619',vehicle_registration_status:'registered',
 vehicle_make:tp?'BAJAJ AUTO LTD':'VOLKSWAGEN',vehicle_model:tp?'PLATINA':'VIRTUS',
 vehicle_chassis_number:'MD2A20BY4BC123456',vehicle_engine_number:'DZUBUH66643',
 vehicle_fuel_type:'Petrol',vehicle_manufacturing_year:'2011',vehicle_capacity:'100',
 idv:tp?0:1700516,od_premium:tp?0:26701,tp_premium:tp?714:11115,net_premium:tp?714:37816,gst_premium:tp?128:6807,gross_premium:tp?842:44623,stamp_duty:1,cpa_premium:tp?0:325,cpa_disposition:tp?'removed_no_valid_driving_license':'charged_per_policy_schedule',
 cpa_start_date:tp?null:'2026-11-24',cpa_end_date:tp?null:'2027-11-23'}};
}
let tp=candidate('two_wheeler_liability_only'),pc=candidate('private_car_bundled');
const r=build(tp,ids),p=build(pc,ids);
assert.equal(r.candidate_source_checks_passed,true,'source evidence candidate TP');
assert.equal(p.candidate_source_checks_passed,true,'source evidence candidate bundled');
assert.equal(r.ok,false,'never claim admitted parser TP');
assert.equal(p.ok,false,'never claim admitted parser bundled');
assert.equal(r.auto_finalize_allowed,false,'no auto finalize');
assert.equal(p.review_required,true,'review required');
assert.equal(r.error_code,'agent_b_parser_admission_pending','explicit admission blocker');
assert.equal(r.fields.find(x=>x.key==='idv').value,'0','TP idv 0 retained');
assert.equal(r.fields.find(x=>x.key==='cpa_premium').value,'0','verified removed CPA charge');
assert.equal(r.fields.find(x=>x.key==='od_premium').value,'0','TP OD 0 retained');
assert.equal(p.fields.find(x=>x.key==='idv').value,'1700516','bundled positive idv retained');
assert.equal(r.fields.every(f=>f.confidence===null&&f.page===null&&typeof f.evidence==='string'),true,'n8n shape');
assert.equal(build({...tp,source_checks_passed:false},ids).candidate_source_checks_passed,false,'false candidate status');
assert.equal(build({...tp,checks:{...tp.checks,chassis_two_source:false}},ids).candidate_source_checks_passed,false,'failed check');
assert.equal(build({...tp,checks:{...tp.checks,unexpected_check:true}},ids).candidate_source_checks_passed,false,'unexpected check');
assert.equal(build({...tp,evidence:{...tp.evidence,idv:1}},ids).candidate_source_checks_passed,false,'TP positive IDV forbidden');
assert.equal(build({...tp,evidence:{...tp.evidence,od_premium:1}},ids).candidate_source_checks_passed,false,'TP OD positive forbidden');
assert.equal(build({...pc,evidence:{...pc.evidence,idv:0}},ids).candidate_source_checks_passed,false,'bundled zero IDV forbidden');
assert.equal(build({...tp,evidence:{...tp.evidence,vehicle_chassis_number:null}},ids).candidate_source_checks_passed,false,'missing chassis');
assert.equal(build({...tp,evidence:{...tp.evidence,vehicle_registration_number:'HR44'}},ids).candidate_source_checks_passed,false,'partial plate');
assert.equal(build({...tp,evidence:{...tp.evidence,policy_issuance_date:'2026-02-31'}},ids).candidate_source_checks_passed,false,'invalid issue date');
assert.equal(build({...tp,evidence:{...tp.evidence,vehicle_registration_status:'registration_pending'}},ids).candidate_source_checks_passed,false,'contradictory status');
assert.equal(build(tp,{...ids,request_id:'missing'}).candidate_source_checks_passed,false,'request identity malformed');
assert.equal(build({...tp,family:'unsupported'},ids).candidate_source_checks_passed,false,'unsupported variant');
assert.equal(build(null,ids).candidate_source_checks_passed,false,'null candidate');
assert.equal(build({...tp,evidence:{...tp.evidence,insurer_name:'Other Insurer'}},ids).candidate_source_checks_passed,false,'wrong insurer evidence');
assert.equal(build({...tp,evidence:{...tp.evidence,policy_number:'INVALID'}},ids).candidate_source_checks_passed,false,'wrong policy number evidence');
assert.equal(build({...tp,evidence:{...tp.evidence,third_party_end_date:'2029-11-23'}},ids).candidate_source_checks_passed,false,'TP date mismatch');
assert.equal(build({...pc,evidence:{...pc.evidence,third_party_end_date:'2027-11-23'}},ids).candidate_source_checks_passed,false,'bundled three-year end missing');
assert.equal(build(tp,{...ids,request_id:'00000000-0000-0000-0000-000000000003'}).candidate_source_checks_passed,false,'non-v4 uuid');

assert.equal(build({...tp,evidence:{...tp.evidence,gst_premium:129}},ids).candidate_source_checks_passed,false,'tax mismatch');
assert.equal(build({...pc,evidence:{...pc.evidence,cpa_premium:0}},ids).candidate_source_checks_passed,false,'CPA premium missing');
assert.equal(build(tp,ids).premium_components.gross,842,'gross premium source retained');
console.log('PASS 32/32 review-only integration contract assertions');
