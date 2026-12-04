#!/usr/bin/env node
/**
 * Compare PRIVATE schema-fingerprint query results from production and staging.
 *
 * No database/network calls. Never commit the input files or print their raw
 * contents: the results are proof-of-configuration, not user data.
 * Matching schema fingerprints are NECESSARY but NOT SUFFICIENT for VAPT:
 * migration history and synthetic-user authorization tests must also pass.
 */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const COMPONENTS = Object.freeze([
  "public_tables",
  "public_columns",
  "public_table_effective_grants",
  "public_views",
  "public_functions",
  "public_function_effective_grants",
  "public_indexes",
  "public_constraints",
  "public_triggers",
  "public_enum_values",
  "public_policies",
  "public_default_acl",
  "storage_object_policies",
  "storage_object_permissions",
  "storage_buckets",
]);

export function normalizeSnapshot(input) {
  const list = Array.isArray(input) ? input
    : (Array.isArray(input?.result) ? input.result : null);
  if (!list) throw new Error("Snapshot must be a JSON array or { result: [...] }");

  const result = new Map();
  for (const item of list) {
    if (item === null || typeof item !== "object" || Array.isArray(item)) {
      throw new Error("Malformed snapshot item");
    }
    const { component, object_count: count, fingerprint } = item;
    if (typeof component !== "string" || !COMPONENTS.includes(component)) {
      throw new Error("Unexpected fingerprint component");
    }
    if (result.has(component)) throw new Error("Duplicate fingerprint component");
    if (!Number.isSafeInteger(count) || count < 0 ||
        typeof fingerprint !== "string" || !/^[0-9a-f]{32}$/.test(fingerprint)) {
      throw new Error("Invalid count or checksum in schema fingerprint");
    }
    result.set(component, { count, fingerprint });
  }

  const absent = COMPONENTS.filter((name) => !result.has(name));
  if (absent.length) throw new Error("Required schema categories absent: " + absent.join(", "));
  return result;
}

export function compareSnapshots(production, staging) {
  const baseline = normalizeSnapshot(production);
  const candidate = normalizeSnapshot(staging);
  const differences = [];
  for (const name of COMPONENTS) {
    const live = baseline.get(name);
    const preview = candidate.get(name);
    if (live.count !== preview.count || live.fingerprint !== preview.fingerprint) {
      differences.push({
        component: name,
        productionObjects: live.count,
        stagingObjects: preview.count,
        countMatches: live.count === preview.count,
        fingerprintMatches: live.fingerprint === preview.fingerprint,
      });
    }
  }
  return {
    comparedCategories: COMPONENTS.length,
    matchingCategories: COMPONENTS.length - differences.length,
    differences,
    schemaFingerprintsMatch: differences.length === 0,
    authorizationTested: false,
  };
}

async function main() {
  const [prodPath, stagePath, ...other] = process.argv.slice(2);
  if (!prodPath || !stagePath || other.length) {
    throw new Error("Usage: node compare-supabase-schema-fingerprints.mjs /private/production.json /private/staging.json");
  }
  const [production, staging] = await Promise.all([
    readFile(resolve(prodPath), "utf8").then(JSON.parse),
    readFile(resolve(stagePath), "utf8").then(JSON.parse),
  ]);
  const result = compareSnapshots(production, staging);
  console.log(JSON.stringify(result, null, 2));
  if (!result.schemaFingerprintsMatch) {
    console.error("STAGING NO-GO: Catalog fingerprints differ; do not run cross-user VAPT as production-equivalent.");
    process.exitCode = 2;
  } else {
    console.warn("Schema categories match; this does NOT establish migration history or role-authorization correctness.");
  }
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === currentFile) {
  main().catch((error) => {
    console.error("STAGING NO-GO: " + error.message);
    process.exitCode = 2;
  });
}
