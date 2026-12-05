import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const parserSource=readFileSync(new URL("./uiic-punjab-tata-signa-node.js",import.meta.url),"utf8");
const policy="2009003126P123456789";
const pdf=[
"UNITED INDIA INSURANCE COMPANY LIMITED",
"GCV PUBLIC CARRIER OTHER THAN 3 WHEELER PACKAGE POLICY",
"POLICY NO.:"+policy,
"From 00:00 Hrs of 03/12/2026",
"To Midnight of 02/12/2027",
"UNITED INDIA INSURANCE COMPANY LIMITED",
"CERTIFICATE OF INSURANCE",
"GCV PUBLIC CARRIER OTHER THAN 3 WHEELER-PACKAGE POLICY",
"Policy No. "+policy+" Certificate Number "+policy,
"Name of the\nInsured\nMR TEST CUSTOMER\nAddress of the\nInsured",
"Effective date of commencement of Insurance for the purpose of Act from 00:00 Hrs on 03/12/2026",
"Insured's Declared Value 3933000",
"Particulars of Vehicle Insured",
"Registration No. Engine No. Chassis No. Make/Model",
"PB - 02 - FG - 7723 No 52K12345678 MAT12345678901234",
"TATA\nMOTORS\nLTD /\nSIGNA\n2832.TK\nBSVI HD\n16BOX",
"Fully\nBuilt /\nDiesel\n2025\n6702 28000",
"Registration\nAuthority",
"RTO AMRITSAR INDIA",
"Premium: 63,070.00",
"CGST-Others(9%): 1,721.00",
"SGST-Others(9%): 1,721.00",
"CGST-Basic TP(2.50%): 1,099.00",
"SGST-Basic TP(2.50%): 1,099.00",
"Stamp Duty: 1.00",
"Total(Rounded Off): 68,710.00",
"Date of Issue: 02/12/2026",
"SCHEDULE OF PREMIUM (IN )",
"OWN DAMAGE",
"A. Basic - OD 7,220.36",
"Cover for lamps, tyres, tubes etc 1,083.05",
"Nil Depreciation Without Excess 14,440.72",
"No Claim Bonus 20% 4,548.83",
"Additional Towing Charge\n(SI: 10000/-)\n500.00",
"Gross OD(A) 18,695.00",
"LIABILITY",
"B. Basic - T P 43,950.00",
"Compulsory PA for Owner Driver 325.00",
"LL to Paid Driver IMT 28 100.00",
"Gross TP(B) 44,375.00",
"Gross OD & TP:\n(A) + (B)\n63,070.00",
].join("\n");
function parse(text) {
 const ids={intake_id:"11111111-1111-4111-8111-111111111111",document_id:"22222222-2222-4222-8222-222222222222",request_id:"33333333-3333-4333-8333-333333333333"};
 return new Function("$input","$",parserSource)(
  {all:()=>[{json:{text}}]},
  name=>({first:()=>({json:name==="Validate Policy Intake Request"?ids:{text}})})
 )[0].json;
}
test("new original-PDF Punjab Tata Signa split GST independently clears all 18 source checks",()=>{
 const p=parse(pdf);
 assert.equal(p.parser_id,"united_india_gcv_punjab_split_gst_native_pdf");
 assert.equal(p.validation_passed,true,JSON.stringify({failed:p.failed_checks,warnings:p.warnings}));
 assert.equal(p.ok,true);
 assert.equal(p.warnings.length,0);
 assert.equal(Object.values(p.checks).filter(value=>value===true).length,18);
 assert.equal(p.premium_components.gst,5640);
 assert.equal(p.premium_components.cgstOthers,1721);
 assert.equal(p.premium_components.cgstBasicTp,1099);
 assert.equal(p.fields.find(x=>x.key==="cpa_premium").value,"325");
 assert.equal(p.fields.find(x=>x.key==="vehicle_make").value,"Tata Motors");
 assert.equal(p.fields.find(x=>x.key==="vehicle_registration_number").value,"PB02FG7723");
 assert.equal(p.fields.find(x=>x.key==="vehicle_engine_number").value,"52K12345678");
});
test("source-verified rule accepts same layout with a distinct original policy number",()=>{
 const changed=parse(pdf.replaceAll(policy,"2009003126P987654321").replaceAll("PB - 02 - FG - 7723","PB - 03 - AB - 1234"));
 assert.equal(changed.ok,true,JSON.stringify({failed:changed.failed_checks,warnings:changed.warnings}));
 assert.equal(changed.fields.find(x=>x.key==="policy_number").value,"2009003126P987654321");
});
test("invalid source identity, missing independent CPA, false tax, and insurer spoof fail closed",()=>{
 for(const [negativeIndex,bad] of [
  pdf.replace("UNITED INDIA INSURANCE COMPANY LIMITED","FICTITIOUS GENERAL INSURANCE LIMITED"),
  pdf.replace("MAT12345678901234","INVALID"),
  pdf.replace("52K12345678","MISSING"),
  pdf.replace("Compulsory PA for Owner Driver 325.00",""),
  pdf.replace("CGST-Others(9%): 1,721.00","CGST-Others(9%): 1,800.00"),
  pdf.replace("LL to Paid Driver IMT 28 100.00",""),
  pdf.replace("Certificate Number "+policy,"Certificate Number 2009003126P000000000"),
  pdf.replace("RTO AMRITSAR INDIA","RTO UNKNOWN"),
 ].entries()){
  const p=parse(bad);
  assert.notEqual(p.ok,true,"negative "+negativeIndex+" accepted: "+JSON.stringify(p));
 }
});
test("web producer, resolver and canonical converter retain source checks",()=>{
 const web=readFileSync(new URL("../../../apps/web-portal/lib/policy-nontata-commercial-n8n.ts",import.meta.url),"utf8");
 const booking=readFileSync(new URL("../../../apps/web-portal/lib/policy-commercial-direct-eligibility.ts",import.meta.url),"utf8");
 assert.match(web,/sourceMaker/);
 assert.match(web,/SIGNA\s+2832/);
 assert.match(web,/taxes\.cgstOthers!==taxes\.sgstOthers/);
 assert.match(booking,/registeredPunjabTata/);
 assert.match(booking,/vehicle_chassis_number/);
 assert.match(booking,/cpa_premium/);
 assert.doesNotMatch(parserSource,/\b(?:insert|update|delete)\s+public\./i);
});
