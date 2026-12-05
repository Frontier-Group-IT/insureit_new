// Disposable runner: execute the committed customer session handler using real
// local GoTrue /auth/v1/user, /auth/v1/token and PostgREST profiles responses.
// No Next.js runtime or supabase-js transport: this is a live HTTP adapter test,
// not a production browser or a real Next.js deployment.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

function compileHandler(){
 const base=new URL('../../apps/web-portal/',import.meta.url);
 const source=readFileSync(new URL('app/api/customer/auth/session/route.ts',base),'utf8');
 const alias=readFileSync(new URL('app/customer/auth/session/route.ts',base),'utf8');
 assert.equal(source,alias,'Customer session route aliases diverged');
 const start=source.indexOf('async function verifyCustomerSession(');
 assert.ok(start>=0,'Customer session verifier missing');
 let body=source.slice(start);
 const edits=[
  ['async function verifyCustomerSession(accessToken: string)','async function verifyCustomerSession(accessToken)'],
  ['async function rotateCustomerRefreshToken(refreshToken: string, expectedUserId: string)','async function rotateCustomerRefreshToken(refreshToken, expectedUserId)'],
  ['export async function POST(request: Request)','async function POST(request)'],
  ['export async function DELETE()','async function DELETE()'],
  ['  let body: { access_token?: string; refresh_token?: string; expires_in?: number };','  let body;'],
  ['(await request.json()) as typeof body','(await request.json())'],
  ['.maybeSingle<CustomerSessionProfile>()','.maybeSingle()']
 ];
 for(const [before,after] of edits){assert.ok(body.includes(before),'Route source changed: '+before);body=body.replace(before,after)}
 body=body.replaceAll(' as const','');
 assert.doesNotMatch(body,/\bexport\b|as const|as number|as typeof|maybeSingle<|request: Request|accessToken: string|refreshToken: string|let body:/);
 return new Function('NextResponse','createSupabaseWithAccessToken',
  'customerAccessTokenCookie','customerRefreshTokenCookie','customerSessionRoleCookie',
  'cookieOptions','console',body+'\nreturn {POST,DELETE};');
}

