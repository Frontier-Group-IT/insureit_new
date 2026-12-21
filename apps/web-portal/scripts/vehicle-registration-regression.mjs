import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  displayVehicleRegistrationNumber,
  isValidVehicleRegistrationNumber,
  normalizeVehicleRegistrationNumber,
} from "../lib/vehicle-registration.ts";

const here = path.dirname(fileURLToPath(import.meta.url));
const portalRoot = path.resolve(here, "..");
const repoRoot = path.resolve(portalRoot, "../..");

const valid = [
  "MP20AB1234",
  "MP20DD0002",
  "USK5073",
  "usk-5073",
  "ABC1234",
  "ABC1",
  "14UN33",
  "14-UN-33",
  " 14 un 33 ",
  "24BH3275H",
  "24BH3275HK",
  " 24 bh-3275 h ",
];
for (const value of valid) {
  assert.equal(isValidVehicleRegistrationNumber(value), true, `${value} should be accepted`);
}

assert.equal(normalizeVehicleRegistrationNumber(" 24 bh-3275 h "), "24BH3275H");
assert.equal(normalizeVehicleRegistrationNumber(" usk-5073 "), "USK5073");

assert.equal(
  displayVehicleRegistrationNumber({
    vehicle_no: "PENDING-OLDVALUE",
    registration_status: "registration_pending",
    chassis_no: " mat-123 abc ",
  }),
  "New-MAT123ABC",
);
assert.equal(
  displayVehicleRegistrationNumber({
    vehicle_no: "NEW-MAT999",
    registration_status: "registration_pending",
    chassis_no: null,
  }),
  "New-MAT999",
);
assert.equal(
  displayVehicleRegistrationNumber({
    vehicle_no: "MP20AB1234",
    registration_status: "ACTIVE",
    chassis_no: "MAT123ABC",
  }),
  "MP20AB1234",
);

const invalid = [
  "24BH327H",
  "24BH3275I",
  "24BH3275O",
  "BH24BH3275H",
  "MP20AB",
  "20AB1234",
  "14UN3",
  "14UN333",
  "14U333",
  "14UN3X",
  "USK",
  "USK50730",
  "USKD5073",
  "ABC12D4",
];
for (const value of invalid) {
  assert.equal(isValidVehicleRegistrationNumber(value), false, `${value} should be rejected`);
}

const unifiedForm = fs.readFileSync(path.join(portalRoot, "components/policy-unified-form.tsx"), "utf8");
assert.match(unifiedForm, /from "@\/lib\/vehicle-registration"/);
assert.doesNotMatch(unifiedForm, /function isValidRegisteredVehicleNumber/);
assert.doesNotMatch(unifiedForm, /function normalizeRegistrationInput/);

const authbridgeApi = fs.readFileSync(path.join(portalRoot, "lib/authbridge-rc-api.ts"), "utf8");
assert.match(authbridgeApi, /from "@\/lib\/vehicle-registration"/);
assert.doesNotMatch(authbridgeApi, /function isValidVehicleRegistrationNumber/);

const onboardingActions = fs.readFileSync(path.join(portalRoot, "lib/policy-onboarding-engine.ts"), "utf8");
assert.match(onboardingActions, /isValidVehicleRegistrationNumber\(rawRegistration\)/);
assert.doesNotMatch(onboardingActions, /starting with 2 letters and ending with 2 digits/);

const vehicleMasterActions = fs.readFileSync(path.join(portalRoot, "app/vehicles/vehicle-master-actions.ts"), "utf8");
assert.match(vehicleMasterActions, /registration_mode/);
assert.match(vehicleMasterActions, /isValidVehicleRegistrationNumber\(rawVehicleNo\)/);
assert.match(vehicleMasterActions, /registration_status: registrationStatus/);
assert.match(vehicleMasterActions, /vehicle_no_normalized: vehicleNoNormalized/);
assert.match(vehicleMasterActions, /registrationStatus = "registration_pending"/);
assert.match(vehicleMasterActions, /registrationStatus = "ACTIVE"/);
assert.match(vehicleMasterActions, /findRegistrationConflict/);
assert.match(vehicleMasterActions, /requireCapability\("view_vehicles", "edit"\)/);
assert.match(vehicleMasterActions, /getAccessibleCustomerIds\(profile\.id, profile\.role, "view_vehicles"\)/);
assert.match(vehicleMasterActions, /currentVehicleRequest = currentVehicleRequest\.in\("customer_id", accessibleCustomerIds\)/);
assert.match(vehicleMasterActions, /!accessibleCustomerIds\.includes\(payload\.customer_id\)/);

const vehicleForm = fs.readFileSync(path.join(portalRoot, "components/forms.tsx"), "utf8");
assert.match(vehicleForm, /VehicleRegistrationFields/);
assert.match(vehicleForm, /initialChassisNo=\{values\?\.chassis_no\}/);
assert.match(vehicleForm, /showUnregisteredRegistrationIdentity=\{showUnregisteredRegistrationIdentity\}/);
assert.match(vehicleForm, /showUnregisteredRegistrationIdentity = false/);
assert.match(vehicleForm, /registration_status === "registration_pending"/);

const vehicleWorkspace = fs.readFileSync(path.join(portalRoot, "app/vehicles/vehicle-workspace.tsx"), "utf8");
assert.match(vehicleWorkspace, /displayVehicleRegistrationNumber\(vehicle\)/);

