// United India Miscellaneous/Special Type original-PDF evidence profile.
// Read-only by construction; NEVER authorize a policy booking from this helper.
// In particular the "Mortury Van / Agricultural Tractors" source contradiction
// is NOT a legitimate vehicle-class mapping and stays in manual evidence review.
const cap=(s,r)=>r.exec(s)?.[1]?.trim()??null;
const money=(s,r)=>{const v=cap(s,r);if(v==null)return null;const n=Number(v.replace(/[,₹\s]/g,''));return Number.isFinite(n)?n:null};
const date=x=>{const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(x??'');return m?m[3]+'-'+m[2]+'-'+m[1]:null};
const eq=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<.015;
export function assessUiicMiscSpecialSource(raw){
 const t=String(raw??'').replace(/\r/g,'').replace(/\u00a0/g,' ');
 const head=t.slice(0,1300).replace(/\s+/g,' ').toUpperCase();
 const issuerProduct=/^UNITED INDIA INSURANCE COMPANY LIMITED CERTIFICATE OF INSURANCE MISCELLANEOUS AND SPECIAL TYPE OF VEHICLES\s*-\s*PACKAGE POLICY\b/.test(head)
   &&/\bUIN\.?\s+IRDAN545RP0049V02199900\b/.test(head)
   &&/\bFORM 51 OF CENTRAL MOTOR VEHICLE RULES 1989\b/.test(head);
 const policy=cap(t,/\bPolicy No\.\s*(\d{6,12}P\d{9})\b/i);
 const certificate=cap(t,/\bCertificate Number\s+(\d{6,12}P\d{9})\b/i);
 const insured=cap(t,/\bName of the Insured\s+([^\n]{3,90})\s*\nAddress of the Insured\b/i);
 const start=date(cap(t,/\bEffective date of commencement of Insurance for the purpose\s+of Act from \d{2}:\d{2} Hrs on (\d{2}\/\d{2}\/\d{4})/i));
 const end=date(cap(t,/\bDate of Expiry of the Insurance Midnight on (\d{2}\/\d{2}\/\d{4})/i));
 const issue=date(cap(t,/\bDate of Issue:\s*(\d{2}\/\d{2}\/\d{4})/i));
 const receipt=date(cap(t,/\bReceipt Date:\s*(\d{2}\/\d{2}\/\d{4})/i));
 const vehicle=t.match(/Particulars of Vehicle Insured([\s\S]{0,1400}?)Registration Authority/i)?.[1]??'';
 const row=vehicle.match(/\bNEW\s+No\s+([A-Z0-9]{4,19}(?:\s+[A-Z0-9]{7,20})?)\s+(MAT[A-Z0-9]{14})\b/i);
 const engine=row?.[1]?.replace(/\s+/g,'')??null,chassis=row?.[2]??null;
 const isFire=/\bTata Motors\s*\/\s*FIRE FIGHTER LP\s+1613\s+7C42\b/i.test(vehicle);
 const isMortuary=/\bTata Motors\s*\/\s*ACE GOLD\s+DIESEL BS VI\b/i.test(vehicle);
 const model=isFire?'FIRE FIGHTER LP 1613 7C42':isMortuary?'ACE GOLD DIESEL BS VI':null;
 const fireBody=/\bFIRE\s+FIGHTER\s*\/\s*Diesel\s*\/\s*Fire\s+Brigade\s+and\s+Salvage\s+Crops\s+Vehicles/i.test(vehicle);
 const mortuaryConflict=/\bMORTURY\s+VAN\s*\/\s*Diesel\s*\/\s*Agricultural\s+Tractors/i.test(vehicle);
 const year=cap(vehicle,/\b(20\d{2})\s+\d{3,5}\s+\d{4,6}\b/);
 const capacity=cap(vehicle,/\b20\d{2}\s+(\d{3,5})\s+\d{4,6}\b/);
 const idv=money(t,/\bInsured['’]s Declared Value\s+([\d,]+)/i);
 const rto=cap(t,/\bRegistration Authority[\s\S]{0,200}?\b(MP\d{2}\s+[A-Z]{3,35})\b/i)?.replace(/\s+/g,' ')??null;
 const od=money(t,/\bGross OD\(A\)\s*([\d,.]+)/i);
 const tp=money(t,/\bGross TP\(B\)\s*([\d,.]+)/i);
 const net=money(t,/\bPremium:\s*([\d,.]+)/i);
 const scheduleNet=money(t,/\bPremium\(A\+B\)\s*([\d,.]+)/i);
 const gst=money(t,/\bIGST\(18%\):\s*([\d,.]+)/i);
 const scheduleGst=money(t,/\bIGST\(18%\)\s+([\d,.]+)/i);
 const gross=money(t,/\bTotal\(Rounded Off\):\s*([\d,.]+)/i);
 const scheduleGross=money(t,/\bTOTAL PAYABLE PREMIUM\s+([\d,.]+)/i);
 const stamp=money(t,/\bStamp Duty:\s*([\d,.]+)/i);
 const checks={
  issuer_product_current:issuerProduct,
  policy_certificate_same:!!policy&&policy===certificate,
  insured_name_source:!!insured&&insured.length>=4,
  coverage_printed:!!start&&!!end&&end>start,
  issuance_matches_receipt:!!issue&&issue===receipt,
  registration_is_new:/\bNEW\s+No\b/i.test(vehicle),
  engine_chassis_current:!!chassis&&chassis.length===17&&!!engine&&engine.length>=10,
  chassis_repeated_schedule:!!chassis&&t.split(chassis).length>=3,
  known_make_model:!!model,
  vehicle_year_cc:!!year&&!!capacity&&Number(capacity)>0,
  idv_printed:!!idv&&idv>0,
  registration_authority:!!rto&&/^MP\d{2}\s+[A-Z]{3,35}$/.test(rto),
  cpa_waiver_evidenced:/Compulsory Personal Accident \(CPA\) cover is\s+removed/i.test(t),
  od_tp_printed:od!==null&&tp!==null&&od>0&&tp>0,
  net_from_od_tp:eq(net,od+tp)&&eq(scheduleNet,net),
  original_igst_rounded:gst!==null&&eq(gst,Math.round(net*.18))&&eq(scheduleGst,gst),
  gross_matches_invoice:eq(gross,net+gst)&&eq(scheduleGross,gross),
  stamp_excluded_from_total:stamp===1,
  product_body_consistent:isFire&&fireBody&&!mortuaryConflict,
 };
 const failed=Object.keys(checks).filter(key=>checks[key]!==true);
 // Mapping is a candidate for the canonical booking validator, NOT an authorization.
 // A fire brigade is a miscellaneous special vehicle, not ordinary GCV or agricultural tractor.
 // Keep the conflicting mortuary document unclassified until insurer source is corrected.
 const canonicalCandidate=failed.length===0&&isFire&&fireBody&&!mortuaryConflict
   ? Object.freeze({
       vehicle_type:'MISD',vehicle_class_code:'MISD',
       body_type:'FIRE BRIGADE',vehicle_make:'Tata Motors',
       vehicle_model:'FIRE FIGHTER LP 1613 7C42',
       registration_status:'registration_pending',
       policy_type:'Package',
       premium_components:{od,tp,net,igst:gst,gross},
       gst_accounting:'rounded_igst_18_percent',
       stamp_accounting:'stamp_1_printed_not_added_to_gross',
       requires_canonical_customer_identity:true,
       requires_authorized_booking_validation:true,
       booking_allowed:false,
     }) : null;
 return {
   parser_id:'united_india_misc_special_source_candidate_v1',
   source_family:'United India Miscellaneous and Special Vehicles Package',
   review_required:true,auto_finalize_allowed:false,source_valid:failed.length===0,
   failed_checks:failed,checks,vehicle_type:isFire?'fire_brigade':isMortuary?'mortuary_van':null,
   canonical_vehicle_candidate:canonicalCandidate,
   // Kept for reviewer display only. No code maps these into canonical GCV.
   fields:{policy_number:policy,insured_name:insured,vehicle_registration_status:'registration_pending',
    chassis,engine,vehicle_make:model?'Tata Motors':null,vehicle_model:model,
    fuel:model?'Diesel':null,year,capacity,rto,idv,start,end,issue,od,tp,net,gst,gross,stamp,
    owner_driver_cpa:0},
 };
}

/**
 * A source-certified fire brigade must enter canonical customer/vehicle/policy
 * preflight; this diagnostic NEVER authorizes a policy or creates OCR fields.
 * Different miscellaneous layouts and partially verified files fail closed.
 */
export function classifyUiicMiscFireCanonicalHold(raw){
 const result=assessUiicMiscSpecialSource(raw);
 return result.source_valid===true
   && result.vehicle_type==='fire_brigade'
   && result.canonical_vehicle_candidate?.vehicle_type==='MISD'
   && result.canonical_vehicle_candidate?.booking_allowed===false
   ? 'n8n_uiic_misc_fire_source_verified_preflight_required'
   : null;
}

/**
 * Strict, immutable CURRENT-PDF fields for the regular canonical onboarding
 * transaction. Never creates a customer/vehicle/policy, saves OCR, or permits
 * a booking on its own. The caller separately verifies current document,
 * reviewer permissions, duplicate status and canonical customer identity.
 */
export function extractUiicFireVerifiedSource(raw){
 const proof=assessUiicMiscSpecialSource(raw);
 if(!proof.source_valid||proof.vehicle_type!=='fire_brigade'
   ||!proof.canonical_vehicle_candidate
   ||proof.canonical_vehicle_candidate.booking_allowed!==false
   ||Object.keys(proof.checks).length!==19
   ||Object.values(proof.checks).some(x=>x!==true)
   ||proof.failed_checks.length!==0)return null;
 const f=proof.fields;
 const expected={
  policy_number:f.policy_number,insurer_name:'United India Insurance Company Limited',
  insured_name:f.insured_name,policy_product:'Package',
  policy_issuance_date:f.issue,policy_start_date:f.start,
  policy_end_date:f.end,third_party_end_date:f.end,
  vehicle_registration_status:'registration_pending',
  vehicle_class:'MISD',vehicle_make:'Tata Motors',
  vehicle_model:'FIRE FIGHTER LP 1613 7C42',vehicle_fuel_type:'Diesel',
  vehicle_manufacturing_year:f.year,vehicle_capacity:f.capacity,
  vehicle_chassis_number:f.chassis,vehicle_engine_number:f.engine,
  vehicle_rto_name:f.rto,idv:f.idv,
  od_premium:f.od,tp_premium:f.tp,cpa_premium:0,
 };
 // No inferred or unverified identity, dates or financial amounts.
 if(Object.values(expected).some(v=>v===null||v===undefined||String(v).trim()===''))
   return null;
 const fields=Object.entries(expected).map(([key,value])=>({
   key,label:key,value:String(value),confidence:null,page:null,
   evidence:'United India original native PDF: independently verified source labels',
 }));
 const premium={od:f.od,tp:f.tp,net:f.net,gst:f.gst,gross:f.gross,cpa:0};
 const money=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
 if(!Object.values(premium).every(money)
   ||Math.abs(premium.od+premium.tp-premium.net)>0.015
   ||Math.abs(premium.net+premium.gst-premium.gross)>0.015
   ||premium.gst!==Math.round(premium.net*.18))
   return null;
 const canonical={
   od:String(premium.od),tp:String(premium.tp),addOnPremium:'0',
   cpa:'0',cpaOpted:'No'
 };
 return {parserId:'united_india_misc_fire_brigade_native_source_v1',
   parserVersion:'source-candidate-1',fields,warnings:[],checksPassed:19,
   premium,candidateCanonicalPremium:canonical};
}
