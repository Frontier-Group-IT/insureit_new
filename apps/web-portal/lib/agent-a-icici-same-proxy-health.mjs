/**
 * Read-only actual n8n Cloudflare tunnel health probe.
 * Explicitly NOT a proof of active POST webhook response semantics.
 * No intake, PDF, customer, secret or API parameter is forwarded.
 */
export const ICICI_ALLOWED_HEALTH_URL="https://n8n.nishant.uk/healthz";
export async function probeAgentAIciciSameHostHealth({
 fetchImpl=fetch,timeoutMs=8000,
}={}){
 if(!Number.isInteger(timeoutMs)||timeoutMs<1000||timeoutMs>8000)
   throw Error("health_probe_timeout_out_of_bounds");
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),timeoutMs);
 const begin=performance.now();
 try{
   const response=await fetchImpl(ICICI_ALLOWED_HEALTH_URL,{
     method:"GET",redirect:"error",cache:"no-store",signal:controller.signal,
     headers:{"Accept":"application/json","Cache-Control":"no-store"},
   });
   const headersMs=Math.round(performance.now()-begin);
   const declared=Number(response.headers?.get("content-length")??0);
   if(Number.isFinite(declared)&&declared>2048)
     throw Error("health_probe_response_too_large");
   const reader=response.body?.getReader();
   if(!reader)throw Error("health_probe_body_missing");
   let received=0;
   for(;;){
     const {done,value}=await reader.read();
     if(done)break;
     received+=value.byteLength;
     if(received>2048){await reader.cancel();throw Error("health_probe_response_too_large");}
   }
   return Object.freeze({
     route:"healthz",status:response.status,headersMs,
     totalMs:Math.round(performance.now()-begin),
     bodyBytes:received,bodyCompleted:true,
     reachable:response.ok&&response.status===200,
     sameProxyHost:true,webhookPostProven:false,
   });
 }finally{clearTimeout(timer);}
}