const vehicleRegistrationFields = fs.readFileSync(path.join(portalRoot, "components/vehicle-registration-fields.tsx"), "utf8");
assert.match(vehicleRegistrationFields, /showUnregisteredRegistrationIdentity \? \(/);
assert.match(vehicleRegistrationFields, /label="Registration Number"/);
assert.match(vehicleRegistrationFields, /label="Registration Date"/);

const vehicleEditPage = fs.readFileSync(path.join(portalRoot, "app/vehicles/[id]/edit/page.tsx"), "utf8");
assert.match(vehicleEditPage, /requireCapability\("view_vehicles"\)/);
assert.doesNotMatch(vehicleEditPage, /requireCapability\("view_vehicles", "edit"\)/);
assert.match(vehicleEditPage, /hasEffectiveCapability\(profile, "view_vehicles", "edit"\)/);
assert.match(vehicleEditPage, /getAccessibleCustomerIds\(profile\.id, profile\.role, "view_vehicles"\)/);
assert.match(vehicleEditPage, /vehicleRequest = vehicleRequest\.in\("customer_id", accessibleCustomerIds\)/);
assert.match(vehicleEditPage, /showUnregisteredRegistrationIdentity/);
assert.match(vehicleEditPage, /<fieldset disabled=\{!canEdit\}/);
assert.match(vehicleEditPage, /View only — you can review this vehicle, but you do not have permission to edit it\./);

const vehicleNewPage = fs.readFileSync(path.join(portalRoot, "app/vehicles/new/page.tsx"), "utf8");
assert.doesNotMatch(vehicleNewPage, /showUnregisteredRegistrationIdentity/, "Add Vehicle must hide Registration Number and Registration Date when Unregistered is selected");

const roles = fs.readFileSync(path.join(portalRoot, "lib/roles.ts"), "utf8");
const rmRole = roles.match(/relationship_manager:\[([^\]]+)\]/)?.[1] ?? "";
assert.match(rmRole, /"view_vehicles"/, "RM must retain Vehicle View access");
assert.match(rmRole, /"view_reports"/, "RM must receive Reports access");
assert.doesNotMatch(rmRole, /"create_vehicles"/, "RM must not receive Add Vehicle permission");

const transitionMigration = fs.readFileSync(
  path.join(repoRoot, "supabase/migrations/202608272240_vehicle_registration_state_transition.sql"),
  "utf8",
);
assert.match(transitionMigration, /if new\.registration_status = 'registration_pending'/);
assert.match(transitionMigration, /new\.vehicle_no_normalized := null/);
assert.match(transitionMigration, /new\.vehicle_no_normalized := normalized_registration/);

const gateway = fs.readFileSync(path.join(repoRoot, "infrastructure/icall-gateway/server.js"), "utf8");
assert.match(gateway, /const bharatSeries = \/\^\\d\{2\}BH/);

console.log("Vehicle registration regression passed, including legacy USK5073, standard and BH-series formats, scoped Vehicle Master access, RM read-only vehicle details and RM Reports access.");

import { summarizeVehicleInsurance } from "../lib/vehicle-register-insurance.ts";
const coverageToday = "2026-12-14";
const packagePolicy = { policy_type: "Package", start_date: "2026-01-01", end_date: "2027-01-01" };
const bundled = { policy_type: "Bundled", start_date: "2025-12-01", end_date: "2026-11-30", tp_valid_upto: "2028-11-30" };
assert.equal(summarizeVehicleInsurance([packagePolicy], coverageToday).status, "Due Soon");
assert.equal(summarizeVehicleInsurance([bundled], coverageToday).status, "Expired");
assert.equal(summarizeVehicleInsurance([bundled], coverageToday).validUntil, "2026-11-30");
assert.equal(summarizeVehicleInsurance([bundled, { policy_type: "SAOD", start_date: "2026-12-01", end_date: "2027-11-30" }], coverageToday).status, "Insured");
assert.equal(summarizeVehicleInsurance([{ ...packagePolicy, start_date: "2027-01-01", end_date: "2028-01-01" }], coverageToday).status, "Uninsured");
assert.equal(summarizeVehicleInsurance([{ ...packagePolicy, status: "cancelled" }], coverageToday).status, "Uninsured");
assert.equal(summarizeVehicleInsurance([{ ...packagePolicy, superseded_by_policy_id: "replacement" }], coverageToday).status, "Uninsured");
assert.equal(summarizeVehicleInsurance([], coverageToday).validUntil, null);
assert.equal(summarizeVehicleInsurance([{ ...packagePolicy, end_date: coverageToday }], coverageToday).status, "Due Soon");
assert.equal(summarizeVehicleInsurance([{ ...packagePolicy, end_date: "2027-01-14" }], coverageToday).status, "Insured");
assert.equal(summarizeVehicleInsurance([{ policy_type: "Motor", start_date: "2026-01-01", end_date: "2027-05-01" }], coverageToday).status, "Insured");
assert.equal(summarizeVehicleInsurance([bundled, { policy_type: "Motor", start_date: "2026-12-01", end_date: "2027-11-30" }], coverageToday).status, "Expired");
assert.equal(summarizeVehicleInsurance([{ ...packagePolicy, business_line: "Health" }], coverageToday).status, "Uninsured");
assert.match(vehicleWorkspace, />Insurance Status<\/th>/);
assert.match(vehicleWorkspace, />Insurance Valid Until<\/th>/);
assert.match(vehicleWorkspace, /view === "uninsured" && row\.insurance\.status === "Uninsured"/);
assert.match(vehicleWorkspace, /if \(vehicle\.hasOpenClaim\)/);
