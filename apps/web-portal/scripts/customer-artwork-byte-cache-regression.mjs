import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createArtworkByteCache } from '../lib/customer-artwork-byte-cache.ts';
let now = 100;
const cache = createArtworkByteCache(() => now);
let calls=0;
const bytes = new Uint8Array([1,2,3]).buffer;
const load = async () => { calls++; return bytes; };
const [a,b] = await Promise.all([cache.get('master/a.webp','fitted',load),cache.get('master/a.webp','fitted',load)]);
assert.equal(a,b); assert.equal(calls,1);
await cache.get('master/a.webp','fitted',load); assert.equal(calls,1);
await cache.get('master/a.webp','original',load); assert.equal(calls,2);
await cache.get('master/b.webp','fitted',load); assert.equal(calls,3);
now+=120001;
await cache.get('master/a.webp','fitted',load); assert.equal(calls,4);
let misses=0;
for(let i=0;i<2;i++) await cache.get('missing','fitted',async()=>{misses++;return null;});
assert.equal(misses,2);
await assert.rejects(cache.get('failure','fitted',async()=>{throw Error('failed');}));
await cache.get('failure','fitted',load);
for(let i=0;i<65;i++) await cache.get('eviction/'+i,'fitted',load);
const before=calls; await cache.get('eviction/0','fitted',load); assert.equal(calls,before+1);
for(const route of ['vehicle-image','vehicle-image-preview']){
 const source=readFileSync(new URL('../app/api/customer/'+route+'/route.ts',import.meta.url),'utf8');
 assert.ok(source.indexOf('get_accessible_customer_contexts') < source.indexOf('customerArtworkByteCache.get'));
 assert.ok(source.indexOf('if(!path)return missing()') < source.indexOf('customerArtworkByteCache.get'));
 assert.match(source,/private, no-store/);
 assert.match(source,/\.eq\("is_active",true\)/);
}
console.log('Artwork byte cache reuse, expiry, eviction and access ordering passed.');

const thumbnailRoute=readFileSync(new URL('../app/api/customer/vehicle-image/route.ts',import.meta.url),'utf8');
assert.match(thumbnailRoute,/thumb-384-v1/);
assert.match(thumbnailRoute,/width:384,height:384,fit:"inside",withoutEnlargement:true/);
assert.match(thumbnailRoute,/thumbnail.byteLength<output.byteLength/);
assert.match(thumbnailRoute,/params.get\("fit"\)==="hero"\?"fitted"/);
