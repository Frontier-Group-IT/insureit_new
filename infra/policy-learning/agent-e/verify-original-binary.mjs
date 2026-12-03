// Private isolated-runner ORIGINAL PDF admission gate. Does not book or write policies.
// Required files are supplied locally by an authorized, source-independent operator.
// No PDFs, original hashes, personal names, extracted pages or credentials enter logs.
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
const sha=b=>createHash('sha256').update(b).digest('hex');
const eq=(a,b,key)=>{if(!a||!b||a!==b)throw Error('mismatch:'+key);};
function args(argv){const p={};for(let j=0;j<argv.length;j+=2){const k=argv[j];if(!k?.startsWith('--')||argv[j+1]===undefined)throw Error('invalid_arguments');p[k.slice(2)]=argv[j+1];}return p;}
export function verifyBinaryEvidence({pdf,metadata,n8n,pages,adapter}){
 if(!Buffer.isBuffer(pdf)||pdf.length<1024||pdf.subarray(0,5).toString('ascii')!=='%PDF-')throw Error('invalid_current_original_pdf');
 const required=['intakeNumber','currentDocumentId','currentStorageBucket','currentStoragePath','currentFileSize','independentOriginalSha256','queueParserId','queueParserRevision','queueFingerprint'];
 for(const key of required)if(metadata?.[key]===undefined||metadata[key]===null||metadata[key]==='')throw Error('missing_independent_metadata:'+key);
 if(!/^[a-f0-9]{64}$/i.test(metadata.independentOriginalSha256))throw Error('invalid_independent_hash');
 eq(sha(pdf),metadata.independentOriginalSha256.toLowerCase(),'independently_pinned_original_pdf');
 if(pdf.length!==metadata.currentFileSize)throw Error('current_pdf_size');
 if(!Array.isArray(pages)||!pages.length||pages.some(v=>typeof v!=='string'||!v.trim()))throw Error('per_page_native_text_missing');
 if(!n8n||n8n.inactive!==true||!/^\d+$/.test(String(n8n.executionId??''))||!n8n.executionSucceeded||!n8n.originalBinaryInputVerified)throw Error('inactive_n8n_execution_not_attested');
 if(!Array.isArray(n8n.pages)||n8n.pages.length!==pages.length)throw Error('n8n_page_count_mismatch');
 eq(n8n.documentId,metadata.currentDocumentId,'document_id');
 eq(n8n.storageBucket,metadata.currentStorageBucket,'storage_bucket');
 eq(n8n.storagePath,metadata.currentStoragePath,'storage_path');
 eq(n8n.parserId,metadata.queueParserId,'parser_id');
 eq(n8n.parserRevision,metadata.queueParserRevision,'parser_revision');
 eq(n8n.fingerprint,metadata.queueFingerprint,'queue_fingerprint');
 if(!/^[a-f0-9]{64}$/.test(metadata.queueFingerprint))throw Error('unverified_queue_fingerprint');
 // Do not trust an external n8n success flag without independent page-byte
 // attestation and matching original PDF hash, document and exact per-page text.
 eq(n8n.originalBinarySha256?.toLowerCase(),sha(pdf),'n8n_original_bytes');
 for(let j=0;j<pages.length;j++){
  if(n8n.pages[j].pageNumber!==j+1)throw Error('n8n_page_index');
  eq(n8n.pages[j].textSha256?.toLowerCase(),sha(Buffer.from(pages[j],'utf8')),'n8n_page_'+(j+1));
 }
 if(!['PIR-261202-41FF80','PIR-261202-9A7F7D'].includes(metadata.intakeNumber))throw Error('intake_not_in_binary_gate_scope');
 const expected=metadata.intakeNumber.endsWith('41FF80')
  ?{product_key:'iffco_cpm',issuance_date:'2026-11-25',sum_insured_paise:685000000,net_paise:1483000,igst_paise:266940,rounding_paise:0,gross_paise:1749940}
  :{product_key:'iffco_flexi',issuance_date:'2026-11-20',sum_insured_paise:78470000,net_paise:81649,igst_paise:14697,rounding_paise:-46,gross_paise:96300};
 if(typeof adapter!=='function')throw Error('approved_C_adapter_missing');
 const result=adapter(metadata.intakeNumber,pages,{todayISO:metadata.clockDateISO??'2026-12-03'});
 if(!result.ok||result.agentDSqlCompatibilityHolds?.length||result.autoBookAllowed===true)throw Error('source_parser_finance_or_policy_conflict');
 const out=result.sourceEvidenceCandidate;
 for(const [key,value] of Object.entries(expected))eq(String(out[key]),String(value),'printed_'+key);
 if(!out.policy_number||!out.insured_name||!out.source_evidence)throw Error('original_printed_identity_missing');
 return {intakeNumber:metadata.intakeNumber,source_binary_contract_verified:true,
  independent_original_sha_matched:true,inactive_n8n_page_and_fingerprint_matched:true,
  source_financial_parity_verified:true,source_product:expected.product_key,
  productionAuthenticatedApplicationVerified:false,canonicalPolicyBooked:false,
  warning:'A locally supplied evidence packet does not attest operator authority or live source; isolated web and DB integration must verify separately'};
}
async function main(){
 const opts=args(process.argv.slice(2));
 for(const key of ['pdf','metadata','n8n','agent-c-root'])if(!opts[key])throw Error('missing_argument:'+key);
 const pdf=fs.readFileSync(opts.pdf);
 const metadata=JSON.parse(fs.readFileSync(opts.metadata,'utf8'));
 const n8n=JSON.parse(fs.readFileSync(opts.n8n,'utf8'));
 // Poppler native page extraction. Binary/text remain in process memory.
 const p=spawnSync('pdftotext',['-layout','-enc','UTF-8',opts.pdf,'-'],{encoding:'utf8',maxBuffer:16*1024*1024,timeout:60000});
 if(p.status!==0||p.error)throw Error('original_binary_native_extraction_failed');
 const pages=p.stdout.split('\f').filter(v=>v.trim());
 const adapterFile=path.join(opts['agent-c-root'],'infra/n8n-local/extensions/agent-c-agent-d-nonmotor-evidence.mjs');
 const mod=await import(pathToFileURL(adapterFile).href);
 const result=verifyBinaryEvidence({pdf,metadata,n8n,pages,adapter:mod.mapAgentCToAgentDNonMotorEvidence});
 // Only source admission facts, never PII, policy numbers or hashes.
 if(opts.output)fs.writeFileSync(opts.output,JSON.stringify(result,null,2)+'\n',{mode:0o600});
 process.stdout.write('PASS: private original binary and independently supplied inactive n8n source contract; NO DB BOOKING\n');
}
if(process.argv[1] && path.resolve(process.argv[1])===path.resolve(new URL(import.meta.url).pathname)){
 main().catch(e=>{process.stderr.write('BLOCKED: '+String(e.message).split(':')[0]+'\n');process.exitCode=1;});
}
