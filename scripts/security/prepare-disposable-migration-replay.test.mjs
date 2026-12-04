import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {validateReplayManifest} from './prepare-disposable-migration-replay.mjs';

const hash = s=>createHash('sha256').update(s).digest('hex');
const first='202608210001_initial.sql', second='202608210001_training.sql';
const content=new Map([[first,Buffer.from('select 1;')],[second,Buffer.from('select 2;')]]);
const base=()=>({environment:'disposable-ci-only',overrides:[{
  file:second,sha256:hash('select 2;'),testVersion:'202608210002',reviewed:true
}],omissions:[],blockOmissions:[]});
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
  assert.throws(()=>validateReplayManifest([first,second],{environment:'disposable-ci-only',overrides:[],omissions:[],blockOmissions:[]},content),/collision/);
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

test('only the two explicitly reviewed data-repair segments may be removed',()=>{
  const file='20261203091000_ai_parsed_policy_number_duplicate_routing.sql';
  const sql='select 1;\ndo $incident$ check duplicate_pair_incident_preflight_failed; $incident$;\nselect 2;';
  const bytes=Buffer.from(sql);
  const segment='do $incident$ check duplicate_pair_incident_preflight_failed; $incident$;';
  const manifest={environment:'disposable-ci-only',overrides:[],omissions:[],
    blockOmissions:[{file,sha256:hash(sql),blockSha256:hash(segment),
      reviewed:true,category:'production-data-repair',reason:'Requires exact production-only intake identifiers'}]};
  const result=validateReplayManifest([file],manifest,new Map([[file,bytes]]));
  assert.equal(result.files,1);
  assert.equal(result.blocks.get(file).includes('select 1;'),true);
  assert.equal(result.blocks.get(file).includes('select 2;'),true);
  assert.equal(result.blocks.get(file).includes('duplicate_pair_incident_preflight_failed'),false);
  manifest.blockOmissions[0].blockSha256='0'.repeat(64);
  assert.throws(()=>validateReplayManifest([file],manifest,new Map([[file,bytes]])),/Unsafe or changed/);
});
test('guard rejects an unrelated SQL migration block omission',()=>{
  const file='20261201000000_unrelated.sql';
  const sql=Buffer.from('select 1;');
  const manifest={environment:'disposable-ci-only',overrides:[],omissions:[],
    blockOmissions:[{file,sha256:hash(sql),blockSha256:hash(sql),reviewed:true,
      category:'production-data-repair',reason:'Only used for synthetic fixture testing'}]};
  assert.throws(()=>validateReplayManifest([file],manifest,new Map([[file,sql]])),/Unapproved/);
});
