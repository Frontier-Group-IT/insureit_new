// Real, isolated Next.js HTTP integration (not a browser or Firebase JWT test).
// Invoked only from the SHA-pinned disconnected CI replay with local GoTrue users.
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';

export async function verifyNextHttpCustomerSessionPairing(base, anon, accounts, sessions) {
 const port=3093;
 const root=resolve(new URL('../../',import.meta.url).pathname);
 const local='http://127.0.0.1:'+port;
 const server=spawn('npm',['run','dev','--workspace','apps/web-portal','--','--hostname','127.0.0.1','--port',String(port)],{
  cwd:root,detached:true,env:{...process.env,
   NEXT_PUBLIC_SUPABASE_URL:base,
   NEXT_PUBLIC_SUPABASE_ANON_KEY:anon,
   NEXT_PUBLIC_PORTAL_URL:local,
   NODE_ENV:'development',
   // Do not provide any privileged or remotely connected Supabase credentials.
   SUPABASE_SERVICE_ROLE_KEY:'',
   SUPABASE_PROJECT_REF:'',
   DATABASE_URL:'',
   POSTGRES_URL:'',
  },stdio:['ignore','pipe','pipe']
 });
 let logs='',exited=false;
 const append=data=>{logs=(logs+String(data)).slice(-4500)};
 server.stdout.on('data',append);server.stderr.on('data',append);
 server.on('exit',()=>{exited=true});
 const url=local+'/api/customer/auth/session';
 const alias=local+'/customer/auth/session';
 try {
  let ready=false;
  for(let i=0;i<80;i++){
   if(exited)throw Error('Disposable Next.js server exited before ready: '+logs.slice(-1200));
   try{
    const r=await fetch(local+'/api/customer/auth/session',{
     method:'POST',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({}),redirect:'manual',signal:AbortSignal.timeout(4000)
    });
    // A 400 from our real handler proves it is compiled and listening.
    if(r.status===400){ready=true;break}
   }catch{}
   await delay(1000);
  }
  assert.ok(ready,'Disposable Next.js session route did not become ready: '+logs.slice(-1200));
  async function post(target,body){
   const r=await fetch(target,{method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify(body),redirect:'manual',signal:AbortSignal.timeout(20000)});
   const raw=await r.text();let data={};try{data=JSON.parse(raw)}catch{}
   return {status:r.status,headers:r.headers,cookies:r.headers.getSetCookie(),data};
  }
  async function verifiedUser(jwt){
   const r=await fetch(base+'/auth/v1/user',{
    headers:{apikey:anon,Authorization:'Bearer '+jwt},signal:AbortSignal.timeout(12000)});
   return r.ok?(await r.json()).id:null;
  }
  const [a,b]=accounts;
  // Complete live HTTP denial before rotating a valid session.
  const missing=await post(url,{access_token:sessions.a.access_token});
  assert.equal(missing.status,400,'Real Next route must deny incomplete tokens');
  assert.equal(missing.cookies.length,0,'Missing refresh wrote cookies in Next route');
  const invalid=await post(url,{access_token:sessions.a.access_token,refresh_token:'invalid-vapt-refresh'});
  assert.equal(invalid.status,401,'Real Next route must deny invented refresh');
  assert.equal(invalid.cookies.length,0,'Invented refresh wrote cookies in Next route');
  // Use real Next.js API route, real supabase-js, real local GoTrue, real headers.
  const ownA=await post(url,sessions.a);
  assert.equal(ownA.status,200,'Real Next route rejected valid A/A: '+String(ownA.data?.code||'none')+' '+logs.slice(-650));
  assert.equal(ownA.headers.get('cache-control'),'no-store');
  assert.equal(ownA.cookies.length,3,'Real Next route must emit customer cookie trio');
  assert.equal(await verifiedUser(ownA.data.session?.access_token),a.id);
  for(const cookie of ownA.cookies){
   assert.match(cookie,/HttpOnly/i);
   assert.match(cookie,/SameSite=Lax/i);
   assert.match(cookie,/Path=\//i);
  }
  // A refresh has now been rotated; B access with the newly issued A refresh
  // must NOT write cookies or switch to a different account.
  const cross=await post(url,{
   access_token:sessions.b.access_token,
   refresh_token:ownA.data.session.refresh_token
  });
  assert.equal(cross.status,401,'Real Next route accepted B access/A refresh');
  assert.equal(cross.cookies.length,0,'Real Next route wrote cookies for mixed users');
  // The alias is also a full Next route and must use its own middleware bypass.
  const ownB=await post(alias,sessions.b);
  assert.equal(ownB.status,200,'Customer session alias rejected valid B/B: '+String(ownB.data?.code||'none'));
  assert.equal(ownB.cookies.length,3,'Alias did not set customer cookie trio');
  assert.equal(await verifiedUser(ownB.data.session?.access_token),b.id);
  const del=await fetch(alias,{method:'DELETE',redirect:'manual',signal:AbortSignal.timeout(12000)});
  assert.equal(del.status,200,'Real Next route alias logout failed');
  assert.equal(del.headers.getSetCookie().length,3,'Alias logout did not clear three cookies');
  for(const cookie of del.headers.getSetCookie())assert.match(cookie,/Max-Age=0/i);
  console.log('PASS: actual disposable Next.js HTTP route accepts A/A, alias accepts B/B, rejects mixed B/A + invalid refresh without cookies, logout clears cookies');
  console.log('BOUNDARY: real Next.js dev HTTP + supabase-js + local GoTrue, not Playwright browser or production Firebase');
 }finally{
  // npm starts Next.js as a child. Terminate the whole isolated process group
  // so failed tests never leave a Next.js server running in the CI container.
  if(server.pid){
   try{process.kill(-server.pid,'SIGTERM')}catch(error){
    if(error?.code!=='ESRCH')throw error;
   }
  }
  for(let i=0;i<30&&!exited;i++)await delay(100);
  if(server.pid){
   try{process.kill(-server.pid,'SIGKILL')}catch(error){
    if(error?.code!=='ESRCH')throw error;
   }
  }
 }
}
