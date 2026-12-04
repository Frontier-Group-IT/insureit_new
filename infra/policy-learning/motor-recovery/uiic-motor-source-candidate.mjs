/**
 * Source-only United India Motor candidate for a future n8n adapter.
 * The original native PDF text is the input. Never books, persists OCR,
 * infers a missing premium, or turns a candidate into canonical eligibility.
 */
import {assessUiicMotorFinancialSource} from "./uiic-motor-source-financial.mjs";

const find=(s,re)=>((re.exec(s)||[])[1]||"").trim();
const date=s=>{if(!s)return null;const [d,m,y]=s.split("/").map(Number),x=new Date(Date.UTC(y,m-1,d));return x.getUTCDate()===d&&x.getUTCMonth()===m-1&&x.getUTCFullYear()===y?y+"-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0"):null;};
const field=(key,value,evidence)=>({key,label:key,value:String(value),confidence:null,page:null,evidence});
const dates=(s,re)=>{const m=re.exec(s);return m?{start:date(m[1]),end:date(m[2])}:null};
export function buildUiicMotorSourceCandidate(source){
 const preflight=assessUiicMotorFinancialSource(source);
 const family=preflight.family;
 if(!preflight.ok) return {family,candidateReady:false,reason:"printed_source_evidence_failed",checks:preflight.checks,reviewRequired:true,autoFinalizeAllowed:false};
 const text=source.replace(/\r/g,""),flat=text.replace(/\s+/g," ");
 const policy=find(text,/\bPolicy Number\s*:\s*(\d{10,25}P\d{5,15})\b/i)
   ||find(text,/\bPolicy No\.\s*(\d{10,25}P\d{5,15})\b/i);
 const certificate=find(text,/\bCertificate Number\s*(\d{10,25}P\d{5,15})\b/i);
 const insured=find(flat,/\bInsured Name\/ID\s*:\s*([A-Z][A-Z .]{3,100}?)\s*\/\d{5,15}\b/i)
   ||find(text,/\bName of the Insured\s*\n\s*([A-Z][A-Z .]{3,100})\s*\n/i);
 const schedule=text.slice(text.search(/\bVEHICLE DETAILS\b/i));
 const chassis=find(schedule,/\bChassis Number\s+([A-Z0-9]{12,25})\b/i);
 // Some bundled UIIC certificate exports split a printed engine into two
 // native-text tokens, e.g. "ABC D12345". Join ONLY when the certificate
 // repeats both tokens next to the SAME chassis as the vehicle schedule.
 const directEngine=find(schedule,/\bNo\s*&\s*([A-Z0-9]{9,25})\b/i);
 const parts=/\bNo\s*&\s*([A-Z0-9]{3,10})\s+([A-Z0-9]{4,12})\b/i.exec(schedule);
 const certPrefix=text.slice(0,Math.max(0,text.search(/\bVEHICLE DETAILS\b/i)));
 const certEngine=/\bNo\s+([A-Z0-9]{3,10})\s+([A-Z0-9]{4,12})\s+([A-Z0-9]{12,25})\b/i.exec(certPrefix);
 const corroboratedSplit=family==="private_car_bundled" &&parts&&certEngine
   &&parts[1]===certEngine[1]&&parts[2]===certEngine[2]
   &&certEngine[3]===chassis
   &&(parts[1]+parts[2]).length>=9&&(parts[1]+parts[2]).length<=25;
 const engine=directEngine||(corroboratedSplit?parts[1]+parts[2]:"");
 const registration=find(schedule,/\bRegistration Number\s+((?:[A-Z]{2}\s*-\s*\d{1,2}\s*-\s*[A-Z]{1,3}\s*-\s*\d{3,4})|NEW)\b/i);
 const plate=registration.replace(/[\s-]/g,"").toUpperCase();
 const rawModel=find(schedule,/\bVehicle Make\s*&\s*Model\s*\n([\s\S]{3,150}?)\nType Of Body\s*\/\s*Fuel/i)
   ||find(schedule,/\bVehicle Make\s*&\s*Model\s+([A-Z][A-Z0-9 &()\-+.]{3,110})\b/i);
 const slash=rawModel.indexOf("&");
 const make=slash>=0?rawModel.slice(0,slash).trim():"";
 const model=slash>=0?rawModel.slice(slash+1).replace(/\s+/g," ").trim():"";
 const fuel=find(schedule,/\b(?:Body\s*\/\s*Fuel\s*Type|Fuel\s*Type)\s*[\s\S]{0,65}?\b(Petrol|Diesel|Electric|CNG)\b/i);
 const year=find(schedule,/\bYear\s+Of\s+Manufacture\s+(?:Vehicle\s+Weight\(Kg\.\)\s+)?(20\d{2})\b/i);
 const capacity=find(schedule,/\bCubic Capacity\/KW\s+(\d{2,5})\b/i);
 const productFamily=family==="motorcycle_liability"?"Third-Party Only":"Bundled";
 const registered=family==="motorcycle_liability";
 const period=registered?dates(text,/\bPeriod of Insurance From\s+[\d:]+\s+Hrs of\s+(\d{2}\/\d{2}\/\d{4})\s+To Midnight of\s+(\d{2}\/\d{2}\/\d{4})/i):null;
 const start=registered?period?.start:preflight.dates.odStart;
 const end=registered?period?.end:preflight.dates.odEnd;
 const thirdPartyStart=registered?period?.start:preflight.dates.tpStart;
 const thirdPartyEnd=registered?period?.end:preflight.dates.tpEnd;
 const financial=preflight.financial;
 const checks={
  policy_printed:!!policy&&(!certificate||certificate===policy),
  insured_printed:!!insured,
  source_vehicle_engine_chassis:!!engine&&!!chassis,
  make_and_model_printed:!!make&&!!model,
  fuel_year_capacity_printed:!!fuel&&!!year&&!!capacity,
  product_registration_consistent:registered?/^[A-Z]{2}\d{1,2}[A-Z]{1,3}\d{3,4}$/.test(plate):plate==="NEW",
  source_coverage_periods_verified:!!start&&!!end&&!!thirdPartyStart&&!!thirdPartyEnd&&start<=end&&thirdPartyStart<=thirdPartyEnd,
 };
 const candidateReady=Object.values(checks).every(Boolean);
 if(!candidateReady)return {family,candidateReady:false,reason:"source_identity_or_coverage_unverified",checks,reviewRequired:true,autoFinalizeAllowed:false};
 const fields=[
  field("insurer_name","United India Insurance Company Limited","UIIC original insurer header"),
  field("policy_number",policy,"UIIC original policy number"),
  field("insured_name",insured,"UIIC original insured name"),
  field("policy_product",productFamily,"UIIC exact issued product heading"),
  field("policy_issuance_date",preflight.dates.issue,"UIIC original Date of Issue and receipt match"),
  field("policy_start_date",start,"UIIC original OD/current policy schedule"),
  field("policy_end_date",end,"UIIC original OD/current policy schedule"),
  field("third_party_start_date",thirdPartyStart,"UIIC printed liability schedule"),
  field("third_party_end_date",thirdPartyEnd,"UIIC printed liability schedule"),
  field("vehicle_registration_number",plate,"UIIC printed registration / NEW"),
  field("vehicle_registration_status",registered?"registered":"registration_pending","UIIC original printed registration"),
  field("vehicle_class",registered?"Two Wheeler":"Private Car","UIIC exact policy heading"),
  field("vehicle_make",make,"UIIC named Make & Model row"),
  field("vehicle_model",model,"UIIC named Make & Model row"),
  field("vehicle_fuel_type",fuel,"UIIC Type of Body / Fuel row"),
  field("vehicle_manufacturing_year",year,"UIIC printed Year Of Manufacture"),
  field("vehicle_capacity",capacity,"UIIC printed Cubic Capacity/KW"),
  field("vehicle_chassis_number",chassis,"UIIC printed Chassis Number"),
  field("vehicle_engine_number",engine,corroboratedSplit?"UIIC engine split tokens match certificate and schedule, same chassis":"UIIC printed Engine Number"),
  field("idv",registered?0:financial.od>0?Number(find(text,/\bInsured's Declared Value\s+([\d,]+)/i).replace(/,/g,"")):NaN,"UIIC printed IDV; zero is valid only for liability-only"),
  field("od_premium",financial.od,"UIIC independently reconciled OD"),
  field("tp_premium",financial.tp,"UIIC independently reconciled TP"),
  field("cpa_premium",registered?0:financial.cpa,"UIIC explicit CPA waiver or charge"),
 ];
 if(fields.some(f=>f.value==="NaN"||f.value===""))return {family,candidateReady:false,reason:"mandatory_field_missing",checks,reviewRequired:true,autoFinalizeAllowed:false};
 return {family,candidateReady:true,reason:"candidate_only_requires_canonical_preflight",checks,fields,financial,
  reviewRequired:true,autoFinalizeAllowed:false};
}
