import test from "node:test";
import assert from "node:assert/strict";
import { inspectMigrationInventory } from "./supabase-migration-parity.mjs";

test("matching unique migration sets pass with private remote inventory", () => {
  const result = inspectMigrationInventory(
    ["202601010001_init.sql", "202601010002_permissions.sql", "README.md"],
    { migrations: [{ version: "202601010001" }, { version: "202601010002" }] },
  );
  assert.equal(result.migrationFiles, 2);
  assert.equal(result.parityReady, true);
  assert.deepEqual(result.duplicateRepoVersions, []);
});

test("a preview missing migrations fails closed", () => {
  const result = inspectMigrationInventory(
    ["202601010001_init.sql", "202601010002_permissions.sql"],
    [{ version: "202601010001" }],
  );
  assert.equal(result.parityReady, false);
  assert.deepEqual(result.remote.missingFromRemote, ["202601010002"]);
});

test("migration history with versions not in repository fails closed", () => {
  const result = inspectMigrationInventory(
    ["202601010001_init.sql"],
    [{ version: "202601010001" }, { version: "202601010002" }],
  );
  assert.equal(result.parityReady, false);
  assert.deepEqual(result.remote.missingFromRepo, ["202601010002"]);
});

test("duplicate filename timestamps cannot be replayed deterministically", () => {
  const result = inspectMigrationInventory(
    ["202601010001_init.sql", "202601010001_second.sql"],
    [{ version: "202601010001" }],
  );
  assert.equal(result.parityReady, false);
  assert.equal(result.duplicateRepoVersions.length, 1);
  assert.equal(result.duplicateRepoVersions[0].version, "202601010001");
});

test("missing private remote inventory never reports staging readiness", () => {
  const result = inspectMigrationInventory(["202601010001_init.sql"]);
  assert.equal(result.parityReady, false);
  assert.equal(result.remote, null);
});

test("reject invalid production inventory rather than guessing", () => {
  assert.throws(
    () => inspectMigrationInventory(["202601010001_init.sql"], [{ timestamp: "unknown" }]),
    /invalid migration version/,
  );
});
