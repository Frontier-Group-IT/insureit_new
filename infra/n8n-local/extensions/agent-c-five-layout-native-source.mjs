import {enrichAgentCSource} from "./agent-c-canonical-source-enrichment.mjs";
// Agent C: standalone native-text candidate. No n8n activation or booking writes.
// A separate current-original-PDF byte/fingerprint verification is REQUIRED.
const num="([\\d,]+(?:\\.\\d{1,2})?)";
const grab=(t,r)=>r.exec(t)?.[1]?.trim()??null;
const cents=s=>s===null?null:/^[\d,]+(?:\.\d{1,2})?$/.test(s)?Math.round(Number(s.replaceAll(",",""))*100):null;
const cash=(t,r)=>cents(grab(t,r));
const iso=x=>{
 const m=/^(\d\d)[/-](\d\d)[/-](\d{4})$/.exec(x??"");
 if(!m)return null;
 const d=m[3]+"-"+m[2]+"-"+m[1],date=new Date(d+"T00:00:00Z");
 return !isNaN(+date)&&date.toISOString().slice(0,10)===d?d:null;
};
const date=(t,r)=>iso(grab(t,r));
const hold=(layout,reason,details={})=>({ok:false,layout,reason,autoBookAllowed:false,...details});
const ready=(layout,businessLine,fields,premium,extra={})=>{
 const missing=Object.keys(fields).filter(k=>fields[k]===null||fields[k]===undefined||fields[k]==="");
 if(missing.length)return hold(layout,"missing_verified_fields",{missing});
 if(Object.values(premium).some(x=>x===null||!Number.isSafeInteger(x)))return hold(layout,"premium_missing");
 if(premium.netPaise<0||premium.taxPaise<0||premium.grossPaise<=0||premium.stampPaise<0 ||
    Math.abs(premium.roundingPaise)>50 ||
    premium.netPaise+premium.taxPaise+premium.stampPaise+premium.roundingPaise!==premium.grossPaise)
    return hold(layout,"premium_reconciliation_failed");
 return {ok:true,layout,businessLine,fields,premium,autoBookAllowed:false,route:"coordinator_review_only",...extra};
};
export function classifyAgentCNativePages(p){
 if(!Array.isArray(p)||p.some(x=>typeof x!=="string"))return null;
 const t=p.slice(0,2).join("\n").slice(0,16000);
 if(/IFFCO\s*[-–]?\s*TOKIO GENERAL INSURANCE CO\.?\s*LTD/i.test(t)){
  if(/Contractors Plant and Machinery\s*-\s*Policy Schedule/i.test(t))return "iffco_cpm";
  if(/Flexi Property Protector Policy\s*-\s*Schedule Cum Tax Invoice/i.test(t))return "iffco_flexi";
  if(/Marine Inland Specific Voyage Policy Schedule cum Tax Invoice/i.test(t))return "iffco_marine";
 }
 if(/UNIVERSAL SOMPO GENERAL INSURANCE COMPANY LIMITED/i.test(t)&&/PRODUCT NAME\s*:\s*MOTOR\s*-\s*PRIVATE CAR PACKAGE POLICY/i.test(t))return "sompo_car";
 if(/The Oriental Insurance Company Limited/i.test(t)&&/MISCEL?LANEOUS CLASS D VEHICLES PACKAGE POLICY/i.test(t)&&/MOTOR INSURANCE CERTIFICATE CUM POLICY SCHEDULE/i.test(t))return "oriental_class_d";
 return null;
}
export function parseAgentCNativePages(p){
 const l=classifyAgentCNativePages(p);
 if(!l)return hold(null,"untrained_layout");
 const t=p.slice(0,l==="sompo_car"?3:2).join("\n");
 if(l==="iffco_cpm"){
  const f={insurer:"IFFCO Tokio",product:"Contractors Plant and Machinery",
   policyNumber:grab(t,/Policy No[….\s:]+(\d{6,14})/i),
   insuredName:grab(t,/Insured's name:\s*([^\r\n]+)/i)?.replace(/\s*\.\s*$/,""),
   issuanceDate:date(t,/Date of Issuance[….\s:]+(\d\d\/\d\d\/\d{4})/i),
   startDate:date(t,/Policy effective from 0 hrs\s*(\d\d\/\d\d\/\d{4})/i),
   endDate:date(t,/To MidNight\s*(\d\d\/\d\d\/\d{4})/i),
   sumInsuredPaise:cash(t,/Total Sum Insured\s+([\d,]+(?:\.\d{2})?)/i),
   equipmentSerial:grab(t,/Chassis Number\s+([A-Z0-9]{10,22})/i),
   riskLocation:grab(t,/Risk Location:\s*([^\r\n]+)/i)};
  const net=cash(t,/Amount\s+([\d,]+\.\d{2})\s+0\.00\s+0\.00\s+[\d,.]+\s+0\.00/i);
  const tax=cash(t,/Total Tax\s+₹?\s*([\d,]+(?:\.\d{1,2})?)/i);
  const gross=cash(t,/Total Value\s+₹?\s*([\d,]+(?:\.\d{1,2})?)/i);
  return ready(l,"non_motor",f,{netPaise:net,taxPaise:tax,stampPaise:0,roundingPaise:0,grossPaise:gross},
   {category:"engineering_cpm"});
 }
 if(l==="iffco_flexi"){
  const f={insurer:"IFFCO Tokio",product:"Flexi Property Protector",
   policyNumber:grab(t,/Policy Number\s+([A-Z0-9]{6,20})/i),
   insuredName:grab(t,/^Insured\s+([^\r\n]+)/im),
   issuanceDate:date(t,/Policy Issuance Date\s+(\d\d\/\d\d\/\d{4})/i),
   startDate:date(t,/Period of Insurance:\s*From:\s*(\d\d\/\d\d\/\d{4})/i),
   endDate:date(t,/Period of Insurance:[^\r\n]+To:\s*(\d\d\/\d\d\/\d{4})/i),
   sumInsuredPaise:cash(t,/Total Sum Insured\s+([\d,]+\.\d{2})/i),
   occupancy:grab(t,/Occupancy\s+([^\r\n]+)/i),
   riskLocation:grab(t,/(Plot No[^\r\n]+)/i)};
  const net=cash(t,/Net Premium \(Rs\.\)\s*\/Taxable Value\s+([\d,]+\.\d{2})/i);
  const tax=cash(t,/Total GST Amount \(Rs\.\)\s+([\d,]+\.\d{2})/i);
  const gross=cash(t,/Total Premium Payable \(Rs\.\)\s+([\d,]+(?:\.\d{1,2})?)/i);
  return ready(l,"non_motor",f,{netPaise:net,taxPaise:tax,stampPaise:0,
    roundingPaise:[net,tax,gross].every(x=>x!==null)?gross-net-tax:null,grossPaise:gross},
   {category:"property"});
 }
 if(l==="iffco_marine"){
  const baseInsured=grab(t,/^\s*([A-Z][A-Z ]{6,70})\s+Unique Case ID/im);
  const companySuffix=grab(t,/Client Name\s+(PVT LTD\.?|PRIVATE LIMITED|LTD\.?)/i);
  const f={insurer:"IFFCO Tokio",product:"Marine Inland Specific Voyage",
   insuredName:baseInsured&&companySuffix?(baseInsured+" "+companySuffix).replace(/\s+/g," ").trim():null,
   policyNumber:grab(t,/Policy Number\s+([A-Z0-9]{6,20})/i),
   issuanceDate:date(t,/Policy Issuance Date\s+(\d\d\/\d\d\/\d{4})/i),
   startDate:date(t,/Policy Inception Date\s+(\d\d\/\d\d\/\d{4})/i),
   expiryType:/Expiry\s+Till the End of the Voyage/i.test(t)?"end_of_voyage":null,
   sumInsuredPaise:cash(t,/([\d,]+\.00)\s+0\.00\s+([\d,]+)\b/i),
   voyageFrom:grab(t,/Voyage From\s+([^\r\n]+)/i),
   voyageTo:grab(t,/Voyage To\s+([^\r\n]+)/i),
   transitMode:grab(t,/Mode of Transit\s+([^\r\n]+)/i)};
  // Last amount in sum-insured row is the schedule total, not the first amount.
  const total=/([\d,]+\.00)\s+0\.00\s+([\d,]+)\b/.exec(t);f.sumInsuredPaise=total?cents(total[2]):null;
  const net=cash(t,/Premium\s+([\d,]+\.\d{2})\s+Stamp Duty/i);
  const stamp=cash(t,/Stamp Duty\s+([\d,]+\.\d{2})/i);
  const tax=cash(t,/Total GST Amount\s+([\d,]+(?:\.\d{1,2})?)/i);
  const gross=cash(t,/Total Premium Payable\s+([\d,]+(?:\.\d{1,2})?)/i);
  return ready(l,"non_motor",f,{netPaise:net,taxPaise:tax,stampPaise:stamp,
   roundingPaise:[net,tax,stamp,gross].every(x=>x!==null)?gross-net-tax-stamp:null,grossPaise:gross},
   {category:"marine",onboardingBlocker:"event_based_expiry_requires_canonical_support"});
 }
 if(l==="sompo_car"){
  const x=t.slice(t.indexOf("Certificate of Insurance cum Policy Schedule")).split("PROPOSAL FORM CUM TRANSCRIPTION")[0];
  const f={insurer:"Universal Sompo",product:"Private Car Package",
   policyNumber:grab(x,/POLICY NUMBER:\s*([A-Z0-9/]+)/i),
   insuredName:grab(t,/Dear\s+([A-Za-z ]+)\s*\n/i),
   issuanceDate:date(x,/POLICY\s*\/\s*INVOICE ISSUED DATE\s+(\d\d[-/]\d\d[-/]\d{4})/i),
   startDate:date(x,/PERIOD OF INSURANCE[\s\S]{0,180}?(\d\d\/\d\d\/\d{4})\s+TO MIDNIGHT/i),
   endDate:date(x,/TO MIDNIGHT OF\s+(\d\d\/\d\d\/\d{4})/i),
   registration:grab(x,/\b([A-Z]{2}\d{1,2}[A-Z]{1,3}\d{4})\b/),
   engineNumber:grab(x,/\b(K10[A-Z0-9]{8,16})\b/),
   chassisNumber:null,
   idvPaise:null};
  const chassis=/\b(MA3[A-Z0-9]{7,15})\b[\s\S]{0,650}?\b(L[A-Z0-9]{5,10})\b/.exec(x);
  f.chassisNumber=chassis?chassis[1]+chassis[2]:grab(x,/\b(MA3[A-Z0-9]{14,17})\b/);
  const ids=/\n\s*([\d,]{5,})\s+0\s+0\s+0\s+0\s+([\d,]{5,})/m.exec(x);
  f.idvPaise=ids?cents(ids[2]):null;
  const od=cash(x,/NET OWN DAMAGE PREMIUM \(B\+C\)\s*=\s*I\s+([\d,]+)/i);
  const tp=cash(x,/NET LIABILITY PREMIUM \(A\+B\)\s*=\s*II\s+([\d,]+)/i);
  const net=cash(x,/TOTAL PACKAGE PREMIUM \(I\+II\)\s+([\d,]+)/i);
  const tax=cash(x,/GST 18%[^\r\n]*?\s+([\d,]+)\s*$/im);
  const gross=cash(x,/TOTAL POLICY PREMIUM\s+([\d,]+)/i);
  const cpa=cash(x,/Compulsory PA Cover for Owner Driver[^\r\n]*?\s+(\d+)\s*$/im);
  const addons=cash(x,/Add:\s*TOTAL ADD-ON PREMIUM \(C\)\s+([\d,]+)/i);
  if([od,tp,net,cpa,addons].some(v=>v===null)||od+tp!==net)return hold(l,"motor_components_missing_or_mismatched");
  return ready(l,"motor",f,{netPaise:net,taxPaise:tax,stampPaise:0,roundingPaise:0,grossPaise:gross},
   {motor:{odPaise:od,tpPaise:tp,cpaPaise:cpa,addOnsPaise:addons}});
 }
 if(l==="oriental_class_d"){
  const f={insurer:"Oriental Insurance",product:"Miscellaneous Class D Package",
   policyNumber:grab(t,/Policy No\s*:\s*([0-9/]+)/i),
   insuredName:grab(t,/Insured's Name\s*:\s*([^\r\n(]+)/i),
   issuanceDate:date(t,/Collection No & Dt[^\r\n]*?-\s*(\d\d\/\d\d\/\d{4})/i),
   startDate:date(t,/Period of Insurance\s*:\s*FROM\s+\d\d:\d\d\s+ON\s+(\d\d\/\d\d\/\d{4})/i),
   endDate:date(t,/TO MIDNIGHT OF\s+(\d\d\/\d\d\/\d{4})/i),
   registration:grab(t,/\b(HR\s*\d{1,2}\s*[A-Z]\s*\d{4})\b/i)?.replace(/\s/g,""),
   engineNumber:null,chassisNumber:null,idvPaise:null};
  const veh=/\b(HR\s*\d{1,2}\s*[A-Z]\s*\d{4})[^\n]*?\b([A-Z0-9]{10,18})\s+SONALIKA\b[\s\S]{0,250}?\b(\d\d)\s+BS-IV[\s\S]{0,160}?\b([A-Z0-9]{10,18})/i.exec(t);
  if(veh){f.engineNumber=veh[2]+veh[3];f.chassisNumber=veh[4];}
  const idv=/^([\d,]+)\s+([\d,]+)\s*$/m.exec(t);f.idvPaise=idv?cents(idv[2]):null;
  const sec=t.slice(t.indexOf("SCHEDULE OF PREMIUM"),t.indexOf("Deductibles under Section-I"));
  const basic=cash(sec,/BASIC OD COVER\s+([\d,.]+)/i);
  const imt=cash(sec,/ADD\s*:IMT23[^\r\n]*?\s+([\d,.]+)\s+ADD\s*:/i);
  const sip=cash(sec,/LESS\s*:SIP DISCOUNT\s+([\d,.]+)/i);
  const od=cash(sec,/^\s*OD TOTAL\s+([\d,.]+)/im);
  const basicTp=cash(sec,/ADD\s*:BASIC TP COVER\s+([\d,.]+)/i);
  const cpa=cash(sec,/ADD\s*:PA FOR OWNER DRIVER-GR36A\s+([\d,.]+)/i);
  const driver=cash(sec,/ADD\s*:LL-PAID DRIVER,[^\r\n]*?\s+([\d,.]+)\s+EXCLUSIONS/i);
  const tp=cash(sec,/LESS\s*:SIP DISCOUNT[^\r\n]*?\bTP TOTAL\s+([\d,.]+)/i);
  const net=cash(sec,/TOTAL PREMIUM\s+([\d,.]+)/i);
  const tax=cash(sec,/ADD\s*:IGST\s+([\d,.]+)/i);
  const stamp=cash(sec,/STAMP DUTY\s+([\d,.]+)/i);
  const gross=cash(sec,/TOTAL AMOUNT\s+([\d,.]+)/i);
  if([basic,imt,sip,od,basicTp,cpa,driver,tp].some(v=>v===null)||
      Math.abs(od-(basic+imt-sip))>50||basicTp+cpa+driver!==tp||od+tp!==net)
   return hold(l,"motor_components_missing_or_mismatched");
  return ready(l,"motor",f,{netPaise:net,taxPaise:tax,stampPaise:0,
    roundingPaise:[net,tax,gross].every(x=>x!==null)?gross-net-tax:null,grossPaise:gross},
    {motor:{odPaise:od,tpPaise:tp,cpaPaise:cpa,printedStampDutyPaise:stamp,odRoundingPaise:od-(basic+imt-sip)}});
 }
 return hold(l,"not_supported");
}

/** Source field enrichment for inactive n8n testing; keeps legacy candidate unchanged. */
export function parseAgentCCanonicalSourcePages(pages){return enrichAgentCSource(pages,parseAgentCNativePages(pages));}
