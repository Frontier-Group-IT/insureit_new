import test from "node:test";
import assert from "node:assert/strict";
import { COMPONENTS, normalizeSnapshot, compareSnapshots } from "./compare-supabase-schema-fingerprints.mjs";

function fixture() {
  return COMPONENTS.map((component, i) => ({
    component,
    object_count: i,
    fingerprint: "0123456789abcdef0123456789abcdef",
  }));
}

test("identical complete snapshots pass, without claiming authorization tested", () => {
  const result = compareSnapshots(fixture(), { result: fixture() });
  assert.equal(result.schemaFingerprintsMatch, true);
  assert.equal(result.comparedCategories, 15);
  assert.equal(result.matchingCategories, 15);
  assert.equal(result.authorizationTested, false);
});

test("policy body change is detected even when object counts match", () => {
  const preview = fixture();
  preview.find((item) => item.component === "storage_object_policies").fingerprint =
    "ffffffffffffffffffffffffffffffff";
  const result = compareSnapshots(fixture(), preview);
  assert.equal(result.schemaFingerprintsMatch, false);
  assert.deepEqual(result.differences.map((d) => d.component), ["storage_object_policies"]);
  assert.equal(result.differences[0].countMatches, true);
  assert.equal(result.differences[0].fingerprintMatches, false);
});

test("function and table count drift are both detected", () => {
  const preview = fixture();
  preview.find((item) => item.component === "public_functions").object_count += 2;
  preview.find((item) => item.component === "public_tables").object_count += 1;
  const result = compareSnapshots(fixture(), preview);
  assert.deepEqual(result.differences.map((d) => d.component),
    ["public_tables", "public_functions"]);
});

test("missing component fails closed even if both inputs omit it", () => {
  const incomplete = fixture().filter((item) => item.component !== "storage_object_policies");
  assert.throws(() => compareSnapshots(incomplete, incomplete), /Required schema categories absent/);
});

test("duplicate components are invalid", () => {
  const duplicative = [...fixture(), fixture()[0]];
  assert.throws(() => normalizeSnapshot(duplicative), /Duplicate fingerprint component/);
});

test("unknown component cannot be silently ignored", () => {
  const rogue = [...fixture(), { component: "auth_users", object_count: 1,
    fingerprint: "0123456789abcdef0123456789abcdef" }];
  assert.throws(() => compareSnapshots(fixture(), rogue), /Unexpected fingerprint component/);
});

test("invalid checksums and negative counts fail closed", () => {
  for (const bad of [
    { fingerprint: "not-a-digest" },
    { fingerprint: "ABCDEFGH12345678ABCDEFGH12345678" },
    { object_count: -1 },
    { object_count: 1.5 },
  ]) {
    const rows = fixture();
    Object.assign(rows[0], bad);
    assert.throws(() => compareSnapshots(fixture(), rows), /Invalid count or checksum/);
  }
});

test("invalid JSON shape fails closed", () => {
  assert.throws(() => compareSnapshots({ rows: fixture() }, fixture()),
    /Snapshot must be a JSON array/);
});
