import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { validateIffcoPaSource } from "../lib/iffco-pa-source-contract.mjs";
const code=fs.readFileSync(new URL("../../../infra/n8n-local/extensions/iffco-pa-v2-code.txt",import.meta.url),"utf8");
const parse=new Function("$input",code);
const ids={intakeId:"10000000-0000-4000-8000-000000000001",documentId:"10000000-0000-4000-8000-000000000002",requestId:"10000000-0000-4000-8000-000000000003"};
const run=text=>({...parse({first:()=>({json:{text}})})[0].json,intake_id:ids.intakeId,document_id:ids.documentId,request_id:ids.requestId});
const fakePdf=Buffer.from("%PDF-1.7\nsynthetic contract fixture; not a real source PDF");
const synthetic=[
 "IFFCO-TOKIO GENERAL INSURANCE CO.LTD",
 "INDIVIDUAL PERSONAL ACCIDENT POLICY","Policy Schedule",
 "Insured's Name: SAMPLE PERSON    Tax Invoice No: TEST-INVOICE",
 "Policy #: 54P00001","Issuance/Invoice Date 01/10/2026",
 "Period of Insurance From 0001 hrs on:02/10/2026","To: Midnight on 01/10/2027",
 "Coverage Details -Plan TESTA","DEATH    1000000","PTD 200000","PPD 200000","TTD 100000",
 "Benefits Description","Cover Premium (Rs) Discount/Loading Premium/Taxable Value (Rs) Gross Premium Payable / Invoice Value (Rs)",
 " 100.34  100.34  100.00","GSTDetails","CGST SGST UGST IGST CESS",
 "Percentage   0   0","Amount   0   0","Whether GST is Payable on Reserve Charges Basis"
].join("\n");
function verify(text,pdf) {
 const result=run(text);assert.equal(result.ok,true,JSON.stringify(result.failed_checks));
 const proof=validateIffcoPaSource(result,ids,pdf);assert.equal(proof.checksPassed,12);
 assert.equal(proof.autoFinalizeAllowed,false);assert.equal(proof.reviewRequired,true);
 assert.equal(proof.fingerprint.length,64);
 assert.notEqual(proof.fingerprint,validateIffcoPaSource(result,ids,Buffer.concat([pdf,Buffer.from("changed")])).fingerprint);
 assert.equal(proof.fingerprint,validateIffcoPaSource({...result,request_id:"10000000-0000-4000-8000-000000000004"},{...ids,requestId:"10000000-0000-4000-8000-000000000004"},pdf).fingerprint);
 for(const mutate of [r=>({...r,document_id:ids.intakeId}),r=>({...r,auto_finalize_allowed:true}),
 r=>({...r,checks:{...r.checks,death_cover_verified:false}}),
 r=>({...r,fields:[...r.fields,r.fields[0]]}),r=>({...r,premium_components:{...r.premium_components,gross:r.premium_components.gross+1}}),
 r=>({...r,premium_components:{...r.premium_components,gst:1}})])assert.throws(()=>validateIffcoPaSource(mutate(result),ids,pdf));
 assert.throws(()=>validateIffcoPaSource(result,ids,Buffer.from("not a PDF")));
 return proof;
}
const fixture=verify(synthetic,fakePdf);
assert.equal(fixture.fields.policy_number,"54P00001");
assert.deepEqual(fixture.premium,{net:100.34,gst:0,gross:100,rounding:-0.34});
for(const text of [synthetic.replace("100.00","101.00"),synthetic.replace("01/10/2027","31/02/2027"),
 synthetic.replace("DEATH    1000000","DEATH    0"),synthetic.replace("Amount   0   0","Amount   5   0"),
 synthetic.replace("INDIVIDUAL PERSONAL ACCIDENT POLICY","MOTOR POLICY")]){
 const v=run(text);assert.equal(v.ok,false);assert.deepEqual(v.fields,[]);
}
if(process.argv[2]){
 const pdf=fs.readFileSync(process.argv[2]);
 for(const mode of [["-layout"],[]]){
  const text=execFileSync("pdftotext",["-f","1","-l","1",...mode,process.argv[2],"-"],{encoding:"utf8"});
  verify(text,pdf);
 }
 console.log("Original PDF: 2 native-text arrangements validated; source hash bound, no booking.");
}
console.log("IFFCO PA source-contract regression passed.");
