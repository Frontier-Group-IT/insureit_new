import test from "node:test";
import assert from "node:assert/strict";
import { classifyMigrations } from "./supabase-migration-reconcile.mjs";

test("exactly matching version and name inventories pass",()=>{
  const x=classifyMigrations(
    ["202601010001_create_customer.sql","202601010002_create_claim.sql","README.md"],
    [{version:"202601010001",name:"create_customer"},{version:"202601010002",name:"create_claim"}]
  );
  assert.equal(x.exactParity,true);
  assert.equal(x.counts.exactPairs,2);
});

test("same logical name under a different timestamp is a candidate, not a pass",()=>{
  const x=classifyMigrations(["202601010002_create_claim.sql"],[
    {version:"202601010009",name:"create_claim"}
  ]);
  assert.equal(x.exactParity,false);
  assert.deepEqual(x.categories.timestampCandidates,[{
    name:"create_claim",localVersion:"202601010002",remoteVersion:"202601010009",
    needsDefinitionVerification:true
  }]);
  assert.equal(x.counts.repositoryOnlyNames,0);
  assert.equal(x.counts.productionOnlyNames,0);
});

test("same version used for different logical names is a collision",()=>{
  const x=classifyMigrations(["202601010002_create_claim.sql"],[
    {version:"202601010002",name:"create_customer"}
  ]);
  assert.equal(x.exactParity,false);
  assert.equal(x.counts.versionNameConflicts,1);
  assert.equal(x.counts.repositoryOnlyNames,1);
  assert.equal(x.counts.productionOnlyNames,1);
});

test("truly missing migration names are classified in both directions",()=>{
  const x=classifyMigrations(["202601010001_local_only.sql"],[
    {version:"202601010002",name:"remote_only"}
  ]);
  assert.equal(x.counts.repositoryOnlyNames,1);
  assert.equal(x.counts.productionOnlyNames,1);
});

test("duplicate filenames with the same version are blockers",()=>{
  const x=classifyMigrations([
    "202601010001_first.sql","202601010001_second.sql"
  ],[{version:"202601010001",name:"first"}]);
  assert.equal(x.exactParity,false);
  assert.equal(x.counts.duplicateRepositoryVersions,1);
  assert.equal(x.categories.versionCollisions[0].filenames.length,2);
});

test("same name repeated across versions is ambiguous and must not be mapped automatically",()=>{
  const x=classifyMigrations(["202601010001_same.sql","202601010002_same.sql"],
    [{version:"202601010001",name:"same"}]);
  assert.equal(x.exactParity,false);
  assert.equal(x.counts.ambiguousNames,1);
  assert.equal(x.counts.timestampOnlyNameCandidates,0);
});

test("bad filenames and malformed private history fail closed",()=>{
  const x=classifyMigrations(["strange.sql","202601010001_init.sql"],[
    {version:"202601010001",name:"init"}
  ]);
  assert.equal(x.exactParity,false);
  assert.equal(x.counts.invalidFiles,1);
  assert.throws(()=>classifyMigrations(["202601010001_init.sql"],[{version:"not-a-version",name:"init"}]),/Invalid migration-history/);
  assert.throws(()=>classifyMigrations(["202601010001_init.sql"],[{version:"202601010001"}]),/Invalid migration-history/);
  assert.throws(()=>classifyMigrations(null,[]),/Provide filenames/);
});