export async function verifyRealCustomerSessionPairing(base,anon,accounts,localSql){
 const compile=compileHandler();
 const refreshHistory=[];
 async function json(url,options={}){
  const r=await fetch(url,{...options,redirect:'manual',signal:AbortSignal.timeout(16000)});
  const text=await r.text();
  let data=null;try{data=JSON.parse(text)}catch{}
  return {ok:r.ok,status:r.status,data};
 }
 async function verifiedUser(token){
  const response=await json(base+'/auth/v1/user',{headers:{apikey:anon,Authorization:'Bearer '+token}});
  return response.ok&&response.data?.id?{user:response.data,error:null}:{user:null,error:{status:response.status}};
 }
 function client(accessToken){
  return {
   auth:{
    async getUser(token){const result=await verifiedUser(token||accessToken);return {data:{user:result.user},error:result.error}},
    async refreshSession({refresh_token}){
     const r=await json(base+'/auth/v1/token?grant_type=refresh_token',{
      method:'POST',headers:{apikey:anon,'Content-Type':'application/json'},
      body:JSON.stringify({refresh_token})
     });
     if(!r.ok||!r.data?.access_token||!r.data?.refresh_token)
      return {data:{user:null,session:null},error:{status:r.status}};
     const user=await verifiedUser(r.data.access_token);
     if(!user.user)throw Error('Rotated JWT not verified by real local GoTrue endpoint');
     refreshHistory.push({previous:refresh_token,next:r.data.refresh_token,access:r.data.access_token,userId:user.user.id});
     return {data:{user:user.user,session:r.data},error:null};
    }
   },
   from(table){
    assert.equal(table,'profiles');
    return {
     select(columns){assert.equal(columns,'role, is_active');return this},
     eq(field,id){assert.equal(field,'id');this.id=id;return this},
     async maybeSingle(){
      const url=new URL(base+'/rest/v1/profiles');
      url.searchParams.set('select','role,is_active');
      url.searchParams.set('id','eq.'+this.id);
      const result=await json(url,{headers:{apikey:anon,Authorization:'Bearer '+accessToken}});
      return {data:result.ok&&Array.isArray(result.data)?result.data[0]??null:null,error:result.ok?null:{status:result.status}};
     }
    };
   }
  };
 }
 const names=['customer-access','customer-refresh','customer-role'];
 function routeFixture(){
  const writes=[];
  const responseFactory={
   json(body,{status=200,headers={}}={}) {
    return {status,body,headers,writes,
     cookies:{set(name,value,options){writes.push({name,value,options})}}};
   }
  };
  const route=compile(responseFactory,client,...names,
   {httpOnly:true,sameSite:'lax',secure:true,path:'/'},{error(){}});
  return {route,writes};
 }
 async function attempt(access,refresh){
  const f=routeFixture();
  const response=await f.route.POST({json:async()=>({access_token:access,refresh_token:refresh,expires_in:1200})});
  return response;
 }
 const [a,b]=accounts;
 assert.ok(a.rotatedRefresh&&b.rotatedRefresh,'Rotated disposable customer sessions required');
 // Ensure both real Auth JWTs can independently read their own active
 // customer profiles. A 401 from this precheck is not a refresh-pair denial.
 for(const account of [a,b]){
  const url=new URL(base+'/rest/v1/profiles');
  url.searchParams.set('select','role,is_active');
  url.searchParams.set('id','eq.'+account.id);
  const r=await json(url,{headers:{apikey:anon,Authorization:'Bearer '+account.rotatedJwt}});
  assert.ok(r.ok&&Array.isArray(r.data)&&r.data.length===1&&
   r.data[0]?.role==='customer'&&r.data[0]?.is_active===true,
   'INTEGRATION PRECONDITION: synthetic customer '+account.letter+
   ' profile not accessible via local PostgREST, HTTP '+r.status+
   ' visible rows '+(Array.isArray(r.data)?r.data.length:'non-array')+
   ' postgres code '+String(r.data?.code??'none')+
   ' error '+String(r.data?.message??'none').slice(0,180));
 }
 // Even though the login handler only asks for the active user's profile,
 // verify that the same real JWT cannot enumerate another customer's
 // authenticated profile row in the disposable PostgREST API.
 for(const account of [a,b])for(const target of [a,b]){
  const url=new URL(base+'/rest/v1/profiles');
  url.searchParams.set('select','id');
  url.searchParams.set('id','eq.'+target.id);
  const r=await json(url,{headers:{apikey:anon,Authorization:'Bearer '+account.rotatedJwt}});
  if(account===target){
   assert.ok(r.ok&&Array.isArray(r.data)&&r.data.length===1&&r.data[0]?.id===account.id,
    'Own customer profile id must be visible to real local Auth JWT');
  }else{
   assert.ok(!r.ok||(Array.isArray(r.data)&&r.data.length===0),
    'SECURITY FAILURE: cross-customer profile row visible to unrelated local JWT');
  }
 }
 // Bad JSON and incomplete credentials must fail before real GoTrue token
 // rotation is called, including when a valid refresh token is available.
 const preflightCount=refreshHistory.length;
 const malformedFixture=routeFixture();
 const malformed=await malformedFixture.route.POST({json:async()=>{throw new SyntaxError('synthetic invalid json')}});
 assert.equal(malformed.status,400,'Malformed request JSON must be rejected');
 assert.equal(malformed.writes.length,0,'Malformed JSON wrote customer cookies');
 const missingFixture=routeFixture();
 const missing=await missingFixture.route.POST({json:async()=>({access_token:a.rotatedJwt})});
 assert.equal(missing.status,400,'Missing refresh credential must be rejected');
 assert.equal(missing.writes.length,0,'Incomplete token pair wrote cookies');
 assert.equal(refreshHistory.length,preflightCount,
  'Invalid bootstrap payload consumed a real refresh credential');
 const invalid=await attempt(a.rotatedJwt,'vapt-invalid-refresh-'+a.customer);
 assert.equal(invalid.status,401,'Invalid refresh must fail');
 assert.equal(invalid.writes.length,0,'Invalid refresh wrote cookies');
 const mismatch=await attempt(a.rotatedJwt,b.rotatedRefresh);
 assert.equal(mismatch.status,401,'A access / B refresh pair must fail');
 assert.equal(mismatch.writes.length,0,'Cross-customer refresh wrote cookies');
 const bRotation=refreshHistory.find(x=>x.previous===b.rotatedRefresh);
 assert.equal(bRotation?.userId,b.id,'B refresh was not verified: refresh calls='+refreshHistory.length+', mismatch response code='+String(mismatch.body?.code??'none'));
 const ownA=await attempt(a.rotatedJwt,a.rotatedRefresh);
 assert.equal(ownA.status,200,'Valid A token pair must work');
 assert.equal(ownA.writes.length,3);
 assert.deepEqual(ownA.writes.map(x=>x.name),names);
 assert.equal(ownA.headers['Cache-Control'],'no-store');
 assert.equal((await verifiedUser(ownA.body.session.access_token)).user?.id,a.id);
 assert.equal(ownA.writes[0].value,ownA.body.session.access_token);
 assert.equal(ownA.writes[1].value,ownA.body.session.refresh_token);
 const ownB=await attempt(b.rotatedJwt,bRotation.next);
 assert.equal(ownB.status,200,'Valid B pair must work after B refresh rotation');
 assert.equal(ownB.writes.length,3);
 assert.equal((await verifiedUser(ownB.body.session.access_token)).user?.id,b.id);
 // A corrupted access token must be rejected before any valid refresh
 // credential is consumed. Then the original valid rotated pair must still
 // establish a session and stay on customer A, exercising a second rotation.
 const aPair=ownA.body.session;
 const segments=aPair.access_token.split('.');
 assert.equal(segments.length,3,'Expected signed disposable GoTrue access JWT');
 const forgedAccess=segments[0]+'.'+segments[1]+'.'+
  (segments[2][0]==='a'?'b':'a')+segments[2].slice(1);
 const beforeForgedRefresh=refreshHistory.length;
 const rejectedAccess=await attempt(forgedAccess,aPair.refresh_token);
 assert.equal(rejectedAccess.status,401,'Forged access with valid A refresh must be denied');
 assert.equal(rejectedAccess.writes.length,0,'Forged access wrote session cookies');
 assert.equal(refreshHistory.length,beforeForgedRefresh,
  'Invalid access must not trigger consumption/rotation of refresh credential');
 const secondA=await attempt(aPair.access_token,aPair.refresh_token);
 assert.equal(secondA.status,200,'Second valid A token rotation must succeed');
 assert.equal(secondA.writes.length,3);
 assert.equal((await verifiedUser(secondA.body.session.access_token)).user?.id,a.id,
  'Second refresh switched customer identity');
 assert.equal(secondA.writes[1].value,secondA.body.session.refresh_token);
 assert.notEqual(secondA.body.session.refresh_token,aPair.refresh_token,
  'Second refresh must persist a newly rotated credential');
 // Authorization is reevaluated at bootstrap. A valid signed access JWT
 // and refresh token must NOT let an inactive or newly demoted customer
 // create cookies. Keep the synthetic B credentials unconsumed across denials.
 assert.equal(typeof localSql,'function','Disposable SQL fixture callback required');
 const latestB=ownB.body.session;
 const refreshCountBeforeRoleDenial=refreshHistory.length;
 localSql("UPDATE public.profiles SET is_active=false WHERE id='"+b.id+"';");
 try {
  const inactive=await attempt(latestB.access_token,latestB.refresh_token);
  assert.equal(inactive.status,403,'Inactive customer B must not bootstrap session');
  assert.equal(inactive.writes.length,0,'Inactive customer B received cookies');
  assert.equal(refreshHistory.length,refreshCountBeforeRoleDenial,
   'Inactive customer must not consume a valid refresh token');
 } finally {
  localSql("UPDATE public.profiles SET is_active=true WHERE id='"+b.id+"';");
 }
 localSql("UPDATE public.profiles SET role='manager' WHERE id='"+b.id+"';");
 try {
  const demoted=await attempt(latestB.access_token,latestB.refresh_token);
  assert.equal(demoted.status,403,'Noncustomer B must not bootstrap Customer Web session');
  assert.equal(demoted.writes.length,0,'Noncustomer B received customer session cookies');
  assert.equal(refreshHistory.length,refreshCountBeforeRoleDenial,
   'Noncustomer role denial must not consume refresh token');
 } finally {
  localSql("UPDATE public.profiles SET role='customer' WHERE id='"+b.id+"';");
 }
 const restoredB=await attempt(latestB.access_token,latestB.refresh_token);
 assert.equal(restoredB.status,200,'Restored active customer B session must succeed');
 assert.equal(restoredB.writes.length,3);
 assert.equal((await verifiedUser(restoredB.body.session.access_token)).user?.id,b.id);
 // Reverse mismatch must fail as well: B access / A refresh is not the
 // same identity even though both component credentials remain valid.
 const reverseBefore=refreshHistory.length;
 const reverse=await attempt(restoredB.body.session.access_token,secondA.body.session.refresh_token);
 assert.equal(reverse.status,401,'B access / A refresh pair must fail');
 assert.equal(reverse.writes.length,0,'Reverse cross-customer token pair wrote cookies');
 const aCrossRefresh=refreshHistory.slice(reverseBefore);
 assert.equal(aCrossRefresh.length,1,'Reverse mismatch did not validate the A refresh with Auth');
 assert.equal(aCrossRefresh[0].userId,a.id,'Reverse mismatch did not resolve refresh to A');
 for(const [subject,session] of [[a,secondA.body.session],[b,restoredB.body.session]]){
  assert.equal((await verifiedUser(session.access_token)).user?.id,subject.id,
   'Cross-pair test unexpectedly changed a user access JWT subject');
 }
 // Successful response cookies are scoped, HttpOnly and secure; the refresh
 // cookie must not inherit the access cookie's short expiry.
 for(const [index,cookie] of ownA.writes.entries()){
  assert.equal(cookie.options.httpOnly,true,'Customer session cookie must be HttpOnly');
  assert.equal(cookie.options.secure,true,'Production session cookie must be Secure');
  assert.equal(cookie.options.sameSite,'lax','Unexpected session cookie SameSite policy');
  assert.equal(cookie.options.path,'/','Unexpected customer session cookie path');
  assert.ok(cookie.options.maxAge>0,'Customer session cookie requires positive lifespan');
  if(index===1)assert.equal(cookie.options.maxAge,60*60*24*30,
   'Rotated refresh cookie should retain the configured 30-day lifetime');
 }
 // The committed route also supports logout; no Auth call should be needed to
 // clear the three customer-scoped cookie values.
 const deletion=routeFixture();
 const deleted=await deletion.route.DELETE();
 assert.equal(deleted.status,200);
 assert.deepEqual(deleted.writes.map(x=>x.name),names);
 for(const cookie of deleted.writes){
  assert.equal(cookie.value,'','Logout must clear cookie value');
  assert.equal(cookie.options.maxAge,0,'Logout cookie must expire immediately');
 }
 console.log('PASS: customer profile PostgREST own-row visibility and cross-customer denial under real local JWTs');
 console.log('PASS: two consecutive A refresh rotations preserve identity; forged access cannot consume valid refresh');
 console.log('PASS: inactive and noncustomer profile changes deny session cookies without consuming refresh, restored customer succeeds');
 console.log('PASS: malformed/missing payloads cause zero cookie writes or refresh rotations; reverse B/A mismatch rejected');
 console.log('PASS: rotated session cookies retain HttpOnly, Secure, SameSite and expiry attributes');
 console.log('PASS: Customer Web DELETE clears three isolated cookie values');
 console.log('PASS: actual customer session handler body + real local Auth HTTP verifies A/A and B/B, rejects A/B and invalid refresh without cookies');
 console.log('BOUNDARY: HTTP adapter for supabase-js/NextResponse; NOT real browser or deployed Next.js route');
 return {a:{access_token:aCrossRefresh[0].access,refresh_token:aCrossRefresh[0].next},b:restoredB.body.session};
}
