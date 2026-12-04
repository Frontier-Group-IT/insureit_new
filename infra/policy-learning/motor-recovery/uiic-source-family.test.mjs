import test from "node:test";
import assert from "node:assert/strict";
import {classifyUiicMotorSource} from "./uiic-source-family.mjs";

const company="UNITED INDIA INSURANCE COMPANY LIMITED\n";
const filler="insurance schedule ".repeat(10);
test("three actual-source-pattern motorcycle liability cases do not enter GCV",()=>{
 const source=company+"CERTIFICATE OF INSURANCE\nMOTORCYCLE / SCOOTER -\nLIABILITY ONLY\n"+filler;
 assert.deepEqual(classifyUiicMotorSource(source),{
  family:"motorcycle_liability",reason:"separate_product_parser_required"
 });
});
test("private car one-year OD plus three-year liability is not GCV",()=>{
 const source=company+"CERTIFICATE OF INSURANCE\nPRIVATE CAR-1 YEAR OWN DAMAGE COVER BUNDLED WITH 3 YEARS LIABILITY COVER\n"+filler;
 assert.equal(classifyUiicMotorSource(source).family,"private_car_bundled");
});
test("replacement endorsement with later original certificate is held for review",()=>{
 const source=company+"ENDORSEMENT SCHEDULE\nEndorsement Type Replacement of Vehicle\n"+
 "Endorsement Premium : 0.00\nStamp Duty: 0.00\n"+
 company+"CERTIFICATE OF INSURANCE\nGCV Public Carrier Other Than 3 Wheeler-Package Policy\n"+
 "Premium: 19693.00\nIGST-Others(18%):656.00\nIGST-Basic TP(5%):802.00\nStamp Duty:1.00\nTotal(Rounded Off):21151.00\n"+filler;
 assert.deepEqual(classifyUiicMotorSource(source),{
  family:"gcv_replacement_endorsement",reason:"vehicle_replacement_requires_canonical_review"
 });
});
test("ordinary certified GCV stays in GCV family",()=>{
 const source=company+"CERTIFICATE OF INSURANCE\nGCV Public Carrier Other Than 3 Wheeler-Package Policy\n"+filler;
 assert.equal(classifyUiicMotorSource(source).family,"gcv");
});
test("fail closed on missing insurer or conflicting headers",()=>{
 const wrong="SOME OTHER INSURER\nCERTIFICATE OF INSURANCE\nGCV Public Carrier Other Than 3 Wheeler-Package Policy\n"+filler;
 assert.equal(classifyUiicMotorSource(wrong).family,"unverified");
 const conflict=company+"MOTORCYCLE / SCOOTER - LIABILITY ONLY\nGCV Public Carrier Other Than 3 Wheeler-Package Policy\n"+filler;
 assert.equal(classifyUiicMotorSource(conflict).family,"unverified");
 assert.equal(classifyUiicMotorSource(null).family,"unverified");
});
