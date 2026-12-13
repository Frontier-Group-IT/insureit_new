#!/usr/bin/env node
// Two REAL local GoTrue sessions and Storage HTTP signed URL scope test.
// Disposable-only, random synthetic users, files and claims. NOT Firebase JWT verification.
import {readFile} from 'node:fs/promises';
import {randomBytes,randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {verifyRealCustomerSessionPairing} from './vapt-customer-session-real-auth.mjs';
import {verifyNextHttpCustomerSessionPairing} from './vapt-customer-session-next-http.mjs';
function fail(msg){throw Error(msg)}
function envFile(raw){const obj={};for(const l of raw.split(/\r?\n/)){const m=l.match(/^(?:export\s+)?([A-Z_][A-Z_0-9]*)=(.*)$/);if(m)obj[m[1]]=m[2].trim().replace(/^["']|["']$/g,'')}return obj}
function headers(key){return {apikey:key,Authorization:'Bearer '+key}}
async function req(url,options={}){
 const r=await fetch(url,{...options,signal:AbortSignal.timeout(16000),redirect:'manual'});
 const text=await r.text();let data;try{data=JSON.parse(text)}catch{data=null}
 return {status:r.status,ok:r.ok,text,data};
}
function sql(query){
 const p=spawnSync('psql',['-X','-v','ON_ERROR_STOP=1','-q','-h','127.0.0.1','-p','54322','-U','postgres','-d','postgres'],{
  input:query,encoding:'utf8',env:{...process.env,PGPASSWORD:'postgres'},timeout:18000});
 if(p.status!==0)fail('local SQL fixture failed: '+(p.stderr||'unknown').slice(0,200));
}
function uuid(s){if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s))fail('invalid UUID');return s}
async function main(){
 if(process.argv.length!==3)fail('Expected local Supabase status env file');
 for(const x of ['SUPABASE_ACCESS_TOKEN','SUPABASE_PROJECT_REF','DATABASE_URL','POSTGRES_URL']){
  if(process.env[x])fail('NO-GO: remote connection environment present');
 }
 const cfg=envFile(await readFile(process.argv[2],'utf8'));
 const u=new URL(cfg.API_URL||'');
 if(u.origin!=='http://127.0.0.1:54321'&&u.origin!=='http://localhost:54321')fail('NO-GO: nonlocal API URL');
 const base=u.origin,admin=cfg.SERVICE_ROLE_KEY,anon=cfg.ANON_KEY;
 if(!admin||!anon||anon===admin)fail('NO-GO: missing local keys');
 const suffix=randomBytes(6).toString('hex');
 const password='Vapt-'+randomBytes(20).toString('hex')+'aA1!';
 const profiles=[],objects=[];
 const accounts=['a','b'].map(letter=>({
  letter,email:'vapt-'+suffix+'-'+letter+'@example.invalid',
  customer:randomUUID(),vehicle:randomUUID(),claim:randomUUID(),document:randomUUID(),
  phone:letter==='a'?'+919876543201':'+919876543202'
 }));
 const bucket='claim-documents',storage=base+'/storage/v1';
 try {
  for(const a of accounts){
   const created=await req(base+'/auth/v1/admin/users',{method:'POST',headers:{
    ...headers(admin),'Content-Type':'application/json'
   },body:JSON.stringify({email:a.email,password,email_confirm:true})});
   if(!created.ok)fail('Local Auth admin create HTTP '+created.status);
   a.id=uuid(created.data?.id);
   profiles.push(a.id);
   const login=await req(base+'/auth/v1/token?grant_type=password',{method:'POST',headers:{
    apikey:anon,'Content-Type':'application/json'
   },body:JSON.stringify({email:a.email,password})});
   if(!login.ok||!login.data?.access_token)fail('Local GoTrue password login HTTP '+login.status);
   a.jwt=login.data.access_token;
   if(!login.data.refresh_token)fail('Local GoTrue login refresh token missing');
   a.refresh=login.data.refresh_token;
   // Customer Web's getCustomerWebSession relies on Supabase Auth's getUser verification.
   // Exercise that actual local HTTP endpoint with the same signed-in session JWT.
   const verified=await req(base+'/auth/v1/user', {headers:{apikey:anon,Authorization:'Bearer '+a.jwt}});
   if(!verified.ok||verified.data?.id!==a.id)
    fail('Customer session /auth/v1/user verification failed for local synthetic account '+a.letter+' HTTP '+verified.status);
  }
  for(const a of accounts)a.path=a.customer+'/'+a.claim+'/vapt-'+suffix+'.pdf';
  const profileSQL=accounts.map(a=>
   "INSERT INTO public.profiles(id,full_name,role,phone,is_active) VALUES ('"+
    a.id+"','VAPT Synthetic "+a.letter+"','customer','"+a.phone+
    "',true) ON CONFLICT(id) DO UPDATE SET role='customer',phone=EXCLUDED.phone,is_active=true;"
  ).join('\n');
  const rows=accounts.map(a=>
   "INSERT INTO public.customers(id,customer_code,contact_name,phone,profile_id) VALUES ('"+
    a.customer+"','VAPT-"+suffix+"-"+a.letter+"','VAPT Synthetic','"+a.phone+"','"+a.id+"');\n"+
   "INSERT INTO public.vehicles(id,customer_id,vehicle_no,vehicle_type) VALUES ('"+
    a.vehicle+"','"+a.customer+"','VAPT-"+suffix+"-"+a.letter+"','car');\n"+
   "INSERT INTO public.claims(id,claim_no,customer_id,vehicle_id) VALUES ('"+
    a.claim+"','VAPT-"+suffix+"-"+a.letter+"','"+a.customer+"','"+a.vehicle+"');\n"+
   "INSERT INTO public.customer_memberships(customer_id,profile_id,membership_role,is_primary,status) VALUES ('"+
    a.customer+"','"+a.id+"','owner',true,'active');\n"+
   "INSERT INTO public.claim_documents(id,claim_id,customer_id,document_type,file_name,storage_bucket,storage_path) VALUES ('"+
    a.document+"','"+a.claim+"','"+a.customer+"','synthetic','vapt-syn.pdf','claim-documents','"+a.path+"');"
  ).join('\n');
  sql('BEGIN;\n'+profileSQL+'\n'+rows+'\n'+
   "GRANT SELECT ON public.profiles,public.customers,public.customer_memberships,public.claims,public.claim_documents,public.policy_documents,public.vehicles,public.policies,public.insurance_companies,public.customer_onboarding_applications,public.customer_onboarding_documents,public.posp_misp_import_row_documents,public.support_tickets,storage.objects TO authenticated;\n"+
   "GRANT EXECUTE ON FUNCTION public.can_access_profile(uuid,uuid),public.customer_firebase_profile_id(),public.can_manage_sales_records(),public.can_access_customer(uuid),public.can_access_customer(uuid,uuid),public.is_claim_portal_user(),public.can_manage_claim(uuid),public.can_manage_posp_misp_onboarding(),public.partner_app_can_read_registration_document_object(text,text),public.exchange_can_read_listing_media(text),public.partner_app_policy_document_storage_in_scope(text,text),public.partner_app_claim_in_scope(uuid),public.can_access_full_business_data(),public.is_operations_role(),public.can_view_customer_via_intermediary(uuid,uuid) TO authenticated;\nCOMMIT;");
  for(const a of accounts){
   a.path=a.customer+'/'+a.claim+'/vapt-'+suffix+'.pdf';
   a.bytes='%PDF-1.4\n% SYNTHETIC-'+a.letter+'-'+suffix+'\n%%EOF\n';
   const upload=await req(storage+'/object/'+bucket+'/'+a.path,{method:'POST',headers:{
    ...headers(admin),'Content-Type':'application/pdf'
   },body:Buffer.from(a.bytes)});
   if(!upload.ok)fail('Local admin synthetic PDF upload HTTP '+upload.status);
   objects.push(a.path);
  }
  // Exercise the real PostgREST claims RLS path under each freshly verified
  // local GoTrue JWT. The production-derived disposable Firebase policy overlay
  // is separate; this verifies local Supabase Auth customer isolation only.
  // Anonymous callers must never enumerate the synthetic private claims or
  // document metadata. PostgREST may return 401/403 or an empty filtered array.
  for(const [table,idField] of [['claims','claim'],['claim_documents','document']]){
   for(const target of accounts){
    const endpoint=new URL(base+'/rest/v1/'+table);
    endpoint.searchParams.set('select','id');
    endpoint.searchParams.set('id','eq.'+target[idField]);
    const response=await req(endpoint,{headers:headers(anon)});
    if(response.ok&&(!Array.isArray(response.data)||response.data.length!==0))
     fail('SECURITY FAILURE: anonymous caller accessed '+table+' synthetic record');
   }
  }
  for(const a of accounts)for(const target of accounts){
   const claimsUrl=new URL(base+'/rest/v1/claims');
   claimsUrl.searchParams.set('select','id,customer_id');
   claimsUrl.searchParams.set('id','eq.'+target.claim);
   const result=await req(claimsUrl,{headers:{apikey:anon,Authorization:'Bearer '+a.jwt,Accept:'application/json'}});
   if(!result.ok||!Array.isArray(result.data))
    fail('Local customer claims RLS request failed HTTP '+result.status);
   if(a===target){
    if(result.data.length!==1||result.data[0]?.id!==target.claim||result.data[0]?.customer_id!==a.customer)
     fail('OWN synthetic claim not visible to its customer under real HTTP RLS');
   }else if(result.data.length!==0){
    fail('SECURITY FAILURE: cross-customer claim visible under real HTTP RLS');
   }
  }
  // Document metadata is independently RLS-protected. Claims access alone
  // does not establish claim_documents row isolation in PostgREST.
  for(const a of accounts)for(const target of accounts){
   const docsUrl=new URL(base+'/rest/v1/claim_documents');
   docsUrl.searchParams.set('select','id,claim_id,customer_id');
   docsUrl.searchParams.set('id','eq.'+target.document);
   const result=await req(docsUrl,{
    headers:{apikey:anon,Authorization:'Bearer '+a.jwt,Accept:'application/json'}
   });
   if(!result.ok||!Array.isArray(result.data))
    fail('Local claim_documents RLS request failed HTTP '+result.status);
   if(a===target){
    if(result.data.length!==1||result.data[0]?.id!==target.document||
       result.data[0]?.claim_id!==target.claim||result.data[0]?.customer_id!==a.customer)
     fail('OWN synthetic claim document metadata inaccessible under real HTTP RLS');
   }else if(result.data.length!==0){
    fail('SECURITY FAILURE: cross-customer claim document metadata exposed by PostgREST');
   }
  }
  for(const a of accounts)for(const target of accounts){
   const endpoint=storage+'/object/sign/'+bucket+'/'+target.path;
   const sign=await req(endpoint,{method:'POST',headers:{
    apikey:anon,Authorization:'Bearer '+a.jwt,'Content-Type':'application/json'
   },body:JSON.stringify({expiresIn:60})});
   if(a===target){
    if(!sign.ok)fail('OWN synthetic file signing failed HTTP '+sign.status+' code='+String(sign.data?.error||sign.data?.statusCode||'none')+' message='+String(sign.data?.message||'none').slice(0,250));
    const link=sign.data?.signedURL??sign.data?.signedUrl;
    if(!link)fail('OWN signed URL missing');
    const resolved=new URL(link.startsWith('/object/sign/')?'/storage/v1'+link:link,storage+'/');
    if(resolved.origin!==base||!resolved.pathname.startsWith('/storage/v1/object/sign/'))
     fail('Signed URL escaped local Storage');
    const download=await req(resolved,{headers:headers(anon)});
    if(!download.ok||download.text!==a.bytes)fail('OWN signed download failed');
   }else if(sign.ok){
    fail('SECURITY FAILURE: customer signed another customer claim document');
   }
  }
  // Mismatched session-pair demonstration: A's access JWT and B's refresh
  // token are independently valid but MUST NOT be considered one identity.
  // The customer cookie endpoint currently validates only the access JWT.
  // Consume B's refresh in this disposable fixture, then retain its newly
  // rotated refresh token so the normal B session tests still work.
  const mixedAccessVerified=await req(base+'/auth/v1/user',{
   headers:{apikey:anon,Authorization:'Bearer '+accounts[0].jwt}
  });
  if(!mixedAccessVerified.ok||mixedAccessVerified.data?.id!==accounts[0].id)
   fail('Synthetic mixed-pair access token was not A');
  const mixedRefresh=await req(base+'/auth/v1/token?grant_type=refresh_token',{
   method:'POST',headers:{apikey:anon,'Content-Type':'application/json'},
   body:JSON.stringify({refresh_token:accounts[1].refresh})
  });
  if(!mixedRefresh.ok||!mixedRefresh.data?.access_token||!mixedRefresh.data?.refresh_token)
   fail('Synthetic mixed-pair B refresh failed HTTP '+mixedRefresh.status);
  const mixedRefreshVerified=await req(base+'/auth/v1/user',{
   headers:{apikey:anon,Authorization:'Bearer '+mixedRefresh.data.access_token}
  });
  if(!mixedRefreshVerified.ok||mixedRefreshVerified.data?.id!==accounts[1].id||
     mixedRefreshVerified.data?.id===mixedAccessVerified.data?.id)
   fail('Expected distinct A access and B refreshed identities not reproduced');
  accounts[1].refresh=mixedRefresh.data.refresh_token;
  // Real GoTrue refresh-token rotation: the refresh response must resolve to
  // the same authenticated subject, and the rotated token must retain own-row
  // visibility without granting cross-customer access. Never log JWT contents.
  for(const a of accounts){
   const refresh=await req(base+'/auth/v1/token?grant_type=refresh_token',{
    method:'POST',headers:{apikey:anon,'Content-Type':'application/json'},
    body:JSON.stringify({refresh_token:a.refresh})
   });
   if(!refresh.ok||!refresh.data?.access_token||!refresh.data?.refresh_token)
    fail('Local customer refresh-token rotation failed HTTP '+refresh.status);
   const verified=await req(base+'/auth/v1/user',{
    headers:{apikey:anon,Authorization:'Bearer '+refresh.data.access_token}
   });
   if(!verified.ok||verified.data?.id!==a.id)
    fail('SECURITY FAILURE: refresh token resolved to unexpected customer identity');
   a.rotatedJwt=refresh.data.access_token;
   a.rotatedRefresh=refresh.data.refresh_token;
  }
  for(const a of accounts)for(const target of accounts){
   const rowUrl=new URL(base+'/rest/v1/claims');
   rowUrl.searchParams.set('select','id');
   rowUrl.searchParams.set('id','eq.'+target.claim);
   const result=await req(rowUrl,{
    headers:{apikey:anon,Authorization:'Bearer '+a.rotatedJwt,Accept:'application/json'}
   });
   if(!result.ok||!Array.isArray(result.data))
    fail('Refreshed customer claim RLS request failed HTTP '+result.status);
   if(a===target){
    if(result.data.length!==1||result.data[0].id!==a.claim)
     fail('OWN claim inaccessible after customer refresh-token rotation');
   }else if(result.data.length!==0){
    fail('SECURITY FAILURE: refreshed customer JWT accessed another customer claim');
   }
  }
  for(const a of accounts)for(const target of accounts){
   const docsUrl=new URL(base+'/rest/v1/claim_documents');
   docsUrl.searchParams.set('select','id,claim_id,customer_id');
   docsUrl.searchParams.set('id','eq.'+target.document);
   const result=await req(docsUrl,{
    headers:{apikey:anon,Authorization:'Bearer '+a.rotatedJwt,Accept:'application/json'}
   });
   if(!result.ok||!Array.isArray(result.data))
    fail('Rotated customer claim document RLS request failed HTTP '+result.status);
   if(a===target){
    if(result.data.length!==1||result.data[0]?.id!==target.document||
       result.data[0]?.customer_id!==a.customer||result.data[0]?.claim_id!==target.claim)
     fail('OWN claim document metadata inaccessible after refresh-token rotation');
   }else if(result.data.length!==0){
    fail('SECURITY FAILURE: rotated customer JWT accessed another customer document metadata');
   }
  }
  // A rotated session must not expand signed-URL authority either.
  for(const a of accounts)for(const target of accounts){
   const sign=await req(storage+'/object/sign/'+bucket+'/'+target.path,{
    method:'POST',headers:{apikey:anon,Authorization:'Bearer '+a.rotatedJwt,'Content-Type':'application/json'},
    body:JSON.stringify({expiresIn:60})
   });
   if(a===target){
    if(!sign.ok||!(sign.data?.signedURL??sign.data?.signedUrl))
     fail('OWN claim file signing denied after customer refresh rotation HTTP '+sign.status);
   }else if(sign.ok){
    fail('SECURITY FAILURE: rotated customer JWT signed another customer claim PDF');
   }
  }
  const invalidRefresh=await req(base+'/auth/v1/token?grant_type=refresh_token',{
   method:'POST',headers:{apikey:anon,'Content-Type':'application/json'},
   body:JSON.stringify({refresh_token:'vapt-invalid-refresh-'+suffix})
  });
  if(invalidRefresh.ok)fail('SECURITY FAILURE: invented refresh token was accepted');
  // Adversarial check: alter A's signed JWT subject to B without re-signing.
  // Storage must validate the signature instead of trusting caller-provided claims.
  const sections=accounts[0].jwt.split('.');
  if(sections.length!==3)fail('Expected three-part signed GoTrue JWT');
  const alteredPayload=JSON.parse(Buffer.from(sections[1],'base64url').toString('utf8'));
  alteredPayload.sub=accounts[1].id;
  const forged=sections[0]+'.'+Buffer.from(JSON.stringify(alteredPayload)).toString('base64url')+'.'+sections[2];
  const forgedSign=await req(storage+'/object/sign/'+bucket+'/'+accounts[1].path,{
    method:'POST',headers:{apikey:anon,Authorization:'Bearer '+forged,'Content-Type':'application/json'},
    body:JSON.stringify({expiresIn:60})
  });
  if(forgedSign.ok)fail('SECURITY FAILURE: tampered JWT signed another user private file');
  const forgedVerify=await req(base+'/auth/v1/user',{
   headers:{apikey:anon,Authorization:'Bearer '+forged}
  });
  if(forgedVerify.ok)fail('SECURITY FAILURE: tampered JWT accepted by customer Auth verification endpoint');
  const missingVerify=await req(base+'/auth/v1/user',{headers:{apikey:anon}});
  if(missingVerify.ok)fail('SECURITY FAILURE: missing customer JWT accepted by Auth verification endpoint');
  // Negative JWT verification matrix: never accept an unsigned or forged
  // token as an authenticated Supabase session or private Storage signer.
  // These are synthetic local GoTrue tokens, not externally issued Firebase JWTs.
  const originalJwt=accounts[0].rotatedJwt;
  const [originalHeader,originalClaims,originalSignature]=originalJwt.split('.');
  const unsignedHeader=Buffer.from(JSON.stringify({alg:'none',typ:'JWT'})).toString('base64url');
  const badTokens=[
   ['unsigned',unsignedHeader+'.'+originalClaims+'.'],
   ['signature-corrupted',originalHeader+'.'+originalClaims+'.'+(originalSignature[0]==='a'?'b':'a')+originalSignature.slice(1)],
   ['invalid-segments','not.a.jwt'],
   ['empty-signature',originalHeader+'.'+originalClaims+'.']
  ];
  // Malformed or forged bearer tokens must not bypass PostgREST document RLS.
  // A 401/403 response is acceptable, but a successful response must be empty.
  for(const [caseName,token] of badTokens){
   for(const [table,id] of [['claims',accounts[0].claim],['claim_documents',accounts[0].document]]){
    const endpoint=new URL(base+'/rest/v1/'+table);
    endpoint.searchParams.set('select','id');
    endpoint.searchParams.set('id','eq.'+id);
    const result=await req(endpoint,{headers:{apikey:anon,Authorization:'Bearer '+token}});
    if(result.ok&&(!Array.isArray(result.data)||result.data.length!==0))
     fail('SECURITY FAILURE: '+caseName+' JWT accessed private '+table+' metadata');
   }
  }
  for(const [caseName,token] of badTokens){
   const verified=await req(base+'/auth/v1/user',{
    headers:{apikey:anon,Authorization:'Bearer '+token}
   });
   if(verified.ok)fail('SECURITY FAILURE: '+caseName+' JWT was accepted by /auth/v1/user');
   const signed=await req(storage+'/object/sign/'+bucket+'/'+accounts[0].path,{
    method:'POST',headers:{apikey:anon,Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({expiresIn:60})
   });
   if(signed.ok)fail('SECURITY FAILURE: '+caseName+' JWT was accepted by private Storage signer');
  }
  const httpSessions=await verifyRealCustomerSessionPairing(base,anon,accounts,sql);
  await verifyNextHttpCustomerSessionPairing(base,anon,accounts,httpSessions);
  console.log('PASS: two real local GoTrue JWT sessions, own file signing/download works, cross-customer signing denied');
  console.log('PASS: altered JWT sub rejected by local Storage token verification');
  console.log('PASS: local /auth/v1/user verifies both customer sessions and rejects absent or tampered tokens');
  console.log('PASS: customer claim PostgREST own-row visibility and cross-customer denial with real local JWTs');
  console.log('PASS: customer refresh rotation preserves user identity and claim isolation; invalid refresh denied');
  console.log('FINDING: mixed A access/B refresh tokens resolve to different users; cookie bootstrap must validate pairing');
  console.log('PASS: rotated customer sessions retain own-file signing and cross-customer Storage denial');
  console.log('PASS: unsigned, malformed, and signature-corrupted JWTs rejected by local Auth and Storage');
  console.log('PASS: claim_documents own-row HTTP RLS and cross-customer denial before and after token refresh');
  console.log('PASS: anonymous and forged bearer tokens cannot read local private claims/documents');
  console.log('BOUNDARY: native GoTrue token, NOT Firebase JWT or app-server authorization test');
 }finally{
  for(const path of objects){
   const r=await req(storage+'/object/'+bucket,{method:'DELETE',headers:{
    ...headers(admin),'Content-Type':'application/json'
   },body:JSON.stringify({prefixes:[path]})});
   if(!r.ok)console.error('Local cleanup object HTTP '+r.status);
  }
  for(const a of accounts)if(a.id){
   try{
    sql("DELETE FROM public.claim_documents WHERE customer_id='"+a.customer+"';\n"+
    "DELETE FROM public.customer_memberships WHERE customer_id='"+a.customer+"';\n"+
    "DELETE FROM public.claims WHERE customer_id='"+a.customer+"';\n"+
    "DELETE FROM public.vehicles WHERE customer_id='"+a.customer+"';\n"+
    "DELETE FROM public.customers WHERE id='"+a.customer+"';");
   }catch(e){console.error('Local record cleanup:',e.message)}
  }
  for(const id of profiles){
   const r=await req(base+'/auth/v1/admin/users/'+id,{method:'DELETE',headers:headers(admin)});
   if(!r.ok)console.error('Local Auth cleanup HTTP '+r.status);
  }
 }
}
main().catch(e=>{console.error('VAPT LOCAL TWO-USER HTTP NO-GO:',e.message);process.exitCode=2});
