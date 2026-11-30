import assert from "node:assert/strict";
import test from "node:test";
import {isVerifiedHdfcHpNoSeriesRegistration as admit} from "../lib/policy-hdfc-hp-no-series-registration.mjs";
const parser="hdfc_ergo_two_wheeler_tp_native_pdf";
const plate="HP866153"; // synthetic legacy no-series sample; not actual policy identifier
const field=(key,value,evidence)=>({key,label:key,value,evidence,confidence:null,page:null});
const fields=()=>[
  field("vehicle_registration_number",plate,"Native PDF: Registration No."),
  field("vehicle_registration_status","registered","Native PDF: Registration No."),
  field("vehicle_rto_state","Himachal Pradesh","Printed HP state plate prefix"),
  field("vehicle_rto_name","DHARAMPUR","Native PDF: RTO source schedule"),
];
const checks=()=>Object.fromEntries(Array.from({length:18},(_,i)=>["source_check_"+i,true]));
test("admits source-certified HDFC legacy HP no-series vehicle registration only",()=>{
 assert.equal(admit(parser,plate,fields(),checks()),true);
 assert.equal(admit("liberty_two_wheeler_tp_native_pdf",plate,fields(),checks()),false);
 assert.equal(admit(parser,"DL866153",fields(),checks()),false);
 assert.equal(admit(parser,"HP86AB153",fields(),checks()),false);
});
test("missing, altered, or duplicated source evidence blocks the exception",()=>{
 const original=fields();
 for(const mutation of [
  f=>{f[0].evidence="Guessed from OCR"},
  f=>{f[1].value="registration_pending"},
  f=>{f[2].value="Punjab"},
  f=>{f[2].evidence="Predicted state"},
  f=>{f[3].evidence="Model-based guessed RTO"},
  f=>{f[3].value=" "},
  f=>{f.push({...f[0]})},
  f=>{f.splice(2,1)},
 ]){const f=structuredClone(original);mutation(f);assert.equal(admit(parser,plate,f,checks()),false);}
});
test("all 18 source checks required",()=>{
 const bad=checks();bad.source_check_5=false;assert.equal(admit(parser,plate,fields(),bad),false);
 const short=checks();delete short.source_check_5;assert.equal(admit(parser,plate,fields(),short),false);
});
