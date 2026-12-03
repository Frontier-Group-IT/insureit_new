// Independent Agent E verifier for the ACTUAL B/C/D original-binary v2
// source contract. Reads private evidence only; NEVER grants booking authority.
import fs from 'node:fs';
import {createHash,timingSafeEqual} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const sha=b=>createHash('sha256').update(b).digest('hex');
const HASH=/^[a-f0-9]{64}$/;
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const WORKFLOW='Oum88IdV3q25yJwW';
const REVISION='agent_c_original_binary_v2';
const EXACT={
 'PIR-261202-41FF80':{layout:'iffco_cpm',parser:'agent_c_iffco_cpm_native_pdf_v1',
  net:1483000,tax:266940,round:0,gross:1749940,sum:685000000},
 'PIR-261202-9A7F7D':{layout:'iffco_flexi',parser:'agent_c_iffco_flexi_native_pdf_v1',
  net:81649,tax:14697,round:-46,gross:96300,sum:78470000}
};
const fail=m=>{throw Error(m)};
const same=(a,b)=>HASH.test(a??'')&&HASH.test(b??'')&&
 timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'));
const canon=x=>Array.isArray(x)?x.map(canon):
 x&&typeof x==='object'?Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b))
   .map(([k,v])=>[k,canon(v)])):x;
