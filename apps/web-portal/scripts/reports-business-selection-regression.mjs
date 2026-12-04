import assert from "node:assert/strict";
import {parseReportBusinessSelection as parse,serializeReportBusinessSelection as serialize,toggleReportBusinessSelection as toggle,selectOverviewBusiness as select,reportBusinessRpcScope as rpcScope,workspaceBusinessKey,workspaceBusinessQuery,writeWorkspaceBusiness} from "../lib/reports/business-selection.ts";
const all = ["motor","non_motor","life","health"];
assert.deepEqual(parse(undefined),all);
assert.deepEqual(parse("all"),all);
assert.deepEqual(parse("health,motor,motor"),["motor","health"]);
assert.deepEqual(parse("none"),[]);
assert.deepEqual(parse("invalid"),[]);
assert.equal(serialize([]),"none");
assert.equal(serialize(all),"all");
assert.equal(serialize(["health","motor"]),"motor,health");
assert.deepEqual(toggle(all,"all"),[]);
assert.deepEqual(toggle([],"all"),all);
assert.deepEqual(toggle(all,"life"),["motor","non_motor","health"]);
assert.deepEqual(toggle(["motor"],"health"),["motor","health"]);
for(let mask=0;mask<16;mask++){
 const subset=all.filter((_,i)=>mask & (1<<i));
 assert.deepEqual(parse(serialize(subset)),subset);
}
console.log("Reports business selection contract passed");

assert.deepEqual(select(all,"motor"),["motor"]);
assert.deepEqual(select(["motor"],"health"),["motor","health"]);
assert.deepEqual(select(["motor","health"],"motor"),["health"]);
assert.deepEqual(select(["health"],"all"),all);
assert.deepEqual(select(["health"],"health"),all);
assert.equal(rpcScope("motor,health"),"Motor,Health");
assert.equal(rpcScope("none"),"none");
assert.equal(rpcScope("all"),undefined);
assert.equal(rpcScope(undefined),undefined);
assert.equal(rpcScope("invalid"),"none");

assert.equal(workspaceBusinessKey("Motor,Non Motor"),"motor,non_motor");
assert.equal(workspaceBusinessQuery({business:"Motor,Health",category:"test"}).businessSelection,"motor,health");
assert.equal(workspaceBusinessQuery({business:"Motor,Health",category:"test"}).category,undefined);
assert.equal(workspaceBusinessQuery({business:"Non Motor",category:"test"}).category,"test");
const params = new URLSearchParams("period=mtd&category=test&business=Non+Motor");
writeWorkspaceBusiness(params,"motor,health");
assert.equal(params.get("business"),"motor,health");
assert.equal(params.get("category"),null);
assert.equal(params.get("period"),"mtd");
