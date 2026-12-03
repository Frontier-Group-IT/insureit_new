'use strict';
// Agent B isolated HTTP-contract emulator, NOT a live HTTP client and NOT a booking API.
// No fetch/network/credentials are imported here; transport is injected by a test.
const {assessIsolatedWebCompatibility}=require('./uiic-web-compatibility-preview.cjs');
const EXPECTED_ORIGIN='https://agent-b-preview.invalid'; // reserved non-routable test-only domain
const EXACT_PATH='/__agent_b__/review_only';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_SIZE=4*1024*1024;
const block=(reason,status)=>({status:'blocked',reason,httpStatus:status??null,
  previewCompatible:false,bookingAllowed:false,persistenceAllowed:false});
const validateTarget=(target)=>{
  try{const u=new URL(target);
    return u.origin===EXPECTED_ORIGIN&&u.pathname===EXACT_PATH
      &&u.search===''&&u.hash===''&&!u.username&&!u.password;
  }catch{return false;}
};
const validIds=ids=>ids&&['intake_id','document_id','request_id'].every(k=>
  typeof ids[k]==='string'&&UUID.test(ids[k]));
const safePayload=(data)=>data&&typeof data==='object'&&!Array.isArray(data)
  &&Object.keys(data).length===3
  &&['intake_id','document_id','request_id'].every(k=>Object.hasOwn(data,k));
async function simulateAgentBIsolatedHttp(request,transport){
 if(!request||!validateTarget(request.url))return block('test_target_rejected');
 if(request.method!=='POST')return block('http_method_rejected');
 if(typeof request.headerToken!=='string'||request.headerToken.length<32)
   return block('test_auth_missing');
 if(!validIds(request.ids))return block('request_identity_invalid');
 if(!safePayload(request.body)||!validIds(request.body)||Object.keys(request.ids).some(
   k=>request.ids[k]!==request.body[k]))return block('request_body_identity_mismatch');
 if(request.mimeType!=='application/pdf'||!Number.isInteger(request.pdfByteLength)
   ||request.pdfByteLength<128||request.pdfByteLength>MAX_SIZE
   ||request.pdfHeader!=='%PDF-')return block('pdf_input_invalid');
 if(request.productionWebhook===true||request.bookingRequested===true
   ||request.persistenceRequested===true)return block('production_side_effect_requested');
 if(typeof transport!=='function')return block('no_isolated_transport');
 // The injected transport may not receive original bytes, signed URLs,
 // remote bearer credentials, customer fields, or production callback URLs.
 const envelope=Object.freeze({method:'POST',target:EXPECTED_ORIGIN+EXACT_PATH,
  headers:Object.freeze({'content-type':'application/json',
    'x-agent-b-isolated-test':'synthetic-only'}),
  requestIds:Object.freeze({...request.ids}),
  pdfByteLength:request.pdfByteLength});
 let reply;
 try{reply=await transport(envelope)}
 catch{return block('isolated_transport_failed');}
 if(!reply||!Number.isInteger(reply.status)
   ||reply.status<200||reply.status>299)return block('isolated_http_non_2xx',reply?.status);
 if(reply.contentType!=='application/json')return block('isolated_content_type_rejected',reply.status);
 // If a test-double claims real admission / booking, never pass it through.
 const response=reply.json;
 const preview=assessIsolatedWebCompatibility(response,request.ids);
 if(!preview.shapeValid)return {...block('candidate_response_invalid',reply.status),
  validationBlockers:preview.blockers};
 return {status:'held_for_review',reason:'agent_b_candidate_unadmitted',
  httpStatus:reply.status,previewCompatible:true,bookingAllowed:false,
  persistenceAllowed:false,validationBlockers:preview.blockers};
}
module.exports={simulateAgentBIsolatedHttp,EXPECTED_ORIGIN,EXACT_PATH};
