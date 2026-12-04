#!/usr/bin/env node
/**
 * Construct a disposable migration directory from an explicitly reviewed manifest.
 * Never mutates source migrations, Supabase history, or any database.
 * Unlisted duplicates, missing hashes, extra exclusions and destination collisions fail closed.
 */
import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { basename, join, resolve, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const FILENAME = /^(\d{8,14})_[a-zA-Z0-9_]+\.sql$/;
const SHA = /^[a-f0-9]{64}$/;
const BLOCK_RULES = new Map([
  ['20261031123000_partner_branch_completed_policy_reconciliation.sql',
    {start:'BEGIN;\nDO $guard$', end:'-- Branch-only register and summary', marker:'INSERT INTO public.partner_branch_policy_links'}],
  ['20261203091000_ai_parsed_policy_number_duplicate_routing.sql',
    {start:'do $incident$', end:'$incident$;', marker:'duplicate_pair_incident_preflight_failed'}]
]);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const fail = msg => { throw new Error(msg); };

export function validateReplayManifest(filenames, manifest, contents) {
  if (!Array.isArray(filenames) || !manifest || manifest.environment !== 'disposable-ci-only' ||
      !Array.isArray(manifest.overrides) || !Array.isArray(manifest.omissions) ||
      !Array.isArray(manifest.blockOmissions)) fail('Invalid disposable-only manifest');
  const names = new Set(filenames);
  if (names.size !== filenames.length || filenames.some(n => !FILENAME.test(n))) fail('Invalid or repeated source filename');
  const adjustments = [...manifest.overrides.map(x => ({...x, kind:'override'})),
                       ...manifest.omissions.map(x => ({...x, kind:'omission'}))];
  const touched = new Set();
  const output = new Set();
  const mapped = [];
  for (const entry of adjustments) {
    const { file, sha256, kind } = entry;
    if (typeof file !== 'string' || basename(file) !== file || !names.has(file) || touched.has(file))
      fail('Missing, unsafe or repeated manifest source');
    touched.add(file);
    if (!SHA.test(sha256 || '') || !contents.has(file) || sha(contents.get(file)) !== sha256)
      fail('Missing or mismatched SHA-256: ' + file);
    if (kind === 'omission') {
      if (typeof entry.reason !== 'string' || entry.reason.length < 20 ||
          entry.reviewed !== true || entry.category !== 'production-data-repair')
        fail('Unapproved omission: ' + file);
      continue;
    }
    if (entry.reviewed !== true || !/^\d{8,14}$/.test(entry.testVersion || ''))
      fail('Unapproved or invalid test version: ' + file);
    const replacement = entry.testVersion + file.slice(file.indexOf('_'));
    if (replacement === file) fail('No-op override: ' + file);
    mapped.push([file, replacement]);
  }
  const blocks = new Map();
  for (const entry of manifest.blockOmissions) {
    const {file, sha256, blockSha256, reviewed, category, reason} = entry;
    const rule = BLOCK_RULES.get(file);
    if (!rule || !names.has(file) || touched.has(file) || reviewed !== true ||
        category !== 'production-data-repair' || typeof reason !== 'string' || reason.length < 20)
      fail('Unapproved data-block omission: ' + file);
    touched.add(file);
    if (!SHA.test(sha256 || '') || sha(contents.get(file)) !== sha256 || !SHA.test(blockSha256 || ''))
      fail('Unverified data-block file checksum: ' + file);
    const bytes = contents.get(file);
    const sql = bytes.toString('utf8');
    if (!Buffer.from(sql,'utf8').equals(bytes)) fail('Non-UTF8 migration: ' + file);
    const start = sql.indexOf(rule.start);
    const stop = start < 0 ? -1 : sql.indexOf(rule.end, start + rule.start.length);
    if (start < 0 || stop < 0 || sql.indexOf(rule.start,start+1) >= 0 || sql.indexOf(rule.end,stop+rule.end.length)>=0)
      fail('Ambiguous or missing production-repair anchors: ' + file);
    const blockEnd = rule.end === '$incident$;' ? stop + rule.end.length : stop;
    const segment=sql.slice(start,blockEnd);
    if (sha(Buffer.from(segment,'utf8')) !== blockSha256 || !segment.includes(rule.marker) ||
        /\b(?:CREATE|ALTER|DROP|GRANT|REVOKE)\s/i.test(segment))
      fail('Unsafe or changed data-repair segment: ' + file);
    const retained=sql.slice(0,start)+'-- DISPOSABLE CI ONLY: production incident repair block omitted.\n'+sql.slice(blockEnd);
    if (retained === sql || !retained.trim()) fail('Empty data-block patch: ' + file);
    blocks.set(file,retained);
  }
  const replacements = new Map(mapped);
  for (const file of filenames) {
    if (manifest.omissions.some(x=>x.file===file)) continue;
    const target = replacements.get(file) || file;
    if (output.has(target)) fail('Duplicate destination: ' + target);
    output.add(target);
  }
  const versions = new Set();
  for (const file of output) {
    const version = file.match(FILENAME)[1];
    if (versions.has(version)) fail('Unresolved migration version collision: ' + version);
    versions.add(version);
  }
  return { map: mapped, omissions: manifest.omissions.map(x=>x.file), blocks, files: output.size };
}

async function main(argv) {
  const [source, manifestPath, destination] = argv;
  if (!source || !manifestPath || !destination || argv.length !== 3)
    fail('Usage: node scripts/security/prepare-disposable-migration-replay.mjs SOURCE_DIR MANIFEST.json NEW_OUTPUT_DIR');
  const src=resolve(source), dst=resolve(destination);
  if (dst === src || dst.startsWith(src + sep) || src.startsWith(dst + sep)) fail('Source/output nesting prohibited');
  const names=(await readdir(src)).filter(n=>n.endsWith('.sql')).sort();
  const contents=new Map(await Promise.all(names.map(async n=>[n,await readFile(join(src,n))])));
  const manifest=JSON.parse(await readFile(resolve(manifestPath),'utf8'));
  const plan=validateReplayManifest(names,manifest,contents);
  await mkdir(dst,{recursive:false});
  const remap=new Map(plan.map), excluded=new Set(plan.omissions);
  for(const name of names) if(!excluded.has(name)) await writeFile(join(dst,remap.get(name)||name),plan.blocks.get(name) ?? contents.get(name),{flag:'wx'});
  const report={environment:'disposable-ci-only',inputFiles:names.length,outputFiles:plan.files,
    temporaryRenames:plan.map,omittedFiles:plan.omissions,partialRepairBlocksOmitted:[...plan.blocks.keys()]};
  await writeFile(join(dst,'REPLAY_ONLY_REPORT.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify(report,null,2));
}
if(process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main(process.argv.slice(2)).catch(e=>{console.error('DISPOSABLE REPLAY NO-GO:',e.message);process.exitCode=2;});
, end:'-- Branch-only register and summary', marker:'INSERT INTO public.partner_branch_policy_links'}],
  ['20261203091000_ai_parsed_policy_number_duplicate_routing.sql',
    {start:'do $incident
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const fail = msg => { throw new Error(msg); };

export function validateReplayManifest(filenames, manifest, contents) {
  if (!Array.isArray(filenames) || !manifest || manifest.environment !== 'disposable-ci-only' ||
      !Array.isArray(manifest.overrides) || !Array.isArray(manifest.omissions)) fail('Invalid disposable-only manifest');
  const names = new Set(filenames);
  if (names.size !== filenames.length || filenames.some(n => !FILENAME.test(n))) fail('Invalid or repeated source filename');
  const adjustments = [...manifest.overrides.map(x => ({...x, kind:'override'})),
                       ...manifest.omissions.map(x => ({...x, kind:'omission'}))];
  const touched = new Set();
  const output = new Set();
  const mapped = [];
  for (const entry of adjustments) {
    const { file, sha256, kind } = entry;
    if (typeof file !== 'string' || basename(file) !== file || !names.has(file) || touched.has(file))
      fail('Missing, unsafe or repeated manifest source');
    touched.add(file);
    if (!SHA.test(sha256 || '') || !contents.has(file) || sha(contents.get(file)) !== sha256)
      fail('Missing or mismatched SHA-256: ' + file);
    if (kind === 'omission') {
      if (typeof entry.reason !== 'string' || entry.reason.length < 20 ||
          entry.reviewed !== true || entry.category !== 'production-data-repair')
        fail('Unapproved omission: ' + file);
      continue;
    }
    if (entry.reviewed !== true || !/^\d{8,14}$/.test(entry.testVersion || ''))
      fail('Unapproved or invalid test version: ' + file);
    const replacement = entry.testVersion + file.slice(file.indexOf('_'));
    if (replacement === file) fail('No-op override: ' + file);
    mapped.push([file, replacement]);
  }
  const replacements = new Map(mapped);
  for (const file of filenames) {
    if (manifest.omissions.some(x=>x.file===file)) continue;
    const target = replacements.get(file) || file;
    if (output.has(target)) fail('Duplicate destination: ' + target);
    output.add(target);
  }
  const versions = new Set();
  for (const file of output) {
    const version = file.match(FILENAME)[1];
    if (versions.has(version)) fail('Unresolved migration version collision: ' + version);
    versions.add(version);
  }
  return { map: mapped, omissions: manifest.omissions.map(x=>x.file), files: output.size };
}

async function main(argv) {
  const [source, manifestPath, destination] = argv;
  if (!source || !manifestPath || !destination || argv.length !== 3)
    fail('Usage: node scripts/security/prepare-disposable-migration-replay.mjs SOURCE_DIR MANIFEST.json NEW_OUTPUT_DIR');
  const src=resolve(source), dst=resolve(destination);
  if (dst === src || dst.startsWith(src + '/') || src.startsWith(dst + '/')) fail('Source/output nesting prohibited');
  const names=(await readdir(src)).filter(n=>n.endsWith('.sql')).sort();
  const contents=new Map(await Promise.all(names.map(async n=>[n,await readFile(join(src,n))])));
  const manifest=JSON.parse(await readFile(resolve(manifestPath),'utf8'));
  const plan=validateReplayManifest(names,manifest,contents);
  await mkdir(dst,{recursive:false});
  const remap=new Map(plan.map), excluded=new Set(plan.omissions);
  for(const name of names) if(!excluded.has(name)) await writeFile(join(dst,remap.get(name)||name),contents.get(name),{flag:'wx'});
  const report={environment:'disposable-ci-only',inputFiles:names.length,outputFiles:plan.files,
    temporaryRenames:plan.map,omittedFiles:plan.omissions};
  await writeFile(join(dst,'REPLAY_ONLY_REPORT.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify(report,null,2));
}
if(process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main(process.argv.slice(2)).catch(e=>{console.error('DISPOSABLE REPLAY NO-GO:',e.message);process.exitCode=2;});
, end:'$incident$;', marker:'duplicate_pair_incident_preflight_failed'}]
]);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const fail = msg => { throw new Error(msg); };

export function validateReplayManifest(filenames, manifest, contents) {
  if (!Array.isArray(filenames) || !manifest || manifest.environment !== 'disposable-ci-only' ||
      !Array.isArray(manifest.overrides) || !Array.isArray(manifest.omissions)) fail('Invalid disposable-only manifest');
  const names = new Set(filenames);
  if (names.size !== filenames.length || filenames.some(n => !FILENAME.test(n))) fail('Invalid or repeated source filename');
  const adjustments = [...manifest.overrides.map(x => ({...x, kind:'override'})),
                       ...manifest.omissions.map(x => ({...x, kind:'omission'}))];
  const touched = new Set();
  const output = new Set();
  const mapped = [];
  for (const entry of adjustments) {
    const { file, sha256, kind } = entry;
    if (typeof file !== 'string' || basename(file) !== file || !names.has(file) || touched.has(file))
      fail('Missing, unsafe or repeated manifest source');
    touched.add(file);
    if (!SHA.test(sha256 || '') || !contents.has(file) || sha(contents.get(file)) !== sha256)
      fail('Missing or mismatched SHA-256: ' + file);
    if (kind === 'omission') {
      if (typeof entry.reason !== 'string' || entry.reason.length < 20 ||
          entry.reviewed !== true || entry.category !== 'production-data-repair')
        fail('Unapproved omission: ' + file);
      continue;
    }
    if (entry.reviewed !== true || !/^\d{8,14}$/.test(entry.testVersion || ''))
      fail('Unapproved or invalid test version: ' + file);
    const replacement = entry.testVersion + file.slice(file.indexOf('_'));
    if (replacement === file) fail('No-op override: ' + file);
    mapped.push([file, replacement]);
  }
  const replacements = new Map(mapped);
  for (const file of filenames) {
    if (manifest.omissions.some(x=>x.file===file)) continue;
    const target = replacements.get(file) || file;
    if (output.has(target)) fail('Duplicate destination: ' + target);
    output.add(target);
  }
  const versions = new Set();
  for (const file of output) {
    const version = file.match(FILENAME)[1];
    if (versions.has(version)) fail('Unresolved migration version collision: ' + version);
    versions.add(version);
  }
  return { map: mapped, omissions: manifest.omissions.map(x=>x.file), files: output.size };
}

async function main(argv) {
  const [source, manifestPath, destination] = argv;
  if (!source || !manifestPath || !destination || argv.length !== 3)
    fail('Usage: node scripts/security/prepare-disposable-migration-replay.mjs SOURCE_DIR MANIFEST.json NEW_OUTPUT_DIR');
  const src=resolve(source), dst=resolve(destination);
  if (dst === src || dst.startsWith(src + '/') || src.startsWith(dst + '/')) fail('Source/output nesting prohibited');
  const names=(await readdir(src)).filter(n=>n.endsWith('.sql')).sort();
  const contents=new Map(await Promise.all(names.map(async n=>[n,await readFile(join(src,n))])));
  const manifest=JSON.parse(await readFile(resolve(manifestPath),'utf8'));
  const plan=validateReplayManifest(names,manifest,contents);
  await mkdir(dst,{recursive:false});
  const remap=new Map(plan.map), excluded=new Set(plan.omissions);
  for(const name of names) if(!excluded.has(name)) await writeFile(join(dst,remap.get(name)||name),contents.get(name),{flag:'wx'});
  const report={environment:'disposable-ci-only',inputFiles:names.length,outputFiles:plan.files,
    temporaryRenames:plan.map,omittedFiles:plan.omissions};
  await writeFile(join(dst,'REPLAY_ONLY_REPORT.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify(report,null,2));
}
if(process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url))
  main(process.argv.slice(2)).catch(e=>{console.error('DISPOSABLE REPLAY NO-GO:',e.message);process.exitCode=2;});
