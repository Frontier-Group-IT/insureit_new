import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(p,"utf8");
const register=read("app/customer/(protected)/vehicles/customer-vehicles-register.tsx");
const theme=read("app/customer/(protected)/vehicles/customer-vehicles-dark.css");
const shared=read("app/customer/(protected)/customer-theme.css");
for(const marker of ["customer-vehicle-theme-panel","customer-vehicle-theme-title","customer-vehicle-theme-card","customer-vehicle-theme-art","customer-vehicle-theme-details","customer-vehicle-theme-toggle","customer-vehicle-theme-table","customer-vehicle-theme-row","customer-vehicle-theme-thumb","customer-vehicle-theme-number","customer-vehicle-theme-type"]){
 assert.ok(register.includes(marker),marker+" must be present in register markup");
 assert.ok(theme.includes(marker),marker+" must have dark styles");
}
assert.ok(register.includes('import "./customer-vehicles-dark.css"'));
assert.ok(theme.includes('.customer-compact[data-customer-theme="dark"] .customer-vehicles-page'));
assert.ok(shared.includes('--customer-dark-surface')&&shared.includes('--customer-dark-inset')&&shared.includes('--customer-dark-text'));
assert.ok(theme.includes('var(--customer-dark-danger)')&&theme.includes('var(--customer-dark-success)'));
assert.ok(theme.includes('background:#fff !important;'),"Manufacturer logos must preserve readable backing");
assert.ok(!theme.includes("filter:invert(")&&!theme.includes("filter: invert("),"Do not recolor vehicle images");
assert.ok(register.includes('view === "grid"')&&register.includes('view === "list"'),"Original views remain intact");
assert.ok(register.includes("openVehicle(v.id)")&&register.includes("CustomerSearchAutocomplete"),"Navigation and search remain unchanged");
console.log("Customer Vehicles dark-theme styling regression passed.");
