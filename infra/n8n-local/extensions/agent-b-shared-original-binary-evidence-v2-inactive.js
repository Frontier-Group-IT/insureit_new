'use strict';
/**
 * AGENT B SHARED ORIGINAL BINARY EVIDENCE v2.
 * This EXACT node name is reserved by Agent D, but the output is an
 * UNTRUSTED n8n-only observation until the independent protected backend
 * verifies CURRENT Storage object SHA, queue parser/revision/fingerprint,
 * full canonical source-field digest and saved execution metadata.
 * Pinned manual JSON NEVER grants booking authority.
 */
const WORKFLOW='Oum88IdV3q25yJwW';
const CONTRACT='insureit-original-binary-evidence-v2';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH=/^[0-9a-f]{64}$/;
const fail=reason=>{throw new Error('shared_original_v2_'+reason)};
function sha256(value){
 const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
 const H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
 const encoded=unescape(encodeURIComponent(value)),b=[];
 for(let i=0;i<encoded.length;i++)b.push(encoded.charCodeAt(i));
 const bitLength=b.length*8;b.push(128);
 while(b.length%64!==56)b.push(0);
 const high=Math.floor(bitLength/4294967296),low=bitLength>>>0;
 for(let i=3;i>=0;i--)b.push((high>>>(i*8))&255);
 for(let i=3;i>=0;i--)b.push((low>>>(i*8))&255);
 const rot=(x,n)=>(x>>>n)|(x<<(32-n));
 for(let offset=0;offset<b.length;offset+=64){
  const w=new Array(64);
  for(let i=0;i<16;i++)w[i]=((b[offset+i*4]<<24)|(b[offset+i*4+1]<<16)|(b[offset+i*4+2]<<8)|b[offset+i*4+3])>>>0;
  for(let i=16;i<64;i++){const x=w[i-15],y=w[i-2];w[i]=(w[i-16]+(rot(x,7)^rot(x,18)^(x>>>3))+w[i-7]+(rot(y,17)^rot(y,19)^(y>>>10)))>>>0;}
  let [a,bh,c,d,e,f,g,h]=H;
  for(let i=0;i<64;i++){
   const t1=(h+(rot(e,6)^rot(e,11)^rot(e,25))+((e&f)^(~e&g))+K[i]+w[i])>>>0;
   const t2=((rot(a,2)^rot(a,13)^rot(a,22))+((a&bh)^(a&c)^(bh&c)))>>>0;
   h=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=bh;bh=a;a=(t1+t2)>>>0;
  }
  const st=[a,bh,c,d,e,f,g,h];
  for(let i=0;i<8;i++)H[i]=(H[i]+st[i])>>>0;
 }
 return H.map(x=>x.toString(16).padStart(8,'0')).join('');
}
const trigger=$('Manual Only - No Production').first();
const identity=trigger?.json??{};
const binary=trigger?.binary?.data??{};
const original=$('Agent B Original Binary SHA256 (INACTIVE ONLY)').first()?.json??{};
const pages=$('Agent C Extract Original PDF Pages (INACTIVE)').first()?.json??{};
if(!/^PIR-\d{6}-[A-F0-9]{6}$/.test(identity.intake_number||'')||
 identity.intake_number==='PIR-261202-26A988')fail('outside_automation_scope');
if(!UUID.test(identity.intake_id||'')||!UUID.test(identity.document_id||''))
 fail('original_intake_document_identity_invalid');
if(original.intake_id!==identity.intake_id||
 original.document_id!==identity.document_id||
 original.intake_number!==identity.intake_number||
 !HASH.test(original.original_pdf_sha256||''))fail('native_binary_sha_or_identity_missing');
if(!binary.id?.startsWith('filesystem-v2:workflows/')&&
 !(typeof binary.data==='string'&&binary.data!=='filesystem-v2'))
 fail('original_binary_reference_missing');
const byteLength=Number(binary.bytes);
if(!Number.isSafeInteger(byteLength)||byteLength<1024||
 byteLength>30000000||binary.mimeType!=='application/pdf')
 fail('original_binary_metadata_missing_or_invalid');
if(!Array.isArray(pages.text)||!Number.isInteger(pages.numpages)||
 pages.numpages!==pages.text.length||pages.numpages<1||pages.numpages>100||
 pages.text.some(p=>typeof p!=='string'||!p.trim()))
 fail('real_original_pdf_page_boundaries_missing');
let route=null,preview=null;
try{route=$('Agent B UIIC Exact Product Insurer Router (READ ONLY)').first()?.json??null;}catch{}
try{preview=$('Agent C Verified Source Preview (INACTIVE)').first()?.json??null;}catch{}
const parsers=Object.freeze({
 iffco_cpm:'agent_c_iffco_cpm_native_pdf_v1',
 iffco_flexi:'agent_c_iffco_flexi_native_pdf_v1',
 sompo_car:'agent_c_sompo_car_original_pdf',
 oriental_class_d:'agent_c_oriental_class_d_original_pdf'
});
const parserId=typeof route?.parserId==='string'&&
 route.parserId.startsWith('united_india_')?route.parserId:
 parsers[preview?.layout]??null;
const printedChecks=route?.sourceChecksPassed===true||
 (Number.isInteger(route?.checksPassed)&&route.checksPassed===route.checksTotal)||
 preview?.sourceTextChecksPassed===true;
const pageEvidence=pages.text.map((page,i)=>({
 page:i+1,characters:page.length,textSha256:sha256(page)
}));
const ref=typeof binary.id==='string'?binary.id:null;
const evidence={
 contract:CONTRACT,
 verificationLevel:'N8N_BINARY_OBSERVED',
 intakeNumber:identity.intake_number,intakeId:identity.intake_id,
 documentId:identity.document_id,
 inactiveWorkflowId:WORKFLOW,
 // Execution ID is assigned by n8n AFTER execution. Never trust pinData.
 n8nExecutionId:null,actualExecutionIdOrigin:'PERSISTED_EXECUTION_METADATA',
 originalSourceExecutionIdHint:identity.original_execution_id??null,
 originalBinaryReferenceSha256:ref?sha256(ref):null,
 originalPdfSha256:original.original_pdf_sha256,
 originalByteLength:byteLength,
 extractedPageCount:pages.numpages,pageEvidence,
 parserId,parserRevision:null,extractionFingerprint:null,
 // Native preview omits canonical {fields,premium,sourceRisk}, so digest
 // must be recomputed by independent protected parser on CURRENT PDF bytes.
 sourceFieldDigest:null,sourceTextChecksPassed:printedChecks,
 storageObject:{id:null,bucket:null,path:null,etag:null,byteLength},
 protectedSourceCertified:false,currentStorageBytesVerified:false,
 sourceAdmitted:false,autoBookAllowed:false,noProductionWrites:true,
 evidenceHoldCodes:[
  'current_storage_sha_and_object_identity_not_independently_compared',
  'current_parser_revision_and_queue_fingerprint_not_admitted',
  'canonical_source_field_digest_requires_protected_reparse',
  'authenticated_actor_customer_and_finalizer_not_verified'
 ]
};
return [{json:evidence}];