function savedNode(r,name){
 const runs=r?.[name];
 if(!Array.isArray(runs)||runs.length!==1)fail('exact_saved_node_missing:'+name);
 const out=runs[0]?.data?.main?.[0];
 if(!Array.isArray(out)||out.length!==1||!out[0]?.json)fail('saved_node_ambiguous:'+name);
 return out[0].json;
}
const runData=e=>e?.data?.resultData?.runData??e?.execution?.data?.resultData?.runData;
export function verifyPersistedOriginalN8nProof({intakeNumber,pdf,document,queue,
 workflow,execution,independentOriginalSha,pages,parser}){
 const e=EXACT[intakeNumber];if(!e)fail('not_exact_nonmotor_intake');
 if(!Buffer.isBuffer(pdf)||pdf.length<1024||pdf.subarray(0,5).toString('ascii')!=='%PDF-'
    ||!pdf.subarray(Math.max(0,pdf.length-4096)).includes(Buffer.from('%%EOF')))
   fail('original_pdf_bytes_invalid');
 if(!document||!UUID.test(document.id??'')||!UUID.test(document.intake_id??'')
    ||document.intake_number!==intakeNumber||document.is_current!==true||
    document.storage_bucket!=='policy-documents'||document.mime_type!=='application/pdf'
    ||document.file_size!==pdf.length)fail('current_private_document_not_attested');
 const pdfSha=sha(pdf);
 if(!same(pdfSha,independentOriginalSha))fail('independent_current_pdf_sha_mismatch');
 if(workflow?.id!==WORKFLOW||workflow?.active!==false)
  fail('independent_n8n_workflow_inactive_status_missing');
 if(!execution||execution.workflowId!==WORKFLOW||execution.status!=='success'||
    execution.mode!=='manual'||!/^[1-9]\d{0,14}$/.test(String(execution.id??'')))
  fail('saved_inactive_original_execution_identity_mismatch');
 const run=runData(execution);
 if(!run)fail('saved_original_execution_data_unavailable');
 const b=savedNode(run,'Agent B Original Binary SHA256 (INACTIVE ONLY)');
 const c=savedNode(run,'Agent C Collect Real Pages (INACTIVE)');
 if(b.intake_number!==intakeNumber||b.intake_id!==document.intake_id||
    b.document_id!==document.id||b.source_mode!=='saved_original_binary'||
    !same(b.original_pdf_sha256,pdfSha))fail('B_saved_current_binary_intake_document_sha_mismatch');
 if(c.intakeNumber!==intakeNumber||!Array.isArray(c.pages)||
    c.sourceVerified===true||c.currentDocumentMatched===true||
    !Array.isArray(pages)||pages.length<1||pages.length>20||c.pages.length!==pages.length||
    pages.some((p,i)=>typeof p!=='string'||!p.trim()||c.pages[i]!==p))
   fail('C_saved_individual_page_current_original_parity_mismatch');
 if(typeof parser!=='function')fail('C_real_native_parser_unavailable');
 const source=parser(pages);
 if(!source?.ok||source.layout!==e.layout||source.businessLine!=='non_motor'||
    !source.fields||!source.premium||!source.sourceRisk)
   fail('real_original_pdf_source_layout_invalid');
 const m=source.premium;
 if(m.netPaise!==e.net||m.taxPaise!==e.tax||m.roundingPaise!==e.round||
    m.grossPaise!==e.gross||source.fields.sumInsuredPaise!==e.sum)
   fail('real_printed_original_money_mismatch');
 if(!queue||!['unsupported','verified'].includes(queue.state))
   fail('current_queue_not_eligible_for_protected_source_certification');
 const hashes=pages.map(p=>sha(Buffer.from(p,'utf8')));
 const revision=queue.state==='verified'?queue.parser_revision:REVISION;
 if(!revision||typeof revision!=='string')fail('parser_revision_unverified');
 const fingerprint=sha([
   'insureit-agent-c-original-v1',document.intake_id,document.id,pdfSha,
   e.parser,revision,...hashes
 ].join('|'));
 if(queue.state==='verified'){
  if(queue.parser_id!==e.parser||queue.extraction_fingerprint!==fingerprint||
      (queue.exception_codes??[]).length)
   fail('verified_queue_parser_or_fingerprint_stale');
 }else{
  if(queue.parser_id!=null||queue.extraction_fingerprint!=null||
     queue.lease_id!=null||queue.leased_until!=null||
     (queue.exception_codes??[]).some(x=>!['unsupported_layout','n8n_untrained_layout'].includes(x)))
   fail('unsupported_queue_unsafe_to_promote');
 }
 const sourceDigest=sha(Buffer.from(JSON.stringify(canon({
  fields:source.fields,premium:source.premium,sourceRisk:source.sourceRisk
 }))));
 return {
  contract:'insureit-agent-d-original-pdf-v2',intakeNumber,
  currentOriginalPdfBytesAndSHA:pdf.length,workflowInactive:true,
  genuineExecutionId:String(execution.id),documentUuidMatches:true,
  originalIndividualPagesMatched:pages.length,
  parsedFinancialsExact:true,parserId:e.parser,parserRevision:revision,
  computedSourceFieldDigestPresent:HASH.test(sourceDigest),
  computedQueueFingerprintPresent:HASH.test(fingerprint),
  actorAuthenticated:false,canonicalPolicyBooked:false,autoBookAllowed:false
 };
}
function parseArgs(a){
 const o={};for(let i=0;i<a.length;i+=2){
  if(!a[i]?.startsWith('--')||!a[i+1])fail('invalid_cli_arguments');
  o[a[i].slice(2)]=a[i+1];
 }return o;
}
async function cli(){
 const a=parseArgs(process.argv.slice(2));
 for(const k of ['pdf','document','queue','workflow','execution','independent-sha','agent-c-root','intake'])
  if(!a[k])fail('missing_private_cli_file:'+k);
 const bytes=fs.readFileSync(a.pdf);
 const ext=spawnSync('pdftotext',['-layout','-enc','UTF-8',a.pdf,'-'],{
  encoding:'utf8',maxBuffer:16*1024*1024,timeout:60000
 });
 if(ext.error||ext.status!==0)fail('original_pdf_native_page_extraction_failed');
 const pages=ext.stdout.split('\f').filter(t=>t.trim());
 const m=await import(pathToFileURL(path.resolve(a['agent-c-root'],
  'infra/n8n-local/extensions/agent-c-five-layout-native-source.mjs')).href);
 const result=verifyPersistedOriginalN8nProof({
  intakeNumber:a.intake,pdf:bytes,
  document:JSON.parse(fs.readFileSync(a.document,'utf8')),
  queue:JSON.parse(fs.readFileSync(a.queue,'utf8')),
  workflow:JSON.parse(fs.readFileSync(a.workflow,'utf8')),
  execution:JSON.parse(fs.readFileSync(a.execution,'utf8')),
  independentOriginalSha:a['independent-sha'],
  pages,parser:m.parseAgentCCanonicalSourcePages
 });
 console.log(JSON.stringify(result)); // no PDF hash, credentials, PII or source text
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve(new URL(import.meta.url).pathname))
 cli().catch(err=>{console.error('BLOCKED:',err.message);process.exitCode=2});
