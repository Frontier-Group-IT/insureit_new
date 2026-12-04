#!/usr/bin/env node
/**
 * Read-only INSUREIT migration history reconciliation.
 *
 * Classifies exact matches, timestamp-only candidates, conflicting versions,
 * and migrations missing by logical name. Names are hints, NOT proof that
 * their DDL or data effects are equivalent; never auto-repair migration history.
 *
 * Production migration inventory is supplied privately as JSON. This script
 * has no network/database access and never changes SQL files.
 */
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const VERSIONED_FILE = /^(\d{8,14})_(.+)\.sql$/;
const VERSION = /^\d{8,14}$/;

function put(map, key, item) {
  const arr = map.get(key) ?? [];
  arr.push(item);
  map.set(key, arr);
}

export function classifyMigrations(filenames, remoteInput) {
  const remote = Array.isArray(remoteInput) ? remoteInput
    : remoteInput?.migrations ?? remoteInput?.result?.migrations;
  if (!Array.isArray(filenames) || !Array.isArray(remote)) {
    throw new Error("Provide filenames and a remote migration-history array");
  }

  const local = [], invalidFiles = [];
  for (const filename of filenames) {
    if (typeof filename !== "string") throw new Error("Migration filename must be a string");
    if (!filename.endsWith(".sql")) continue;
    const match = filename.match(VERSIONED_FILE);
    if (!match) { invalidFiles.push(filename); continue; }
    local.push({ version: match[1], name: match[2], filename });
  }
  const history = remote.map((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      throw new Error("Migration history requires { version, name } records");
    }
    const version = String(entry.version ?? ""), name = entry.name;
    if (!VERSION.test(version) || typeof name !== "string" || !name.trim()) {
      throw new Error("Invalid migration-history version or name");
    }
    return { version, name };
  });

  const fileByVersion = new Map(), fileByName = new Map();
  const remoteByVersion = new Map(), remoteByName = new Map();
  for (const x of local) { put(fileByVersion,x.version,x); put(fileByName,x.name,x); }
  for (const x of history) { put(remoteByVersion,x.version,x); put(remoteByName,x.name,x); }

  const versionCollisions = [...fileByVersion.entries()]
    .filter(([,items])=>items.length>1)
    .map(([version,items])=>({ version, filenames:items.map(x=>x.filename).sort() }))
    .sort((a,b)=>a.version.localeCompare(b.version));
  const remoteVersionCollisions = [...remoteByVersion.entries()]
    .filter(([,items])=>items.length>1)
    .map(([version,items])=>({version, names:items.map(x=>x.name).sort()}))
    .sort((a,b)=>a.version.localeCompare(b.version));

  let exactPairs = 0;
  const timestampCandidates = [], versionNameConflicts = [];
  const localOnlyNames = [], remoteOnlyNames = [], ambiguousNames = [];

  for (const x of local) {
    if (remoteByVersion.get(x.version)?.some(y=>y.name===x.name)) exactPairs++;
    if (remoteByVersion.has(x.version) &&
        !remoteByVersion.get(x.version).some(y=>y.name===x.name)) {
      versionNameConflicts.push({
        version: x.version, localName: x.name,
        remoteNames: remoteByVersion.get(x.version).map(y=>y.name)
      });
    }
  }

  const allNames = new Set([...fileByName.keys(),...remoteByName.keys()]);
  for(const name of [...allNames].sort()){
    const fromFile=fileByName.get(name)??[];
    const fromHistory=remoteByName.get(name)??[];
    if (!fromHistory.length){localOnlyNames.push({name,versions:fromFile.map(x=>x.version)});continue;}
    if (!fromFile.length){remoteOnlyNames.push({name,versions:fromHistory.map(x=>x.version)});continue;}
    if (fromFile.length!==1||fromHistory.length!==1) {
      ambiguousNames.push({
        name,localVersions:fromFile.map(x=>x.version),
        remoteVersions:fromHistory.map(x=>x.version)
      });
      continue;
    }
    if (fromFile[0].version!==fromHistory[0].version) {
      timestampCandidates.push({
        name,localVersion:fromFile[0].version,
        remoteVersion:fromHistory[0].version,
        needsDefinitionVerification:true
      });
    }
  }

  const result={
    counts:{
      localFiles:local.length, remoteHistory:history.length, exactPairs,
      localUniqueVersions:fileByVersion.size, remoteUniqueVersions:remoteByVersion.size,
      timestampOnlyNameCandidates:timestampCandidates.length,
      versionNameConflicts:versionNameConflicts.length,
      repositoryOnlyNames:localOnlyNames.length,
      productionOnlyNames:remoteOnlyNames.length,
      ambiguousNames:ambiguousNames.length,
      duplicateRepositoryVersions:versionCollisions.length,
      duplicateHistoryVersions:remoteVersionCollisions.length,
      invalidFiles:invalidFiles.length,
    },
    categories:{
      timestampCandidates,versionNameConflicts,localOnlyNames,remoteOnlyNames,
      ambiguousNames,versionCollisions,remoteVersionCollisions,invalidFiles
    },
  };
  result.exactParity=result.counts.localFiles===result.counts.remoteHistory
    && result.counts.exactPairs===result.counts.localFiles
    && Object.entries(result.counts).every(([name,count])=>
      !["localFiles","remoteHistory","exactPairs","localUniqueVersions","remoteUniqueVersions"].includes(name)?count===0:true);
  return result;
}

async function main(){
  const args=process.argv.slice(2);
  const options={dir:"supabase/migrations",remote:null,details:false,strict:false};
  for(let i=0;i<args.length;i++){
    const item=args[i];
    if(item==="--dir")options.dir=args[++i];
    else if(item==="--remote-file")options.remote=args[++i];
    else if(item==="--details")options.details=true;
    else if(item==="--require-exact")options.strict=true;
    else throw new Error("Unknown option: "+item);
  }
  if(!options.dir||!options.remote)throw new Error("Usage: node scripts/security/supabase-migration-reconcile.mjs --remote-file /private/migrations.json [--details] [--require-exact]");
  const [filenames,history]=await Promise.all([
    readdir(resolve(options.dir)),
    readFile(resolve(options.remote),"utf8").then(JSON.parse)
  ]);
  const report=classifyMigrations(filenames,history);
  console.log(JSON.stringify(options.details?report:
    {counts:report.counts,exactParity:report.exactParity,
      warning:"Matching names with different versions are candidates, not verified equivalent DDL."},null,2));
  if(!report.exactParity){
    console.error("STAGING NO-GO: Migration history not reconciled; do not repair/replay automatically.");
    if(options.strict)process.exitCode=2;
  }
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  main().catch(e=>{console.error("STAGING NO-GO:",e.message);process.exitCode=2;});
}
