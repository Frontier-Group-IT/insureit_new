// Real, isolated Next.js HTTP integration (not a browser or Firebase JWT test).
// Invoked only from the SHA-pinned disconnected CI replay with local GoTrue users.
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {pathToFileURL} from 'node:url';

export async function verifyNextHttpCustomerSessionPairing(base, anon, accounts, sessions) {
 const port=3093;
 const root=resolve(new URL('../../',import.meta.url).pathname);
 // Next.js dev canonicalizes middleware redirects to localhost; use the
 // identical hostname for Chromium cookies and the server listener.
 const local='http://localhost:'+port;
 // Omit privileged keys entirely. An empty string is NOT equivalent to an
 // absent key in middleware's nullish-coalescing fallback logic.
 const {SUPABASE_SERVICE_ROLE_KEY, SUPABASE_PROJECT_REF, DATABASE_URL, POSTGRES_URL, ...safeEnv}=process.env;
 const server=spawn('npm',['run','dev','--workspace','apps/web-portal','--','--hostname','localhost','--port',String(port)],{
  cwd:root,detached:true,env:{...safeEnv,
   NEXT_PUBLIC_SUPABASE_URL:base,
   NEXT_PUBLIC_SUPABASE_ANON_KEY:anon,
   NEXT_PUBLIC_PORTAL_URL:local,
   NODE_ENV:'development',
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
  // Exercise the REAL Next.js middleware on /customer/login. A valid
  // Customer cookie should route to Customer home, never Operations.
  const pairs=ownA.cookies.map(cookie=>cookie.split(';')[0]);
  assert.equal(pairs.length,3);
  const names=pairs.map(pair=>pair.slice(0,pair.indexOf('=')));
  const validEntry=await fetch(local+'/customer/login',{
   headers:{cookie:pairs.join('; ')},redirect:'manual',signal:AbortSignal.timeout(20000)
  });
  assert.ok([307,308].includes(validEntry.status),
   'Valid customer cookie did not redirect from login: HTTP '+validEntry.status);
  assert.equal(new URL(validEntry.headers.get('location'),local).pathname,'/customer/home',
   'Verified customer was redirected outside Customer Web');
  // Corrupt only the access cookie. Middleware must use the valid refresh
  // token, reverify the profile and return a fresh Customer-only cookie pair.
  const invalidCookie=names[0]+'=vapt-invalid-access';
  const refreshedEntry=await fetch(local+'/customer/login',{
   headers:{cookie:[invalidCookie,pairs[1],pairs[2]].join('; ')},
   redirect:'manual',signal:AbortSignal.timeout(20000)
  });
  assert.ok([307,308].includes(refreshedEntry.status),
   'Middleware did not refresh invalid access cookie: HTTP '+refreshedEntry.status);
  assert.equal(new URL(refreshedEntry.headers.get('location'),local).pathname,'/customer/home');
  const refreshedCookies=refreshedEntry.headers.getSetCookie();
  assert.equal(refreshedCookies.length,3,'Middleware refresh must write exactly customer cookie trio');
  const rotatedPair=refreshedCookies.map(cookie=>cookie.split(';')[0]);
  assert.deepEqual(rotatedPair.map(pair=>pair.slice(0,pair.indexOf('='))),names,
   'Middleware wrote cookie names outside Customer scope');
  const newAccess=decodeURIComponent(rotatedPair[0].slice(names[0].length+1));
  const newRefresh=decodeURIComponent(rotatedPair[1].slice(names[1].length+1));
  assert.equal(await verifiedUser(newAccess),a.id,
   'Middleware refresh switched to wrong customer identity');
  assert.ok(newRefresh&&newRefresh!==ownA.data.session.refresh_token,
   'Middleware must persist a newly rotated refresh credential');
  // A refresh has now been rotated; B access with the newly issued A refresh
  // must NOT write cookies or switch to a different account.
  const cross=await post(url,{
   access_token:sessions.b.access_token,
   refresh_token:newRefresh
  });
  assert.equal(cross.status,401,'Real Next route accepted B access/A refresh');
  assert.equal(cross.cookies.length,0,'Real Next route wrote cookies for mixed users');
  // The alias is also a full Next route and must use its own middleware bypass.
  const ownB=await post(alias,sessions.b);
  assert.equal(ownB.status,200,'Customer session alias rejected valid B/B: '+String(ownB.data?.code||'none'));
  assert.equal(ownB.cookies.length,3,'Alias did not set customer cookie trio');
  assert.equal(await verifiedUser(ownB.data.session?.access_token),b.id);
  // Reproduce the exact Customer home policy select as a direct disposable
  // PostgREST request. Log only PostgREST's error code/message, never JWTs.
  const policyProbeUrl=new URL(base+'/rest/v1/policies');
  policyProbeUrl.searchParams.set('select',
   'id,customer_id,vehicle_id,insurance_company_id,policy_no,policy_type,business_line,policy_product,start_date,end_date,premium_amount,insured_declared_value,status,superseded_by_policy_id,vehicles(vehicle_no,make,model),insurance_companies(name)');
  policyProbeUrl.searchParams.set('customer_id','eq.'+b.customer);
  policyProbeUrl.searchParams.set('order','end_date.asc');
  const policyProbe=await fetch(policyProbeUrl,{
   headers:{apikey:anon,Authorization:'Bearer '+ownB.data.session.access_token},
   signal:AbortSignal.timeout(16000)
  });
  if(!policyProbe.ok){
   let problem={};try{problem=await policyProbe.json()}catch{}
   throw Error('DISPOSABLE CUSTOMER POLICY QUERY NO-GO: HTTP '+policyProbe.status+
    ' code='+String(problem.code??'unknown')+
    ' message='+String(problem.message??'unknown').slice(0,250));
  }
  // Real Chromium browser exercising Next.js navigation and cookie persistence.
  // Bootstrap with synthetic disposable credentials; no OTP or real customers.
  let browserRotated;
  // Resolve an isolated, pinned runner-only Playwright package. Do not
  // install it inside the application's npm workspace/lockfile.
  assert.ok(process.env.RUNNER_TEMP,'Isolated CI runner directory is required');
  const playwrightPath=resolve(process.env.RUNNER_TEMP,'vapt-playwright/node_modules/playwright/index.mjs');
  const {chromium}=await import(pathToFileURL(playwrightPath).href);
  const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
  try{
   const context=await browser.newContext({baseURL:local});
   try{
    const page=await context.newPage();
    await page.goto('/customer/login',{waitUntil:'domcontentloaded',timeout:30000});
    assert.equal(new URL(page.url()).pathname,'/customer/login',
     'Fresh Chromium context unexpectedly entered a protected Customer route');
    const posted=await page.evaluate(async (pair)=>{
     const response=await fetch('/api/customer/auth/session',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(pair)
     });
     return {status:response.status,data:await response.json()};
    },ownB.data.session);
    assert.equal(posted.status,200,'Chromium browser failed synthetic customer session bootstrap');
    browserRotated=posted.data.session;
    assert.equal(await verifiedUser(browserRotated?.access_token),b.id);
    // Customer OTP login calls supabase.auth.setSession after the cookie POST.
    // Reproduce the resulting customer-scoped SDK storage with real GoTrue
    // user metadata rather than navigating with HttpOnly cookies alone.
    const userResponse=await fetch(base+'/auth/v1/user',{
     headers:{apikey:anon,Authorization:'Bearer '+browserRotated.access_token},
     signal:AbortSignal.timeout(12000)
    });
    assert.equal(userResponse.status,200,'Synthetic browser customer user verification failed');
    const browserUser=await userResponse.json();
    assert.equal(browserUser.id,b.id);
    await page.evaluate(({session,user})=>{
     window.localStorage.setItem('insureit-customer-web-auth',JSON.stringify({
      ...session,user,token_type:'bearer',
      expires_at:Math.floor(Date.now()/1000)+(session.expires_in||3600)
     }));
    },{session:browserRotated,user:browserUser});
    const cookies=await context.cookies(local);
    assert.equal(cookies.length,3,'Chromium browser must retain exactly three customer cookies');
    assert.ok(cookies.every(cookie=>cookie.httpOnly&&cookie.sameSite==='Lax'),
     'Chromium cookies must be HttpOnly with SameSite Lax');
    const customerCookieNames=ownB.cookies.map(cookie=>cookie.split('=')[0]);
    assert.deepEqual(cookies.map(c=>c.name).sort(),customerCookieNames.sort(),
     'Chromium browser stored non-customer session cookies');
    // Do not expose JWTs or Set-Cookie values in CI logs. Record only
    // navigation status/path and whether the server accepts browser cookies.
    const browserCookiePairs=(await context.cookies(local)).map(c=>c.name+'='+c.value);
    const serverProbe=await fetch(local+'/customer/login',{
     headers:{cookie:browserCookiePairs.join('; ')},redirect:'manual',
     signal:AbortSignal.timeout(20000)
    });
    const probeDestination=serverProbe.headers.get('location');
    const homeProbe=await fetch(local+'/customer/home',{
     headers:{cookie:browserCookiePairs.join('; ')},redirect:'manual',
     signal:AbortSignal.timeout(20000)
    });
    const homeDestination=homeProbe.headers.get('location');
    const chain=[];
    const requestReports=[];
    page.on('request',req=>{
     if(req.isNavigationRequest()&&new URL(req.url()).pathname.startsWith('/customer/')){
      requestReports.push(req.allHeaders().then(headers=>{
       const raw=headers.cookie??'';
       return {path:new URL(req.url()).pathname,origin:new URL(req.url()).origin,
        hasAccessCookie:raw.includes(names[0]+'='),
        hasRefreshCookie:raw.includes(names[1]+'='),
        cookieCount:raw.split(';').filter(Boolean).length};
      }));
     }
    });
    page.on('response',res=>{
     if(res.request().isNavigationRequest()){
      const destination=res.headers()['location'];
      const setCookie=res.headers()['set-cookie']??'';
      chain.push({
       path:new URL(res.url()).pathname,origin:new URL(res.url()).origin,status:res.status(),
       destination:destination?new URL(destination,local).pathname:null,
       destinationOrigin:destination?new URL(destination,local).origin:null,
       clearsCookies:setCookie.includes('Max-Age=0'),
       writesCookies:Boolean(setCookie)
      });
     }
    });
    const browserHomeProbe=await context.request.get(local+'/customer/home',{
     maxRedirects:0,timeout:20000
    });
    const browserHomeStatus=browserHomeProbe.status();
    const nav=await page.goto('/customer/login',{waitUntil:'domcontentloaded',timeout:30000});
    assert.equal(new URL(page.url()).pathname,'/customer/home',
     'Chromium did not reach Customer home: observed '+new URL(page.url()).pathname+
     ', HTTP '+String(nav?.status()??'none')+
     ', middleware probe HTTP '+serverProbe.status+
     ' destination '+(probeDestination?new URL(probeDestination,local).pathname:'none')+
     ', home direct HTTP '+homeProbe.status+
     ' destination '+(homeDestination?new URL(homeDestination,local).pathname:'none')+
     ', home cookie clearing '+homeProbe.headers.getSetCookie().some(x=>x.includes('Max-Age=0'))+
     ', browser context home HTTP '+browserHomeStatus+
     ', navigation request cookies '+JSON.stringify(await Promise.all(requestReports))+
     ', navigation chain '+JSON.stringify(chain)+
     ', redacted server exception: '+
     logs.split('\n').filter(line=>/(?:Error:|TypeError:|ReferenceError:|permission denied|Failed to|MODULE_NOT_FOUND|ENOENT|Invalid URL|NEXT_REDIRECT|NEXT_HTTP_ERROR)/i.test(line))
      .slice(-6).map(line=>line
       .replace(/[A-Za-z0-9_-]{25,}\\.[A-Za-z0-9_-]{25,}\\.[A-Za-z0-9_-]{25,}/g,'[redacted.jwt]')
       .replace(/(?:eyJ|sb_)[A-Za-z0-9_-]{20,}/g,'[redacted.credential]')
       .slice(0,240)).join(' | ')+
     ', server log tail: '+
     logs.split('\n').slice(-10).map(line=>line
      .replace(/[A-Za-z0-9_-]{25,}\\.[A-Za-z0-9_-]{25,}\\.[A-Za-z0-9_-]{25,}/g,'[redacted.jwt]')
      .replace(/(?:eyJ|sb_)[A-Za-z0-9_-]{20,}/g,'[redacted.credential]')
      .slice(0,120)).join(' | '));
    const signout=await page.evaluate(async()=>{
     const response=await fetch('/api/customer/auth/session',{method:'DELETE'});
     return response.status;
    });
    assert.equal(signout,200,'Chromium browser logout route returned error');
    const remaining=await context.cookies(local);
    assert.equal(remaining.length,0,'Chromium retained customer cookies after logout');
    await page.goto('/customer/login',{waitUntil:'domcontentloaded',timeout:30000});
    assert.equal(new URL(page.url()).pathname,'/customer/login',
     'Logged-out Chromium browser did not return to public Customer login');
   }finally{await context.close()}
  }finally{await browser.close()}
  // Real supabase-js browser-style session storage, backed by a synthetic
  // in-memory localStorage adapter. This exercises the precise setSession
  // call used by Customer Login and Signup, not just a mocked implementation.
  const browserStorage=new Map();
  const sdk=createClient(base,anon,{auth:{
   persistSession:true,autoRefreshToken:false,detectSessionInUrl:false,
   storageKey:'vapt-customer-browser-session',
   storage:{
    getItem:key=>browserStorage.get(key)??null,
    setItem:(key,value)=>{browserStorage.set(key,value)},
    removeItem:key=>{browserStorage.delete(key)}
   }
  }});
  try {
   const sync=await sdk.auth.setSession({
    access_token:browserRotated.access_token,
    refresh_token:browserRotated.refresh_token
   });
   assert.ifError(sync.error);
   assert.equal(sync.data.user?.id,b.id,
    'Actual Supabase browser SDK synchronization changed customer identity');
   const saved=await sdk.auth.getSession();
   assert.ifError(saved.error);
   assert.equal(saved.data.session?.access_token,browserRotated.access_token);
   assert.equal(saved.data.session?.refresh_token,browserRotated.refresh_token);
   const sdkRefresh=await sdk.auth.refreshSession();
   assert.ifError(sdkRefresh.error);
   assert.equal(sdkRefresh.data.user?.id,b.id,
    'Actual Supabase SDK refresh changed customer identity');
   assert.ok(sdkRefresh.data.session?.refresh_token&&
     sdkRefresh.data.session.refresh_token!==browserRotated.refresh_token,
     'Actual Supabase SDK did not rotate its saved refresh credential');
   const storedAfter=await sdk.auth.getSession();
   assert.ifError(storedAfter.error);
   assert.equal(storedAfter.data.session?.refresh_token,sdkRefresh.data.session.refresh_token,
    'SDK storage retained an already rotated refresh credential');
   await sdk.auth.signOut({scope:'local'});
   assert.equal((await sdk.auth.getSession()).data.session,null,
    'SDK signout did not clear customer-owned session storage');
  }finally{
   try{await sdk.auth.signOut({scope:'local'})}catch{}
  }
  const del=await fetch(alias,{method:'DELETE',redirect:'manual',signal:AbortSignal.timeout(12000)});
  assert.equal(del.status,200,'Real Next route alias logout failed');
  assert.equal(del.headers.getSetCookie().length,3,'Alias logout did not clear three cookies');
  for(const cookie of del.headers.getSetCookie())assert.match(cookie,/Max-Age=0/i);
  console.log('PASS: real Next.js middleware redirects verified customer and refreshes invalid access cookie without identity switch');
  console.log('PASS: actual Chromium Customer Web login-cookie persistence, protected redirect and logout cookie clearing');
  console.log('PASS: real supabase-js browser-style setSession, saved rotated token, refreshSession, and local signOut preserve customer identity');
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
