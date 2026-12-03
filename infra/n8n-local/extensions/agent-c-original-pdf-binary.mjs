/**
 * Agent C original-PDF binary boundary for LOCAL / INACTIVE original-source
 * rehearsal. No storage/network/DB/booking calls. Never treats local SHA,
 * printed signature, or caller declarations as authenticated live Storage
 * proof. The backend must resolve document ID + queue fingerprint + revision
 * against its protected current-source records and independently validate
 * signed bytes before invoking Agent D's certified source writer.
 *
 * Requires local Poppler binaries: pdfinfo, pdftotext, pdfsig.
 */
import {createHash} from "node:crypto";
import {mkdtempSync,writeFileSync,rmSync,readFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";

export const AGENT_C_BINARY_LAYOUTS=Object.freeze({
 "PIR-261202-41FF80":"iffco_cpm",
 "PIR-261202-9A7F7D":"iffco_flexi",
 "PIR-261202-D95E82":"sompo_car",
 "PIR-261202-C18AE5":"oriental_class_d",
 "PIR-261202-26A988":"iffco_marine"
});
const digest=data=>createHash("sha256").update(data).digest("hex");
const HEX=/^[a-f0-9]{64}$/;
const nonempty=x=>typeof x==="string"&&x.trim().length>0;
const reject=(reason,intakeNumber)=>({
 ok:false,intakeNumber,reason,sourceVerified:false,
 currentProductionPdfIdentityVerified:false,canonicalBookingAuthorized:false,
 autoBookAllowed:false
});
const defaultRunner=(command,args)=>execFileSync(command,args,{
 encoding:"utf8",timeout:30000,maxBuffer:8*1024*1024,
 stdio:["ignore","pipe","pipe"]
});
export function parseLocalPdfSignatureSummary(output){
 const signatures=[...String(output??"").matchAll(/Signature #\d+:/g)].length;
 const checks=[...String(output??"").matchAll(/Signature Validation:\s*([^\r\n]+)/g)]
  .map(m=>m[1].trim());
 const trust=[...String(output??"").matchAll(/Certificate Validation:\s*([^\r\n]+)/g)]
  .map(m=>m[1].trim());
 const partial=/Not total document signed/i.test(String(output??""));
 return {
  signatureCount:signatures,
  localCmsIntegrityValid:signatures>0&&checks.length===signatures&&
   checks.every(x=>x==="Signature is Valid."),
  certificatesTrustedByLocalValidator:trust.length===signatures&&
   trust.every(x=>/Certificate is Trusted\./i.test(x)),
  containsUnsignedIncrementalUpdates:partial
 };
}
/**
 * Tests may supply a fake command runner. The actual CLI uses real Poppler.
 * input.pdfBytes contains original *binary bytes*, not extracted text.
 *
 * An optional expectedCurrentSha256 only verifies that bytes match the
 * supplied SHA; it never proves its claim came from protected INSUREIT DB.
 */
export function extractAgentCOriginalPdfBinary(input,{runner=defaultRunner}={}){
 const intakeNumber=input?.intakeNumber;
 if(!Object.hasOwn(AGENT_C_BINARY_LAYOUTS,intakeNumber??""))
  return reject("intake_not_agent_c_layout",intakeNumber??null);
 const bytes=input?.pdfBytes;
 if(!Buffer.isBuffer(bytes)||bytes.length<128||bytes.length>30*1024*1024)
  return reject("original_pdf_binary_missing_or_size_invalid",intakeNumber);
 if(!bytes.subarray(0,1024).includes(Buffer.from("%PDF-")) ||
    !bytes.subarray(Math.max(0,bytes.length-4096)).includes(Buffer.from("%%EOF")))
  return reject("pdf_header_or_eof_invalid",intakeNumber);
 const sha256=digest(bytes),expected=input?.expectedCurrentSha256;
 if(expected!==undefined&&(!HEX.test(expected)||expected!==sha256))
  return reject("supplied_pdf_hash_mismatch",intakeNumber);
 const dir=mkdtempSync(join(tmpdir(),"agent-c-pdf-"));
 const filename=join(dir,"source.pdf");
 try{
  writeFileSync(filename,bytes,{mode:0o600,flag:"wx"});
  const inf=String(runner("pdfinfo",[filename]));
  const count=Number(/^Pages:\s*(\d+)\s*$/m.exec(inf)?.[1]);
  if(!Number.isInteger(count)||count<1||count>100)
   return reject("original_pdf_page_count_invalid",intakeNumber);
  const pages=[];
  for(let page=1;page<=count;page++){
   // -raw preserves source PDF word ordering where possible; each page is
   // extracted independently so provenance cannot be reassigned by joinPages.
   const value=String(runner("pdftotext",["-f",String(page),"-l",String(page),"-raw","-enc","UTF-8",filename,"-"]));
   pages.push(value);
  }
  if(pages.every(x=>x.trim().length===0))
   return reject("original_pdf_no_extractable_text",intakeNumber);
  const signature=parseLocalPdfSignatureSummary(runner("pdfsig",[filename]));
  const pageEvidence=pages.map((pageText,i)=>({
   page:i+1,hasText:pageText.trim().length>0,
   localTextSha256:digest(Buffer.from(pageText,"utf8"))
  }));
  const metadata={
   intakeNumber,layout:AGENT_C_BINARY_LAYOUTS[intakeNumber],
   documentId:nonempty(input?.documentId)?input.documentId:null,
   parserId:nonempty(input?.parserId)?input.parserId:null,
   parserRevision:nonempty(input?.parserRevision)?input.parserRevision:null,
   queueFingerprint:nonempty(input?.queueFingerprint)?input.queueFingerprint:null,
   pdfSha256:sha256,bytesLength:bytes.length,pageCount:count,
   pageEvidence,signature,
   locallySuppliedHashMatched:expected!==undefined,
   currentProductionPdfIdentityVerified:false,
   queueSourceAndRevisionVerified:false,
   authenticatedOriginalPdfVerified:false,
   sourceVerified:false,canonicalBookingAuthorized:false,
   autoBookAllowed:false
  };
  return {ok:true,metadata,pages,reason:null};
 }catch(error){
  return reject("original_pdf_extraction_command_failed",intakeNumber);
 }finally{
  rmSync(dir,{recursive:true,force:true});
 }
}
export function sanitizedAgentCBinaryReport(extraction){
 if(!extraction?.ok)return extraction;
 const {pages,metadata}=extraction;
 return {
  ok:true,intakeNumber:metadata.intakeNumber,layout:metadata.layout,
  binaryBytesRead:metadata.bytesLength,pageCount:metadata.pageCount,
  pageTextsPresent:pages.filter(x=>x.trim()).length,
  pageBoundariesPreserved:pages.length===metadata.pageCount,
  localCmsIntegrityValid:metadata.signature.localCmsIntegrityValid,
  signatures:metadata.signature.signatureCount,
  locallySuppliedHashMatched:metadata.locallySuppliedHashMatched,
  // Never print protected PDF SHA, source text, names, document paths,
  // contact numbers or sensitive policy content in CI/n8n logs.
  pdfSha256RecordedPrivately:true,
  currentProductionPdfIdentityVerified:false,
  queueSourceAndRevisionVerified:false,
  authenticatedOriginalPdfVerified:false,
  sourceVerified:false,canonicalBookingAuthorized:false,
  autoBookAllowed:false
 };
}
/** executable CLI: only a sanitized JSON report on stdout */
if(process.argv[1] && process.argv[1].endsWith("agent-c-original-pdf-binary.mjs")){
 const i=process.argv.indexOf("--intake");
 const p=process.argv.indexOf("--pdf");
 if(i<0||p<0||!process.argv[i+1]||!process.argv[p+1]){
  process.stderr.write("Usage: node agent-c-original-pdf-binary.mjs --intake PIR-... --pdf /private/source.pdf\n");
  process.exitCode=2;
 }else{
  const result=extractAgentCOriginalPdfBinary({
   intakeNumber:process.argv[i+1],pdfBytes:readFileSync(process.argv[p+1])
  });
  process.stdout.write(JSON.stringify(sanitizedAgentCBinaryReport(result))+"\n");
  if(!result.ok)process.exitCode=1;
 }
}
