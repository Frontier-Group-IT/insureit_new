import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../app/customer/(protected)/vehicles/page.tsx", import.meta.url), "utf8");
const dialog = readFileSync(new URL("../app/customer/(protected)/vehicles/customer-vehicle-saved-dialog.tsx", import.meta.url), "utf8");

assert.match(page, /params\.added === "1" \? <CustomerVehicleSavedDialog \/>/);
assert.doesNotMatch(page, /Vehicle saved successfully\. You can add its policy or start a claim/);
assert.match(dialog, /"use client"/);
assert.match(dialog, /window\.setTimeout\(dismiss, 1000\)/);
assert.match(dialog, /window\.clearTimeout\(timeout\)/);
assert.match(dialog, /url\.searchParams\.delete\("added"\)/);
assert.match(dialog, /window\.history\.replaceState/);
assert.match(dialog, /role="dialog"/);
assert.match(dialog, /aria-modal="true"/);
assert.match(dialog, /Vehicle Added Successfully!/);
assert.match(dialog, /Your vehicle has been saved\./);
assert.match(dialog, /onClick=\{dismiss\}/);
assert.match(dialog, />\s*OK\s*</);
assert.doesNotMatch(dialog, /Closing automatically|1 second|countdown/i);
console.log("Customer Vehicles success popup contract passed.");
