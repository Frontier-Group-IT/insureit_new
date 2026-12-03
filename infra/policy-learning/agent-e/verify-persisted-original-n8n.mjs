// Agent E authentic original-binary and persisted inactive n8n execution verifier.
// Independent of Agent C's preview and Agent D's production RPC; emits NO
// booking authority, no fabricated proof, no original text or PII.
import fs from 'node:fs';
import {createHash,timingSafeEqual} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const hash=b=>createHash('sha256').update(b).digest('hex');
const HASH=/^[a-f0-9]{64}$/;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const intakeMap={
 'PIR-261202-41FF80':{layout:'iffco_cpm',parser:'agent_c_iffco_cpm_original_pdf',net:1483000,tax:266940,round:0,gross:1749940,sum:685000000},
 'PIR-261202-9A7F7D':{layout:'iffco_flexi',parser:'agent_c_iffco_flexi_original_pdf',net:81649,tax:14697,round:-46,gross:96300,sum:78470000}
};
const reject=s=>{throw new Error(s);};
function eqHash(a,b,what){if(!HASH.test(a??'')||!HASH.test(b??'')||!timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex')))reject(what);}
function first(run,name){const a=run?.[name];if(!Array.isArray(a)||a.length!==1)reject('missing_exact_n8n_node:'+name);const b=a[0]?.data?.main?.[0];if(!Array.isArray(b)||b.length!==1||!b[0]?.json)reject('n8n_node_ambiguous:'+name);return b[0].json;}
const canon=o=>Array.isArray(o)?o.map(canon):o&&typeof o==='object'
 ?Object.fromEntries(Object.entries(o).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canon(v)])):o;
