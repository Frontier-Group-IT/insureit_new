/**
 * Optional fail-closed n8n availability probe. The website must not burn
 * database queue leases / retry attempts while the Windows tunnel is down.
 * A health check is NOT evidence that a PDF is verified or bookable.
 */
export function policyN8nHealthUrl(webhookUrl) {
  if (typeof webhookUrl !== "string") return null;
  try {
    const url = new URL(webhookUrl);
    if (url.protocol !== "https:" || url.username || url.password
      || url.search || url.hash || url.port) return null;
    if (!/^\/webhook\/(?:insureit-policy-intake-icici-v1|insureit-nontata-motor-pdf-candidate-v1)$/.test(url.pathname))
      return null;
    return url.origin + "/healthz";
  } catch { return null; }
}

export async function isPolicyN8nHealthy(webhookUrl, requester = fetch) {
  const healthUrl=policyN8nHealthUrl(webhookUrl);
  if(!healthUrl) return false; // invalid configuration must not claim queue work
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),4500);
  try {
    const result=await requester(healthUrl,{
      method:"GET",signal:controller.signal,redirect:"error",
      cache:"no-store",headers:{"Accept":"application/json"},
    });
    if(result.status!==200) return false;
    const body=await result.text();
    if(body.length>256) return false;
    let parsed;
    try{ parsed=JSON.parse(body); }catch{return false;}
    return parsed?.status==="ok";
  }catch{return false;}finally{clearTimeout(timeout);}
}
