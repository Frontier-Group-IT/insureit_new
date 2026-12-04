import assert from "node:assert/strict";
import {parseReportBusinessSelection as parse,serializeReportBusinessSelection as serialize,toggleReportBusinessSelection as toggle} from "../lib/reports/business-selection.ts";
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
