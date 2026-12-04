import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {validateReplayManifest} from './prepare-disposable-migration-replay.mjs';

const hash = s=>createHash('sha256').update(s).digest('hex');
const first='202608210001_initial.sql', second='202608210001_training.sql';
const content=new Map([[first,Buffer.from('select 1;')],[second,Buffer.from('select 2;')]]);
const base=()=>({environment:'disposable-ci-only',overrides:[{
  file:second,sha256:hash('select 2;'),testVersion:'202608210002',reviewed:true
}],omissions:[]});
test('pins byte-identical temporary copy and resolves duplicate versions',()=>{
  const result=validateReplayManifest([first,second],base(),content);
  assert.equal(result.files,2);
  assert.deepEqual(result.map,[[second,'202608210002_training.sql']]);
});
test('missing checksum or edited source fails closed',()=>{
  const manifest=base();manifest.overrides[0].sha256='0'.repeat(64);
  assert.throws(()=>validateReplayManifest([first,second],manifest,content),/SHA-256/);
  delete manifest.overrides[0].sha256;
  assert.throws(()=>validateReplayManifest([first,second],manifest,content),/SHA-256/);
});
test('unresolved version collision fails closed',()=>{
  assert.throws(()=>validateReplayManifest([first,second],{environment:'disposable-ci-only',overrides:[],omissions:[]},content),/collision/);
});
test('omissions require exact hash, review and production repair justification',()=>{
  const m=base();m.overrides=[];m.omissions=[{file:second,sha256:hash('select 2;'),reviewed:true,category:'production-data-repair',reason:'Requires an existing production customer row'}];
  assert.equal(validateReplayManifest([first,second],m,content).files,1);
  m.omissions[0].reviewed=false;
  assert.throws(()=>validateReplayManifest([first,second],m,content),/Unapproved omission/);
});
test('no outside files, repeated sources, or ambiguous target filenames',()=>{
  const m=base();m.overrides[0].file='../escape.sql';
  assert.throws(()=>validateReplayManifest([first,second],m,content),/unsafe/);
  m.overrides[0].file=second;m.overrides.push({...m.overrides[0]});
  assert.throws(()=>validateReplayManifest([first,second],m,content),/repeated/);
});
test('manifest must explicitly restrict use to disposable CI',()=>{
  const m=base();m.environment='production';
  assert.throws(()=>validateReplayManifest([first,second],m,content),/disposable-only/);
});
