import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {auditRecoveredSources} from './audit-recovered-security-migrations.mjs';

const filename='20261009123110_customer_firebase_scoped_document_reads_phase6_20261009.sql';
const sql=Buffer.from('-- synthetic fixture, NOT production SQL\nSELECT 1;\n');
const hash=createHash('sha256').update(sql).digest('hex');
const manifest=()=>({environment:'disposable-ci-only',
 purpose:'source-integrity-audit-only',executionAuthorized:false,hashAlgorithm:'sha256',
 entries:[{version:'20261009123110',name:'customer_firebase_scoped_document_reads_phase6_20261009',
 sha256:hash,classification:'fixture',reviewedForExecution:false}]});
const sources=()=>new Map([[filename,sql]]);

test('exact bytes verify without ever authorizing execution',()=>{
 const r=auditRecoveredSources(manifest(),sources());
 assert.equal(r.integrityVerified,true);
 assert.equal(r.executionAuthorized,false);
 assert.equal(r.eligibleForReplay,false);
 assert.equal(r.sourceCount,1);
});
test('tampered, missing or unlisted source SQL fails closed',()=>{
 const bad=sources();bad.set(filename,Buffer.from('-- modified\nSELECT 1;'));
 assert.throws(()=>auditRecoveredSources(manifest(),bad),/checksum mismatch/);
 assert.throws(()=>auditRecoveredSources(manifest(),new Map()),/Missing recovered SQL/);
 const extra=sources();extra.set('20261009123504_unapproved.sql',sql);
 assert.throws(()=>auditRecoveredSources(manifest(),extra),/Unlisted/);
});
test('review or execution flags cannot be elevated through the audit manifest',()=>{
 const m=manifest();m.executionAuthorized=true;
 assert.throws(()=>auditRecoveredSources(m,sources()),/Invalid audit-only/);
 const n=manifest();n.entries[0].reviewedForExecution=true;
 assert.throws(()=>auditRecoveredSources(n,sources()),/Unreviewed/);
});
test('duplicate identities and invalid hashes fail closed',()=>{
 const m=manifest();m.entries.push({...m.entries[0]});
 assert.throws(()=>auditRecoveredSources(m,sources()),/Repeated/);
 const n=manifest();n.entries[0].sha256='unsafe';
 assert.throws(()=>auditRecoveredSources(n,sources()),/Unreviewed/);
});
test('non-UTF8 binary SQL fails closed',()=>{
 assert.throws(()=>auditRecoveredSources(manifest(),new Map([[filename,Buffer.from([255,254])]])),/Non-UTF8/);
});
