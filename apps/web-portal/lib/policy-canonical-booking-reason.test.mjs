import assert from "node:assert/strict";
import {classifyCanonicalBookingReview} from "./policy-canonical-booking-reason.mjs";
const issue=message=>({field:"Canonical booking",message});
assert.equal(issue("Enter a valid vehicle registration number.").field,"Canonical booking");
assert.equal(classifyCanonicalBookingReview(issue("Enter a valid vehicle registration number.")),
 "canonical_registration_invalid");
assert.equal(classifyCanonicalBookingReview(issue("Select the fuel type.")),
 "canonical_vehicle_fuel_missing");
assert.equal(classifyCanonicalBookingReview(issue("CPA amount and cover selection must agree; zero CPA is allowed when not opted in.")),
 "canonical_cpa_selection_mismatch");
assert.equal(classifyCanonicalBookingReview(issue("Email OTP approval is required before saving this earlier-month policy.")),
 "canonical_date_approval_required");
for(const bad of [
 issue("Customer 9876543210 has an unresolved booking issue"),
 issue("Enter a valid vehicle registration number. PRIVATE-VIN-123456"),
 {field:"Source PDF",message:"Enter a valid vehicle registration number."},
 {field:"Canonical booking",message:""},
 {field:"Canonical booking"},
 {message:"Enter a valid vehicle registration number."},
 null
]) assert.equal(classifyCanonicalBookingReview(bad),null);
console.log("canonical booking exact-field privacy-safe error taxonomy: PASS");
