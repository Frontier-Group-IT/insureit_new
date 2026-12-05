import test from 'node:test';
import assert from 'node:assert/strict';
import {compareIdentityInventories} from './compare-supabase-object-inventories.mjs';

const id=n=>n.toString(16).padStart(32,'0');
const baseline=[
  ['policy',id(1),id(11)],
  ['function',id(2),id(12)],
  ['bucket',id(3),id(13)],
  ['trigger',id(4),id(14)]
];
const lines=rows=>rows.map(r=>r.join('|')).join('\n')+'\n';

test('identical catalogs pass but do not assert authorization',()=>{
 const result=compareIdentityInventories(lines(baseline),lines([...baseline].reverse()));
 assert.equal(result.exactIdentityAndMetadataParity,true);
 assert.equal(result.authorizationTested,false);
});
test('production-only and isolated-only identities are both blockers',()=>{
 const extra=['policy',id(6),id(16)], different=['policy',id(7),id(17)];
 const result=compareIdentityInventories(lines([...baseline,extra]),lines([...baseline,different]));
 assert.equal(result.exactIdentityAndMetadataParity,false);
 assert.equal(result.categories.policy.productionOnly,1);
 assert.equal(result.categories.policy.isolatedOnly,1);
});
test('shared identity with different metadata is a blocker',()=>{
 const changed=baseline.map(r=>r[0]==='function'?[r[0],r[1],id(99)]:r);
 const result=compareIdentityInventories(lines(baseline),lines(changed));
 assert.equal(result.categories.function.changed,1);
 assert.equal(result.exactIdentityAndMetadataParity,false);
});
test('duplicate, missing component, malformed digest and wrong format fail closed',()=>{
 assert.throws(()=>compareIdentityInventories(lines([...baseline,baseline[0]]),lines(baseline)),/Duplicate/);
 assert.throws(()=>compareIdentityInventories(lines(baseline.slice(1)),lines(baseline)),/Missing/);
 assert.throws(()=>compareIdentityInventories(lines(baseline),lines([['policy','bad',id(1)],...baseline.slice(1)])),/Invalid/);
 assert.throws(()=>compareIdentityInventories(lines(baseline),lines([['policy',id(1),id(2),'extra'],...baseline.slice(1)])),/Invalid/);
});
