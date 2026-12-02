import {strict as assert} from "node:assert";
import {assessPrivateCarPlateFormat as assess} from "./policy-learning-registration-pattern.mjs";
assert.equal(assess("DL09AB1234").format,"standard_state_rto");
assert.equal(assess("DL9CBG1234").format,"delhi_private_car_single_digit_rto");
assert.equal(assess("DL-9C-BG-1234").status,"format_recognized");
assert.equal(assess("DL9CBG1234").bookingAuthority,false);
for(const plate of ["MP9CBG1234","DL0CBG1234","DL9SBG1234","DL9C1234","DL9CBG12","DL9CBG12345"]){
 assert.equal(assess(plate).status,"review",plate);
}
assert.equal(assess("25BH1812T").reason,"bharat_series_requires_registration_date_evidence");
assert.equal(assess("25BH0000T").status,"review");
assert.equal(assess("DL9C-SECRET-POLICY").status,"review");
console.log("shared Delhi single digit and BH registration evidence tests: PASS");
