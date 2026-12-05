import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const base = new URL('../../apps/web-portal/', import.meta.url);
const api = readFileSync(new URL('app/api/customer/auth/session/route.ts', base), 'utf8');
const customer = readFileSync(new URL('app/customer/auth/session/route.ts', base), 'utf8');
assert.equal(api, customer, 'Customer session endpoint copies diverged: review both before releasing');

function handlers(source) {
  const start = source.indexOf('async function verifyCustomerSession(');
  assert.ok(start >= 0, 'Missing customer session verifier');
  let body = source.slice(start);
  body = body.replace('async function verifyCustomerSession(accessToken: string)', 'async function verifyCustomerSession(accessToken)');
  body = body.replace('export async function POST(request: Request)', 'async function POST(request)');
  body = body.replace('export async function DELETE()', 'async function DELETE()');
  body = body.replace('  let body: { access_token?: string; refresh_token?: string; expires_in?: number };', '  let body;');
  body = body.replace('(await request.json()) as typeof body', '(await request.json())');
  body = body.replace('"invalid_token" as const', '"invalid_token"');
  body = body.replace('"profile_lookup_failed" as const', '"profile_lookup_failed"');
  body = body.replace('"session_service_unavailable" as const', '"session_service_unavailable"');
  body = body.replace('.maybeSingle<CustomerSessionProfile>()', '.maybeSingle()');
  body = body.replace('body.expires_in as number', 'body.expires_in');
  assert.doesNotMatch(body, /\bexport\b|as const|as number|as typeof|maybeSingle<|request: Request|accessToken: string|let body:/,
    'Session route TypeScript changed: update runtime harness explicitly');
  return new Function(
    'NextResponse','createSupabaseWithAccessToken','customerAccessTokenCookie','customerRefreshTokenCookie',
    'customerSessionRoleCookie','cookieOptions','console',
    body + '\nreturn {POST,DELETE};'
  );
}
const make = handlers(api);
const cookies = {
 access: 'customer-access',
 refresh: 'customer-refresh',
 role: 'customer-role'
};
function fixture(config={}) {
 const state = {
   user: {id:'user-a'}, profile:{role:'customer',is_active:true},
   userError:null, profileError:null, throwAuth:false,...config
 };
 const calls = {getUser:0,lookups:0};
 const client = () => {
   if(state.throwAuth) throw Error('synthetic auth unavailable');
   return {
     auth:{async getUser(){calls.getUser++;return {data:{user:state.user},error:state.userError}}},
     from(table){
       assert.equal(table,'profiles');
       calls.lookups++;
       return {
         select(){return this;},
         eq(field,value){assert.equal(field,'id');assert.equal(value,state.user.id);return this;},
         async maybeSingle(){return {data:state.profile,error:state.profileError};}
       };
     }
   };
 };
 const response = (body,status=200) => ({
   status,body,
   written:[],
   cookies:{set(name,value,options){responseRef.written.push({name,value,options});}}
 });
 let responseRef;
 const nextResponse = {
   json(value,options){responseRef=response(value,options?.status??200);return responseRef;}
 };
 const route = make(nextResponse,client,cookies.access,cookies.refresh,cookies.role,
   {httpOnly:true,sameSite:'lax',secure:true,path:'/'},{error(){}});
 const run = async payload => route.POST({json:async()=>payload});
 return {run,route,calls};
}
const valid={access_token:'synthetic-access',refresh_token:'synthetic-refresh',expires_in:1200};
async function denies(config,status) {
 const x=fixture(config);
 const result=await x.run(valid);
 assert.equal(result.status,status);
 assert.equal(result.written.length,0,'Denied customer was issued authentication cookies');
 return x;
}
test('malformed JSON rejects before any cookies are set',async()=>{
 const x=fixture();
 const result=await x.route.POST({json:async()=>{throw Error('invalid JSON')}});
 assert.equal(result.status,400);assert.equal(result.written.length,0);
});
test('missing token rejects without cookies',async()=>{
 const x=fixture();const result=await x.run({access_token:'x'});
 assert.equal(result.status,400);assert.equal(result.written.length,0);
});
test('invalid authenticated user never receives cookies',()=>denies({user:null},401));
test('failed verified profile lookup never receives cookies',()=>denies({profile:null},401));
test('inactive account never receives cookies',()=>denies({profile:{role:'customer',is_active:false}},403));
test('noncustomer role never receives cookies',()=>denies({profile:{role:'manager',is_active:true}},403));
test('auth service failure returns 503 without cookies',()=>denies({throwAuth:true},503));
test('verified active customer receives isolated HttpOnly session cookies',async()=>{
 const x=fixture();const result=await x.run(valid);
 assert.equal(result.status,200);assert.equal(result.body.ok,true);
 assert.deepEqual(result.written.map(c=>c.name),[cookies.access,cookies.refresh,cookies.role]);
 assert.deepEqual(result.written.map(c=>c.value),['synthetic-access','synthetic-refresh','customer']);
 for(const c of result.written){assert.equal(c.options.httpOnly,true);assert.equal(c.options.secure,true);assert.equal(c.options.sameSite,'lax');}
 assert.equal(result.written[0].options.maxAge,1200);
 assert.equal(x.calls.getUser,1);assert.equal(x.calls.lookups,1);
});
test('DELETE clears customer cookie trio',async()=>{
 const x=fixture();const result=await x.route.DELETE();
 assert.equal(result.status,200);assert.equal(result.written.length,3);
 for(const c of result.written){assert.equal(c.value,'');assert.equal(c.options.maxAge,0);}
});
