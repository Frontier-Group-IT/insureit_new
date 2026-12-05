import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../../apps/web-portal/app/customer/claim-documents/[id]/open/route.ts',import.meta.url),'utf8');
const index=source.indexOf('export async function GET(');
assert.ok(index>=0,'Customer document GET handler missing');
const handler=source.slice(index).replace(
 'export async function GET(request:Request,{params}:{params:Promise<{id:string}>})',
 'async function GET(request,{params})');
assert.ok(handler.startsWith('async function GET('),'Customer GET signature changed; update test deliberately');
assert.doesNotMatch(handler,/\bexport\b|Promise<|request:Request/);
const create=new Function('NextResponse','resolveCustomerWebScope','loadCustomerClaimDetail',
 'createCustomerServerSupabaseClient',handler+'\nreturn GET;');

function fixture(overrides={}){
 const state={account:{id:'customer-a'},claim:{id:'claim-a'},
  document:{id:'doc-a',claim_id:'claim-a',customer_id:'customer-a',
   storage_bucket:'claim-documents',storage_path:'customer-a/claim-a/doc.pdf'},
  scopeError:false,claimError:false,selectError:false,signError:false,...overrides};
 const calls={account:0,claim:0,db:0,select:0,sign:0,filters:[]};
 const reply={json:(body,{status})=>({status,body}),redirect:url=>({status:307,url})};
 const db={
  from(table){
   assert.equal(table,'claim_documents');
   return {
    select(){return this},
    eq(column,value){calls.filters.push([column,value]);return this},
    async maybeSingle(){calls.select++;return {data:state.document,error:state.selectError?{message:'query denied'}:null}}
   };
  },
  storage:{from(bucket){
   assert.equal(bucket,state.document?.storage_bucket);
   return {async createSignedUrl(path,ttl){
    calls.sign++;
    assert.equal(path,state.document.storage_path);
    assert.equal(ttl,60);
    return state.signError?{data:null,error:{message:'forbidden'}}:{data:{signedUrl:'http://localhost/syn-url'},error:null};
   }}
  }}
 };
 const GET=create(reply,
  async accountId=>{calls.account++;if(state.scopeError)throw Error('scope denied');assert.equal(accountId,'customer-a');return {account:state.account}},
  async(accountId,claimId)=>{calls.claim++;if(state.claimError)throw Error('claim denied');assert.equal(accountId,'customer-a');assert.equal(claimId,'claim-a');return {claim:state.claim}},
  async()=>{calls.db++;return db}
 );
 const run=(query='?account=customer-a&claim=claim-a')=>GET(
  new Request('http://localhost/customer/claim-documents/doc-a/open'+query),
  {params:Promise.resolve({id:'doc-a'})});
 return {state,calls,run};
}

test('customer request without claim cannot access DB or sign',async()=>{
 const x=fixture();const r=await x.run('?account=customer-a');
 assert.equal(r.status,404);assert.equal(x.calls.db,0);assert.equal(x.calls.sign,0);
});
test('customer account scope failure cannot access DB or sign',async()=>{
 const x=fixture({scopeError:true});const r=await x.run();
 assert.equal(r.status,404);assert.equal(x.calls.db,0);assert.equal(x.calls.sign,0);
});
test('claim scope denial prevents document query and signing',async()=>{
 const x=fixture({claimError:true});const r=await x.run();
 assert.equal(r.status,404);assert.equal(x.calls.db,0);assert.equal(x.calls.sign,0);
});
test('missing document prevents signing',async()=>{
 const x=fixture({document:null});const r=await x.run();
 assert.equal(r.status,404);assert.equal(x.calls.sign,0);
});
test('storage path missing prevents signing',async()=>{
 const x=fixture({document:{storage_bucket:'claim-documents',storage_path:''}});
 const r=await x.run();assert.equal(r.status,404);assert.equal(x.calls.sign,0);
});
test('customer document lookup returning a different document ID never signs',async()=>{
 const x=fixture({document:{id:'doc-b',claim_id:'claim-a',customer_id:'customer-a',storage_bucket:'claim-documents',storage_path:'other.pdf'}});
 const r=await x.run();assert.equal(r.status,404);assert.equal(x.calls.sign,0);
});
test('customer document lookup returning a different parent claim never signs',async()=>{
 const x=fixture({document:{id:'doc-a',claim_id:'claim-b',customer_id:'customer-a',storage_bucket:'claim-documents',storage_path:'other.pdf'}});
 const r=await x.run();assert.equal(r.status,404);assert.equal(x.calls.sign,0);
});
test('customer document lookup returning another customer never signs',async()=>{
 const x=fixture({document:{id:'doc-a',claim_id:'claim-a',customer_id:'customer-b',storage_bucket:'claim-documents',storage_path:'other.pdf'}});
 const r=await x.run();assert.equal(r.status,404);assert.equal(x.calls.sign,0);
});
test('customer document cannot sign arbitrary Storage bucket',async()=>{
 const x=fixture({document:{id:'doc-a',claim_id:'claim-a',customer_id:'customer-a',storage_bucket:'unrelated-private',storage_path:'other.pdf'}});
 const r=await x.run();assert.equal(r.status,404);assert.equal(x.calls.sign,0);
});
test('database scoped lookup error prevents signing',async()=>{
 const x=fixture({selectError:true});const r=await x.run();
 assert.equal(r.status,404);assert.equal(x.calls.sign,0);
});
test('customer Storage signing error returns denial rather than redirect',async()=>{
 const x=fixture({signError:true});const r=await x.run();
 assert.equal(r.status,403);assert.equal(x.calls.sign,1);
});
test('valid scoped customer request applies exact document, claim and customer filters before signing',async()=>{
 const x=fixture();const r=await x.run();assert.equal(r.status,307);assert.equal(x.calls.sign,1);
 assert.deepEqual(x.calls.filters,[['id','doc-a'],['claim_id','claim-a'],['customer_id','customer-a']]);
 assert.equal(x.calls.account,1);assert.equal(x.calls.claim,1);assert.equal(x.calls.db,1);
});