function payload(x){return x?.data?.resultData?.runData??x?.execution?.data?.resultData?.runData??x?.data?.data?.resultData?.runData;}
export async function verifyPersistedOriginalN8nProof({intakeNumber,pdf,document,execution,independentOriginalSha,parser,pages}){
 const spec=intakeMap[intakeNumber];if(!spec)reject('intake_out_of_scope');
 if(!Buffer.isBuffer(pdf)||pdf.length<1024||pdf.subarray(0,5).toString('ascii')!=='%PDF-')reject('current_private_pdf_binary_missing');
 if(!document||!UUID.test(document.id??'')||document.is_current!==true||document.mime_type!=='application/pdf'
    ||document.file_size!==pdf.length||document.storage_bucket!=='policy-documents'
    ||document.intake_number!==intakeNumber)reject('current_protected_document_identity_failed');
 const actual=hash(pdf);eqHash(actual,independentOriginalSha,'independently_pinned_original_sha_mismatch');
 if(!execution||String(execution.workflowId)!=='Oum88IdV3q25yJwW'
    ||String(execution.status)!=='success'||String(execution.mode)!=='manual'
    ||!/^[1-9][0-9]{0,14}$/.test(String(execution.id??'')))reject('inactive_n8n_execution_identity_unverified');
 const run=payload(execution);if(!run)reject('inactive_n8n_execution_data_unavailable');
 const trigger=first(run,'Manual Only - No Production');
 const shaNode=first(run,'Agent B Original Binary SHA256 (INACTIVE ONLY)');
 if(trigger.intake_number!==intakeNumber||trigger.document_id!==document.id)reject('n8n_original_document_wrong');
 eqHash(shaNode.original_pdf_sha256,actual,'inactive_n8n_original_sha_mismatch');
 const pageNode=first(run,'Agent C Extract Original PDF Pages (INACTIVE)');
 if(!Array.isArray(pageNode.text)||pageNode.text.length!==pageNode.numpages||pageNode.numpages<1)reject('per_page_original_extraction_missing');
 if(!Array.isArray(pages)||pages.length!==pageNode.text.length
    ||pages.some((p,i)=>typeof p!=='string'||hash(Buffer.from(p,'utf8'))!==hash(Buffer.from(pageNode.text[i],'utf8'))))
    reject('independently_extracted_original_pages_do_not_match_n8n');
 if(typeof parser!=='function')reject('source_parser_unavailable');
 const parsed=parser(pages);
 if(!parsed?.ok||parsed.layout!==spec.layout||parsed.businessLine!=='non_motor'
    ||!parsed.fields||!parsed.premium||!parsed.sourceRisk)reject('current_original_source_parser_not_admitted');
 const money=parsed.premium;
 if(money.netPaise!==spec.net||money.taxPaise!==spec.tax||money.roundingPaise!==spec.round
    ||money.grossPaise!==spec.gross||parsed.fields.sumInsuredPaise!==spec.sum)reject('original_printed_amount_or_risk_changed');
 const digest=hash(Buffer.from(JSON.stringify(canon({fields:parsed.fields,premium:parsed.premium,sourceRisk:parsed.sourceRisk}))));
 // A preview source handoff is NEVER a verification node.
 const node=first(run,'Agent D Verified Original Binary Evidence');
 if(node.contract!=='insureit-agent-d-original-pdf-v1'||node.intakeNumber!==intakeNumber
    ||node.documentId!==document.id||node.parserId!==spec.parser
    ||!HASH.test(node.extractionFingerprint??'')||!node.parserRevision
    ||node.extractedPageCount!==pages.length
    ||!Array.isArray(node.verifiedChecks)||node.verifiedChecks.length<10
    ||!Array.isArray(node.exceptionCodes)||node.exceptionCodes.length>0)
    reject('original_n8n_D_proof_contract_invalid');
 eqHash(node.originalPdfSha256,actual,'original_n8n_D_binary_digest_mismatch');
 eqHash(node.sourceFieldDigest,digest,'original_n8n_D_source_field_digest_mismatch');
 return {intake:intakeNumber,sourceBytesVerified:true,originalPagesIndependentlyMatched:true,
  n8nExecutionPersistedVerified:true,sourceMoneyVerified:true,privateCurrentDocumentVerified:true,
  trustedOperatorValidated:false,protectedCanonicalTransactionProven:false,autoBookAllowed:false};
}
function flags(argv){const out={};for(let i=0;i<argv.length;i+=2){if(!argv[i]?.startsWith('--')||!argv[i+1])reject('cli_arguments_invalid');out[argv[i].slice(2)]=argv[i+1];}return out;}
async function cli(){
 const arg=flags(process.argv.slice(2));for(const k of ['pdf','document','execution','independent-sha','agent-c-root','intake'])if(!arg[k])reject('missing_input:'+k);
 const original=fs.readFileSync(arg.pdf),doc=JSON.parse(fs.readFileSync(arg.document,'utf8'));
 const e=JSON.parse(fs.readFileSync(arg.execution,'utf8'));
 const extracted=spawnSync('pdftotext',['-layout','-enc','UTF-8',arg.pdf,'-'],{encoding:'utf8',maxBuffer:16*1024*1024,timeout:60000});
 if(extracted.error||extracted.status!==0)reject('native_page_extractor_unavailable');
 const pages=extracted.stdout.split('\f').filter(p=>p.trim());
 const mod=await import(pathToFileURL(path.resolve(arg['agent-c-root'],'infra/n8n-local/extensions/agent-c-five-layout-native-source.mjs')).href);
 const result=await verifyPersistedOriginalN8nProof({intakeNumber:arg.intake,pdf:original,document:doc,execution:e,
   independentOriginalSha:arg['independent-sha'],parser:mod.parseAgentCCanonicalSourcePages,pages});
 console.log(JSON.stringify(result)); // No PII, pages, original hash or credentials.
}
if(process.argv[1]&&process.argv[1].endsWith('verify-persisted-original-n8n.mjs')){
 cli().catch(e=>{console.error('BLOCKED:',e.message);process.exitCode=2;});
}
