import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../components/policy-intake-workspace.tsx", import.meta.url), "utf8");
const tabs = readFileSync(new URL("../components/broker-register.tsx", import.meta.url), "utf8");
assert.ok(page.includes('role="group" aria-label="Policy intake status filters"'), "Status filter group must remain accessible");
assert.ok(page.includes('w-fit max-w-full shrink-0 rounded-xl border border-[#D8E2EE] bg-[#F8FAFC] p-1'), "Outer border must hug the tabs and stop immediately after All Records");
assert.ok(page.includes('w-fit max-w-full [&>div]:!w-fit [&>div]:!max-w-full'), "Inner tab wrapper must not stretch the single rounded border");
assert.ok(!page.includes('flex-[1_1_760px] rounded-xl border'), "Do not stretch tab border across remaining width");
assert.ok(page.includes('[&>div]:!border-0 [&>div]:!bg-transparent [&>div]:!rounded-none [&>div]:!p-0'), "Nested tab surface must not add a second border");
for (const name of ["Manual Pending", "Action Required", "In Review", "Awaiting Review", "Completed", "Duplicate", "Rejected", "All Records"]) {
  assert.ok(page.includes('label: "'+name+'"'), name + " filter must remain present");
}
assert.ok(page.includes('onChange={changeView}'), "Status filter interactions must remain unchanged");
assert.ok(tabs.includes('active ? "bg-[#17365D] text-white shadow-sm"'), "Selected filter must retain navy background");
console.log("Policy Intake status tabs use a single rounded border and preserve existing filters.");
