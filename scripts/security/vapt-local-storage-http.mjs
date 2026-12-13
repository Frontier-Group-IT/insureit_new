#!/usr/bin/env node
// Disposable Supabase Storage HTTP check. Never uses remote credentials or URLs.
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
function fail(s){throw Error(s)}
function parseEnv(raw){
 const env={};
 for(const line of raw.split(/\r?\n/)){
  const m=line.match(/^(?:export\s+)?([A-Z_][A-Z_0-9]*)=(.*)$/);
  if(m)env[m[1]]=m[2].trim().replace(/^["']|["']$/g,'');
 }
 return env;
}
function headers(key){return {apikey:key,Authorization:'Bearer '+key}}
async function request(url,options={}){
 const response=await fetch(url,{...options,signal:AbortSignal.timeout(16000),redirect:'manual'});
 const body=await response.text();
 return {status:response.status,ok:response.ok,body,
   json:()=>{try{return JSON.parse(body)}catch{return null}}};
}
async function main(){
 if(process.argv.length!==3)fail('Usage: node vapt-local-storage-http.mjs /private/local-status.env');
 for(const k of ['SUPABASE_ACCESS_TOKEN','SUPABASE_PROJECT_REF','DATABASE_URL','POSTGRES_URL']){
  if(process.env[k])fail('NO-GO: remote project environment detected');
 }
 const env=parseEnv(await readFile(process.argv[2],'utf8'));
 const url=new URL(env.API_URL||env.SUPABASE_URL||'');
 if(url.protocol!=='http:'||!['127.0.0.1','localhost'].includes(url.hostname)||
  url.port!=='54321'||url.username||url.password||url.pathname!=='/')
  fail('NO-GO: only http://127.0.0.1:54321 is allowed');
 const api=url.origin,admin=env.SERVICE_ROLE_KEY,anon=env.ANON_KEY;
 if(!admin||!anon||admin===anon)fail('NO-GO: local anon/service keys missing');
 const bucket='claim-documents';
 const path='vapt-disposable/'+randomUUID()+'.pdf';
 const key=path.split('/').map(encodeURIComponent).join('/');
 const base=api+'/storage/v1';
 const object=base+'/object/'+bucket+'/'+key;
 const signEndpoint=base+'/object/sign/'+bucket+'/'+key;
 const sample=Buffer.from('%PDF-1.4\n% INSUREIT-VAPT-SYNTHETIC-LOCAL-ONLY\n1 0 obj <</Type /Catalog>> endobj\n%%EOF\n');
 let uploaded=false;
 try{
  const b=await request(base+'/bucket/'+bucket,{headers:headers(admin)});
  if(!b.ok)fail('NO-GO: local bucket lookup HTTP '+b.status);
  if(b.json()?.public!==false)fail('NO-GO: claim-documents bucket not private');
  const u=await request(object,{method:'POST',headers:{
   ...headers(admin),'Content-Type':'application/pdf','x-upsert':'false'
  },body:sample});
  if(!u.ok)fail('NO-GO: local synthetic upload HTTP '+u.status);
  uploaded=true;
  const anonGet=await request(base+'/object/authenticated/'+bucket+'/'+key,{headers:headers(anon)});
  if(anonGet.ok)fail('FAIL: anon retrieved private object directly');
  const publicGet=await request(base+'/object/public/'+bucket+'/'+key);
  if(publicGet.ok)fail('FAIL: private bucket gave public object access');
  const anonSign=await request(signEndpoint,{method:'POST',headers:{
   ...headers(anon),'Content-Type':'application/json'
  },body:JSON.stringify({expiresIn:60})});
  if(anonSign.ok)fail('FAIL: anon signed a private claim-document URL');
  const sign=await request(signEndpoint,{method:'POST',headers:{
   ...headers(admin),'Content-Type':'application/json'
  },body:JSON.stringify({expiresIn:60})});
  if(!sign.ok)fail('NO-GO: local signed URL request HTTP '+sign.status);
  const link=sign.json()?.signedURL??sign.json()?.signedUrl;
  if(typeof link!=='string'||!link)fail('NO-GO: no signed URL returned');
  // Storage returns /object/sign/... relative to /storage/v1, not origin.
  // Normalize only this documented API-relative path; reject off-host URLs.
  const signed=new URL(link.startsWith('/object/sign/')?'/storage/v1'+link:link,base+'/');
  if(signed.origin!==api||!signed.pathname.startsWith('/storage/v1/object/sign/'))
   fail('NO-GO: signed URL is not local');
  const get=await request(signed,{headers:headers(anon)});
  if(!get.ok||get.body!==sample.toString('utf8'))
   fail('NO-GO: signed URL did not return synthetic content; HTTP '+get.status);
  const tampered=new URL(signed);
  tampered.searchParams.set('token','synthetic-invalid-token');
  const bad=await request(tampered,{headers:headers(anon)});
  if(bad.ok)fail('FAIL: tampered signed URL succeeded');
  console.log('PASS: private Storage HTTP access, anon signing denial, service-role signed synthetic download, tampered token denial');
  console.log('LIMITATION: no Firebase JWT validation or customer-specific Storage signing tested');
 } finally {
  if(uploaded){
   const del=await request(base+'/object/'+bucket,{method:'DELETE',headers:{
    ...headers(admin),'Content-Type':'application/json'
   },body:JSON.stringify({prefixes:[path]})});
   if(!del.ok)fail('NO-GO: synthetic local cleanup failed HTTP '+del.status);
  }
 }
}
main().catch(e=>{console.error('LOCAL STORAGE VAPT NO-GO:',e.message);process.exitCode=2});
