#!/usr/bin/env node
/**
 * Offline, READ-ONLY integrity check for privately recovered migration statements.
 * Does not read databases, run SQL, write SQL, or authorize execution.
 */
import {readFile,readdir,lstat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {basename,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const SHA=/^[a-f0-9]{64}$/;
const VERSION=/^[0-9]{14}$/;
const NAME=/^[a-z0-9_]+$/;
export function auditRecoveredSources(manifest,sources) {
 if(!manifest||manifest.environment!=='disposable-ci-only'||
   manifest.purpose!=='source-integrity-audit-only'||
   manifest.executionAuthorized!==false||manifest.hashAlgorithm!=='sha256'||
   !Array.isArray(manifest.entries)||manifest.entries.length===0||
   !(sources instanceof Map)) throw Error('Invalid audit-only manifest or source map');
 const expected=new Set(),results=[];
 for(const entry of manifest.entries){
   if(!VERSION.test(entry.version||'')||!NAME.test(entry.name||'')||
      !SHA.test(entry.sha256||'')||entry.reviewedForExecution!==false)
      throw Error('Unreviewed or malformed source identity');
   const filename=entry.version+'_'+entry.name+'.sql';
   if(expected.has(filename))throw Error('Repeated recovery identity');
   expected.add(filename);
   const bytes=sources.get(filename);
   if(!Buffer.isBuffer(bytes))throw Error('Missing recovered SQL: '+filename);
   if(!Buffer.from(bytes.toString('utf8'),'utf8').equals(bytes))
      throw Error('Non-UTF8 recovered SQL: '+filename);
   if(!bytes.length)throw Error('Empty recovered SQL: '+filename);
   if(createHash('sha256').update(bytes).digest('hex')!==entry.sha256)
      throw Error('Recovered statement checksum mismatch: '+filename);
   results.push({version:entry.version,name:entry.name,integrity:'verified',executionAuthorized:false});
 }
 const unexpected=[...sources.keys()].filter(x=>!expected.has(x));
 if(unexpected.length)throw Error('Unlisted source SQL present');
 return {sourceCount:results.length,integrityVerified:true,executionAuthorized:false,
   eligibleForReplay:false,results};
}
async function main(args){
 if(args.length!==2)throw Error('Usage: node audit-recovered-security-migrations.mjs MANIFEST.json PRIVATE_SQL_DIRECTORY');
 const manifest=JSON.parse(await readFile(resolve(args[0]),'utf8'));
 const dir=resolve(args[1]),filenames=await readdir(dir);
 const expected=new Set(manifest.entries.map(x=>x.version+'_'+x.name+'.sql'));
 if(filenames.some(x=>basename(x)!==x||!expected.has(x)) || filenames.length!==expected.size)
   throw Error('Missing, unlisted or unsafe source-directory entry');
 const sources=new Map(await Promise.all(filenames.map(async x=>{
   const file=join(dir,x), stat=await lstat(file);
   if(!stat.isFile() || stat.isSymbolicLink()) throw Error('Source must be regular file, not link: '+x);
   return [x,await readFile(file)];
 })));
 const result=auditRecoveredSources(manifest,sources);
 console.log(JSON.stringify(result,null,2));
 console.warn('INTEGRITY VERIFIED ONLY. SQL EXECUTION NOT AUTHORIZED. STAGING PARITY STILL NO-GO.');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))
 main(process.argv.slice(2)).catch(e=>{console.error('RECOVERY SOURCE NO-GO:',e.message);process.exitCode=2;});
