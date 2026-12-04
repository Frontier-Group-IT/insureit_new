#!/usr/bin/env node
/**
 * INSUREIT: read-only migration inventory and optional production history parity.
 *
 * No database/network access. Pass a privately exported Supabase migration
 * history JSON file with --remote-file. Do not commit remote dumps, secrets,
 * or private VAPT reports to the public repository.
 *
 * Modes:
 *  - default: print diagnostics, exit 0 (does not certify staging readiness)
 *  - --require-parity: fail closed if remote history is missing or mismatches
 *    the files on disk, or if migration timestamp collisions exist.
 */
import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function inspectMigrationInventory(filenames, remoteHistory = null) {
  const matching = [];
  const invalid = [];
  const buckets = new Map();
  for (const item of filenames) {
    if (!item.endsWith(".sql")) continue;
    const m = item.match(/^(\d{8,14})_(.+)\.sql$/);
    if (!m) { invalid.push(item); continue; }
    matching.push({ version: m[1], filename: item });
    const group = buckets.get(m[1]) ?? [];
    group.push(item);
    buckets.set(m[1], group);
  }

  const duplicates = [...buckets.entries()]
    .filter(([, names]) => names.length > 1)
    .map(([version, names]) => ({ version, filenames: names.sort() }))
    .sort((a, b) => a.version.localeCompare(b.version));

  let remote = null;
  if (remoteHistory !== null) {
    const records = Array.isArray(remoteHistory)
      ? remoteHistory
      : (remoteHistory?.migrations ?? remoteHistory?.result?.migrations);
    if (!Array.isArray(records)) {
      throw new Error("Remote inventory must be an array or contain a migrations array");
    }
    const versions = records.map((r) => String(typeof r === "string" ? r : r?.version ?? ""));
    if (versions.some((v) => !/^\d{8,14}$/.test(v))) {
      throw new Error("Remote inventory contains invalid migration version values");
    }
    const localSet = new Set(matching.map((r) => r.version));
    const remoteSet = new Set(versions);
    remote = {
      historyCount: versions.length,
      uniqueHistoryVersions: remoteSet.size,
      missingFromRemote: matching.filter((r) => !remoteSet.has(r.version)).map((r) => r.version),
      missingFromRepo: [...remoteSet].filter((v) => !localSet.has(v)).sort(),
      duplicateHistoryVersions: versions.filter((v, i) => versions.indexOf(v) !== i),
    };
  }

  return {
    migrationFiles: matching.length,
    uniqueRepoVersions: buckets.size,
    invalidFilenames: invalid.sort(),
    duplicateRepoVersions: duplicates,
    remote,
    parityReady: remote !== null && invalid.length === 0 && duplicates.length === 0 &&
      remote.missingFromRemote.length === 0 && remote.missingFromRepo.length === 0 &&
      remote.duplicateHistoryVersions.length === 0,
  };
}

function argsFor(argv) {
  const opts = { directory: "supabase/migrations", remoteFile: null, requireParity: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--dir") { opts.directory = argv[++i]; continue; }
    if (argv[i] === "--remote-file") { opts.remoteFile = argv[++i]; continue; }
    if (argv[i] === "--require-parity") { opts.requireParity = true; continue; }
    throw new Error("Unknown argument: " + argv[i]);
  }
  if (!opts.directory || (argv.includes("--remote-file") && !opts.remoteFile)) {
    throw new Error("Provide a directory and valid --remote-file path");
  }
  return opts;
}

async function main() {
  const args = argsFor(process.argv.slice(2));
  const names = await readdir(resolve(args.directory));
  const remoteHistory = args.remoteFile === null
    ? null
    : JSON.parse(await readFile(resolve(args.remoteFile), "utf8"));
  const result = inspectMigrationInventory(names, remoteHistory);

  const diagnostic = {
    migrationFiles: result.migrationFiles,
    uniqueRepoVersions: result.uniqueRepoVersions,
    invalidFilenameCount: result.invalidFilenames.length,
    duplicateRepoVersionCount: result.duplicateRepoVersions.length,
    duplicateRepoVersions: result.duplicateRepoVersions.map((x) => x.version),
    remoteHistoryProvided: result.remote !== null,
    remoteHistoryCount: result.remote?.historyCount ?? null,
    absentFromRemoteCount: result.remote?.missingFromRemote.length ?? null,
    absentFromRepoCount: result.remote?.missingFromRepo.length ?? null,
    historyDuplicateCount: result.remote?.duplicateHistoryVersions.length ?? null,
    parityReady: result.parityReady,
  };
  process.stdout.write(JSON.stringify(diagnostic, null, 2) + "\n");
  if (!result.parityReady) {
    process.stderr.write("STAGING NO-GO: Migration-history parity is not established. Do not treat a preview database as production-equivalent.\n");
  }
  if (args.requireParity && !result.parityReady) process.exitCode = 2;
}

const thisFile = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === thisFile) {
  main().catch((error) => {
    console.error("Migration preflight failed:", error.message);
    process.exitCode = 2;
  });
}
