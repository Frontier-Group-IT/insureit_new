/**
 * Read-only evidence binding to an ALREADY COMPLETED, LOCAL n8n extraction.
 * Never starts a webhook/workflow, replays an original request or logs PDF
 * content. Rejects preview flags before any canonical Motor booking.
 */
const ALLOWED={
 "PIR-261202-797E39":{parser:"iffco_tokio_cv_native_pdf",result:"Return Commercial Review-Only JSON"},
 "PIR-261201-8D0360":{parser:"tata_aig_private_car_saod_n8n_native_pdf",result:"Return Tata AIG Review-Only JSON"},
};
const ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const LOCAL=new Set(["127.0.0.1","localhost","::1","[::1]"]);
function nodeJson(execution,name){
 const runs=execution?.data?.resultData?.runData?.[name];
 if(!Array.isArray(runs)||runs.length!==1
   ||runs[0]?.executionStatus!=="success")return null;
 return runs[0]?.data?.main?.[0]?.[0]?.json??null;
}
export function checkAgentAN8nSavedExecution(execution,item,workflowId){
 const expected=ALLOWED[item.intakeNumber];
 if(!expected||!ID.test(item.intakeId)||!ID.test(item.documentId)
    ||!Number.isSafeInteger(Number(item.n8nExecutionId))
    ||String(item.n8nExecutionId)!==String(execution?.id)
    ||execution.workflowId!==workflowId
    ||execution.status!=="success"||execution.mode!=="webhook")
   throw Error("local_n8n_execution_provenance_mismatch");
 const input=nodeJson(execution,"Validate Policy Intake Request");
 const output=nodeJson(execution,expected.result);
 if(!input||!output||input.intake_id!==item.intakeId
   ||input.document_id!==item.documentId
   ||output.intake_id!==item.intakeId
   ||output.document_id!==item.documentId
   ||output.request_id!==input.request_id
   ||!["signed","upload"].includes(input.source_mode)
   ||output.parser_id!==expected.parser
   ||output.ok!==true||output.review_required!==true
   ||output.auto_finalize_allowed!==false
   ||typeof output.checks!=="object"||output.checks===null
   ||Array.isArray(output.checks)
   ||Object.keys(output.checks).length!==18
   ||!Object.values(output.checks).every(value=>value===true))
   throw Error("local_n8n_original_pdf_extraction_unverified");
 const issuance=(output.fields||[]).filter(field=>field?.key==="policy_issuance_date");
 if(issuance.length!==1||issuance[0].value!==item.originalIssuanceDate)
   throw Error("local_n8n_issuance_date_drift");
 return{ok:true,intakeNumber:item.intakeNumber,parser:output.parser_id,
   passedChecks:18,extractionMode:input.source_mode,executionId:String(execution.id)};
}
export async function verifyAgentALocalSavedN8nExecutions({
 origin,workflowId,apiKey,manifest,fetchImpl=fetch,
}){
 const base=new URL(origin);
 if(base.protocol!=="http:"||!LOCAL.has(base.hostname)
    ||base.username||base.password||base.pathname!=="/"
    ||base.search||base.hash||!/^[A-Za-z0-9]{16}$/.test(workflowId||"")
    ||typeof apiKey!=="string"||apiKey.length<32)
   throw Error("local_n8n_read_only_origin_or_credential_invalid");
 const proofs=[];
 for(const item of manifest){
   if(!/^[1-9][0-9]{0,11}$/.test(String(item.n8nExecutionId??"")))
     throw Error("local_n8n_saved_execution_id_missing");
   const u=new URL("/api/v1/executions/"+item.n8nExecutionId,base);
   u.searchParams.set("includeData","true");
   const response=await fetchImpl(u,{
     method:"GET",cache:"no-store",redirect:"error",
     headers:{"X-N8N-API-KEY":apiKey,"Accept":"application/json"},
   });
   if(!response.ok)throw Error("local_n8n_execution_read_http_"+response.status);
   const body=await response.text();
   if(body.length>6_000_000)throw Error("local_n8n_execution_response_too_large");
   let execution;
   try{execution=JSON.parse(body);}catch{throw Error("local_n8n_execution_response_invalid");}
   proofs.push(checkAgentAN8nSavedExecution(execution,item,workflowId));
 }
 return{ok:true,count:proofs.length,
   checkedIntakes:proofs.map(x=>x.intakeNumber),
   method:"read_only_completed_n8n_execution"};
}
