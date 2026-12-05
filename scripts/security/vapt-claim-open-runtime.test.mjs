import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../../apps/web-portal/app/claim-documents/[id]/open/route.ts',import.meta.url),'utf8');
// Compile ONLY this checked-in handler's exact TypeScript annotations into a plain JS
// function for isolated dependency mocking. Unexpected syntax => fail closed.
const start=source.indexOf('export async function GET(');
assert.ok(start>=0,'GET handler missing');
let handler=source.slice(start)
  .replace('export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> })',
    'async function GET(_request, { params })')
  .replace('.maybeSingle<ClaimDocumentStorageRow>()','.maybeSingle()')
  .replace('.maybeSingle<{ id: string; customer_id: string }>()','.maybeSingle()');
assert.doesNotMatch(handler,/\bexport\b|maybeSingle<|_request: Request|params }: \{/);
const makeHandler=new Function('NextResponse','getServerAccessToken','getAuthenticatedProfile',
 'createSupabaseAdminClient','hasEffectiveCapability','canAccessCustomer',
 'canOpenClaimWorkflowResource', 'const FRESH_SIGNED_URL_SECONDS=600;\n'+handler+'\nreturn GET;');

function setup(overrides={}){
 const counters={document:0,parent:0,sign:0,capability:0,customer:0,partner:0};
 const state={
  profile:{id:'staff-a',role:'manager'},
  document:{id:'doc-a',claim_id:'claim-a',customer_id:'customer-a',
    storage_bucket:'claim-documents',storage_path:'customer-a/claim-a/document.pdf'},
  parent:{id:'claim-a',customer_id:'customer-a'},
  capability:true,customerAccess:true,partnerScope:false,
  ...overrides
 };
 const api={
  json:(value,{status})=>({status,body:value}),
  redirect:url=>({status:307,location:url})
 };
 const createQuery=(table)=>({
  select(){return this;},
  eq(){return this;},
  async maybeSingle(){
   if(table==='claim_documents'){counters.document++;return {data:state.document,error:null}}
   if(table==='claims'){counters.parent++;return {data:state.parent,error:null}}
   throw Error('unexpected table '+table);
  }
 });
 const admin={
  from:table=>createQuery(table),
  storage:{from:bucket=>{
   assert.equal(bucket,state.document.storage_bucket);
   return {createSignedUrl:async(path,seconds)=>{
    counters.sign++;
    assert.equal(path,state.document.storage_path);
    assert.equal(seconds,600);
    return {data:{signedUrl:'http://localhost/synthetic-signed-pdf'},error:null};
   }};
  }}
 };
 const GET=makeHandler(api,
  async()=> 'synthetic-token',
  async()=>({profile:state.profile}),
  ()=>admin,
  async()=>{counters.capability++;return state.capability},
  async(user,role,customer,permission)=>{
   counters.customer++;
   assert.equal(customer,state.parent.customer_id);
   assert.equal(permission,'view_claims');
   return state.customerAccess;
  },
  async claimId=>{counters.partner++;assert.equal(claimId,state.document.claim_id);return state.partnerScope}
 );
 return {counters,state,run:()=>GET(new Request('http://localhost/claim-documents/doc-a/open'),
  {params:Promise.resolve({id:'doc-a'})})};
}
async function denied(config,expected=404){
 const ctx=setup(config);
 const result=await ctx.run();
 assert.equal(result.status,expected);
 assert.equal(ctx.counters.sign,0,'admin signed URL was issued to unauthorized caller');
 return ctx;
}
test('anonymous caller rejected before any privileged database lookup',async()=>{
 const ctx=await denied({profile:null},403);
 assert.equal(ctx.counters.document,0);
 assert.equal(ctx.counters.parent,0);
});
test('missing document rejected before signer',async()=>{
 const ctx=await denied({document:null});
 assert.equal(ctx.counters.parent,0);
});
test('orphan parent claim rejected before signer',()=>denied({parent:null}));
test('mismatched document/parent customer rejected before signer',()=>denied({
 parent:{id:'claim-a',customer_id:'other-customer'}}));
test('employee without view_claims capability rejected before signer',()=>denied({capability:false}));
test('employee outside customer scope rejected before signer',()=>denied({customerAccess:false}));
test('partner without scoped claim access rejected before signer',()=>denied({
 profile:{id:'partner-a',role:'intermediary'},capability:false,partnerScope:false
}));
test('unknown storage bucket cannot be signed by authorized staff',()=>denied({
 document:{id:'doc-a',claim_id:'claim-a',customer_id:'customer-a',
  storage_bucket:'unrelated-private-bucket',storage_path:'private.pdf'}
}));
test('missing storage path cannot be signed by authorized staff',()=>denied({
 document:{id:'doc-a',claim_id:'claim-a',customer_id:'customer-a',
  storage_bucket:'claim-documents',storage_path:''}
}));
test('authorized employee can issue 600-second signed claim URL',async()=>{
 const ctx=setup();
 const result=await ctx.run();
 assert.equal(result.status,307);
 assert.equal(ctx.counters.sign,1);
 assert.equal(ctx.counters.partner,0);
});
test('authorized intermediary can issue signed claim URL only after claim scope',async()=>{
 const ctx=setup({profile:{id:'partner-a',role:'intermediary'},capability:false,partnerScope:true});
 const result=await ctx.run();
 assert.equal(result.status,307);
 assert.equal(ctx.counters.sign,1);
 assert.equal(ctx.counters.partner,1);
});
test('legacy claim documents in known policy/customer buckets remain accessible to authorized employees',async()=>{
 for(const bucket of ['policy-documents','customer-documents']){
  const ctx=setup({document:{id:'doc-a',claim_id:'claim-a',customer_id:'customer-a',
   storage_bucket:bucket,storage_path:'legacy/sample.pdf'}});
  const result=await ctx.run();
  assert.equal(result.status,307);
  assert.equal(ctx.counters.sign,1);
 }
});
