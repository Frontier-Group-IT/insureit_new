import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import {fileURLToPath} from "node:url";
import {validateTataAigN8nResponse} from "../lib/policy-intake-n8n-validation.ts";
import {buildPolicyOcrOnboardingUpdate} from "../lib/policy-ocr-onboarding-apply.ts";

const read=p=>fs.readFileSync(fileURLToPath(new URL(p,import.meta.url)),"utf8");
const oldCode=read("../../../infra/n8n-local/workflows/tata-aig-real-pdf-parser-v2.js");
const bhCode=read("../../../infra/n8n-local/parser-fixtures/tata-aig-bh-series-verified-registration-parser.js");
const responseCode=read("../../../infra/n8n-local/workflows/tata-aig-real-pdf-return-v2.js");
const fixture=JSON.parse(read("./fixtures/tata-aig-real-layout-anonymized.json"))[4];
const ids={intakeId:"11111111-1111-4111-8111-111111111111",
 documentId:"22222222-2222-4222-8222-222222222222",
 requestId:"33333333-3333-4333-8333-333333333333"};
const parse=(code,txt)=>new Function("$input",code)({all:()=>[{json:{text:txt}}]})[0].json;
const current=txt=>parse(bhCode,txt);
const input=(plate,date)=>fixture.text.replace("Registration No. HR00AB0001","Registration No. "+plate)
  +"\nDate of Registration "+date+"\n";
function wrapped(parsed){
 return new Function("$input","$",responseCode)(
  {first:()=>({json:parsed})},
  n=>{assert.equal(n,"Validate Policy Intake Request");return {first:()=>({json:{
    intake_id:ids.intakeId,document_id:ids.documentId,request_id:ids.requestId,
  }})}},
 )[0].json;
}
test("BH 2025 with matching source registration date passes both n8n and website checks",()=>{
 const x=current(input("25 BH 1812 T","20/12/2025"));
 assert.equal(x.checks_passed,18);
 assert.equal(x.ok,true);
 assert.equal(x.fields.vehicle_registration_status,"registered");
 assert.equal(x.fields.vehicle_registration_number,"25BH1812T");
 assert.equal(validateTataAigN8nResponse(wrapped(x),ids).ok,true);
});
test("BH 2026 with matching 2026 first registration also passes",()=>{
 const x=current(input("26 BH 1117 B","02/02/2026"));
 assert.equal(x.checks_passed,18);
 assert.equal(x.fields.vehicle_registration_number,"26BH1117B");
 assert.equal(validateTataAigN8nResponse(wrapped(x),ids).ok,true);
});
test("printed 26 BH with 2025 first-registration date remains in review, not booked",()=>{
 const x=current(input("26 BH 1117 B","29/12/2025"));
 assert.equal(x.ok,false);
 assert.equal(x.checks.vehicle_registration_status_verified,false);
 assert.equal(x.fields.vehicle_registration_status,"unknown");
 assert.equal(x.fields.vehicle_registration_number,null);
 const reply=wrapped(x);
 assert.equal(reply.ok,false);
 assert.throws(()=>validateTataAigN8nResponse(reply,ids),/n8n_/);
});
test("malformed, incomplete, future, and missing date BH marks are rejected",()=>{
 for(const plate of ["25BH0000T","25BH1812","25BH1812T3","25BH1812TTT","25BH1812I","25BH1812O","21BH1812T"]){
  assert.equal(current(input(plate,"20/12/2025")).checks.vehicle_registration_status_verified,false,plate);
 }
 for(const date of ["","32/12/2025","20/12/2024","20/12/2026"]){
  const text=date?input("25BH1812T",date):fixture.text.replace("Registration No. HR00AB0001","Registration No. 25BH1812T");
  assert.equal(current(text).checks.vehicle_registration_status_verified,false,String(date));
 }
});
test("preserves existing fully verified state/RTO registrations and every premium",()=>{
 const regular=fixture.text;
 const before=parse(oldCode,regular);
 const after=current(regular);
 assert.equal(after.ok,true);
 assert.deepEqual(after.premium_components,before.premium_components);
 assert.equal(after.fields.vehicle_registration_number,before.fields.vehicle_registration_number);
 assert.deepEqual(after.checks,before.checks);
 const bh=current(input("25BH1812T","20/12/2025"));
 assert.deepEqual(bh.premium_components,after.premium_components);
 assert.equal(bh.fields.vehicle_chassis_number,after.fields.vehicle_chassis_number);
});
test("BH never treated as state RTO prefix",()=>{
 assert.match(bhCode,/bhDateConsistent/);
 assert.match(bhCode,/validHistoricRegistration\.slice\(0,4\)===String\(bhYear\)/);
 assert.match(bhCode,/new Date\(\)\.getUTCFullYear\(\)/);
 const website=read("../lib/policy-intake-n8n-validation.ts");
 assert.match(website,/bharatSeriesPlate/);
 assert.match(website,/!historicalHaryanaPlate&&!bharatSeriesPlate/);
});

test("verified Bharat plate persists into the canonical onboarding draft",()=>{
 const blank={
   registrationNo:"",insuredName:"",phoneNo:"",vehicleClass:"PCP",
   make:"",model:"",fuelType:"",manufacturingYear:"",capacity:"",
   chassisNo:"",engineNo:"",rtoState:"",rtoName:"",
   policyProduct:"SAOD",idv:"",od:"",tp:"",cpa:"",
   policyNo:"",insurerId:"",validFrom:"",validUpto:"",
 };
 const mapped=plate=>buildPolicyOcrOnboardingUpdate({
   mode:"create",registrationMode:"registered",rcVerified:false,
   current:blank,manufacturers:[],insurers:[],
   sourceParserId:"tata_aig_private_car_saod_n8n_native_pdf",
   sourceChecksPassed:18,sourceWarnings:[],
   fields:[
     {key:"vehicle_registration_status",label:"Registration status",value:"registered"},
     {key:"vehicle_registration_number",label:"Registration number",value:plate},
   ],
 });
 assert.equal(mapped("25 BH 1812 T").next.registrationNo,"25BH1812T");
 assert.equal(mapped("26BH1117B").next.registrationNo,"26BH1117B");
 assert.equal(mapped("DL04AB1234").next.registrationNo,"DL04AB1234");
 for(const plate of ["25BH0000T","25BH1812I","25BH1812","25BH1812T3"])
   assert.equal(mapped(plate).next.registrationNo,"",plate);
 const edit=buildPolicyOcrOnboardingUpdate({
   mode:"edit",registrationMode:"registered",rcVerified:false,
   current:{...blank,registrationNo:"DL04AB1234"},
   manufacturers:[],insurers:[],
   fields:[{key:"vehicle_registration_number",label:"Registration",value:"25BH1812T"}],
 });
 assert.equal(edit.next.registrationNo,"DL04AB1234","existing edit protection must remain");
});
