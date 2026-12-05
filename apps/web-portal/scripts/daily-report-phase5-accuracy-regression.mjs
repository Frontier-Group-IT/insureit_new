import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const source = read("../lib/reports/daily-activity.ts");
const panel = read("../components/reports/daily-self-activity-panel.tsx");
const rows = read("../components/reports/daily-activity-history-rows.tsx");

assert.match(source,
  /if \(type === "policy"\) q = q\.or\("table_name\.eq\.policies,and\(table_name\.like\.policy_%,table_name\.neq\.policy_intake_requests\)"\)/,
  "Policy database predicate must exclude intake events before applying source pagination");
assert.match(source, /if \(name === "policy_intake_requests"\) return "intake"/,
  "Policy Intake is its own category");
assert.match(source, /if \(type !== "all" && group !== type\) continue;/,
  "Audit category must be checked before display");
assert.match(source, /else if \(type === "intake"\) q = q\.eq\("table_name", "policy_intake_requests"\)/,
  "Intake filter must include intake activity");
assert.match(source, /if \(\/upload\/i\.test\(action\)\) return "Uploaded"/,
  "Successful upload events are correctly labeled Uploaded");
assert.match(rows, /const dateFormat=new Intl\.DateTimeFormat\("en-IN"/,
  "Date formatter uses localized date");
assert.match(rows, /const timeFormat=new Intl\.DateTimeFormat\("en-IN"/,
  "Time formatter uses localized time");
assert.match(rows, /timeZone:"Asia\/Kolkata",hour:"2-digit",minute:"2-digit",hour12:true/,
  "Time formatter uses IST and minutes");
assert.match(rows, /dateFormat\.format\(new Date\(row\.occurredAt\)\)/,
  "Actual table uses the combined IST date and time");
assert.match(rows, /timeFormat\.format\(new Date\(row\.occurredAt\)\)/,
  "Combined formatter retains localized time with colon");
assert.match(panel, /Date &amp; Time/,
  "Activity register renders one combined timestamp column");
assert.doesNotMatch(panel+rows, /format\.formatToParts/,
  "Do not generate malformed HH MM AM/PM values by joining date parts with spaces");
assert.doesNotMatch(source, /\.insert\(|\.update\(|\.delete\(|\.upsert\(/,
  "Daily Report reads remain non-mutating");
console.log("Daily Report Phase 5 policy/intake query separation and IST time accuracy passed.");

const deletion = read("../app/master-record-delete-actions.ts");
const history = read("../lib/reports/daily-self-activity.ts");
assert.match(deletion, /if \(entity === "vehicle"\) \{[\s\S]*?\.select\("vehicle_no,customer_id,make,model,registration_status"\)/);
assert.ok(deletion.indexOf("deletedVehicleIdentity={") < deletion.indexOf("await admin.from(config.table).delete()"), "Capture vehicle labels before delete");
assert.ok(deletion.includes('...(entity === "vehicle" ? { ...deletedVehicleIdentity } : {})'), "Retain vehicle identity in audit");
assert.match(history, /if\(row.table==="vehicles" && row.status==="Deleted"\)/);
for(const field of ["vehicleNumber","vehicleCustomer","vehicleMakeModel","vehicleRegistration"]) assert.ok(history.includes("row."+field+" ||="), "Explicit missing history fallback: "+field);
assert.match(history, /\.select\("id,old_data,new_data"\)\.in\("actor_id",actorIds\)\.in\("id",visibleAuditIds\)/, "Deletion history remains actor scoped");
console.log("Vehicle deletion audit snapshot and missing history contracts passed.");
