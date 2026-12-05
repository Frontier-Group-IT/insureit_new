import test from 'node:test';
import assert from 'node:assert/strict';
import {assessUiicMiscSpecialSource,classifyUiicMiscFireCanonicalHold} from '../../../apps/web-portal/lib/policy-uiic-misc-special-source-candidate.mjs';

function source({fire=true}={}){
 const policy='2230003126P111111111',chassis=fire?'MAT804772T8N28460':'MAT559060TVK54865';
 const engine=fire?'4SPCR\n18NTX647527':'700CCDI06KTXZ90793';
 const model=fire?'FIRE FIGHTER LP\n1613 7C42':'ACE GOLD\nDIESEL BS VI';
 const category=fire?'FIRE\nFIGHTER /\nDiesel/Fire\nBrigade and\nSalvage\nCrops\nVehicles':'MORTURY VAN /\nDiesel/Agricultural Tractors';
 const od=fire?'11,658.00':'2,089.00',tp=fire?'7,317.00':'7,367.00';
 const net=fire?'18,975.00':'9,456.00',gst=fire?'3,416.00':'1,702.00';
 const gross=fire?'22,391.00':'11,158.00';
 const when=fire?'04/12/2026':'02/12/2026',until=fire?'03/12/2027':'01/12/2027';
 return [
 'UNITED INDIA INSURANCE COMPANY LIMITED',
 'CERTIFICATE OF INSURANCE',
 'MISCELLANEOUS AND SPECIAL TYPE OF VEHICLES - PACKAGE POLICY',
 'UIN. IRDAN545RP0049V02199900',
 '(FORM 51 OF CENTRAL MOTOR VEHICLE RULES 1989)',
 'Policy No. '+policy+' Certificate Number '+policy,
 'Name of the Insured MS TEST FLEET',
 'Address of the Insured',
 'Sample address',
 'Effective date of commencement of Insurance for the purpose',
 'of Act from 11:36 Hrs on '+when,
 'Insured\'s Declared Value '+(fire?'2968567':'618000'),
 'Date of Expiry of the Insurance Midnight on '+until,
 'Particulars of Vehicle Insured',
 'Registration No.',
 'Obsolete Vehicle Engine No. Chassis No. Make/Model',
 'NEW No '+engine+' '+chassis,
 'Tata Motors / '+model,
 category,
 '2026 '+(fire?'5675 16200':'702 1685'),
 'Registration Authority Geographical Area Financier Seating Capacity Public / Private',
 (fire?'MP20 JABALPUR':'MP38 RAISEN')+' INDIA',
 'Premium: '+net,
 'IGST(18%): '+gst,
 'Stamp Duty: 1.00',
 'Total(Rounded Off): '+gross,
 'Receipt Date: '+when,
 'Date of Issue: '+when,
 'Compulsory Personal Accident (CPA) cover is removed, since he/she is not holding a valid driving license.',
 'MOTOR INSURANCE - MISCELLANEOUS AND SPECIAL TYPE OF VEHICLES-PACKAGE POLICY SCHEDULE',
 'Chassis Number '+chassis,
 'Gross OD(A) '+od,
 'Gross TP(B) '+tp,
 'Premium(A+B) '+net,
 'IGST(18%) '+gst,
 'TOTAL PAYABLE PREMIUM '+gross
 ].join('\n');
}

test('source-complete fire brigade certificate yields 19 source checks, but never auto books',()=>{
 const r=assessUiicMiscSpecialSource(source());
 assert.equal(r.source_valid,true,JSON.stringify(r.failed_checks));
 assert.equal(classifyUiicMiscFireCanonicalHold(source()),'n8n_uiic_misc_fire_source_verified_preflight_required');
 assert.equal(Object.values(r.checks).filter(Boolean).length,19);
 assert.equal(r.auto_finalize_allowed,false);
 assert.equal(r.review_required,true);
 assert.equal(r.vehicle_type,'fire_brigade');
 assert.equal(r.fields.vehicle_registration_status,'registration_pending');
 assert.equal(r.fields.chassis,'MAT804772T8N28460');
 assert.equal(r.fields.od,11658);
 assert.equal(r.fields.tp,7317);
 assert.equal(r.fields.gst,3416);
 assert.equal(r.fields.gross,22391);
 assert.equal(r.fields.owner_driver_cpa,0);
 assert.deepEqual(r.canonical_vehicle_candidate,{
   vehicle_type:'MISD',vehicle_class_code:'MISD',
   body_type:'FIRE BRIGADE',vehicle_make:'Tata Motors',
   vehicle_model:'FIRE FIGHTER LP 1613 7C42',
   registration_status:'registration_pending',policy_type:'Package',
   premium_components:{od:11658,tp:7317,net:18975,igst:3416,gross:22391},
   gst_accounting:'rounded_igst_18_percent',
   stamp_accounting:'stamp_1_printed_not_added_to_gross',
   requires_canonical_customer_identity:true,
   requires_authorized_booking_validation:true,booking_allowed:false
 });
});
test('mortuary van printed as agricultural tractor is a source conflict, not GCV',()=>{
 const r=assessUiicMiscSpecialSource(source({fire:false}));
 assert.equal(r.vehicle_type,'mortuary_van');
 assert.equal(r.source_valid,false);
 assert.deepEqual(r.failed_checks,['product_body_consistent']);
 assert.equal(r.fields.od,2089);
 assert.equal(r.fields.gst,1702);
 assert.equal(r.fields.gross,11158);
 assert.equal(r.auto_finalize_allowed,false);
 assert.equal(r.canonical_vehicle_candidate,null);
 assert.equal(classifyUiicMiscFireCanonicalHold(source({fire:false})),null);
});
test('each independently tampered origin, vehicle, CPA or financial proof fails shut',()=>{
 const s=source();
 for(const bad of [
  s.replace('UNITED INDIA INSURANCE COMPANY LIMITED','OTHER INSURER'),
  s.replace('MISCELLANEOUS AND SPECIAL TYPE OF VEHICLES - PACKAGE POLICY','GCV PUBLIC CARRIER OTHER THAN 3 WHEELER'),
  s.replace('Certificate Number 2230003126P111111111','Certificate Number 2230003126P222222222'),
  s.replace('NEW No','MP20AA1111 No'),
  s.replace('MAT804772T8N28460','MAT804772T8N28461'),
  s.replace('Premium: 18,975.00','Premium: 18,974.00'),
  s.replace('IGST(18%): 3,416.00','IGST(18%): 3,461.00'),
  s.replace('Gross TP(B) 7,317.00','Gross TP(B) 7,300.00'),
  s.replace('Total(Rounded Off): 22,391.00','Total(Rounded Off): 22,392.00'),
  s.replace('Date of Issue: 04/12/2026','Date of Issue: 05/12/2026'),
  s.replace('CPA) cover is removed','CPA) cover applies'),
  s.replace('MP20 JABALPUR','UNKNOWN RTO'),
  s.replace('FIRE\nFIGHTER /\nDiesel/Fire\nBrigade','MORTURY VAN /\nDiesel/Agricultural Tractors'),
 ]) {
  const r=assessUiicMiscSpecialSource(bad);
  assert.equal(r.source_valid,false,'source tamper accepted: '+JSON.stringify(r.checks));
  assert.equal(r.auto_finalize_allowed,false);
  assert.equal(r.canonical_vehicle_candidate,null);
  assert.equal(classifyUiicMiscFireCanonicalHold(bad),null);
 }
});
