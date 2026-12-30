#!/usr/bin/env node
/**
 * Fail-closed comparison of read-only, hashed object identities.
 * Inputs stay private. Do not print identities or definitions in CI.
 */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const COMPONENTS=new Set(['policy','function','bucket','trigger']);
const HASH=/^[0-9a-f]{32}$/;

export function compareIdentityInventories(production, isolated) {
  function parse(input) {
    if (typeof input !== 'string') throw new Error('Inventory input must be text');
    const map=new Map();
    for(const line of input.split(/\r?\n/)) {
      if(!line.trim()) continue;
      const fields=line.split('|');
      if(fields.length!==3 || !COMPONENTS.has(fields[0]) || !HASH.test(fields[1]) || !HASH.test(fields[2]))
        throw new Error('Invalid inventory row');
      const key=fields[0]+'|'+fields[1];
      if(map.has(key)) throw new Error('Duplicate object identity');
      map.set(key,fields[2]);
    }
    for(const c of COMPONENTS)
      if (![...map.keys()].some(k=>k.startsWith(c+'|'))) throw new Error('Missing inventory component');
    return map;
  }
  const prod=parse(production), test=parse(isolated), out={};
  for(const component of COMPONENTS) {
    const prefix=component+'|';
    const p=[...prod.keys()].filter(k=>k.startsWith(prefix));
    const t=[...test.keys()].filter(k=>k.startsWith(prefix));
    out[component]={
      production:p.length,
      isolated:t.length,
      productionOnly:p.filter(k=>!test.has(k)).length,
      isolatedOnly:t.filter(k=>!prod.has(k)).length,
      changed:p.filter(k=>test.has(k)&&test.get(k)!==prod.get(k)).length
    };
  }
  const parity=Object.values(out).every(x=>x.productionOnly===0 && x.isolatedOnly===0 && x.changed===0);
  return {exactIdentityAndMetadataParity:parity, authorizationTested:false, categories:out};
}

async function main(args) {
  if(args.length!==2) throw new Error('Usage: compare-supabase-object-inventories.mjs PRIVATE_PRODUCTION.psv PRIVATE_ISOLATED.psv');
  const [p,t]=await Promise.all(args.map(x=>readFile(resolve(x),'utf8')));
  const result=compareIdentityInventories(p,t);
  console.log(JSON.stringify(result,null,2));
  if(!result.exactIdentityAndMetadataParity){
    console.error('STAGING PARITY NO-GO: catalog identities or metadata differ. Authorization not tested.');
    process.exitCode=2;
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  main(process.argv.slice(2)).catch(e=>{console.error('STAGING PARITY NO-GO:',e.message);process.exitCode=2;});
}
